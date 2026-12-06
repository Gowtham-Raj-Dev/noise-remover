/** Plain-JS audio editing on 48 kHz float channels: slice, join, fades, gain, silence detection. */
import type { Audio } from "./types";
import { measureLufs, limit } from "./dsp";

export const peakOf = (a: Audio) => {
  let p = 0;
  for (const ch of a.channels) for (let i = 0; i < ch.length; i++) {
    const v = ch[i] < 0 ? -ch[i] : ch[i];
    if (v > p) p = v;
  }
  return p;
};

export const dbOf = (v: number) => (v > 0 ? 20 * Math.log10(v) : -120);

/** True when the loudest sample is below −60 dBFS: nothing was recorded. */
export const isSilent = (a: Audio) => peakOf(a) < 0.001;

export function slice(a: Audio, startSec: number, endSec: number): Audio {
  const r = a.sampleRate;
  const s = Math.max(0, Math.round(startSec * r));
  const e = Math.min(a.channels[0].length, Math.round(endSec * r));
  return { channels: a.channels.map((c) => c.slice(s, Math.max(s, e))), sampleRate: r };
}

/** Removes [startSec, endSec) and crossfades the join over 10 ms so it never clicks. */
export function removeRange(a: Audio, startSec: number, endSec: number): Audio {
  const r = a.sampleRate;
  const S = Math.round(startSec * r);
  const E = Math.round(endSec * r);
  return {
    sampleRate: r,
    channels: a.channels.map((ch) => {
      const out = new Float32Array(ch.length - (E - S));
      out.set(ch.subarray(0, S));
      out.set(ch.subarray(E), S);
      const x = Math.min(Math.round(r * 0.01), S, ch.length - E);
      for (let i = 0; i < x; i++) {
        const k = i / x;
        out[S - x + i] = ch[S - x + i] * (1 - k) + ch[E - x + i] * k;
      }
      return out;
    }),
  };
}

/** Same channel count for every clip (mono clips are copied to both sides when any clip is stereo). */
function matchChannels(list: Audio[]): Audio[] {
  const n = Math.max(...list.map((a) => a.channels.length));
  return list.map((a) => (a.channels.length === n ? a : { ...a, channels: Array.from({ length: n }, (_, i) => a.channels[Math.min(i, a.channels.length - 1)]) }));
}

/** Joins clips in order with an optional silent gap or an equal-power crossfade between them. */
export function concat(list: Audio[], { gap = 0, crossfade = 0 }: { gap?: number; crossfade?: number } = {}): Audio {
  if (!list.length) return { channels: [new Float32Array(0)], sampleRate: 48000 };
  const clips = matchChannels(list);
  const r = clips[0].sampleRate;
  const G = Math.round(gap * r);
  const lens = clips.map((c) => c.channels[0].length);
  // crossfade can't be longer than half of the shorter neighbour
  const X = clips.map((_, i) => (i === 0 ? 0 : Math.min(Math.round(crossfade * r), Math.floor(lens[i - 1] / 2), Math.floor(lens[i] / 2))));
  let total = 0;
  clips.forEach((_, i) => (total += lens[i] - X[i] + (i > 0 && !X[i] ? G : 0)));
  const nch = clips[0].channels.length;
  const out = Array.from({ length: nch }, () => new Float32Array(total));
  let pos = 0;
  clips.forEach((c, i) => {
    if (i > 0) pos += X[i] ? -X[i] : G;
    for (let ch = 0; ch < nch; ch++) {
      const src = c.channels[ch];
      const dst = out[ch];
      const x = X[i];
      for (let k = 0; k < src.length; k++) {
        if (k < x) {
          const t = k / x;
          dst[pos + k] = dst[pos + k] * Math.cos((t * Math.PI) / 2) + src[k] * Math.sin((t * Math.PI) / 2);
        } else dst[pos + k] = src[k];
      }
    }
    pos += c.channels[0].length;
  });
  return { channels: out, sampleRate: r };
}

/** Linear-in-gain fades (in/out, seconds) plus a 64-sample de-click on both edges. */
export function fades(a: Audio, fadeIn: number, fadeOut: number): Audio {
  const r = a.sampleRate;
  return {
    sampleRate: r,
    channels: a.channels.map((c) => {
      const out = c.slice();
      const n = out.length;
      const fi = Math.min(n, Math.round(fadeIn * r));
      const fo = Math.min(n, Math.round(fadeOut * r));
      for (let i = 0; i < fi; i++) out[i] *= (i / fi) ** 2;
      for (let i = 0; i < fo; i++) out[n - 1 - i] *= (i / fo) ** 2;
      const d = Math.min(64, n);
      for (let i = 0; i < d; i++) {
        out[i] *= i / d;
        out[n - 1 - i] *= i / d;
      }
      return out;
    }),
  };
}

export function gain(a: Audio, db: number): Audio {
  if (!db) return a;
  const g = Math.pow(10, db / 20);
  return { sampleRate: a.sampleRate, channels: a.channels.map((c) => c.map((v) => v * g)) };
}

export function toMono(a: Audio): Audio {
  if (a.channels.length === 1) return a;
  const n = a.channels[0].length;
  const m = new Float32Array(n);
  for (const c of a.channels) for (let i = 0; i < n; i++) m[i] += c[i] / a.channels.length;
  return { channels: [m], sampleRate: a.sampleRate };
}

export function toStereo(a: Audio): Audio {
  return a.channels.length >= 2 ? a : { channels: [a.channels[0], a.channels[0].slice()], sampleRate: a.sampleRate };
}

export function reverse(a: Audio): Audio {
  return { sampleRate: a.sampleRate, channels: a.channels.map((c) => c.slice().reverse()) };
}

export type Normalize = "off" | "peak" | "-14" | "-16" | "-19" | "-23";

/** Peak to −1 dBFS, or loudness to a LUFS target with a −1 dB limiter. */
export function normalize(a: Audio, mode: Normalize): Audio {
  if (mode === "off") return a;
  if (mode === "peak") {
    const p = peakOf(a);
    return p > 0 ? gain(a, -1 - dbOf(p)) : a;
  }
  const l = measureLufs(a);
  if (!isFinite(l)) return a;
  return limit(gain(a, Number(mode) - l), -1);
}

/** Loudest/quietest-safe peak guard used before encoding: pulls down anything that would clip. */
export function guardPeak(a: Audio): Audio {
  const p = peakOf(a);
  return p > 0.999 ? gain(a, dbOf(0.98) - dbOf(p)) : a;
}

/**
 * Silent stretches (quieter than `thresholdDb` for at least `minLen` seconds), as [start, end] seconds.
 * Uses 10 ms RMS windows across all channels.
 */
export function findSilences(a: Audio, thresholdDb = -40, minLen = 0.6): [number, number][] {
  const r = a.sampleRate;
  const win = Math.round(r * 0.01);
  const n = Math.floor(a.channels[0].length / win);
  const th = Math.pow(10, thresholdDb / 20);
  const out: [number, number][] = [];
  let runStart = -1;
  for (let w = 0; w <= n; w++) {
    let quiet = false;
    if (w < n) {
      let s = 0;
      for (const c of a.channels) for (let i = w * win; i < (w + 1) * win; i++) s += c[i] * c[i];
      quiet = Math.sqrt(s / (win * a.channels.length)) < th;
    }
    if (quiet && runStart < 0) runStart = w;
    if (!quiet && runStart >= 0) {
      if ((w - runStart) * 0.01 >= minLen) out.push([runStart * 0.01, w * 0.01]);
      runStart = -1;
    }
  }
  return out;
}

/** Split points in the middle of each silence, skipping silences touching the start or end. */
export function splitPointsAtSilence(a: Audio, thresholdDb: number, minLen: number): number[] {
  const dur = a.channels[0].length / a.sampleRate;
  return findSilences(a, thresholdDb, minLen)
    .filter(([s, e]) => s > 0.05 && e < dur - 0.05)
    .map(([s, e]) => (s + e) / 2);
}

/** Cuts silence off the start and end (keeps 80 ms of air). */
export function trimSilenceEdges(a: Audio, thresholdDb = -45): Audio {
  const dur = a.channels[0].length / a.sampleRate;
  const sil = findSilences(a, thresholdDb, 0.05);
  let s = 0;
  let e = dur;
  if (sil.length && sil[0][0] <= 0.01) s = Math.max(0, sil[0][1] - 0.08);
  const last = sil[sil.length - 1];
  if (last && last[1] >= dur - 0.02) e = Math.min(dur, last[0] + 0.08);
  return e - s > 0.1 ? slice(a, s, e) : a;
}

export const durationOf = (a: Audio) => a.channels[0].length / a.sampleRate;
