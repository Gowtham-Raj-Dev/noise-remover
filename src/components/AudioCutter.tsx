"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, FileAudio, Loader2, Pause, Play, RotateCcw, Scissors, Info, X } from "lucide-react";
import { DropZone } from "./DropZone";
import { Waveform } from "./Waveform";
import { Segmented, Select, ProgressBar } from "./ui";
import { decodeFile } from "@/lib/audio/decode";
import { computePeaks } from "@/lib/audio/peaks";
import { usePlayer } from "@/lib/audio/usePlayer";
import { encodeWav } from "@/lib/audio/wav";
import { encodeAudio, FORMATS, type OutFormat } from "@/lib/audio/ffmpeg";
import { duration as durOf, type Audio } from "@/lib/audio/types";
import { formatBytes, formatTime, outName, download } from "@/lib/format";

const ACCEPT = "audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.opus,.flac,.webm,.mp4,.mov,.mkv";

/** Keep [s, e) or remove it, with short fades so the cut never clicks. */
function cut(a: Audio, s: number, e: number, mode: "keep" | "delete", fadeIn: number, fadeOut: number): Audio {
  const r = a.sampleRate;
  const S = Math.round(s * r);
  const E = Math.round(e * r);
  const channels = a.channels.map((ch) => {
    let out: Float32Array;
    if (mode === "keep") out = ch.slice(S, E);
    else {
      out = new Float32Array(ch.length - (E - S));
      out.set(ch.subarray(0, S));
      out.set(ch.subarray(E), S);
      // tiny crossfade at the join
      const x = Math.min(Math.round(r * 0.01), S, ch.length - E);
      for (let i = 0; i < x; i++) {
        const k = i / x;
        out[S - x + i] = ch[S - x + i] * (1 - k) + ch[E - x + i] * k;
      }
    }
    const fi = Math.min(out.length, Math.round(fadeIn * r));
    const fo = Math.min(out.length, Math.round(fadeOut * r));
    for (let i = 0; i < fi; i++) out[i] *= i / fi;
    for (let i = 0; i < fo; i++) out[out.length - 1 - i] *= i / fo;
    // de-click edges
    const d = Math.min(64, out.length);
    for (let i = 0; i < d; i++) {
      out[i] *= i / d;
      out[out.length - 1 - i] *= i / d;
    }
    return out;
  });
  return { channels, sampleRate: r };
}

export function AudioCutter() {
  const [file, setFile] = useState<File | null>(null);
  const [audio, setAudio] = useState<Audio | null>(null);
  const [peaks, setPeaks] = useState<Float32Array | null>(null);
  const [sel, setSel] = useState<[number, number]>([0.1, 0.9]);
  const [mode, setMode] = useState<"keep" | "delete">("keep");
  const [fadeIn, setFadeIn] = useState("0");
  const [fadeOut, setFadeOut] = useState("0");
  const [fmt, setFmt] = useState<OutFormat>("mp3");
  const [loading, setLoading] = useState("");
  const [busy, setBusy] = useState<null | { p: number | null }>(null);
  const [error, setError] = useState("");
  const player = usePlayer();
  const dur = audio ? durOf(audio) : 0;

  useEffect(() => {
    player.setRange(mode === "keep" && audio ? [sel[0] * dur, sel[1] * dur] : null);
  }, [sel, mode, dur, audio, player]);

  const open = useCallback(
    async (files: File[]) => {
      const f = files[0];
      if (!f) return;
      setError("");
      setFile(f);
      setLoading("Reading your file…");
      player.reset();
      try {
        const a = await decodeFile(f, setLoading);
        setAudio(a);
        setPeaks(computePeaks(a));
        player.load("a", a);
        setSel([0.1, 0.9]);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't read this file.");
        setFile(null);
      } finally {
        setLoading("");
      }
    },
    [player],
  );

  const setTime = (which: 0 | 1, text: string) => {
    const parts = text.split(":").map(Number);
    if (parts.some((n) => isNaN(n))) return;
    const t = parts.reduce((acc, n) => acc * 60 + n, 0);
    const f = Math.max(0, Math.min(1, t / dur));
    setSel((p) => (which === 0 ? [Math.min(f, p[1] - 0.001), p[1]] : [p[0], Math.max(f, p[0] + 0.001)]));
  };

  const save = async () => {
    if (!audio || !file) return;
    try {
      setBusy({ p: null });
      const out = cut(audio, sel[0] * dur, sel[1] * dur, mode, Number(fadeIn), Number(fadeOut));
      const wav = encodeWav(out);
      const blob = fmt === "wav" ? wav : await encodeAudio(wav, fmt, 192, (p) => setBusy({ p }));
      download(blob, outName(file.name, "cut", fmt));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save the file.");
    } finally {
      setBusy(null);
    }
  };

  if (!audio)
    return (
      <div className="panel p-3 sm:p-4">
        {loading ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center gap-5 rounded-[22px] bg-[color:var(--bg-alt)] px-6 sm:min-h-[340px]">
            <Loader2 className="h-8 w-8 animate-spin" />
            <div className="w-full max-w-sm">
              <ProgressBar value={null} label={loading} sub={file?.name} />
            </div>
          </div>
        ) : (
          <DropZone onFiles={open} accept={ACCEPT} title="Drop an audio file to cut" subtitle="Trim the start and end, cut out a part, add fades, and save as MP3, WAV, M4A or more." formats="MP3, WAV, M4A, OGG, FLAC, or the sound of any video" />
        )}
        {error && (
          <p className="m-3 flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-[13px] text-red-800">
            <Info className="h-4 w-4" /> {error}
          </p>
        )}
      </div>
    );

  const len = mode === "keep" ? (sel[1] - sel[0]) * dur : dur - (sel[1] - sel[0]) * dur;

  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--border)] px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[color:var(--card-alt)]">
            <FileAudio className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold">{file?.name}</p>
            <p className="text-[12px] text-[color:var(--subtle)]">
              {formatTime(dur)} · {file ? formatBytes(file.size) : ""}
            </p>
          </div>
        </div>
        <button type="button" className="btn btn-ghost h-9 px-3 text-[13px]" onClick={() => (player.reset(), setAudio(null), setFile(null))}>
          <RotateCcw className="h-3.5 w-3.5" /> New file
        </button>
      </div>
      <div className="p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (!player.playing && mode === "keep" && (player.time < sel[0] * dur || player.time >= sel[1] * dur)) player.seek(sel[0] * dur);
                player.toggle();
              }}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[color:var(--fg)] text-white shadow-[var(--shadow-md)]"
              aria-label={player.playing ? "Pause" : "Play"}
            >
              {player.playing ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="ml-0.5 h-4 w-4" fill="currentColor" />}
            </button>
            <span className="font-mono text-[13px] tabular-nums text-[color:var(--muted)]">{formatTime(player.time, true)}</span>
          </div>
          <div className="w-[260px]">
            <Segmented
              size="sm"
              value={mode}
              onChange={setMode}
              options={[
                { id: "keep", label: "Keep selection" },
                { id: "delete", label: "Cut it out" },
              ]}
            />
          </div>
        </div>
        <div className="mt-5 rounded-2xl border border-[color:var(--border)] bg-[color:var(--bg-alt)] px-3 py-4 sm:px-4">
          <Waveform peaks={peaks} progress={dur ? player.time / dur : 0} onSeek={(f) => player.seek(f * dur)} selection={sel} onSelection={setSel} selectionMode={mode} height={160} />
        </div>
        <p className="mt-2 text-[11.5px] text-[color:var(--subtle)]">Drag the black handles to set the start and end. Click anywhere else to listen from there.</p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_1fr_auto] lg:items-end">
          <TimeField label="Start" value={formatTime(sel[0] * dur, true)} onCommit={(t) => setTime(0, t)} />
          <TimeField label="End" value={formatTime(sel[1] * dur, true)} onCommit={(t) => setTime(1, t)} />
          <Select label="Fade in" value={fadeIn} onChange={setFadeIn} options={["0", "0.5", "1", "2", "3", "5"].map((v) => ({ id: v, label: v === "0" ? "None" : `${v} s` }))} />
          <Select label="Fade out" value={fadeOut} onChange={setFadeOut} options={["0", "0.5", "1", "2", "3", "5"].map((v) => ({ id: v, label: v === "0" ? "None" : `${v} s` }))} />
          <Select label="Format" value={fmt} onChange={setFmt} options={FORMATS.map((f) => ({ id: f.id, label: f.label }))} />
          <button type="button" className="btn btn-primary h-10 px-5 text-[14px]" onClick={save} disabled={!!busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scissors className="h-4 w-4" />} Save {formatTime(len)}
          </button>
        </div>
        {busy && (
          <div className="mt-4">
            <ProgressBar value={busy.p} label={`Encoding ${fmt.toUpperCase()}…`} sub={busy.p == null ? "Loading the media engine (one time)…" : undefined} />
          </div>
        )}
        {error && (
          <p className="mt-4 flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-[13px] text-red-800">
            <Info className="h-4 w-4" /> {error}
            <button type="button" className="ml-auto" onClick={() => setError("")} aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
          </p>
        )}
      </div>
    </div>
  );
}

function TimeField({ label, value, onCommit }: { label: string; value: string; onCommit: (v: string) => void }) {
  const [text, setText] = useState(value);
  const [focus, setFocus] = useState(false);
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input
        value={focus ? text : value}
        onFocus={() => (setText(value), setFocus(true))}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => (setFocus(false), onCommit(text))}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className="mt-1.5 h-10 w-full rounded-xl border border-[color:var(--border)] bg-[color:var(--card)] px-3 font-mono text-[13.5px] shadow-[var(--shadow-sm)] outline-none focus:border-[color:var(--fg)]"
        inputMode="decimal"
      />
    </label>
  );
}
