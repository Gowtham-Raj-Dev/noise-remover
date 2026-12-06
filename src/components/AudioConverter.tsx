"use client";

import { useState } from "react";
import { ArrowRight, Check, Download, FileAudio, FileVideo, Loader2, Plus, Trash2, X, Info } from "lucide-react";
import { DropZone } from "./DropZone";
import { Select } from "./ui";
import { runFFmpeg, codecArgs, FORMATS, stopFFmpeg, type OutFormat } from "@/lib/audio/ffmpeg";
import { isVideoFile } from "@/lib/audio/decode";
import { formatBytes, outName, download } from "@/lib/format";

type Item = { id: number; file: File; status: "waiting" | "working" | "done" | "error"; p: number; out?: Blob; error?: string };

const ACCEPT = "audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,.wma,.aiff,.aif,.amr,.webm,.mp4,.mov,.mkv,.avi";
let nextId = 1;

export function AudioConverter() {
  const [items, setItems] = useState<Item[]>([]);
  const [fmt, setFmt] = useState<OutFormat>("mp3");
  const [kbps, setKbps] = useState("192");
  const [rate, setRate] = useState("keep");
  const [channels, setChannels] = useState("keep");
  const [running, setRunning] = useState(false);
  const lossless = !!FORMATS.find((f) => f.id === fmt)?.lossless;

  const add = (files: File[]) => setItems((p) => [...p, ...files.map((file) => ({ id: nextId++, file, status: "waiting" as const, p: 0 }))]);
  const patch = (id: number, v: Partial<Item>) => setItems((p) => p.map((it) => (it.id === id ? { ...it, ...v } : it)));

  const convertAll = async () => {
    setRunning(true);
    const todo = items.filter((i) => i.status !== "done");
    for (const it of todo) {
      patch(it.id, { status: "working", p: 0, error: undefined });
      try {
        const extra = [
          ...(rate !== "keep" ? ["-ar", rate] : fmt === "opus" ? ["-ar", "48000"] : []),
          ...(channels !== "keep" ? ["-ac", channels] : []),
        ];
        const bytes = await runFFmpeg([it.file], `out.${fmt}`, ([p]) => ["-i", p, "-vn", "-map", "0:a:0", ...codecArgs(fmt, Number(kbps)), ...extra], (p) => patch(it.id, { p }));
        const mime = FORMATS.find((f) => f.id === fmt)!.mime;
        patch(it.id, { status: "done", p: 1, out: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: mime }) });
      } catch (e) {
        patch(it.id, { status: "error", error: e instanceof Error ? e.message : "Couldn't convert this file." });
      }
    }
    setRunning(false);
  };

  const cancel = () => {
    stopFFmpeg();
    setItems((p) => p.map((i) => (i.status === "working" ? { ...i, status: "waiting", p: 0 } : i)));
    setRunning(false);
  };

  if (!items.length)
    return (
      <div className="panel p-3 sm:p-4">
        <DropZone
          onFiles={add}
          accept={ACCEPT}
          multiple
          title="Drop audio or video files"
          subtitle="Convert to MP3, WAV, M4A, FLAC, OGG or OPUS, or pull the sound out of a video. Batch friendly, nothing uploaded."
          formats="Any common audio or video format · several files at once"
        />
      </div>
    );

  return (
    <div className="panel overflow-hidden">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <p className="label">{items.length} file{items.length > 1 ? "s" : ""}</p>
            <label className="btn btn-ghost h-8 cursor-pointer px-3 text-[12.5px]">
              <Plus className="h-3.5 w-3.5" /> Add files
              <input type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => (add([...(e.target.files ?? [])]), (e.target.value = ""))} />
            </label>
          </div>
          <ul className="mt-3 space-y-2">
            {items.map((it) => (
              <li key={it.id} className="rounded-2xl border border-[color:var(--border)] p-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[color:var(--card-alt)]">
                    {isVideoFile(it.file) ? <FileVideo className="h-4 w-4" /> : <FileAudio className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold">{it.file.name}</p>
                    <p className="flex items-center gap-1.5 text-[12px] text-[color:var(--subtle)]">
                      {formatBytes(it.file.size)} <ArrowRight className="h-3 w-3" /> {fmt.toUpperCase()}
                      {it.out ? ` · ${formatBytes(it.out.size)}` : ""}
                    </p>
                  </div>
                  {it.status === "done" && it.out ? (
                    <button type="button" className="btn btn-primary h-9 px-3.5 text-[13px]" onClick={() => download(it.out!, outName(it.file.name, "converted", fmt))}>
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
          <Select label="Convert to" value={fmt} onChange={setFmt} options={FORMATS.map((f) => ({ id: f.id, label: f.label }))} disabled={running} />
          <Select
            label="Quality"
            value={lossless ? "lossless" : kbps}
            onChange={(v) => v !== "lossless" && setKbps(v)}
            disabled={running || lossless}
            options={lossless ? [{ id: "lossless", label: "Lossless" }] : ["320", "256", "192", "160", "128", "96", "64"].map((k) => ({ id: k, label: `${k} kbps` }))}
          />
          <Select
            label="Sample rate"
            value={rate}
            onChange={setRate}
            disabled={running}
            options={[
              { id: "keep", label: "Keep original" },
              { id: "48000", label: "48 kHz (video)" },
              { id: "44100", label: "44.1 kHz (music)" },
              { id: "22050", label: "22 kHz (small)" },
              { id: "16000", label: "16 kHz (speech)" },
            ]}
          />
          <Select
            label="Channels"
            value={channels}
            onChange={setChannels}
            disabled={running}
            options={[
              { id: "keep", label: "Keep original" },
              { id: "2", label: "Stereo" },
              { id: "1", label: "Mono" },
            ]}
          />
          {running ? (
            <button type="button" className="btn btn-secondary h-12 w-full text-[14px]" onClick={cancel}>
              <X className="h-4 w-4" /> Cancel
            </button>
          ) : (
            <button type="button" className="btn btn-primary h-12 w-full text-[15px]" onClick={convertAll} disabled={!items.some((i) => i.status !== "done")}>
              {items.every((i) => i.status === "done") ? <Check className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
              {items.every((i) => i.status === "done") ? "All converted" : `Convert ${items.filter((i) => i.status !== "done").length} file${items.length > 1 ? "s" : ""}`}
            </button>
          )}
          <p className="text-[11.5px] leading-snug text-[color:var(--subtle)]">The first conversion loads the media engine once (about 30 MB). After that it starts instantly.</p>
        </aside>
      </div>
    </div>
  );
}
