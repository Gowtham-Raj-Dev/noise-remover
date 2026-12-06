import type { Audio } from "./types";
import { encodeWav } from "./wav";
import { runFFmpeg, codecArgs, FORMATS, type OutFormat } from "./ffmpeg";
import { toMono, toStereo, guardPeak } from "./edit";

export type SampleRate = "keep" | "48000" | "44100" | "32000" | "22050" | "16000";
export type Channels = "keep" | "1" | "2";

export type ExportOptions = {
  fmt: OutFormat;
  kbps: number;
  rate?: SampleRate;
  channels?: Channels;
  /** 0.5–2, pitch kept (FFmpeg atempo). */
  speed?: number;
  meta?: { title?: string; artist?: string; album?: string };
};

export const RATE_OPTIONS: { id: SampleRate; label: string; hint?: string }[] = [
  { id: "keep", label: "Original", hint: "48 kHz" },
  { id: "44100", label: "44.1 kHz", hint: "CD and music standard" },
  { id: "32000", label: "32 kHz" },
  { id: "22050", label: "22 kHz", hint: "Smaller files" },
  { id: "16000", label: "16 kHz", hint: "Speech only, smallest" },
];

export const CHANNEL_OPTIONS: { id: Channels; label: string; hint?: string }[] = [
  { id: "keep", label: "Original" },
  { id: "2", label: "Stereo" },
  { id: "1", label: "Mono", hint: "Half the size, best for voice" },
];

export const QUALITY_OPTIONS = [
  { id: "320", label: "320 kbps", hint: "Best quality" },
  { id: "256", label: "256 kbps" },
  { id: "192", label: "192 kbps", hint: "Great for voice and music" },
  { id: "160", label: "160 kbps" },
  { id: "128", label: "128 kbps", hint: "Small files" },
  { id: "96", label: "96 kbps" },
  { id: "64", label: "64 kbps", hint: "Voice notes" },
];

export const FORMAT_OPTIONS = FORMATS.map((f) => ({
  id: f.id,
  label: f.label,
  hint: { mp3: "Plays everywhere", wav: "Uncompressed, for editing", m4a: "iPhone, YouTube, small", flac: "Lossless, half of WAV", ogg: "Open format", opus: "Best for voice, WhatsApp" }[f.id],
}));

export const isLossless = (fmt: OutFormat) => !!FORMATS.find((f) => f.id === fmt)?.lossless;

/** atempo takes 0.5–2 per filter in older builds; chain filters for anything outside. */
export function atempo(speed: number): string {
  const parts: string[] = [];
  let s = speed;
  while (s > 2) (parts.push("atempo=2"), (s /= 2));
  while (s < 0.5) (parts.push("atempo=0.5"), (s /= 0.5));
  parts.push(`atempo=${s.toFixed(4)}`);
  return parts.join(",");
}

/** Audio → file blob in the chosen format, applying channels, sample rate, speed and tags. */
export async function exportAudio(a: Audio, o: ExportOptions, onProgress?: (p: number) => void): Promise<Blob> {
  let x = guardPeak(a);
  if (o.channels === "1") x = toMono(x);
  else if (o.channels === "2") x = toStereo(x);
  const wav = encodeWav(x);
  const speed = o.speed ?? 1;
  const rate = o.rate ?? "keep";
  const meta = Object.entries(o.meta ?? {}).filter(([, v]) => v && v.trim());
  if (o.fmt === "wav" && rate === "keep" && speed === 1 && !meta.length) return wav;
  const mime = FORMATS.find((f) => f.id === o.fmt)?.mime ?? "application/octet-stream";
  const out = await runFFmpeg(
    [{ name: "in.wav", data: wav }],
    `out.${o.fmt}`,
    ([p]) => [
      "-i",
      p,
      ...(speed !== 1 ? ["-af", atempo(speed)] : []),
      ...(rate !== "keep" ? ["-ar", rate] : o.fmt === "opus" ? ["-ar", "48000"] : []),
      ...meta.flatMap(([k, v]) => ["-metadata", `${k}=${v!.trim()}`]),
      ...codecArgs(o.fmt, o.kbps),
    ],
    onProgress,
  );
  return new Blob([out as Uint8Array<ArrayBuffer>], { type: mime });
}
