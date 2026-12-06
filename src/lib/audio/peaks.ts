import type { Audio } from "./types";

/** Max absolute value per bucket, across channels: what the waveform draws. */
export function computePeaks(a: Audio, buckets = 1600): Float32Array {
  const len = a.channels[0].length;
  const out = new Float32Array(buckets);
  const step = len / buckets;
  for (let b = 0; b < buckets; b++) {
    const s = Math.floor(b * step);
    const e = Math.min(len, Math.floor((b + 1) * step));
    let m = 0;
    for (const ch of a.channels) for (let i = s; i < e; i += 2) {
      const v = ch[i] < 0 ? -ch[i] : ch[i];
      if (v > m) m = v;
    }
    out[b] = m;
  }
  return out;
}

/** Peaks for a window [f0, f1] (fractions of the file), so a zoomed waveform shows real detail. */
export function computePeaksRange(a: Audio, f0: number, f1: number, buckets = 2400): Float32Array {
  const len = a.channels[0].length;
  const s0 = Math.floor(f0 * len);
  const s1 = Math.max(s0 + 1, Math.floor(f1 * len));
  const out = new Float32Array(buckets);
  const step = (s1 - s0) / buckets;
  const stride = step > 64 ? 2 : 1;
  for (let b = 0; b < buckets; b++) {
    const s = s0 + Math.floor(b * step);
    const e = Math.min(len, Math.max(s + 1, s0 + Math.floor((b + 1) * step)));
    let m = 0;
    for (const ch of a.channels) for (let i = s; i < e; i += stride) {
      const v = ch[i] < 0 ? -ch[i] : ch[i];
      if (v > m) m = v;
    }
    out[b] = m;
  }
  return out;
}

/** Rough noise floor in dBFS: the quiet 10 % of 50 ms windows. Used for the before/after numbers. */
export function noiseFloorDb(a: Audio): number {
  const ch = a.channels[0];
  const win = Math.round(a.sampleRate * 0.05);
  const rms: number[] = [];
  for (let s = 0; s + win <= ch.length; s += win) {
    let sum = 0;
    for (let i = s; i < s + win; i += 2) sum += ch[i] * ch[i];
    rms.push(Math.sqrt(sum / (win / 2)));
  }
  if (!rms.length) return -Infinity;
  rms.sort((x, y) => x - y);
  const q = rms.slice(0, Math.max(1, Math.floor(rms.length * 0.1)));
  const m = q.reduce((x, y) => x + y, 0) / q.length;
  return m > 0 ? 20 * Math.log10(m) : -100;
}
