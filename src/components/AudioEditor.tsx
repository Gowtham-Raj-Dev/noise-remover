"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  FileAudio,
  FileVideo,
  Loader2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Scissors,
  Info,
  X,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Undo2,
  SplitSquareHorizontal,
  Combine,
  Archive,
  Trash2,
  Crosshair,
  Keyboard,
  Check,
} from "lucide-react";
import { DropZone } from "./DropZone";
import { Waveform, Overview } from "./Waveform";
import { Segmented, Select, ProgressBar, Slider, Collapsible, TextField, ToggleRow, Notice } from "./ui";
import { decodeFile, isVideoFile } from "@/lib/audio/decode";
import { probeMedia, type AudioTrack, type OutFormat } from "@/lib/audio/ffmpeg";
import { computePeaks, computePeaksRange } from "@/lib/audio/peaks";
import { usePlayer } from "@/lib/audio/usePlayer";
import { slice, removeRange, concat, fades, gain, normalize, reverse, trimSilenceEdges, splitPointsAtSilence, isSilent, peakOf, dbOf, durationOf, type Normalize } from "@/lib/audio/edit";
import { exportAudio, FORMAT_OPTIONS, QUALITY_OPTIONS, RATE_OPTIONS, CHANNEL_OPTIONS, isLossless, type SampleRate, type Channels } from "@/lib/audio/export";
import { makeZip } from "@/lib/zip";
import type { Audio } from "@/lib/audio/types";
import { formatBytes, formatTime, outName, download } from "@/lib/format";

export type EditorMode = "trim" | "cut" | "split";

const ACCEPT = "audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,.wma,.aiff,.aif,.amr,.webm,.mp4,.mov,.mkv,.avi";
const FADE_OPTIONS = ["0", "0.1", "0.5", "1", "2", "3", "5", "10"].map((v) => ({ id: v, label: v === "0" ? "None" : `${v} s` }));
const SPEED_OPTIONS = ["0.5", "0.75", "0.9", "1", "1.1", "1.25", "1.5", "2"].map((v) => ({ id: v, label: v === "1" ? "Normal (1×)" : `${v}×`, hint: v === "1" ? undefined : "Pitch stays the same" }));
const NORMALIZE_OPTIONS: { id: Normalize; label: string; hint?: string }[] = [
  { id: "off", label: "Off" },
  { id: "peak", label: "Peak to −1 dB", hint: "As loud as possible without clipping" },
  { id: "-14", label: "−14 LUFS", hint: "YouTube, Instagram, Spotify" },
  { id: "-16", label: "−16 LUFS", hint: "Podcasts, Apple" },
  { id: "-19", label: "−19 LUFS", hint: "Calm voice-over" },
  { id: "-23", label: "−23 LUFS", hint: "Broadcast TV" },
];
const XFADE_OPTIONS = ["0", "0.05", "0.25", "0.5", "1", "2"].map((v) => ({ id: v, label: v === "0" ? "Straight join" : `${v} s crossfade`, hint: v === "0.05" ? "Click-free, sounds seamless" : undefined }));

type Snapshot = { markers: number[]; excluded: boolean[] };

function parseTime(text: string): number | null {
  const parts = text.trim().split(":").map((p) => Number(p.replace(",", ".")));
  if (!parts.length || parts.some((n) => isNaN(n) || n < 0)) return null;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

export function AudioEditor({ initialMode = "trim" }: { initialMode?: EditorMode }) {
  const [file, setFile] = useState<File | null>(null);
  const [audio, setAudio] = useState<Audio | null>(null);
  const [overview, setOverview] = useState<Float32Array | null>(null);
  const [tracks, setTracks] = useState<AudioTrack[]>([]);
  const [track, setTrack] = useState("0");
  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");

  const [mode, setMode] = useState<EditorMode>(initialMode);
  const [sel, setSel] = useState<[number, number]>([0.1, 0.9]);
  const [markers, setMarkers] = useState<number[]>([]);
  const [excluded, setExcluded] = useState<boolean[]>([false]);
  const history = useRef<Snapshot[]>([]);
  const [view, setView] = useState<[number, number]>([0, 1]);
  const [loop, setLoop] = useState(false);

  // split tools
  const [equalBy, setEqualBy] = useState<"parts" | "seconds">("parts");
  const [equalN, setEqualN] = useState("4");
  const [silDb, setSilDb] = useState("-40");
  const [silLen, setSilLen] = useState("0.6");
  const [xfade, setXfade] = useState("0.05");

  // effects + output
  const [fadeIn, setFadeIn] = useState("0");
  const [fadeOut, setFadeOut] = useState("0");
  const [vol, setVol] = useState(0);
  const [norm, setNorm] = useState<Normalize>("off");
  const [speed, setSpeed] = useState("1");
  const [rev, setRev] = useState(false);
  const [trimSil, setTrimSil] = useState(false);
  const [fmt, setFmt] = useState<OutFormat>("mp3");
  const [kbps, setKbps] = useState("192");
  const [rate, setRate] = useState<SampleRate>("keep");
  const [channels, setChannels] = useState<Channels>("keep");
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");

  const [busy, setBusy] = useState<null | { label: string; p: number | null }>(null);
  const [savedMsg, setSavedMsg] = useState("");
  const [hint, setHint] = useState("");
  const player = usePlayer();
  const dur = audio ? durationOf(audio) : 0;
  const silent = useMemo(() => (audio ? isSilent(audio) : false), [audio]);
  const peakDb = useMemo(() => (audio ? dbOf(peakOf(audio)) : 0), [audio]);
  const viewPeaks = useMemo(() => (audio ? computePeaksRange(audio, view[0], view[1]) : null), [audio, view]);
  const zoom = 1 / (view[1] - view[0]);
  const speedN = Number(speed);

  const parts = useMemo(() => {
    const edges = [0, ...markers, 1];
    return edges.slice(0, -1).map((s, i) => ({ i, s: s * dur, e: edges[i + 1] * dur, on: !excluded[i] }));
  }, [markers, excluded, dur]);
  const onParts = parts.filter((p) => p.on);

  // ── file loading ──
  const load = useCallback(
    async (f: File, trackIdx = 0, keepTracks = false) => {
      setError("");
      setFile(f);
      setLoading("Reading your file…");
      player.reset();
      try {
        if (!keepTracks) {
          setTracks([]);
          setTrack("0");
          if (isVideoFile(f)) {
            setLoading("Loading the media engine…");
            const info = await probeMedia(f).catch(() => null);
            if (info) setTracks(info.tracks);
            if (info && !info.tracks.length) throw new Error("This video has no audio track.");
          }
        }
        const a = await decodeFile(f, setLoading, trackIdx);
        setAudio(a);
        setOverview(computePeaks(a, 1200));
        player.load("a", a);
        setSel([0.1, 0.9]);
        setMarkers([]);
        setExcluded([false]);
        history.current = [];
        setView([0, 1]);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't read this file.");
        if (!keepTracks) setFile(null);
      } finally {
        setLoading("");
      }
    },
    [player],
  );

  const reset = () => {
    player.reset();
    setAudio(null);
    setFile(null);
    setTracks([]);
    setError("");
  };

  // ── markers with undo ──
  const commit = (m: number[], ex: boolean[]) => {
    setHint("");
    history.current.push({ markers, excluded });
    if (history.current.length > 50) history.current.shift();
    setMarkers(m);
    setExcluded(ex);
  };
  const undo = () => {
    const h = history.current.pop();
    if (h) (setMarkers(h.markers), setExcluded(h.excluded));
  };
  const addMarker = (f: number) => {
    if (f <= 0.001 || f >= 0.999 || markers.some((m) => Math.abs(m - f) * dur < 0.05)) return;
    const k = markers.filter((m) => m < f).length;
    const m = [...markers.slice(0, k), f, ...markers.slice(k)];
    const ex = [...excluded.slice(0, k + 1), excluded[k] ?? false, ...excluded.slice(k + 1)];
    commit(m, ex);
  };
  const setMarkersFromWave = (m: number[]) => {
    if (m.length === markers.length) setMarkers(m);
    else {
      // a marker was removed by double-click: merge its two parts
      const gone = markers.findIndex((x, i) => m[i] !== x);
      const i = gone < 0 ? markers.length - 1 : gone;
      commit(m, excluded.filter((_, k) => k !== i + 1));
    }
  };
  const splitEqual = () => {
    const n = Number(equalN);
    if (!n || n <= 0 || !dur) return;
    const pts: number[] = [];
    if (equalBy === "parts") for (let k = 1; k < Math.min(500, Math.round(n)); k++) pts.push(k / Math.round(n));
    else for (let t = n; t < dur - 0.05 && pts.length < 500; t += n) pts.push(t / dur);
    commit(pts, new Array(pts.length + 1).fill(false));
  };
  const splitSilence = () => {
    if (!audio) return;
    const pts = splitPointsAtSilence(audio, Number(silDb), Number(silLen)).map((t) => t / dur).slice(0, 500);
    commit(pts, new Array(pts.length + 1).fill(false));
    setHint(pts.length ? "" : "No silent gaps found at this level. Noisy recordings need a higher threshold (−30 or −35 dB) or a shorter minimum gap.");
    if (pts.length) setSavedMsg(`Found ${pts.length} silent gap${pts.length > 1 ? "s" : ""}: ${pts.length + 1} parts.`);
  };
  const togglePart = (i: number) => setExcluded((ex) => ex.map((v, k) => (k === i ? !v : v)));

  // ── zoom ──
  const zoomBy = useCallback((factor: number, at?: number) => {
    setView(([a, b]) => {
      const len = Math.min(1, Math.max(0.002, (b - a) / factor));
      const c = at ?? (a + b) / 2;
      const rel = (b - a) > 0 ? (c - a) / (b - a) : 0.5;
      let s = c - rel * len;
      s = Math.max(0, Math.min(1 - len, s));
      return [s, s + len];
    });
  }, []);
  const pan = useCallback((d: number) => setView(([a, b]) => {
    const len = b - a;
    const s = Math.max(0, Math.min(1 - len, a + d));
    return [s, s + len];
  }), []);

  // keep the playhead in view while playing zoomed in
  useEffect(() => {
    if (!player.playing || !dur || zoom <= 1.01) return;
    const f = player.time / dur;
    if (f > view[1] || f < view[0]) {
      const len = view[1] - view[0];
      const s = Math.max(0, Math.min(1 - len, f - len * 0.1));
      setView([s, s + len]);
    }
  }, [player.time, player.playing, dur, view, zoom]);

  // ── playback ──
  const playAll = () => {
    player.setRange(null);
    player.setLoop(false);
    player.toggle();
  };
  const playRange = (s: number, e: number) => {
    player.setRange([s, e]);
    player.setLoop(loop);
    player.playFrom(s);
  };
  useEffect(() => player.setLoop(loop), [loop, player]);

  // ── keyboard ──
  const keyState = useRef({ mode, dur, time: player.time, sel });
  keyState.current = { mode, dur, time: player.time, sel };
  useEffect(() => {
    if (!audio) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [role=listbox]")) return;
      const { mode, dur, time, sel } = keyState.current;
      const f = dur ? time / dur : 0;
      if (e.code === "Space" && !t.closest("button")) (e.preventDefault(), playAll());
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") (e.preventDefault(), undo());
      else if (e.key.toLowerCase() === "i" && mode !== "split") setSel([Math.min(f, sel[1] - 0.001), sel[1]]);
      else if (e.key.toLowerCase() === "o" && mode !== "split") setSel([sel[0], Math.max(f, sel[0] + 0.001)]);
      else if (e.key.toLowerCase() === "s" && mode === "split" && !e.ctrlKey && !e.metaKey) addMarker(f);
      else if (e.key === "+" || e.key === "=") zoomBy(1.5, f);
      else if (e.key === "-") zoomBy(1 / 1.5, f);
      else if (e.key === "ArrowRight" && !t.closest("[role=radiogroup]")) (e.preventDefault(), player.seek(time + (e.shiftKey ? 5 : 1)));
      else if (e.key === "ArrowLeft" && !t.closest("[role=radiogroup]")) (e.preventDefault(), player.seek(time - (e.shiftKey ? 5 : 1)));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audio, markers, excluded]);

  // ── export ──
  const fx = (a: Audio): Audio => {
    let x = a;
    if (trimSil) x = trimSilenceEdges(x);
    x = gain(x, vol);
    x = normalize(x, norm);
    if (rev) x = reverse(x);
    return fades(x, Number(fadeIn), Number(fadeOut));
  };
  const opts = () => ({ fmt, kbps: Number(kbps), rate, channels, speed: speedN, meta: { title, artist } });
  const base = file?.name ?? "audio";

  const run = async (fn: () => Promise<void>) => {
    setError("");
    setSavedMsg("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save the file.");
    } finally {
      setBusy(null);
    }
  };

  const saveSingle = () =>
    run(async () => {
      if (!audio) return;
      setBusy({ label: "Preparing…", p: null });
      await new Promise((r) => setTimeout(r, 20));
      const src = mode === "trim" ? slice(audio, sel[0] * dur, sel[1] * dur) : removeRange(audio, sel[0] * dur, sel[1] * dur);
      const blob = await exportAudio(fx(src), opts(), (p) => setBusy({ label: `Encoding ${fmt.toUpperCase()}…`, p }));
      download(blob, outName(base, mode === "trim" ? "trimmed" : "cut", fmt));
      setSavedMsg(`Saved ${formatBytes(blob.size)}.`);
    });

  const partName = (k: number) => outName(base, `part ${String(k + 1).padStart(2, "0")}`, fmt);

  const savePart = (i: number) =>
    run(async () => {
      if (!audio) return;
      const p = parts[i];
      setBusy({ label: `Encoding part ${i + 1}…`, p: null });
      const blob = await exportAudio(fx(slice(audio, p.s, p.e)), opts(), (v) => setBusy({ label: `Encoding part ${i + 1}…`, p: v }));
      download(blob, partName(i));
    });

  const saveZip = () =>
    run(async () => {
      if (!audio || !onParts.length) return;
      const files: { name: string; blob: Blob }[] = [];
      for (let k = 0; k < onParts.length; k++) {
        const p = onParts[k];
        setBusy({ label: `Encoding part ${k + 1} of ${onParts.length}…`, p: k / onParts.length });
        const blob = await exportAudio(fx(slice(audio, p.s, p.e)), opts(), (v) => setBusy({ label: `Encoding part ${k + 1} of ${onParts.length}…`, p: (k + v) / onParts.length }));
        files.push({ name: partName(p.i), blob });
      }
      setBusy({ label: "Packing the ZIP…", p: null });
      const zip = await makeZip(files);
      download(zip, `${base.replace(/\.[^.]+$/, "")} (${files.length} parts).zip`);
      setSavedMsg(`Saved ${files.length} parts in a ZIP (${formatBytes(zip.size)}).`);
    });

  const saveMerged = () =>
    run(async () => {
      if (!audio || !onParts.length) return;
      setBusy({ label: "Joining parts…", p: null });
      await new Promise((r) => setTimeout(r, 20));
      const joined = concat(onParts.map((p) => slice(audio, p.s, p.e)), { crossfade: Number(xfade) });
      const blob = await exportAudio(fx(joined), opts(), (v) => setBusy({ label: `Encoding ${fmt.toUpperCase()}…`, p: v }));
      download(blob, outName(base, `${onParts.length} parts merged`, fmt));
      setSavedMsg(`Merged ${onParts.length} parts into one file (${formatBytes(blob.size)}).`);
    });

  // ── empty state ──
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
          <DropZone
            onFiles={(f) => f[0] && load(f[0])}
            accept={ACCEPT}
            title={initialMode === "split" ? "Drop an audio file to split" : "Drop an audio file to cut"}
            subtitle={
              initialMode === "split"
                ? "Split into equal parts, at silences or anywhere you click. Save every part as a ZIP or merge the parts you keep."
                : "Trim, cut out a part, split and merge, add fades and save as MP3, WAV, M4A and more."
            }
            formats="MP3, WAV, M4A, OGG, OPUS, FLAC, or the sound of any video · up to 2 GB"
          />
        )}
        {error && (
          <p className="m-3 flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-[13px] text-red-800">
            <Info className="h-4 w-4" /> {error}
          </p>
        )}
      </div>
    );

  const selLen = (sel[1] - sel[0]) * dur;
  const outLen = (mode === "trim" ? selLen : mode === "cut" ? dur - selLen : onParts.reduce((s, p) => s + p.e - p.s, 0)) / speedN;
  const lossless = isLossless(fmt);

  return (
    <div className="panel overflow-hidden">
      {/* file bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--border)] px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[color:var(--card-alt)]">{file && isVideoFile(file) ? <FileVideo className="h-5 w-5" /> : <FileAudio className="h-5 w-5" />}</span>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold">{file?.name}</p>
            <p className="text-[12px] text-[color:var(--subtle)]">
              {formatTime(dur, true)} · {file ? formatBytes(file.size) : ""} · {audio.channels.length === 1 ? "mono" : "stereo"} · peak {peakDb.toFixed(1)} dB
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {tracks.length > 1 && (
            <div className="w-[220px]">
              <Select size="sm" value={track} onChange={(v) => (setTrack(v), file && load(file, Number(v), true))} options={tracks.map((t) => ({ id: String(t.index), label: t.label }))} disabled={!!loading} />
            </div>
          )}
          <button type="button" className="btn btn-ghost h-9 px-3 text-[13px]" onClick={reset} disabled={!!busy}>
            <RotateCcw className="h-3.5 w-3.5" /> New file
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 p-4 sm:p-6">
          {/* mode + transport */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="w-full sm:w-[330px]">
              <Segmented
                value={mode}
                onChange={(m) => (setMode(m), player.setRange(null))}
                options={[
                  { id: "trim", label: (<><Scissors className="h-3.5 w-3.5" /> Trim</>) },
                  { id: "cut", label: (<><Trash2 className="h-3.5 w-3.5" /> Cut out</>) },
                  { id: "split", label: (<><SplitSquareHorizontal className="h-3.5 w-3.5" /> Split</>) },
                ]}
              />
            </div>
            <div className="flex items-center gap-1">
              <button type="button" className="icon-btn" onClick={() => zoomBy(1 / 1.5, player.time / dur)} disabled={zoom <= 1.001} aria-label="Zoom out" title="Zoom out (−)">
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="w-12 text-center font-mono text-[11.5px] text-[color:var(--subtle)]">{zoom < 10 ? zoom.toFixed(1) : Math.round(zoom)}×</span>
              <button type="button" className="icon-btn" onClick={() => zoomBy(1.5, player.time / dur)} disabled={zoom >= 400} aria-label="Zoom in" title="Zoom in (+)">
                <ZoomIn className="h-4 w-4" />
              </button>
              <button type="button" className="icon-btn" onClick={() => setView([0, 1])} disabled={zoom <= 1.001} aria-label="Show all" title="Show all">
                <Maximize2 className="h-4 w-4" />
              </button>
              {mode !== "split" && (
                <button type="button" className="icon-btn" onClick={() => setView([Math.max(0, sel[0] - (sel[1] - sel[0]) * 0.08), Math.min(1, sel[1] + (sel[1] - sel[0]) * 0.08)])} aria-label="Zoom to selection" title="Zoom to selection">
                  <Crosshair className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2.5">
            <button type="button" onClick={playAll} className="flex h-11 w-11 items-center justify-center rounded-full bg-[color:var(--fg)] text-white shadow-[var(--shadow-md)] transition-transform active:scale-95" aria-label={player.playing ? "Pause" : "Play"}>
              {player.playing ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="ml-0.5 h-4 w-4" fill="currentColor" />}
            </button>
            <span className="font-mono text-[13px] tabular-nums text-[color:var(--muted)]">
              {formatTime(player.time, true)} <span className="text-[color:var(--subtle)]">/ {formatTime(dur, true)}</span>
            </span>
            {mode !== "split" && (
              <button type="button" className="btn btn-secondary ml-auto h-9 px-3 text-[12.5px]" onClick={() => playRange(sel[0] * dur, sel[1] * dur)}>
                <Play className="h-3.5 w-3.5" /> Play selection
              </button>
            )}
            <button type="button" onClick={() => setLoop((l) => !l)} className={`icon-btn ${mode === "split" ? "ml-auto" : ""} ${loop ? "bg-[color:var(--fg)] text-white hover:!bg-[color:var(--brand-2)]" : ""}`} aria-pressed={loop} title="Loop selection / part">
              <Repeat className="h-4 w-4" />
            </button>
          </div>

          {/* waveform */}
          <div className="mt-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--bg-alt)] px-3 pb-3 pt-2 sm:px-4">
            <Waveform
              peaks={viewPeaks}
              view={view}
              duration={dur}
              progress={dur ? player.time / dur : 0}
              onSeek={(f) => player.seek(f * dur)}
              selection={mode === "split" ? null : sel}
              onSelection={setSel}
              selectionMode={mode === "cut" ? "delete" : "keep"}
              markers={mode === "split" ? markers : undefined}
              onMarkers={mode === "split" ? setMarkersFromWave : undefined}
              excluded={mode === "split" ? excluded : undefined}
              onZoom={zoomBy}
              onPan={pan}
              height={190}
            />
            {zoom > 1.001 && (
              <div className="mt-2">
                <Overview peaks={overview} view={view} onView={setView} progress={dur ? player.time / dur : 0} />
              </div>
            )}
          </div>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[color:var(--subtle)]">
            <Keyboard className="h-3.5 w-3.5" />
            {mode === "split" ? (
              <span>Click to move the playhead · <b>S</b> splits there · drag a marker to move it · double-click a marker to remove it</span>
            ) : (
              <span>Drag the handles · <b>I</b> / <b>O</b> set start / end at the playhead · Shift-drag moves the selection</span>
            )}
            <span>· Ctrl + wheel zooms · Space plays · Ctrl+Z undo</span>
          </p>

          {silent && (
            <div className="mt-4">
              <Notice>
                <b>This file&apos;s sound is silent</b> (loudest point {peakDb.toFixed(0)} dB). Nothing was recorded on this audio track, so there is nothing to hear or cut.
                {tracks.length > 1 ? " Try another audio track from the menu above." : " Check that the microphone or system audio was on when it was recorded."}
              </Notice>
            </div>
          )}

          {/* mode tools */}
          {mode !== "split" ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
              <TimeField label="Start" value={formatTime(sel[0] * dur, true)} onCommit={(t) => { const v = parseTime(t); if (v != null) setSel(([, e]) => [Math.max(0, Math.min(v / dur, e - 0.001)), e]); }} />
              <TimeField label="End" value={formatTime(sel[1] * dur, true)} onCommit={(t) => { const v = parseTime(t); if (v != null) setSel(([s]) => [s, Math.min(1, Math.max(v / dur, s + 0.001))]); }} />
              <button type="button" className="btn btn-secondary h-10 px-3 text-[12.5px]" onClick={() => setSel(([, e]) => [Math.min(player.time / dur, e - 0.001), e])} title="Shortcut: I">
                Start at playhead
              </button>
              <button type="button" className="btn btn-secondary h-10 px-3 text-[12.5px]" onClick={() => setSel(([s]) => [s, Math.max(player.time / dur, s + 0.001)])} title="Shortcut: O">
                End at playhead
              </button>
              <p className="text-[12.5px] text-[color:var(--muted)] sm:col-span-4">
                {mode === "trim" ? (
                  <>Keeps <b className="text-[color:var(--fg)]">{formatTime(selLen, true)}</b> between the handles.</>
                ) : (
                  <>Removes <b className="text-red-700">{formatTime(selLen, true)}</b> between the handles and joins the rest smoothly ({formatTime(dur - selLen, true)} left).</>
                )}
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-2xl border border-[color:var(--border)] p-3.5">
                  <p className="text-[13px] font-bold">Split at playhead</p>
                  <p className="mt-0.5 text-[11.5px] text-[color:var(--subtle)]">Play, then press S where you want a cut.</p>
                  <button type="button" className="btn btn-primary mt-3 h-9 w-full text-[13px]" onClick={() => addMarker(player.time / dur)}>
                    <Scissors className="h-3.5 w-3.5" /> Split here <kbd className="ml-1 rounded bg-white/20 px-1.5 text-[11px]">S</kbd>
                  </button>
                </div>
                <div className="rounded-2xl border border-[color:var(--border)] p-3.5">
                  <p className="text-[13px] font-bold">Equal parts</p>
                  <div className="mt-2 flex gap-2">
                    <input value={equalN} onChange={(e) => setEqualN(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" aria-label={equalBy === "parts" ? "Number of parts" : "Seconds per part"} className="h-9 w-16 rounded-xl border border-[color:var(--border)] px-2.5 font-mono text-[13px] outline-none focus:border-[color:var(--fg)]" />
                    <div className="flex-1">
                      <Select size="sm" value={equalBy} onChange={setEqualBy} options={[{ id: "parts", label: "parts" }, { id: "seconds", label: "seconds each" }]} />
                    </div>
                  </div>
                  <button type="button" className="btn btn-secondary mt-2 h-9 w-full text-[13px]" onClick={splitEqual}>
                    Split equally
                  </button>
                </div>
                <div className="rounded-2xl border border-[color:var(--border)] p-3.5">
                  <p className="text-[13px] font-bold">At silences</p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <Select size="sm" value={silDb} onChange={setSilDb} options={["-30", "-35", "-40", "-45", "-50", "-55"].map((v) => ({ id: v, label: `${v} dB`, hint: v === "-30" ? "Noisy recordings" : v === "-50" ? "Very clean recordings" : undefined }))} />
                    <Select size="sm" value={silLen} onChange={setSilLen} options={["0.3", "0.6", "1", "1.5", "2", "3"].map((v) => ({ id: v, label: `≥ ${v} s`, hint: "Shortest gap that counts" }))} />
                  </div>
                  <button type="button" className="btn btn-secondary mt-2 h-9 w-full text-[13px]" onClick={splitSilence}>
                    Find silences
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-[color:var(--border)]">
                <div className="flex items-center justify-between gap-3 border-b border-[color:var(--border)] px-3.5 py-2.5">
                  <p className="text-[13px] font-bold">
                    {parts.length} part{parts.length > 1 ? "s" : ""} <span className="font-medium text-[color:var(--subtle)]">· {onParts.length} selected</span>
                  </p>
                  <div className="flex items-center gap-1">
                    <button type="button" className="btn btn-ghost h-8 px-2.5 text-[12px]" onClick={undo} disabled={!history.current.length}>
                      <Undo2 className="h-3.5 w-3.5" /> Undo
                    </button>
                    <button type="button" className="btn btn-ghost h-8 px-2.5 text-[12px]" onClick={() => commit([], [false])} disabled={!markers.length}>
                      <X className="h-3.5 w-3.5" /> Clear
                    </button>
                  </div>
                </div>
                {parts.length === 1 ? (
                  <p className="px-3.5 py-4 text-[12.5px] text-[color:var(--subtle)]">No splits yet. Use one of the tools above or press S while it plays.</p>
                ) : (
                  <ul className="max-h-[300px] divide-y divide-[color:var(--border)] overflow-auto">
                    {parts.map((p) => (
                      <li key={p.i} className={`flex items-center gap-3 px-3.5 py-2 ${p.on ? "" : "opacity-55"}`}>
                        <button type="button" role="checkbox" aria-checked={p.on} onClick={() => togglePart(p.i)} className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${p.on ? "border-[color:var(--fg)] bg-[color:var(--fg)] text-white" : "border-[color:var(--border-strong)]"}`} aria-label={`Include part ${p.i + 1}`}>
                          {p.on && <Check className="h-3 w-3" strokeWidth={3.5} />}
                        </button>
                        <span className="w-7 font-mono text-[12px] font-bold">{String(p.i + 1).padStart(2, "0")}</span>
                        <span className="flex-1 font-mono text-[12px] text-[color:var(--muted)]">
                          {formatTime(p.s, true)} – {formatTime(p.e, true)} <span className="text-[color:var(--subtle)]">({formatTime(p.e - p.s, true)})</span>
                        </span>
                        <button type="button" className="icon-btn !h-8 !w-8" onClick={() => playRange(p.s, p.e)} aria-label={`Play part ${p.i + 1}`}>
                          <Play className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" className="icon-btn !h-8 !w-8" onClick={() => savePart(p.i)} disabled={!!busy} aria-label={`Save part ${p.i + 1}`}>
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {hint && (
            <div className="mt-4">
              <Notice>{hint}</Notice>
            </div>
          )}
          {busy && (
            <div className="mt-4">
              <ProgressBar value={busy.p} label={busy.label} sub={busy.p == null ? "Loading the media engine (one time)…" : undefined} />
            </div>
          )}
          {savedMsg && !busy && (
            <p className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">
              <Check className="h-4 w-4" /> {savedMsg}
            </p>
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

        {/* settings */}
        <aside className="space-y-4 border-t border-[color:var(--border)] bg-[color:var(--bg-alt)] p-4 sm:p-5 lg:border-l lg:border-t-0">
          <div className="grid grid-cols-2 gap-3">
            <Select label="Fade in" value={fadeIn} onChange={setFadeIn} options={FADE_OPTIONS} />
            <Select label="Fade out" value={fadeOut} onChange={setFadeOut} options={FADE_OPTIONS} />
          </div>
          <Slider label="Volume" value={vol} min={-20} max={20} step={0.5} onChange={setVol} format={(v) => `${v > 0 ? "+" : ""}${v} dB`} ends={["Quieter", "Louder"]} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Normalize" value={norm} onChange={setNorm} options={NORMALIZE_OPTIONS} />
            <Select label="Speed" value={speed} onChange={setSpeed} options={SPEED_OPTIONS} />
          </div>
          {mode === "split" && <Select label="Merge parts with" value={xfade} onChange={setXfade} options={XFADE_OPTIONS} />}

          <Collapsible title="More effects" hint="Trim silence, reverse">
            <div className="-mx-3 -my-1">
              <ToggleRow label="Trim silence at the edges" hint="Cuts quiet bits at the start and end" on={trimSil} onChange={setTrimSil} />
              <ToggleRow label="Reverse" hint="Plays backwards" on={rev} onChange={setRev} />
            </div>
          </Collapsible>

          <Collapsible title="Output format" hint={`${fmt.toUpperCase()}${lossless ? "" : ` · ${kbps} kbps`}${rate !== "keep" ? ` · ${Number(rate) / 1000} kHz` : ""}${channels === "1" ? " · mono" : ""}`} defaultOpen>
            <Select label="Format" value={fmt} onChange={setFmt} options={FORMAT_OPTIONS} />
            <Select label="Quality" value={lossless ? "lossless" : kbps} onChange={(v) => v !== "lossless" && setKbps(v)} disabled={lossless} options={lossless ? [{ id: "lossless", label: "Lossless" }] : QUALITY_OPTIONS} />
            <div className="grid grid-cols-2 gap-3">
              <Select label="Sample rate" value={rate} onChange={setRate} options={RATE_OPTIONS} />
              <Select label="Channels" value={channels} onChange={setChannels} options={CHANNEL_OPTIONS} />
            </div>
          </Collapsible>

          <Collapsible title="Tags" hint="Title and artist shown in music players">
            <TextField label="Title" value={title} onChange={setTitle} placeholder="My recording" />
            <TextField label="Artist" value={artist} onChange={setArtist} placeholder="Your name" />
          </Collapsible>

          {mode !== "split" ? (
            <button type="button" className="btn btn-primary h-12 w-full text-[15px]" onClick={saveSingle} disabled={!!busy || outLen <= 0}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Save {formatTime(outLen)} {fmt.toUpperCase()}
            </button>
          ) : (
            <div className="space-y-2">
              <button type="button" className="btn btn-primary h-12 w-full text-[14.5px]" onClick={saveZip} disabled={!!busy || !onParts.length || parts.length < 2}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />} Save {onParts.length} parts (ZIP)
              </button>
              <button type="button" className="btn btn-secondary h-11 w-full text-[14px]" onClick={saveMerged} disabled={!!busy || !onParts.length}>
                <Combine className="h-4 w-4" /> Merge {onParts.length} part{onParts.length > 1 ? "s" : ""} into one ({formatTime(outLen)})
              </button>
              <p className="text-[11.5px] leading-snug text-[color:var(--subtle)]">Untick parts you don&apos;t want: the ZIP skips them and the merge joins only the ticked parts, in order.</p>
            </div>
          )}
        </aside>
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
        className="mt-1.5 h-10 w-full rounded-xl border border-[color:var(--border)] bg-[color:var(--card)] px-3 font-mono text-[13.5px] shadow-[var(--shadow-sm)] outline-none transition-all focus:border-[color:var(--fg)] focus:ring-4 focus:ring-black/5"
        inputMode="decimal"
      />
    </label>
  );
}
