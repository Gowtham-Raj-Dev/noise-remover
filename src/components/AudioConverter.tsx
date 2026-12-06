"use client";

import { useState } from "react";
import { Archive, ArrowRight, Check, Download, FileAudio, FileVideo, Loader2, Plus, Trash2, X, Info } from "lucide-react";
import { DropZone } from "./DropZone";
import { Select, Slider, Collapsible, TextField, ToggleRow } from "./ui";
import { runFFmpeg, codecArgs, FORMATS, stopFFmpeg, probeMedia, type OutFormat, type AudioTrack } from "@/lib/audio/ffmpeg";
import { FORMAT_OPTIONS, QUALITY_OPTIONS, RATE_OPTIONS, CHANNEL_OPTIONS, isLossless, atempo, type SampleRate, type Channels } from "@/lib/audio/export";
import { isVideoFile } from "@/lib/audio/decode";
import { makeZip } from "@/lib/zip";
import { formatBytes, formatTime, download } from "@/lib/format";

type Item = { id: number; file: File; status: "waiting" | "working" | "done" | "error"; p: number; out?: Blob; error?: string; duration?: number; tracks?: AudioTrack[]; track: string };

const ACCEPT = "audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,.wma,.aiff,.aif,.amr,.webm,.mp4,.mov,.mkv,.avi";
const FADE_OPTIONS = ["0", "0.5", "1", "2", "3", "5", "10"].map((v) => ({ id: v, label: v === "0" ? "None" : `${v} s` }));
const SPEED_OPTIONS = ["0.5", "0.75", "0.9", "1", "1.1", "1.25", "1.5", "2"].map((v) => ({ id: v, label: v === "1" ? "Normal (1×)" : `${v}×`, hint: v === "1" ? undefined : "Pitch stays the same" }));
const LOUD_OPTIONS = [
  { id: "off", label: "Off" },
  { id: "-14", label: "−14 LUFS", hint: "YouTube, Instagram, Spotify" },
  { id: "-16", label: "−16 LUFS", hint: "Podcasts, Apple" },
  { id: "-19", label: "−19 LUFS", hint: "Calm voice-over" },
  { id: "-23", label: "−23 LUFS", hint: "Broadcast TV (EBU R128)" },
];
let nextId = 1;

function parseTime(text: string): number | null {
  if (!text.trim()) return null;
  const parts = text.trim().split(":").map((p) => Number(p.replace(",", ".")));
  if (parts.some((n) => isNaN(n) || n < 0)) return null;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

export function AudioConverter() {
  const [items, setItems] = useState<Item[]>([]);
  const [fmt, setFmt] = useState<OutFormat>("mp3");
  const [kbps, setKbps] = useState("192");
  const [rate, setRate] = useState<SampleRate>("keep");
  const [channels, setChannels] = useState<Channels>("keep");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [vol, setVol] = useState(0);
  const [loud, setLoud] = useState("off");
  const [speed, setSpeed] = useState("1");
  const [fadeIn, setFadeIn] = useState("0");
  const [fadeOut, setFadeOut] = useState("0");
  const [trimSil, setTrimSil] = useState(false);
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [album, setAlbum] = useState("");
  const [running, setRunning] = useState(false);
  const lossless = isLossless(fmt);

  const patch = (id: number, v: Partial<Item>) => setItems((p) => p.map((it) => (it.id === id ? { ...it, ...v } : it)));

  const add = async (files: File[]) => {
    const fresh: Item[] = files.map((file) => ({ id: nextId++, file, status: "waiting", p: 0, track: "0" }));
    setItems((p) => [...p, ...fresh]);
    // read durations and audio tracks (for videos with several languages)
    for (const it of fresh) {
      const info = await probeMedia(it.file).catch(() => null);
      if (info) patch(it.id, { duration: info.duration || undefined, tracks: info.tracks });
    }
  };

  const filters = () => {
    const af: string[] = [];
    if (trimSil) af.push("silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05", "areverse", "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05", "areverse");
    if (vol) af.push(`volume=${vol}dB`);
    if (loud !== "off") af.push(`loudnorm=I=${loud}:TP=-1.5:LRA=11`);
    if (speed !== "1") af.push(atempo(Number(speed)));
    if (fadeIn !== "0") af.push(`afade=t=in:st=0:d=${fadeIn}`);
    // fade out without knowing the length: reverse, fade in, reverse back
    if (fadeOut !== "0") af.push("areverse", `afade=t=in:st=0:d=${fadeOut}`, "areverse");
    return af;
  };

  const outFile = (input: string) => {
    const base = input.replace(/\.[^.]+$/, "") || "audio";
    const ext = input.split(".").pop()?.toLowerCase();
    return ext === fmt ? `${base} (converted).${fmt}` : `${base}.${fmt}`;
  };

  const convertAll = async () => {
    setRunning(true);
    const s = parseTime(start);
    const e = parseTime(end);
    const af = filters();
    const meta = Object.entries({ title, artist, album }).filter(([, v]) => v.trim());
    const todo = items.filter((i) => i.status !== "done");
    for (const it of todo) {
      patch(it.id, { status: "working", p: 0, error: undefined });
      try {
        const extra = [
          ...(af.length ? ["-af", af.join(",")] : []),
          ...(rate !== "keep" ? ["-ar", rate] : fmt === "opus" || loud !== "off" ? ["-ar", "48000"] : []),
          ...(channels !== "keep" ? ["-ac", channels] : []),
          ...meta.flatMap(([k, v]) => ["-metadata", `${k}=${v.trim()}`]),
        ];
        const bytes = await runFFmpeg(
          [it.file],
          `out.${fmt}`,
          ([p]) => [...(s ? ["-ss", String(s)] : []), ...(e ? ["-to", String(e)] : []), "-i", p, "-vn", "-map", `0:a:${it.track}`, ...codecArgs(fmt, Number(kbps)), ...extra],
          (p) => patch(it.id, { p }),
        );
        const mime = FORMATS.find((f) => f.id === fmt)!.mime;
        patch(it.id, { status: "done", p: 1, out: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: mime }) });
      } catch (err) {
        patch(it.id, { status: "error", error: err instanceof Error ? err.message : "Couldn't convert this file." });
      }
    }
    setRunning(false);
  };

  const cancel = () => {
    stopFFmpeg();
    setItems((p) => p.map((i) => (i.status === "working" ? { ...i, status: "waiting", p: 0 } : i)));
    setRunning(false);
  };

  const saveZip = async () => {
    const done = items.filter((i) => i.out);
    const zip = await makeZip(done.map((i) => ({ name: outFile(i.file.name), blob: i.out! })));
    download(zip, `converted ${fmt.toUpperCase()} (${done.length} files).zip`);
  };

  // settings changed after converting: let the user convert again
  const resetDone = () => setItems((p) => p.map((i) => (i.status === "done" ? { ...i, status: "waiting", out: undefined, p: 0 } : i)));
  const setAnd = <T,>(fn: (v: T) => void) => (v: T) => (fn(v), resetDone());

  if (!items.length)
    return (
      <div className="panel p-3 sm:p-4">
        <DropZone
          onFiles={add}
          accept={ACCEPT}
          multiple
          title="Drop audio or video files"
          subtitle="Convert to MP3, WAV, M4A, FLAC, OGG or OPUS, or pull the sound out of a video. Trim, change volume, speed and loudness on the way."
          formats="Any common audio or video format · many files at once"
        />
      </div>
    );

  const doneCount = items.filter((i) => i.status === "done").length;

  return (
    <div className="panel overflow-hidden">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <p className="label">
              {items.length} file{items.length > 1 ? "s" : ""}
            </p>
            <div className="flex items-center gap-1">
              {doneCount > 1 && (
                <button type="button" className="btn btn-secondary h-9 px-3 text-[12.5px]" onClick={saveZip}>
                  <Archive className="h-3.5 w-3.5" /> Save all (ZIP)
                </button>
              )}
              <label className="btn btn-ghost h-9 cursor-pointer px-3 text-[12.5px]">
                <Plus className="h-3.5 w-3.5" /> Add files
                <input type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => (add([...(e.target.files ?? [])]), (e.target.value = ""))} />
              </label>
            </div>
          </div>
          <ul className="mt-3 space-y-2">
            {items.map((it) => (
              <li key={it.id} className="rounded-2xl border border-[color:var(--border)] bg-white p-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[color:var(--card-alt)]">{isVideoFile(it.file) ? <FileVideo className="h-4 w-4" /> : <FileAudio className="h-4 w-4" />}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold">{it.file.name}</p>
                    <p className="flex flex-wrap items-center gap-1.5 text-[12px] text-[color:var(--subtle)]">
                      {it.duration ? `${formatTime(it.duration)} · ` : ""}
                      {formatBytes(it.file.size)} <ArrowRight className="h-3 w-3" /> {fmt.toUpperCase()}
                      {it.out ? ` · ${formatBytes(it.out.size)}` : ""}
                    </p>
                  </div>
                  {it.tracks && it.tracks.length > 1 && (
                    <div className="hidden w-[190px] sm:block">
                      <Select size="sm" value={it.track} onChange={(v) => patch(it.id, { track: v, status: "waiting", out: undefined })} options={it.tracks.map((t) => ({ id: String(t.index), label: t.label }))} disabled={running} />
                    </div>
                  )}
                  {it.status === "done" && it.out ? (
                    <button type="button" className="btn btn-primary h-9 px-3.5 text-[13px]" onClick={() => download(it.out!, outFile(it.file.name))}>
                      <Download className="h-3.5 w-3.5" /> Save
                    </button>
                  ) : it.status === "working" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <button type="button" className="icon-btn" disabled={running} onClick={() => setItems((p) => p.filter((x) => x.id !== it.id))} aria-label="Remove">
                      <Trash2 className="h-4 w-4 text-[color:var(--subtle)]" />
                    </button>
                  )}
                </div>
                {it.tracks && it.tracks.length > 1 && (
                  <div className="mt-2 sm:hidden">
                    <Select size="sm" value={it.track} onChange={(v) => patch(it.id, { track: v, status: "waiting", out: undefined })} options={it.tracks.map((t) => ({ id: String(t.index), label: t.label }))} disabled={running} />
                  </div>
                )}
                {it.tracks && it.tracks.length === 0 && <p className="mt-2 flex items-center gap-1.5 text-[12px] text-amber-700"><Info className="h-3.5 w-3.5" /> No audio track found in this file.</p>}
                {it.status === "working" && (
                  <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[color:var(--card-alt)]">
                    <div className="h-full rounded-full bg-[color:var(--fg)] transition-[width]" style={{ width: `${Math.max(3, it.p * 100)}%` }} />
                  </div>
                )}
                {it.status === "error" && (
                  <p className="mt-2 flex items-center gap-1.5 text-[12px] text-red-700">
                    <Info className="h-3.5 w-3.5" /> {it.error}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
        <aside className="space-y-4 border-t border-[color:var(--border)] bg-[color:var(--bg-alt)] p-4 sm:p-5 lg:border-l lg:border-t-0">
          <Select label="Convert to" value={fmt} onChange={setAnd(setFmt)} options={FORMAT_OPTIONS} disabled={running} />
          <Select label="Quality" value={lossless ? "lossless" : kbps} onChange={(v) => v !== "lossless" && setAnd(setKbps)(v)} disabled={running || lossless} options={lossless ? [{ id: "lossless", label: "Lossless" }] : QUALITY_OPTIONS} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Sample rate" value={rate} onChange={setAnd(setRate)} disabled={running} options={[{ id: "keep", label: "Original" }, { id: "48000", label: "48 kHz", hint: "Video standard" }, ...RATE_OPTIONS.slice(1)]} />
            <Select label="Channels" value={channels} onChange={setAnd(setChannels)} disabled={running} options={CHANNEL_OPTIONS} />
          </div>

          <Collapsible title="Edit while converting" hint="Trim, volume, loudness, speed, fades">
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Start (m:ss)" value={start} onChange={setAnd(setStart)} placeholder="0:00" mono />
              <TextField label="End (m:ss)" value={end} onChange={setAnd(setEnd)} placeholder="end" mono />
            </div>
            <Slider label="Volume" value={vol} min={-20} max={20} step={0.5} onChange={setAnd(setVol)} format={(v) => `${v > 0 ? "+" : ""}${v} dB`} />
            <div className="grid grid-cols-2 gap-3">
              <Select label="Loudness" value={loud} onChange={setAnd(setLoud)} options={LOUD_OPTIONS} />
              <Select label="Speed" value={speed} onChange={setAnd(setSpeed)} options={SPEED_OPTIONS} />
              <Select label="Fade in" value={fadeIn} onChange={setAnd(setFadeIn)} options={FADE_OPTIONS} />
              <Select label="Fade out" value={fadeOut} onChange={setAnd(setFadeOut)} options={FADE_OPTIONS} />
            </div>
            <div className="-mx-3">
              <ToggleRow label="Trim silence" hint="Removes quiet parts at the start and end" on={trimSil} onChange={setAnd(setTrimSil)} />
            </div>
          </Collapsible>

          <Collapsible title="Tags" hint="Title, artist, album">
            <TextField label="Title" value={title} onChange={setAnd(setTitle)} />
            <TextField label="Artist" value={artist} onChange={setAnd(setArtist)} />
            <TextField label="Album" value={album} onChange={setAnd(setAlbum)} />
          </Collapsible>

          {running ? (
            <button type="button" className="btn btn-secondary h-12 w-full text-[14px]" onClick={cancel}>
              <X className="h-4 w-4" /> Cancel
            </button>
          ) : (
            <button type="button" className="btn btn-primary h-12 w-full text-[15px]" onClick={convertAll} disabled={!items.some((i) => i.status !== "done")}>
              {items.every((i) => i.status === "done") ? <Check className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
              {items.every((i) => i.status === "done") ? "All converted" : `Convert ${items.filter((i) => i.status !== "done").length} file${items.filter((i) => i.status !== "done").length > 1 ? "s" : ""}`}
            </button>
          )}
          <p className="text-[11.5px] leading-snug text-[color:var(--subtle)]">The first conversion loads the media engine once (about 30 MB). After that it starts instantly.</p>
        </aside>
      </div>
    </div>
  );
}
