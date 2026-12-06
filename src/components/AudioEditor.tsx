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
  ArrowDown,
  ArrowUp,
  GripVertical,
  Plus,
  ArrowRight,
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

export type EditorMode = "trim" | "cut" | "split" | "join";

/** One clip in Join mode: a part of the open file, or another file added to it. */
type JoinItem = { id: number; name: string; sub?: string; status: "loading" | "ready" | "error"; audio?: Audio; peaks?: Float32Array; error?: string; vol: string; main?: boolean; video?: boolean };
let nextId = 1;
const VOL_OPTIONS = ["-12", "-9", "-6", "-3", "0", "3", "6", "9", "12"].map((v) => ({ id: v, label: v === "0" ? "0 dB" : `${Number(v) > 0 ? "+" : ""}${v} dB` }));
const SECONDS = ["0.25", "0.5", "1", "2", "3", "5"].map((v) => ({ id: v, label: `${v} s` }));

function MiniWave({ peaks }: { peaks?: Float32Array }) {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = c.current;
    if (!cv || !peaks) return;
    const W = 96;
    const H = 28;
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
  return <canvas ref={c} className="hidden h-7 w-[96px] shrink-0 md:block" aria-hidden="true" />;
}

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

  // join
  const [items, setItems] = useState<JoinItem[]>([]);
  const [transition, setTransition] = useState<"none" | "gap" | "crossfade">("crossfade");
  const [secs, setSecs] = useState("0.5");
  const [evenOut, setEvenOut] = useState(true);
  const mainSig = useRef("");
  const dragFrom = useRef<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  const [busy, setBusy] = useState<null | { label: string; p: number | null }>(null);
  const [savedMsg, setSavedMsg] = useState("");
  const [hint, setHint] = useState("");
  const player = usePlayer();
  const joinPlayer = usePlayer();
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

  // ── join: the open file's parts (ticked split parts, or the whole file) + added files ──
  useEffect(() => {
    if (mode !== "join" || !audio || !file) return;
    const src = markers.length ? onParts : [{ i: 0, s: 0, e: dur, on: true }];
    const sig = `${file.name}|${track}|${src.map((p) => `${p.s.toFixed(3)}-${p.e.toFixed(3)}`).join(",")}`;
    if (sig === mainSig.current) return;
    mainSig.current = sig;
    const main: JoinItem[] = src.map((p) => {
      const a = markers.length ? slice(audio, p.s, p.e) : audio;
      return {
        id: nextId++,
        name: markers.length ? `Part ${String(p.i + 1).padStart(2, "0")} of ${file.name}` : file.name,
        sub: markers.length ? `${formatTime(p.s, true)} – ${formatTime(p.e, true)}` : undefined,
        status: "ready",
        audio: a,
        peaks: computePeaks(a, 200),
        vol: "0",
        main: true,
        video: isVideoFile(file),
      };
    });
    setItems((prev) => {
      const at = prev.findIndex((x) => x.main);
      const others = prev.filter((x) => !x.main);
      const k = at < 0 ? 0 : prev.slice(0, at).filter((x) => !x.main).length;
      return [...others.slice(0, k), ...main, ...others.slice(k)];
    });
  }, [mode, audio, file, track, markers, onParts, dur]);

  const patchItem = (id: number, v: Partial<JoinItem>) => setItems((p) => p.map((c) => (c.id === id ? { ...c, ...v } : c)));
  const addFiles = async (files: File[]) => {
    const fresh: JoinItem[] = files.map((f) => ({ id: nextId++, name: f.name, status: "loading", vol: "0", video: isVideoFile(f), sub: formatBytes(f.size) }));
    setItems((p) => [...p, ...fresh]);
    for (let k = 0; k < fresh.length; k++) {
      try {
        const a = await decodeFile(files[k]);
        patchItem(fresh[k].id, { status: "ready", audio: a, peaks: computePeaks(a, 200), sub: `${formatTime(durationOf(a), true)} · ${formatBytes(files[k].size)}${isSilent(a) ? " · silent" : ""}` });
      } catch (e) {
        patchItem(fresh[k].id, { status: "error", error: e instanceof Error ? e.message : "Couldn't read this file." });
      }
    }
  };
  const moveItem = (from: number, to: number) =>
    setItems((p) => {
      if (to < 0 || to >= p.length || from === to) return p;
      const next = p.slice();
      const [c] = next.splice(from, 1);
      next.splice(to, 0, c);
      return next;
    });
  const readyItems = items.filter((c) => c.status === "ready" && c.audio);
  const loadingItems = items.some((c) => c.status === "loading");

  const merged = useMemo(() => {
    if (mode !== "join" || !readyItems.length || loadingItems) return null;
    const list = readyItems.map((c) => {
      let a = c.audio!;
      if (trimSil) a = trimSilenceEdges(a);
      if (evenOut && !isSilent(a)) a = normalize(a, "-19");
      return gain(a, Number(c.vol));
    });
    const lens = list.map(durationOf);
    const g = transition === "gap" ? Number(secs) : 0;
    const x = transition === "crossfade" ? Number(secs) : 0;
    const out = concat(list, { gap: g, crossfade: x });
    const starts: number[] = [];
    let t = 0;
    lens.forEach((l, i) => {
      if (i > 0) t += x ? -Math.min(x, lens[i - 1] / 2, l / 2) : g;
      starts.push(t);
      t += l;
    });
    return { audio: out, starts, total: durationOf(out) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, items, transition, secs, evenOut, trimSil, loadingItems]);
  const mergedPeaks = useMemo(() => (merged ? computePeaks(merged.audio, 2000) : null), [merged]);
  const joinMarkers = useMemo(() => (merged ? merged.starts.slice(1).map((s) => s / merged.total) : []), [merged]);
  useEffect(() => {
    joinPlayer.reset();
    if (merged) joinPlayer.load("a", merged.audio);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merged]);

  const switchMode = (m: EditorMode) => {
    if (m === "join") player.pause();
    else joinPlayer.pause();
    player.setRange(null);
    setMode(m);
  };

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
        mainSig.current = "";
        setItems((p) => p.filter((x) => !x.main));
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
    joinPlayer.reset();
    setItems([]);
    mainSig.current = "";
    setSavedMsg("");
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
    if (mode === "join") return joinPlayer.toggle();
    player.setRange(null);
    player.setLoop(false);
    player.toggle();
  };
  const playAllRef = useRef(playAll);
  playAllRef.current = playAll;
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
      if (e.code === "Space" && !t.closest("button")) (e.preventDefault(), playAllRef.current());
      else if (mode === "join") return;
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

  const saveJoined = () =>
    run(async () => {
      if (!merged) return;
      setBusy({ label: "Preparing…", p: null });
      await new Promise((r) => setTimeout(r, 20));
      const blob = await exportAudio(fx(merged.audio), opts(), (v) => setBusy({ label: `Encoding ${fmt.toUpperCase()}…`, p: v }));
      download(blob, outName(base, "joined", fmt));
      setSavedMsg(`Joined ${readyItems.length} clips into one file (${formatTime(merged.total / speedN)}, ${formatBytes(blob.size)}).`);
    });

  const onDropFiles = (f: File[]) => {
    if (!f.length) return;
    void load(f[0]);
    if (f.length > 1 || initialMode === "join") {
      setMode("join");
      if (f.length > 1) void addFiles(f.slice(1));
    }
  };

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
            onFiles={onDropFiles}
            accept={ACCEPT}
            multiple
            title={initialMode === "join" ? "Drop the audio files to join" : initialMode === "split" ? "Drop an audio file to split" : "Drop audio to cut, split or join"}
            subtitle={
              initialMode === "join"
                ? "Add two or more songs, voice notes or recordings, put them in order, pick a crossfade or a gap and save one file. Trim and split them in the same editor."
                : initialMode === "split"
                  ? "Split into equal parts, at silences or anywhere you click. Save every part as a ZIP, or join the parts you keep, with other files too."
                  : "Trim, cut out a part, split into pieces and join them with other files in one editor. Add several files to join them."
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
  const outLen = (mode === "trim" ? selLen : mode === "cut" ? dur - selLen : mode === "join" ? (merged?.total ?? 0) : onParts.reduce((s, p) => s + p.e - p.s, 0)) / speedN;
  const lossless = isLossless(fmt);

  return (
    <div className="panel overflow-hidden">
      {/* file bar */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 border-b border-[color:var(--border)] px-4 py-3 sm:px-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[color:var(--card-alt)]">{file && isVideoFile(file) ? <FileVideo className="h-5 w-5" /> : <FileAudio className="h-5 w-5" />}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold">{file?.name}</p>
          <p className="truncate text-[12px] text-[color:var(--subtle)]">
            {formatTime(dur, true)} · {file ? formatBytes(file.size) : ""} · {audio.channels.length === 1 ? "mono" : "stereo"}
            <span className="hidden sm:inline"> · peak {peakDb.toFixed(1)} dB</span>
          </p>
        </div>
        {tracks.length > 1 && (
          <div className="order-last w-full sm:order-none sm:w-[230px]">
            <Select size="sm" value={track} onChange={(v) => (setTrack(v), file && load(file, Number(v), true))} options={tracks.map((t) => ({ id: String(t.index), label: t.label }))} disabled={!!loading} />
          </div>
        )}
        <button type="button" className="btn btn-ghost h-9 shrink-0 px-2.5 text-[13px] sm:px-3" onClick={reset} disabled={!!busy} aria-label="Open a new file">
          <RotateCcw className="h-3.5 w-3.5" /> <span className="hidden sm:inline">New file</span>
        </button>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 p-4 sm:p-6">
          {/* mode + transport */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="w-full sm:w-[440px]">
              <Segmented
                value={mode}
                onChange={switchMode}
                options={[
                  { id: "trim", label: (<><Scissors className="hidden h-3.5 w-3.5 sm:block" /> Trim</>) },
                  { id: "cut", label: (<><Trash2 className="hidden h-3.5 w-3.5 sm:block" /> Cut out</>) },
                  { id: "split", label: (<><SplitSquareHorizontal className="hidden h-3.5 w-3.5 sm:block" /> Split</>) },
                  { id: "join", label: (<><Combine className="hidden h-3.5 w-3.5 sm:block" /> Join{items.length > 1 ? <span className="ml-0.5 rounded-full bg-[color:var(--fg)] px-1.5 text-[10px] font-bold leading-4 text-white">{items.length}</span> : null}</>) },
                ]}
              />
            </div>
            <div className={`flex items-center gap-1 ${mode === "join" ? "hidden" : ""}`}>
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
            <button type="button" onClick={playAll} disabled={mode === "join" && !merged} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[color:var(--fg)] text-white shadow-[var(--shadow-md)] transition-transform active:scale-95 disabled:opacity-40" aria-label={(mode === "join" ? joinPlayer.playing : player.playing) ? "Pause" : "Play"}>
              {(mode === "join" ? joinPlayer.playing : player.playing) ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="ml-0.5 h-4 w-4" fill="currentColor" />}
            </button>
            <span className="whitespace-nowrap font-mono text-[13px] tabular-nums text-[color:var(--muted)]">
              {mode === "join" ? (
                <>
                  {formatTime(joinPlayer.time, true)} <span className="text-[color:var(--subtle)]">/ {formatTime(merged?.total ?? 0, true)}</span>
                </>
              ) : (
                <>
                  {formatTime(player.time, true)} <span className="text-[color:var(--subtle)]">/ {formatTime(dur, true)}</span>
                </>
              )}
            </span>
            {mode === "join" ? (
              <span className="ml-auto hidden text-[11.5px] text-[color:var(--subtle)] sm:inline">{loadingItems ? "Reading files…" : "Preview of the joined file"}</span>
            ) : (
              <>
                {mode !== "split" && (
                  <button type="button" className="btn btn-secondary ml-auto h-9 px-3 text-[12.5px]" onClick={() => playRange(sel[0] * dur, sel[1] * dur)}>
                    <Play className="h-3.5 w-3.5" /> <span className="hidden min-[400px]:inline">Play selection</span><span className="min-[400px]:hidden">Selection</span>
                  </button>
                )}
                <button type="button" onClick={() => setLoop((l) => !l)} className={`icon-btn shrink-0 ${mode === "split" ? "ml-auto" : ""} ${loop ? "bg-[color:var(--fg)] text-white hover:!bg-[color:var(--brand-2)]" : ""}`} aria-pressed={loop} aria-label="Loop" title="Loop selection / part">
                  <Repeat className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          {/* waveform */}
          {mode === "join" ? (
            <div className="mt-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--bg-alt)] px-3 pb-3 pt-2 sm:px-4">
              <Waveform peaks={mergedPeaks} markers={joinMarkers} duration={merged?.total} progress={merged ? joinPlayer.time / merged.total : 0} onSeek={(f) => merged && joinPlayer.seek(f * merged.total)} height={150} />
            </div>
          ) : (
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
          )}
          {mode === "join" ? (
            <p className="mt-2 text-[11.5px] text-[color:var(--subtle)]">Tap the wave to jump. The numbers show where each clip starts.</p>
          ) : (
            <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11.5px] leading-relaxed text-[color:var(--subtle)]">
              <Keyboard className="hidden h-3.5 w-3.5 sm:block" />
              {mode === "split" ? (
                <span>
                  Tap to move the playhead, then <b>Split here</b> · drag a marker to move it<span className="sm:hidden"> · Undo removes the last split</span><span className="hidden sm:inline"> · double-click a marker to remove it · <b>S</b> splits at the playhead</span>
                </span>
              ) : (
                <span>
                  Drag the handles to choose the part<span className="hidden sm:inline"> · <b>I</b> / <b>O</b> set start / end at the playhead · Shift-drag moves the selection</span>
                </span>
              )}
              <span className="hidden sm:inline">· Ctrl + wheel zooms · Space plays · Ctrl+Z undo</span>
            </p>
          )}

          {silent && (
            <div className="mt-4">
              <Notice>
                <b>This file&apos;s sound is silent</b> (loudest point {peakDb.toFixed(0)} dB). Nothing was recorded on this audio track, so there is nothing to hear or cut.
                {tracks.length > 1 ? " Try another audio track from the menu above." : " Check that the microphone or system audio was on when it was recorded."}
              </Notice>
            </div>
          )}

          {/* mode tools */}
          {mode === "join" ? (
            <div className="mt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] font-bold">
                  {items.length} clip{items.length === 1 ? "" : "s"} <span className="hidden font-medium text-[color:var(--subtle)] sm:inline">· drag or use the arrows to reorder</span>
                </p>
                <label className="btn btn-primary h-9 cursor-pointer px-3.5 text-[12.5px]">
                  <Plus className="h-3.5 w-3.5" /> Add files
                  <input type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => (addFiles([...(e.target.files ?? [])]), (e.target.value = ""))} />
                </label>
              </div>
              <ol className="space-y-2">
                {items.map((c, i) => (
                  <li
                    key={c.id}
                    draggable
                    onDragStart={(e) => ((dragFrom.current = i), (e.dataTransfer.effectAllowed = "move"))}
                    onDragOver={(e) => (e.preventDefault(), setDragOver(i))}
                    onDragLeave={() => setDragOver((d) => (d === i ? null : d))}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragFrom.current != null) moveItem(dragFrom.current, i);
                      dragFrom.current = null;
                      setDragOver(null);
                    }}
                    onDragEnd={() => setDragOver(null)}
                    className={`flex flex-wrap items-center gap-x-2.5 gap-y-2 rounded-2xl border bg-white p-2.5 transition-all sm:flex-nowrap ${dragOver === i ? "border-[color:var(--fg)] shadow-[var(--shadow-md)]" : "border-[color:var(--border)]"}`}
                  >
                    <div className="flex min-w-0 basis-full items-center gap-2.5 sm:flex-1 sm:basis-0">
                      <GripVertical className="hidden h-4 w-4 shrink-0 cursor-grab text-[color:var(--subtle)] sm:block" aria-hidden="true" />
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-[11.5px] font-bold ${c.main ? "bg-[color:var(--fg)] text-white" : "bg-[color:var(--card-alt)] text-[color:var(--fg)]"}`}>{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold">
                          {c.name}
                          {c.main && <span className="ml-1.5 rounded-full bg-[color:var(--card-alt)] px-1.5 py-px align-middle text-[10px] font-semibold text-[color:var(--muted)]">this file</span>}
                        </p>
                        <p className="truncate text-[11.5px] text-[color:var(--subtle)]">
                          {c.status === "loading" ? "Reading…" : c.status === "error" ? <span className="text-red-700">{c.error}</span> : c.main ? `${c.sub ? c.sub + " · " : ""}${formatTime(durationOf(c.audio!), true)}` : c.sub}
                        </p>
                      </div>
                      {c.status === "loading" ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <MiniWave peaks={c.peaks} />}
                    </div>
                    <div className="ml-auto flex shrink-0 items-center gap-1.5">
                      <div className="w-[88px]">
                        <Select size="sm" value={c.vol} onChange={(v) => patchItem(c.id, { vol: v })} options={VOL_OPTIONS} disabled={c.status !== "ready"} />
                      </div>
                      <button type="button" className="icon-btn !h-8 !w-8" onClick={() => moveItem(i, i - 1)} disabled={i === 0} aria-label="Move up">
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" className="icon-btn !h-8 !w-8" onClick={() => moveItem(i, i + 1)} disabled={i === items.length - 1} aria-label="Move down">
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" className="icon-btn !h-8 !w-8" onClick={() => merged && c.status === "ready" && joinPlayer.playFrom(merged.starts[readyItems.indexOf(c)])} disabled={!merged || c.status !== "ready"} aria-label={`Play from clip ${i + 1}`}>
                        <Play className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" className="icon-btn !h-8 !w-8" onClick={() => setItems((p) => p.filter((x) => x.id !== c.id))} aria-label="Remove clip">
                        <Trash2 className="h-3.5 w-3.5 text-[color:var(--subtle)]" />
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
              {readyItems.length < 2 && !loadingItems && (
                <Notice>
                  Add another file to join it with {items.length ? "this one" : "your file"}. Want to join pieces of this file instead? Use <b>Split</b> first: the ticked parts show up here as separate clips.
                </Notice>
              )}
              <div className="grid gap-3 rounded-2xl border border-[color:var(--border)] p-3.5 sm:grid-cols-2">
                <div>
                  <p className="label">Between clips</p>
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
                </div>
                {transition !== "none" ? <Select label={transition === "gap" ? "Silence length" : "Crossfade length"} value={secs} onChange={setSecs} options={SECONDS} /> : <div className="hidden sm:block" />}
                <div className="-mx-3 sm:col-span-2">
                  <ToggleRow label="Even out volume" hint="Brings every clip to the same loudness first" on={evenOut} onChange={setEvenOut} />
                </div>
              </div>
            </div>
          ) : mode !== "split" ? (
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
              <TimeField label="Start" value={formatTime(sel[0] * dur, true)} onCommit={(t) => { const v = parseTime(t); if (v != null) setSel(([, e]) => [Math.max(0, Math.min(v / dur, e - 0.001)), e]); }} />
              <TimeField label="End" value={formatTime(sel[1] * dur, true)} onCommit={(t) => { const v = parseTime(t); if (v != null) setSel(([s]) => [s, Math.min(1, Math.max(v / dur, s + 0.001))]); }} />
              <button type="button" className="btn btn-secondary h-10 px-3 text-[12.5px]" onClick={() => setSel(([, e]) => [Math.min(player.time / dur, e - 0.001), e])} title="Shortcut: I">
                Start at playhead
              </button>
              <button type="button" className="btn btn-secondary h-10 px-3 text-[12.5px]" onClick={() => setSel(([s]) => [s, Math.max(player.time / dur, s + 0.001)])} title="Shortcut: O">
                End at playhead
              </button>
              <p className="col-span-2 text-[12.5px] text-[color:var(--muted)] sm:col-span-4">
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
                  <p className="mt-0.5 text-[11.5px] text-[color:var(--subtle)]"><span className="sm:hidden">Play, then tap Split here where you want a cut.</span><span className="hidden sm:inline">Play, then press S where you want a cut.</span></p>
                  <button type="button" className="btn btn-primary mt-3 h-9 w-full text-[13px]" onClick={() => addMarker(player.time / dur)}>
                    <Scissors className="h-3.5 w-3.5" /> Split here <kbd className="ml-1 hidden rounded bg-white/20 px-1.5 text-[11px] sm:inline">S</kbd>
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
                          {formatTime(p.s, true)} – {formatTime(p.e, true)} <span className="hidden text-[color:var(--subtle)] sm:inline">({formatTime(p.e - p.s, true)})</span>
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

          {mode === "join" ? (
            <div className="space-y-2">
              <button type="button" className="btn btn-primary h-12 w-full text-[14.5px]" onClick={saveJoined} disabled={!merged || readyItems.length < 2 || !!busy || loadingItems}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Combine className="h-4 w-4" />} Join {readyItems.length} clips{merged ? ` (${formatTime(outLen)})` : ""}
              </button>
              <p className="text-[11.5px] leading-snug text-[color:var(--subtle)]">Fades, volume, speed and format above apply to the joined file. Nothing is uploaded.</p>
            </div>
          ) : mode !== "split" ? (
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
              <button type="button" className="btn btn-ghost h-10 w-full text-[13px]" onClick={() => switchMode("join")} disabled={!!busy}>
                <Plus className="h-4 w-4" /> Join with other files <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <p className="text-[11.5px] leading-snug text-[color:var(--subtle)]">Untick parts you don&apos;t want: the ZIP skips them and the merge joins only the ticked parts, in order. Join opens them as clips you can reorder and mix with other files.</p>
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
