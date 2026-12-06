/**
 * FFmpeg.wasm, self-hosted under /ffmpeg/ (copied from node_modules by scripts/copy-assets.mjs).
 * Input files are mounted with WORKERFS, so even a big video is read straight from disk instead of
 * being copied into the wasm memory first.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type FF = {
  loaded: boolean;
  load(o: { coreURL: string; wasmURL: string }): Promise<boolean>;
  exec(args: string[]): Promise<number>;
  writeFile(path: string, data: Uint8Array): Promise<boolean>;
  readFile(path: string): Promise<Uint8Array | string>;
  deleteFile(path: string): Promise<boolean>;
  createDir(path: string): Promise<boolean>;
  deleteDir(path: string): Promise<boolean>;
  mount(type: string, opts: { files?: File[]; blobs?: { name: string; data: Blob }[] }, path: string): Promise<boolean>;
  unmount(path: string): Promise<boolean>;
  on(ev: "progress", cb: (e: { progress: number; time: number }) => void): void;
  on(ev: "log", cb: (e: { type: string; message: string }) => void): void;
  off(ev: string, cb: (...a: any[]) => void): void;
  terminate(): void;
};

let instance: FF | null = null;
let loading: Promise<FF> | null = null;

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Couldn't load the media engine."));
    document.head.appendChild(s);
  });
}

export async function getFFmpeg(): Promise<FF> {
  if (instance?.loaded) return instance;
  if (loading) return loading;
  loading = (async () => {
    await loadScript("/ffmpeg/ffmpeg.js");
    const Cls = (window as any).FFmpegWASM?.FFmpeg;
    if (!Cls) throw new Error("The media engine failed to start.");
    const ff: FF = new Cls();
    await ff.load({ coreURL: `${location.origin}/ffmpeg/ffmpeg-core.js`, wasmURL: `${location.origin}/ffmpeg/ffmpeg-core.wasm` });
    instance = ff;
    return ff;
  })();
  try {
    return await loading;
  } finally {
    loading = null;
  }
}

/** Throws away the running FFmpeg (used by Cancel); the next call loads a fresh one. */
export function stopFFmpeg() {
  try {
    instance?.terminate();
  } catch {}
  instance = null;
  loading = null;
}

let jobId = 0;

/**
 * Mounts `inputs` read-only at /in<N>/, runs FFmpeg with `args(paths)`, returns the output bytes.
 * `onProgress` gets 0..1 (FFmpeg's own estimate).
 */
export async function runFFmpeg(
  inputs: (File | { name: string; data: Blob })[],
  output: string,
  args: (inputPaths: string[]) => string[],
  onProgress?: (p: number) => void,
): Promise<Uint8Array> {
  const ff = await getFFmpeg();
  const dir = `/in${++jobId}`;
  await ff.createDir(dir);
  const files = inputs.filter((f): f is File => f instanceof File);
  const blobs = inputs.filter((f): f is { name: string; data: Blob } => !(f instanceof File));
  // WORKERFS wants unique names; prefix each with its index
  const named = files.map((f, i) => new File([f], `${i}_${safeName(f.name)}`, { type: f.type }));
  const namedBlobs = blobs.map((b, i) => ({ name: `b${i}_${safeName(b.name)}`, data: b.data }));
  await ff.mount("WORKERFS", { files: named, blobs: namedBlobs }, dir);
  const paths = inputs.map((f) => {
    const fi = files.indexOf(f as File);
    return fi >= 0 ? `${dir}/${named[fi].name}` : `${dir}/${namedBlobs[blobs.indexOf(f as { name: string; data: Blob })].name}`;
  });
  const cb = (e: { progress: number }) => onProgress?.(Math.max(0, Math.min(1, e.progress)));
  ff.on("progress", cb);
  const logs: string[] = [];
  const logCb = (e: { message: string }) => {
    logs.push(e.message);
    if (logs.length > 40) logs.shift();
  };
  ff.on("log", logCb);
  try {
    const code = await ff.exec(["-hide_banner", "-y", ...args(paths), output]);
    if (code !== 0) throw new Error(friendlyError(logs));
    const data = await ff.readFile(output);
    if (typeof data === "string") throw new Error("Unexpected output from the media engine.");
    return data;
  } finally {
    ff.off("progress", cb);
    ff.off("log", logCb);
    await ff.deleteFile(output).catch(() => {});
    await ff.unmount(dir).catch(() => {});
    await ff.deleteDir(dir).catch(() => {});
  }
}

const safeName = (n: string) => n.replace(/[^\w.\-]+/g, "_").slice(-80) || "file";

function friendlyError(logs: string[]) {
  const text = logs.join("\n");
  if (/does not contain any stream|Output file #0 does not contain|matches no streams/i.test(text)) return "This file has no audio track.";
  if (/Invalid data found|could not find codec parameters|moov atom not found/i.test(text)) return "This file looks damaged or isn't a supported format.";
  if (/Encoder .* not found|Unknown encoder/i.test(text)) return "That output format isn't available in this browser build.";
  return "The media engine couldn't process this file.";
}

/** Any media file → 48 kHz stereo 16-bit WAV bytes (audio track `track`, 0 = first). */
export function extractAudioWav(file: File, onStart?: () => void, track = 0) {
  onStart?.();
  return runFFmpeg([file], "audio.wav", ([p]) => ["-i", p, "-vn", "-map", `0:a:${track}`, "-ac", "2", "-ar", "48000", "-c:a", "pcm_s16le"]);
}

export type AudioTrack = { index: number; label: string };

const LANGS: Record<string, string> = { eng: "English", tam: "Tamil", hin: "Hindi", tel: "Telugu", mal: "Malayalam", kan: "Kannada", ben: "Bengali", mar: "Marathi", urd: "Urdu", jpn: "Japanese", kor: "Korean", chi: "Chinese", zho: "Chinese", spa: "Spanish", fre: "French", fra: "French", ger: "German", deu: "German", ara: "Arabic", rus: "Russian", por: "Portuguese", ita: "Italian" };

/** Reads the container header: duration and the list of audio tracks (language, codec, channels). */
export async function probeMedia(file: File): Promise<{ duration: number; tracks: AudioTrack[] }> {
  const ff = await getFFmpeg();
  const dir = `/in${++jobId}`;
  await ff.createDir(dir);
  const named = new File([file], `0_${safeName(file.name)}`, { type: file.type });
  await ff.mount("WORKERFS", { files: [named] }, dir);
  const logs: string[] = [];
  const logCb = (e: { message: string }) => logs.push(e.message);
  ff.on("log", logCb);
  try {
    await ff.exec(["-hide_banner", "-i", `${dir}/${named.name}`]);
  } finally {
    ff.off("log", logCb);
    await ff.unmount(dir).catch(() => {});
    await ff.deleteDir(dir).catch(() => {});
  }
  let duration = 0;
  const tracks: AudioTrack[] = [];
  let last: AudioTrack | null = null;
  for (const line of logs) {
    const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(line);
    if (d) duration = +d[1] * 3600 + +d[2] * 60 + +d[3];
    const s = /Stream #\d+:\d+(?:\[[^\]]*\])?(?:\(([a-z]{2,3})\))?: (\w+): ([a-z0-9_]+)[^,]*(?:, (\d+) Hz)?(?:, ([^,]+))?/i.exec(line);
    if (s) {
      if (s[2] !== "Audio") {
        last = null;
        continue;
      }
      const lang = s[1] && s[1] !== "und" ? LANGS[s[1]] ?? s[1].toUpperCase() : "";
      const ch = (s[5] || "").trim().replace("(side)", "").trim();
      last = { index: tracks.length, label: [lang || `Track ${tracks.length + 1}`, s[3].toUpperCase(), ch].filter(Boolean).join(" · ") };
      tracks.push(last);
      continue;
    }
    const t = /^\s+title\s*:\s*(.+)$/.exec(line);
    if (t && last && !last.label.startsWith(t[1])) last.label = `${t[1].trim()} · ${last.label}`;
  }
  return { duration, tracks };
}

export type OutFormat = "wav" | "mp3" | "m4a" | "ogg" | "opus" | "flac";

export const FORMATS: { id: OutFormat; label: string; mime: string; lossless?: boolean }[] = [
  { id: "mp3", label: "MP3", mime: "audio/mpeg" },
  { id: "wav", label: "WAV", mime: "audio/wav", lossless: true },
  { id: "m4a", label: "M4A (AAC)", mime: "audio/mp4" },
  { id: "flac", label: "FLAC", mime: "audio/flac", lossless: true },
  { id: "ogg", label: "OGG (Vorbis)", mime: "audio/ogg" },
  { id: "opus", label: "OPUS", mime: "audio/ogg" },
];

/** FFmpeg codec arguments for a format at a bitrate (kbps). */
export function codecArgs(fmt: OutFormat, kbps: number): string[] {
  switch (fmt) {
    case "mp3":
      return ["-c:a", "libmp3lame", "-b:a", `${kbps}k`];
    case "m4a":
      return ["-c:a", "aac", "-b:a", `${kbps}k`];
    case "ogg":
      return ["-c:a", "libvorbis", "-b:a", `${kbps}k`];
    case "opus":
      return ["-c:a", "libopus", "-b:a", `${Math.min(kbps, 256)}k`];
    case "flac":
      return ["-c:a", "flac"];
    default:
      return ["-c:a", "pcm_s16le"];
  }
}

/** A WAV blob → another audio format. */
export async function encodeAudio(wav: Blob, fmt: OutFormat, kbps: number, onProgress?: (p: number) => void): Promise<Blob> {
  const mime = FORMATS.find((f) => f.id === fmt)?.mime ?? "application/octet-stream";
  if (fmt === "wav") return wav;
  const out = await runFFmpeg([{ name: "clean.wav", data: wav }], `out.${fmt}`, ([p]) => ["-i", p, ...codecArgs(fmt, kbps)], onProgress);
  return new Blob([out as Uint8Array<ArrayBuffer>], { type: mime });
}

/** Puts the cleaned audio back into the video: the picture is copied untouched, only the sound changes. */
export async function replaceVideoAudio(video: File, wav: Blob, onProgress?: (p: number) => void): Promise<{ blob: Blob; ext: string }> {
  const ext = (video.name.split(".").pop() || "mp4").toLowerCase();
  const webm = ext === "webm";
  const mkv = ext === "mkv";
  const outExt = webm ? "webm" : mkv ? "mkv" : "mp4";
  const audio = webm ? ["-c:a", "libopus", "-b:a", "160k"] : ["-c:a", "aac", "-b:a", "192k"];
  const out = await runFFmpeg(
    [video, { name: "clean.wav", data: wav }],
    `out.${outExt}`,
    ([v, a]) => ["-i", v, "-i", a, "-map", "0:v:0?", "-map", "1:a:0", "-c:v", "copy", ...audio, "-shortest", ...(outExt === "mp4" ? ["-movflags", "+faststart"] : [])],
    onProgress,
  );
  const mime = outExt === "webm" ? "video/webm" : outExt === "mkv" ? "video/x-matroska" : "video/mp4";
  return { blob: new Blob([out as Uint8Array<ArrayBuffer>], { type: mime }), ext: outExt };
}
