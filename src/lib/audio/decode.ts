import { RATE, type Audio } from "./types";
import { extractAudioWav } from "./ffmpeg";

const VIDEO_EXT = /\.(mp4|m4v|mov|mkv|webm|avi|wmv|flv|3gp|mts|m2ts|ts|mpg|mpeg)$/i;
export const isVideoFile = (f: File) => f.type.startsWith("video/") || VIDEO_EXT.test(f.name);

/** Down-mixes surround to stereo (dialogue lives in the centre channel, so it is kept). */
function toStereo(buf: AudioBuffer, mono: boolean): Float32Array[] {
  const n = buf.numberOfChannels;
  const ch = (i: number) => buf.getChannelData(i);
  let out: Float32Array[];
  if (n === 1) out = [ch(0).slice()];
  else if (n === 2) out = [ch(0).slice(), ch(1).slice()];
  else {
    // 5.1 order in Web Audio: L, R, C, LFE, SL, SR
    const len = buf.length;
    const L = new Float32Array(len);
    const R = new Float32Array(len);
    const c = n >= 3 ? ch(2) : null;
    const sl = n >= 6 ? ch(4) : null;
    const sr = n >= 6 ? ch(5) : null;
    const l0 = ch(0);
    const r0 = ch(1);
    for (let i = 0; i < len; i++) {
      const cc = c ? c[i] * 0.707 : 0;
      L[i] = (l0[i] + cc + (sl ? sl[i] * 0.707 : 0)) * 0.6;
      R[i] = (r0[i] + cc + (sr ? sr[i] * 0.707 : 0)) * 0.6;
    }
    out = [L, R];
  }
  if (mono && out.length === 2) {
    const m = new Float32Array(out[0].length);
    for (let i = 0; i < m.length; i++) m[i] = (out[0][i] + out[1][i]) * 0.5;
    out = [m];
  }
  return out;
}

async function decodeBytes(bytes: ArrayBuffer): Promise<AudioBuffer> {
  // An OfflineAudioContext decodes straight to its own rate, so everything arrives at 48 kHz.
  const ctx = new OfflineAudioContext(1, 1, RATE);
  return ctx.decodeAudioData(bytes);
}

/** Longer than this, stereo is folded to mono to keep memory sane (voice doesn't need stereo). */
const MONO_AFTER_SEC = 20 * 60;

/**
 * Any audio or video file → 48 kHz float channels. Audio goes through the browser's own decoder;
 * video (or anything the browser can't read) goes through FFmpeg, which pulls the audio track out.
 */
export async function decodeFile(file: File, onStage?: (s: string) => void, track = 0): Promise<Audio> {
  let buf: AudioBuffer | null = null;
  if (track === 0 && !isVideoFile(file) && file.size < 400 * 1024 * 1024) {
    try {
      onStage?.("Reading audio…");
      buf = await decodeBytes(await file.arrayBuffer());
    } catch {
      buf = null;
    }
  }
  if (!buf) {
    onStage?.("Loading the media engine…");
    const wav = await extractAudioWav(file, () => onStage?.("Pulling the audio out…"), track);
    onStage?.("Reading audio…");
    buf = await decodeBytes(wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength) as ArrayBuffer);
  }
  if (!buf || buf.length === 0) throw new Error("This file has no audio track.");
  return { channels: toStereo(buf, buf.duration > MONO_AFTER_SEC), sampleRate: RATE };
}

/** Decodes a file we ship (the sample) from a URL. */
export async function decodeUrl(url: string): Promise<Audio> {
  const bytes = await fetch(url).then((r) => r.arrayBuffer());
  const buf = await decodeBytes(bytes);
  return { channels: toStereo(buf, false), sampleRate: RATE };
}
