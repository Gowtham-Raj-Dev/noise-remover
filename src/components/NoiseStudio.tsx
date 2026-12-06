"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AudioLines, Check, Download, FileAudio, FileVideo, Loader2, Pause, Play, RotateCcw, Sparkles, Wand2, X, Zap, ShieldCheck, Info } from "lucide-react";
import { Waveform } from "./Waveform";
import { DropZone } from "./DropZone";
import { ToggleRow, Segmented, Select, ProgressBar, Collapsible, Notice } from "./ui";
import { decodeFile, decodeUrl, isVideoFile } from "@/lib/audio/decode";
import { denoise, cancelDenoise } from "@/lib/audio/denoise-client";
import { polish, normalizeLoudness, measureLufs, detectHum, type HumMode, type LoudnessTarget } from "@/lib/audio/dsp";
import { encodeWav } from "@/lib/audio/wav";
import { replaceVideoAudio, stopFFmpeg, probeMedia, type OutFormat, type AudioTrack } from "@/lib/audio/ffmpeg";
import { exportAudio, FORMAT_OPTIONS, QUALITY_OPTIONS, RATE_OPTIONS, CHANNEL_OPTIONS, isLossless, type SampleRate, type Channels } from "@/lib/audio/export";
import { deEss, gate } from "@/lib/audio/fx";
import { isSilent, peakOf, dbOf } from "@/lib/audio/edit";
import { computePeaks, noiseFloorDb } from "@/lib/audio/peaks";
import { usePlayer } from "@/lib/audio/usePlayer";
import { duration as durOf, type Audio } from "@/lib/audio/types";
import { formatBytes, formatTime, outName, download } from "@/lib/format";
import { PRESETS, type StudioSettings } from "@/lib/presets";


type Props = {
  /** audio: download audio; video: put the clean sound back into the video. */
  mode?: "audio" | "video";
  preset?: StudioSettings;
  cta?: string;
  /** Heading inside the drop zone. */
  dropTitle?: string;
};

type Phase = "idle" | "decoding" | "ready" | "processing" | "done" | "error";
type Stats = { floorBefore: number; floorAfter: number; lufsBefore: number; lufs: number; seconds: number; took: number };

const ACCEPT_AUDIO = "audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,.wma,.aiff,.aif,.amr,.webm,.mp4,.mov,.mkv";
const ACCEPT_VIDEO = "video/*,.mp4,.mov,.mkv,.webm,.m4v,.avi,.3gp";
const SAMPLE = { url: "/samples/noisy-voice.wav", name: "sample-voice-with-fan-and-hum.wav" };

export function NoiseStudio({ mode = "audio", preset = PRESETS.noise, cta = "Remove noise", dropTitle }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [stage, setStage] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [original, setOriginal] = useState<Audio | null>(null);
  const [result, setResult] = useState<Audio | null>(null);
  const [peaksA, setPeaksA] = useState<Float32Array | null>(null);
  const [peaksB, setPeaksB] = useState<Float32Array | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [humHz, setHumHz] = useState<50 | 60 | null>(null);
  const [s, setS] = useState<StudioSettings>(preset);
  const [appliedKey, setAppliedKey] = useState("");
  const [fmt, setFmt] = useState<OutFormat>(mode === "video" ? "m4a" : "mp3");
  const [kbps, setKbps] = useState("192");
  const [outRate, setOutRate] = useState<SampleRate>("keep");
  const [outCh, setOutCh] = useState<Channels>("keep");
  const [tracks, setTracks] = useState<AudioTrack[]>([]);
  const [track, setTrack] = useState("0");
  const [exporting, setExporting] = useState<null | { label: string; p: number | null }>(null);
  const player = usePlayer();
  const runId = useRef(0);
  const panel = useRef<HTMLDivElement>(null);

  const settingsKey = JSON.stringify(s);
  const dirty = phase === "done" && appliedKey !== settingsKey;
  const busy = phase === "decoding" || phase === "processing" || !!exporting;
  const isVideo = !!file && isVideoFile(file);
  const set = <K extends keyof StudioSettings>(k: K, v: StudioSettings[K]) => setS((p) => ({ ...p, [k]: v }));

  const resetAll = useCallback(() => {
    runId.current++;
    cancelDenoise();
    player.reset();
    setFile(null);
    setFileName("");
    setOriginal(null);
    setResult(null);
    setPeaksA(null);
    setPeaksB(null);
    setStats(null);
    setHumHz(null);
    setPhase("idle");
    setError("");
    setExporting(null);
  }, [player]);

  const loadAudio = useCallback(
    async (getAudio: () => Promise<Audio>, name: string, f: File | null) => {
      const id = ++runId.current;
      player.reset();
      setFile(f);
      setFileName(name);
      setResult(null);
      setPeaksB(null);
      setStats(null);
      setError("");
      setPhase("decoding");
      setStage("Reading your file…");
      setProgress(null);
      try {
        const a = await getAudio();
        if (id !== runId.current) return;
        if (durOf(a) > 3 * 3600) throw new Error("That's over 3 hours. Please trim it into shorter parts first.");
        setOriginal(a);
        setPeaksA(computePeaks(a));
        setHumHz(detectHum(a));
        player.load("a", a);
        setPhase("ready");
        requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
      } catch (e) {
        if (id !== runId.current) return;
        setError(e instanceof Error ? e.message : "Couldn't read this file.");
        setPhase("error");
      }
    },
    [player],
  );

  const onFiles = (files: File[]) => {
    const f = files[0];
    if (!f) return;
    if (f.size > 2 * 1024 * 1024 * 1024) {
      setError("Files up to 2 GB work best in the browser. Please trim or compress this one first.");
      setPhase("error");
      return;
    }
    setTracks([]);
    setTrack("0");
    void loadAudio(
      async () => {
        if (isVideoFile(f)) {
          setStage("Loading the media engine…");
          const info = await probeMedia(f).catch(() => null);
          if (info && !info.tracks.length) throw new Error("This video has no audio track.");
          if (info) setTracks(info.tracks);
        }
        return decodeFile(f, setStage);
      },
      f.name,
      f,
    );
  };

  const switchTrack = (v: string) => {
    if (!file) return;
    setTrack(v);
    void loadAudio(() => decodeFile(file, setStage, Number(v)), file.name, file);
  };

  const process = useCallback(async () => {
    if (!original) return;
    const id = ++runId.current;
    player.pause();
    setPhase("processing");
    setError("");
    setProgress(null);
    const t0 = performance.now();
    try {
      let channels = original.channels;
      if (s.strength > 0) {
        channels = await denoise(original.channels, s.engine, s.strength, {
          onStage: (st) => id === runId.current && (setStage(st), setProgress(null)),
          onDownload: (l, t) => id === runId.current && (setStage(`Downloading the AI engine (one time, ${formatBytes(t)})…`), setProgress(l / t)),
          onProgress: (v) => id === runId.current && (setStage("Removing noise…"), setProgress(v)),
        });
      }
      if (id !== runId.current) return;
      setStage("Polishing the voice…");
      setProgress(null);
      await new Promise((r) => setTimeout(r, 30));
      let polished = await polish({ channels, sampleRate: original.sampleRate }, s, humHz);
      if (s.deess) polished = deEss(polished);
      if (s.gate) polished = gate(polished);
      const { audio } = normalizeLoudness(polished, s.loudness);
      if (id !== runId.current) return;
      setResult(audio);
      setPeaksB(computePeaks(audio));
      player.load("b", audio);
      player.setTrack("b");
      setStats({
        floorBefore: noiseFloorDb(original),
        floorAfter: noiseFloorDb(audio),
        lufsBefore: measureLufs(original),
        lufs: measureLufs(audio),
        seconds: durOf(original),
        took: (performance.now() - t0) / 1000,
      });
      setAppliedKey(JSON.stringify(s));
      setPhase("done");
    } catch (e) {
      if (id !== runId.current) return;
      setError(e instanceof Error ? e.message : "Something went wrong while cleaning.");
      setPhase("error");
    }
  }, [original, s, humHz, player]);

  const cancel = () => {
    runId.current++;
    cancelDenoise();
    stopFFmpeg();
    setExporting(null);
    setPhase(result ? "done" : "ready");
  };

  const saveAudio = async () => {
    if (!result) return;
    try {
      setExporting({ label: `Encoding ${fmt.toUpperCase()}…`, p: null });
      const blob = await exportAudio(result, { fmt, kbps: Number(kbps), rate: outRate, channels: outCh }, (p) => setExporting({ label: `Encoding ${fmt.toUpperCase()}…`, p }));
      download(blob, outName(fileName, "clean", fmt));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save the file.");
    } finally {
      setExporting(null);
    }
  };

  const exportVideo = async () => {
    if (!result || !file) return;
    try {
      setExporting({ label: "Putting the clean audio back into your video…", p: null });
      const { blob, ext } = await replaceVideoAudio(file, encodeWav(result), (p) => setExporting({ label: "Putting the clean audio back into your video…", p }));
      download(blob, outName(fileName, "clean audio", ext));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save the video.");
    } finally {
      setExporting(null);
    }
  };

  // space toggles playback when the studio is open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || !original) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, select, textarea, button, [role=slider]")) return;
      e.preventDefault();
      player.toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [original, player]);

  const silent = useMemo(() => (original ? isSilent(original) : false), [original]);
  const progressFrac = player.duration ? player.time / player.duration : 0;
  // how much quieter the background got compared with the voice, so a loudness boost does not hide it
  const reduction = stats ? Math.max(0, Math.round(isFinite(stats.lufsBefore) && isFinite(stats.lufs) ? stats.lufs - stats.floorAfter - (stats.lufsBefore - stats.floorBefore) : stats.floorBefore - stats.floorAfter)) : 0;
  const humLabel = humHz ? `${humHz} Hz hum found` : "No hum found";

  const engineOptions = useMemo(
    () => [
      { id: "ai" as const, label: (<><Sparkles className="h-3.5 w-3.5" /> AI Studio</>) },
      { id: "fast" as const, label: (<><Zap className="h-3.5 w-3.5" /> Fast</>) },
    ],
    [],
  );

  // ── Empty state ──
  if (phase === "idle" || (phase === "error" && !original) || (phase === "decoding" && !original)) {
    return (
      <div className="panel overflow-hidden p-3 sm:p-4" ref={panel}>
        {phase === "decoding" ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center gap-5 rounded-[22px] bg-[color:var(--bg-alt)] px-6 text-center sm:min-h-[340px]">
            <Loader2 className="h-8 w-8 animate-spin text-[color:var(--fg)]" />
            <div className="w-full max-w-sm">
              <ProgressBar value={null} label={stage} sub={fileName} />
            </div>
          </div>
        ) : (
          <DropZone
            onFiles={onFiles}
            accept={mode === "video" ? ACCEPT_VIDEO : ACCEPT_AUDIO}
            title={dropTitle ?? (mode === "video" ? "Drop a video to clean its audio" : "Drop your audio or video")}
            subtitle={
              mode === "video"
                ? "We clean the sound and give the same video back. The picture is copied untouched. Nothing is uploaded."
                : "AI removes fan, AC, traffic, hiss and hum from your voice. Everything runs in your browser."
            }
            formats={mode === "video" ? "MP4, MOV, MKV, WEBM, AVI · up to 2 GB" : "MP3, WAV, M4A, AAC, OGG, OPUS, FLAC, MP4, MOV, MKV, WEBM · up to 2 GB"}
          >
            {mode === "audio" && (
              <button type="button" className="btn btn-secondary h-12 px-5 text-[14px]" onClick={() => void loadAudio(() => decodeUrl(SAMPLE.url), SAMPLE.name, null)}>
                <Play className="h-4 w-4" /> Try a sample
              </button>
            )}
          </DropZone>
        )}
        {phase === "error" && <ErrorNote message={error} onClose={resetAll} />}
      </div>
    );
  }

  // ── Studio ──
  return (
    <div className="panel overflow-hidden" ref={panel}>
      {/* file bar */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 border-b border-[color:var(--border)] px-4 py-3 sm:px-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[color:var(--card-alt)] text-[color:var(--fg)]">
          {isVideo ? <FileVideo className="h-5 w-5" /> : <FileAudio className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold text-[color:var(--fg)]">{fileName}</p>
          <p className="truncate text-[12px] text-[color:var(--subtle)]">
            {formatTime(player.duration)}
            {file ? ` · ${formatBytes(file.size)}` : ""}
            {original ? ` · ${original.channels.length === 1 ? "mono" : "stereo"}` : ""}
          </p>
        </div>
        {tracks.length > 1 && (
          <div className="order-last w-full sm:order-none sm:w-[230px]">
            <Select size="sm" value={track} onChange={switchTrack} options={tracks.map((t) => ({ id: String(t.index), label: t.label }))} disabled={busy} />
          </div>
        )}
        <button type="button" className="btn btn-ghost h-9 shrink-0 px-2.5 text-[13px] sm:px-3" onClick={resetAll} disabled={busy} aria-label="Open a new file">
          <RotateCcw className="h-3.5 w-3.5" /> <span className="hidden sm:inline">New file</span>
        </button>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* left: waveform, player, result */}
        <div className="min-w-0 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={player.toggle}
                disabled={!original}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[color:var(--fg)] text-white shadow-[var(--shadow-md)] transition-transform active:scale-95"
                aria-label={player.playing ? "Pause" : "Play"}
              >
                {player.playing ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="ml-0.5 h-4 w-4" fill="currentColor" />}
              </button>
              <span className="font-mono text-[13px] tabular-nums text-[color:var(--muted)]">
                {formatTime(player.time)} <span className="text-[color:var(--subtle)]">/ {formatTime(player.duration)}</span>
              </span>
            </div>
            <div className="w-full sm:w-[230px]">
              <Segmented
                size="sm"
                value={player.track}
                onChange={player.setTrack}
                disabled={!result}
                options={[
                  { id: "a", label: "Original" },
                  { id: "b", label: (<><Sparkles className="h-3 w-3" /> Cleaned</>) },
                ]}
              />
            </div>
          </div>

          <div className="relative mt-5 rounded-2xl border border-[color:var(--border)] bg-[color:var(--bg-alt)] px-3 py-4 sm:px-4">
            <Waveform peaks={peaksA} overlay={result ? peaksB : null} progress={progressFrac} onSeek={(f) => player.seek(f * player.duration)} height={150} />
            {phase === "processing" && (
              <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-white/85 px-6 backdrop-blur-[2px]">
                <div className="w-full max-w-sm">
                  <ProgressBar value={progress} label={stage} sub={progress == null ? "Working…" : undefined} />
                  <button type="button" onClick={cancel} className="btn btn-ghost mx-auto mt-3 h-8 px-3 text-[12px]">
                    <X className="h-3.5 w-3.5" /> Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-[color:var(--subtle)]">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-3 rounded-sm bg-[#d4d4d4]" /> Original</span>
            {result && <span className="inline-flex items-center gap-1.5"><span className="h-2 w-3 rounded-sm bg-[#0a0a0a]" /> Cleaned</span>}
            <span className="sm:hidden">Tap the waveform to jump</span>
            <span className="hidden sm:inline">Click the waveform to jump · Space to play</span>
          </div>

          {/* phones: the main action right under the waveform, settings follow below */}
          {(phase === "ready" || (phase === "done" && dirty)) && original && (
            <div className="mt-4 lg:hidden">
              <button type="button" className="btn btn-primary h-12 w-full text-[15px]" onClick={process} disabled={busy}>
                <Sparkles className="h-4 w-4" /> {phase === "done" ? "Apply changes" : cta}
              </button>
              <p className="mt-2 text-center text-[11.5px] text-[color:var(--subtle)]">Settings are below: strength, hum, clarity, loudness.</p>
            </div>
          )}

          {silent && original && (
            <div className="mt-4">
              <Notice>
                <b>This file&apos;s sound is silent</b> (loudest point {dbOf(peakOf(original)).toFixed(0)} dB). Nothing was recorded on this audio track, so there is no voice or noise to clean.
                {tracks.length > 1 ? " Try another audio track from the menu above." : " Check that the microphone was on when it was recorded."}
              </Notice>
            </div>
          )}

          {/* result */}
          {phase === "done" && stats && (
            <div className="mt-6 animate-fade-up">
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                <Stat big={`−${reduction} dB`} small="background noise" />
                <Stat big={isFinite(stats.lufs) ? `${stats.lufs.toFixed(1)}` : "–"} small="LUFS loudness" />
                <Stat big={`${Math.max(0.1, stats.seconds / Math.max(0.1, stats.took)).toFixed(1)}×`} small="faster than real time" />
              </div>

              <div className="mt-5 rounded-2xl border border-[color:var(--border)] p-4 sm:p-5">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>
                  <p className="text-[14px] font-semibold text-[color:var(--fg)]">Clean. Press play and switch Original ↔ Cleaned to compare.</p>
                </div>
                {mode === "video" && isVideo ? (
                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <button type="button" className="btn btn-primary h-11 px-5 text-[14px]" onClick={exportVideo} disabled={busy}>
                      <Download className="h-4 w-4" /> Download video
                    </button>
                    <button type="button" className="btn btn-secondary h-11 px-4 text-[13.5px]" onClick={saveAudio} disabled={busy}>
                      Audio only ({fmt.toUpperCase()})
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1fr_auto] xl:items-end">
                    <Select label="Format" value={fmt} onChange={setFmt} options={FORMAT_OPTIONS} disabled={busy} />
                    <Select label="Quality" value={isLossless(fmt) ? "lossless" : kbps} onChange={(v) => v !== "lossless" && setKbps(v)} disabled={busy || isLossless(fmt)} options={isLossless(fmt) ? [{ id: "lossless", label: "Lossless" }] : QUALITY_OPTIONS} />
                    <Select label="Sample rate" value={outRate} onChange={setOutRate} options={RATE_OPTIONS} disabled={busy} />
                    <Select label="Channels" value={outCh} onChange={setOutCh} options={CHANNEL_OPTIONS} disabled={busy} />
                    <button type="button" className="btn btn-primary h-10 px-5 text-[14px] sm:col-span-2 xl:col-span-1" onClick={saveAudio} disabled={busy}>
                      <Download className="h-4 w-4" /> Download
                    </button>
                  </div>
                )}
                {exporting && (
                  <div className="mt-4">
                    <ProgressBar value={exporting.p} label={exporting.label} sub={exporting.p == null ? "Loading the media engine (one time)…" : undefined} />
                  </div>
                )}
              </div>
            </div>
          )}
          {phase === "error" && original && <ErrorNote message={error} onClose={() => setPhase(result ? "done" : "ready")} />}
        </div>

        {/* right: settings */}
        <aside className="border-t border-[color:var(--border)] bg-[color:var(--bg-alt)] p-4 sm:p-5 lg:border-l lg:border-t-0">
          <p className="label">Noise engine</p>
          <div className="mt-2">
            <Segmented value={s.engine} onChange={(v) => set("engine", v)} options={engineOptions} disabled={busy} />
          </div>
          <p className="mt-2 text-[12px] leading-snug text-[color:var(--subtle)]">
            {s.engine === "ai"
              ? "DeepFilterNet3 AI: the cleanest voice. First run downloads the model once (34 MB)."
              : "RNNoise: small and quick, good for steady fan or AC noise and slower phones."}
          </p>

          <div className="mt-5">
            <div className="flex items-baseline justify-between">
              <p className="label">Strength</p>
              <span className="font-mono text-[12px] font-semibold text-[color:var(--fg)]">{s.strength}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={s.strength}
              disabled={busy}
              onChange={(e) => set("strength", Number(e.target.value))}
              style={{ "--fill": `${s.strength}%` } as React.CSSProperties}
              className="mt-2 w-full"
              aria-label="Noise removal strength"
            />
            <div className="flex justify-between text-[11px] text-[color:var(--subtle)]">
              <span>Natural</span>
              <span>Maximum</span>
            </div>
          </div>

          <div className="-mx-3 mt-4 space-y-0.5">
            <ToggleRow label="Remove hum" hint={s.hum === "off" ? "Electrical buzz from fans, lights, cables" : s.hum === "auto" ? `Auto · ${humLabel}` : `${s.hum} Hz and harmonics`} on={s.hum !== "off"} onChange={(v) => set("hum", (v ? "auto" : "off") as HumMode)} disabled={busy} />
            <ToggleRow label="Cut rumble" hint="Low thumps, wind and handling noise" on={s.rumble} onChange={(v) => set("rumble", v)} disabled={busy} />
            <ToggleRow label="Voice clarity" hint="Less mud, more presence and air" on={s.clarity} onChange={(v) => set("clarity", v)} disabled={busy} />
            <ToggleRow label="Leveler" hint="Evens out loud and quiet words" on={s.leveler} onChange={(v) => set("leveler", v)} disabled={busy} />
          </div>

          <div className="mt-4">
            <Select
              label="Loudness"
              value={s.loudness}
              onChange={(v) => set("loudness", v as LoudnessTarget)}
              disabled={busy}
              options={[
                { id: "off", label: "Keep as is" },
                { id: "-14", label: "−14 LUFS", hint: "YouTube, Instagram, Spotify" },
                { id: "-16", label: "−16 LUFS", hint: "Podcasts, Apple" },
                { id: "-19", label: "−19 LUFS", hint: "Calm voice-over" },
                { id: "-23", label: "−23 LUFS", hint: "Broadcast TV" },
              ]}
            />
          </div>

          <div className="mt-4">
            <Collapsible title="Advanced" hint="Hum frequency, de-esser, silence gate">
              <Select
                label="Hum frequency"
                value={s.hum}
                onChange={(v) => set("hum", v)}
                disabled={busy}
                options={[
                  { id: "auto", label: "Auto detect", hint: humHz ? `Found ${humHz} Hz in this file` : "No hum found in this file" },
                  { id: "50", label: "50 Hz", hint: "India, Europe, Asia, Africa, Australia" },
                  { id: "60", label: "60 Hz", hint: "USA, Canada, parts of South America" },
                  { id: "off", label: "Off" },
                ]}
              />
              <div className="-mx-3">
                <ToggleRow label="De-esser" hint="Softens harsh S and SH sounds" on={!!s.deess} onChange={(v) => set("deess", v)} disabled={busy} />
                <ToggleRow label="Silence gate" hint="Makes pauses between words fully quiet" on={!!s.gate} onChange={(v) => set("gate", v)} disabled={busy} />
              </div>
            </Collapsible>
          </div>

          <button type="button" className="btn btn-primary mt-6 h-12 w-full text-[15px]" onClick={process} disabled={!original || busy || (phase === "done" && !dirty)}>
            {phase === "processing" ? <Loader2 className="h-4 w-4 animate-spin" /> : phase === "done" && !dirty ? <Check className="h-4 w-4" /> : <Wand2 className="h-4 w-4" />}
            {phase === "processing" ? "Working…" : phase === "done" ? (dirty ? "Apply changes" : "Done") : cta}
          </button>
          <p className="mt-3 flex items-start gap-1.5 text-[11.5px] leading-snug text-[color:var(--subtle)]">
            <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-emerald-600" /> Private: your file never leaves this device.
          </p>
        </aside>
      </div>
    </div>
  );
}

function Stat({ big, small }: { big: string; small: string }) {
  return (
    <div className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--card)] px-3 py-3 text-center sm:px-4 sm:py-4">
      <p className="font-display text-[20px] font-bold tracking-tight text-[color:var(--fg)] sm:text-[24px]">{big}</p>
      <p className="mt-0.5 text-[11px] text-[color:var(--subtle)] sm:text-[12px]">{small}</p>
    </div>
  );
}

function ErrorNote({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div className="m-3 mt-4 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800" role="alert">
      <Info className="mt-0.5 h-4 w-4 shrink-0" />
      <p className="flex-1">{message}</p>
      <button type="button" onClick={onClose} className="shrink-0 rounded-lg p-1 hover:bg-red-100" aria-label="Dismiss">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export const StudioIcon = AudioLines;
