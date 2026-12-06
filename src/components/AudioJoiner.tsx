"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Combine, Download, FileAudio, FileVideo, GripVertical, Info, Loader2, Pause, Play, Plus, Trash2, X, Check } from "lucide-react";
import { DropZone } from "./DropZone";
import { Waveform } from "./Waveform";
import { Segmented, Select, ProgressBar, Slider, Collapsible, TextField, ToggleRow, Notice } from "./ui";
import { decodeFile, isVideoFile } from "@/lib/audio/decode";
import type { OutFormat } from "@/lib/audio/ffmpeg";
import { computePeaks } from "@/lib/audio/peaks";
import { usePlayer } from "@/lib/audio/usePlayer";
import { concat, fades, gain, normalize, trimSilenceEdges, isSilent, durationOf, type Normalize } from "@/lib/audio/edit";
import { exportAudio, FORMAT_OPTIONS, QUALITY_OPTIONS, RATE_OPTIONS, CHANNEL_OPTIONS, isLossless, type SampleRate, type Channels } from "@/lib/audio/export";
import type { Audio } from "@/lib/audio/types";
import { formatBytes, formatTime, download } from "@/lib/format";

type Clip = { id: number; file: File; status: "loading" | "ready" | "error"; audio?: Audio; peaks?: Float32Array; error?: string; vol: string };

const ACCEPT = "audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,.wma,.aiff,.aif,.amr,.webm,.mp4,.mov,.mkv,.avi";
const VOL_OPTIONS = ["-12", "-9", "-6", "-3", "0", "3", "6", "9", "12"].map((v) => ({ id: v, label: v === "0" ? "0 dB" : `${Number(v) > 0 ? "+" : ""}${v} dB` }));
const SECONDS = ["0.25", "0.5", "1", "2", "3", "5"].map((v) => ({ id: v, label: `${v} s` }));
const FADE_OPTIONS = ["0", "0.5", "1", "2", "3", "5"].map((v) => ({ id: v, label: v === "0" ? "None" : `${v} s` }));
const NORMALIZE_OPTIONS: { id: Normalize; label: string; hint?: string }[] = [
  { id: "off", label: "Off" },
  { id: "peak", label: "Peak to −1 dB" },
  { id: "-14", label: "−14 LUFS", hint: "YouTube, Instagram, Spotify" },
  { id: "-16", label: "−16 LUFS", hint: "Podcasts" },
  { id: "-19", label: "−19 LUFS", hint: "Calm voice-over" },
];
let nextId = 1;

function MiniWave({ peaks }: { peaks?: Float32Array }) {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = c.current;
    if (!cv || !peaks) return;
    const W = 120;
    const H = 32;
    const dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr;
    cv.height = H * dpr;
    const g = cv.getContext("2d")!;
    g.scale(dpr, dpr);
    let max = 0;
    for (const p of peaks) if (p > max) max = p;
    const sc = (H / 2 - 1) / Math.min(1, Math.max(max, 0.002));
    g.fillStyle = "#a3a3a3";
    for (let x = 0; x < W; x += 2) {
      const v = Math.max(0.5, peaks[Math.floor((x / W) * peaks.length)] * sc);
      g.fillRect(x, H / 2 - v, 1.3, v * 2);
    }
  }, [peaks]);
  return <canvas ref={c} className="hidden h-8 w-[120px] shrink-0 sm:block" aria-hidden="true" />;
}

export function AudioJoiner() {
  const [clips, setClips] = useState<Clip[]>([]);
  const [transition, setTransition] = useState<"none" | "gap" | "crossfade">("crossfade");
  const [secs, setSecs] = useState("1");
  const [evenOut, setEvenOut] = useState(true);
  const [trimSil, setTrimSil] = useState(false);
  const [fadeIn, setFadeIn] = useState("0");
  const [fadeOut, setFadeOut] = useState("0");
  const [vol, setVol] = useState(0);
  const [norm, setNorm] = useState<Normalize>("off");
  const [fmt, setFmt] = useState<OutFormat>("mp3");
  const [kbps, setKbps] = useState("192");
  const [rate, setRate] = useState<SampleRate>("keep");
  const [channels, setChannels] = useState<Channels>("keep");
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [name, setName] = useState("merged audio");
  const [busy, setBusy] = useState<null | { label: string; p: number | null }>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const dragFrom = useRef<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const player = usePlayer();

  const patch = (id: number, v: Partial<Clip>) => setClips((p) => p.map((c) => (c.id === id ? { ...c, ...v } : c)));

  const add = async (files: File[]) => {
    const fresh = files.map((file) => ({ id: nextId++, file, status: "loading" as const, vol: "0" }));
    setClips((p) => [...p, ...fresh]);
    for (const c of fresh) {
      try {
        const a = await decodeFile(c.file);
        patch(c.id, { status: "ready", audio: a, peaks: computePeaks(a, 240) });
      } catch (e) {
        patch(c.id, { status: "error", error: e instanceof Error ? e.message : "Couldn't read this file." });
      }
    }
  };

  const move = (from: number, to: number) =>
    setClips((p) => {
      if (to < 0 || to >= p.length || from === to) return p;
      const next = p.slice();
      const [c] = next.splice(from, 1);
      next.splice(to, 0, c);
      return next;
    });

  const ready = clips.filter((c) => c.status === "ready" && c.audio);
  const loadingAny = clips.some((c) => c.status === "loading");

  // the joined preview, rebuilt when clips or join settings change
  const merged = useMemo(() => {
    if (!ready.length || loadingAny) return null;
    const list = ready.map((c) => {
      let a = c.audio!;
      if (trimSil) a = trimSilenceEdges(a);
      if (evenOut && !isSilent(a)) a = normalize(a, "-19");
      return gain(a, Number(c.vol));
    });
    const lens = list.map(durationOf);
    const g = transition === "gap" ? Number(secs) : 0;
    const x = transition === "crossfade" ? Number(secs) : 0;
    const audio = concat(list, { gap: g, crossfade: x });
    // where each clip starts in the joined audio
    const starts: number[] = [];
    let t = 0;
    lens.forEach((l, i) => {
      if (i > 0) t += x ? -Math.min(x, lens[i - 1] / 2, l / 2) : g;
      starts.push(t);
      t += l;
    });
    return { audio, starts, total: durationOf(audio) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clips, transition, secs, evenOut, trimSil, loadingAny]);

  const peaks = useMemo(() => (merged ? computePeaks(merged.audio, 2000) : null), [merged]);
  const markers = useMemo(() => (merged ? merged.starts.slice(1).map((s) => s / merged.total) : []), [merged]);

  useEffect(() => {
    player.reset();
    if (merged) player.load("a", merged.audio);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merged]);

  const fx = (a: Audio) => fades(normalize(gain(a, vol), norm), Number(fadeIn), Number(fadeOut));

  const save = async () => {
    if (!merged) return;
    setError("");
    setSaved("");
    try {
      setBusy({ label: "Preparing…", p: null });
      await new Promise((r) => setTimeout(r, 20));
      const blob = await exportAudio(fx(merged.audio), { fmt, kbps: Number(kbps), rate, channels, meta: { title, artist } }, (p) => setBusy({ label: `Encoding ${fmt.toUpperCase()}…`, p }));
      download(blob, `${(name.trim() || "merged audio").replace(/[\\/:*?"<>|]+/g, "")}.${fmt}`);
      setSaved(`Saved ${ready.length} files joined into one (${formatTime(merged.total)}, ${formatBytes(blob.size)}).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save the file.");
    } finally {
      setBusy(null);
    }
  };

  if (!clips.length)
    return (
      <div className="panel p-3 sm:p-4">
        <DropZone
          onFiles={add}
          accept={ACCEPT}
          multiple
          title="Drop the audio files to join"
          subtitle="Add two or more songs, voice notes or recordings, put them in order, choose a crossfade or a gap, and save one file."
          formats="MP3, WAV, M4A, OGG, OPUS, FLAC or video files · as many as you like"
        />
      </div>
    );

  const lossless = isLossless(fmt);

  return (
    <div className="panel overflow-hidden">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <p className="label">
              {clips.length} file{clips.length > 1 ? "s" : ""} · drag to reorder
            </p>
            <div className="flex items-center gap-1">
              <label className="btn btn-secondary h-9 cursor-pointer px-3 text-[12.5px]">
                <Plus className="h-3.5 w-3.5" /> Add files
                <input type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => (add([...(e.target.files ?? [])]), (e.target.value = ""))} />
              </label>
              <button type="button" className="btn btn-ghost h-9 px-3 text-[12.5px]" onClick={() => (player.reset(), setClips([]))}>
                <X className="h-3.5 w-3.5" /> Clear
              </button>
            </div>
          </div>

          <ol className="mt-3 space-y-2">
            {clips.map((c, i) => (
              <li
                key={c.id}
                draggable
                onDragStart={(e) => ((dragFrom.current = i), (e.dataTransfer.effectAllowed = "move"))}
                onDragOver={(e) => (e.preventDefault(), setDragOver(i))}
                onDragLeave={() => setDragOver((d) => (d === i ? null : d))}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragFrom.current != null) move(dragFrom.current, i);
                  dragFrom.current = null;
                  setDragOver(null);
                }}
                onDragEnd={() => setDragOver(null)}
                className={`flex flex-wrap items-center gap-x-2.5 gap-y-2 rounded-2xl border bg-white p-2.5 transition-all sm:flex-nowrap sm:gap-3 ${dragOver === i ? "border-[color:var(--fg)] shadow-[var(--shadow-md)]" : "border-[color:var(--border)]"}`}
              >
                <div className="flex min-w-0 basis-full items-center gap-2.5 sm:flex-1 sm:basis-0 sm:gap-3">
                <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-[color:var(--subtle)]" aria-hidden="true" />
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[color:var(--fg)] font-mono text-[11.5px] font-bold text-white">{i + 1}</span>
                <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[color:var(--card-alt)] sm:flex">{isVideoFile(c.file) ? <FileVideo className="h-4 w-4" /> : <FileAudio className="h-4 w-4" />}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold">{c.file.name}</p>
                  <p className="text-[11.5px] text-[color:var(--subtle)]">
                    {c.status === "loading" ? "Reading…" : c.status === "error" ? <span className="text-red-700">{c.error}</span> : `${formatTime(durationOf(c.audio!), true)} · ${formatBytes(c.file.size)}${isSilent(c.audio!) ? " · silent" : ""}`}
                  </p>
                </div>
                {c.status === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : <MiniWave peaks={c.peaks} />}
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-2.5 sm:gap-3">
                <div className="w-[92px] shrink-0">
                  <Select size="sm" value={c.vol} onChange={(v) => patch(c.id, { vol: v })} options={VOL_OPTIONS} disabled={c.status !== "ready"} />
                </div>
                <div className="flex shrink-0 flex-col">
                  <button type="button" className="rounded p-0.5 hover:bg-[color:var(--card-alt)] disabled:opacity-30" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Move up">
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" className="rounded p-0.5 hover:bg-[color:var(--card-alt)] disabled:opacity-30" onClick={() => move(i, i + 1)} disabled={i === clips.length - 1} aria-label="Move down">
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button type="button" className="icon-btn !h-8 !w-8" onClick={() => merged && c.status === "ready" && player.playFrom(merged.starts[ready.indexOf(c)])} disabled={!merged || c.status !== "ready"} aria-label={`Play from file ${i + 1}`}>
                  <Play className="h-3.5 w-3.5" />
                </button>
                <button type="button" className="icon-btn !h-8 !w-8" onClick={() => setClips((p) => p.filter((x) => x.id !== c.id))} aria-label="Remove">
                  <Trash2 className="h-3.5 w-3.5 text-[color:var(--subtle)]" />
                </button>
                </div>
              </li>
            ))}
          </ol>

          {/* preview */}
          <div className="mt-5 rounded-2xl border border-[color:var(--border)] bg-[color:var(--bg-alt)] p-3 sm:p-4">
            <div className="mb-2 flex items-center gap-2.5">
              <button type="button" onClick={player.toggle} disabled={!merged} className="flex h-10 w-10 items-center justify-center rounded-full bg-[color:var(--fg)] text-white shadow-[var(--shadow-md)] disabled:opacity-40" aria-label={player.playing ? "Pause" : "Play"}>
                {player.playing ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="ml-0.5 h-4 w-4" fill="currentColor" />}
              </button>
              <span className="whitespace-nowrap font-mono text-[13px] text-[color:var(--muted)]">
                {formatTime(player.time, true)} <span className="text-[color:var(--subtle)]">/ {formatTime(merged?.total ?? 0, true)}</span>
              </span>
              <span className="ml-auto hidden text-[11.5px] text-[color:var(--subtle)] sm:inline">{loadingAny ? "Reading files…" : "Preview of the joined file"}</span>
            </div>
            <Waveform peaks={peaks} markers={markers} duration={merged?.total} progress={merged ? player.time / merged.total : 0} onSeek={(f) => merged && player.seek(f * merged.total)} height={130} />
          </div>
          {ready.length === 1 && !loadingAny && (
            <div className="mt-3">
              <Notice>Add at least one more file to join.</Notice>
            </div>
          )}

          {busy && (
            <div className="mt-4">
              <ProgressBar value={busy.p} label={busy.label} sub={busy.p == null ? "Loading the media engine (one time)…" : undefined} />
            </div>
          )}
          {saved && !busy && (
            <p className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">
              <Check className="h-4 w-4" /> {saved}
            </p>
          )}
          {error && (
            <p className="mt-4 flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-[13px] text-red-800">
              <Info className="h-4 w-4" /> {error}
            </p>
          )}
        </div>

        <aside className="space-y-4 border-t border-[color:var(--border)] bg-[color:var(--bg-alt)] p-4 sm:p-5 lg:border-l lg:border-t-0">
          <div>
            <p className="label">Between files</p>
            <div className="mt-1.5">
              <Segmented
                size="sm"
                value={transition}
                onChange={setTransition}
                options={[
                  { id: "none", label: "Straight" },
                  { id: "gap", label: "Gap" },
                  { id: "crossfade", label: "Crossfade" },
                ]}
              />
            </div>
            {transition !== "none" && (
              <div className="mt-2.5">
                <Select label={transition === "gap" ? "Silence length" : "Crossfade length"} value={secs} onChange={setSecs} options={SECONDS} />
              </div>
            )}
          </div>
          <div className="-mx-3">
            <ToggleRow label="Even out volume" hint="Brings every file to the same loudness first" on={evenOut} onChange={setEvenOut} />
            <ToggleRow label="Trim silence" hint="Cuts quiet bits at the start and end of each file" on={trimSil} onChange={setTrimSil} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Fade in" value={fadeIn} onChange={setFadeIn} options={FADE_OPTIONS} />
            <Select label="Fade out" value={fadeOut} onChange={setFadeOut} options={FADE_OPTIONS} />
          </div>
          <Slider label="Master volume" value={vol} min={-20} max={20} step={0.5} onChange={setVol} format={(v) => `${v > 0 ? "+" : ""}${v} dB`} />
          <Select label="Normalize" value={norm} onChange={setNorm} options={NORMALIZE_OPTIONS} />

          <Collapsible title="Output format" hint={`${fmt.toUpperCase()}${lossless ? "" : ` · ${kbps} kbps`}`} defaultOpen>
            <TextField label="File name" value={name} onChange={setName} />
            <Select label="Format" value={fmt} onChange={setFmt} options={FORMAT_OPTIONS} />
            <Select label="Quality" value={lossless ? "lossless" : kbps} onChange={(v) => v !== "lossless" && setKbps(v)} disabled={lossless} options={lossless ? [{ id: "lossless", label: "Lossless" }] : QUALITY_OPTIONS} />
            <div className="grid grid-cols-2 gap-3">
              <Select label="Sample rate" value={rate} onChange={setRate} options={RATE_OPTIONS} />
              <Select label="Channels" value={channels} onChange={setChannels} options={CHANNEL_OPTIONS} />
            </div>
          </Collapsible>
          <Collapsible title="Tags" hint="Title and artist">
            <TextField label="Title" value={title} onChange={setTitle} />
            <TextField label="Artist" value={artist} onChange={setArtist} />
          </Collapsible>

          <button type="button" className="btn btn-primary h-12 w-full text-[15px]" onClick={save} disabled={!merged || ready.length < 2 || !!busy || loadingAny}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Combine className="h-4 w-4" />} Join {ready.length} files {merged ? `(${formatTime(merged.total)})` : ""}
          </button>
          <p className="flex items-start gap-1.5 text-[11.5px] leading-snug text-[color:var(--subtle)]">
            <Download className="mt-px h-3.5 w-3.5 shrink-0" /> Files are joined on your device. Nothing is uploaded.
          </p>
        </aside>
      </div>
    </div>
  );
}
