/** Voice effects that keep the length the same (so Original/Cleaned stay in sync). */
import type { Audio } from "./types";

/** RBJ biquad high-pass, run in place over a copy. */
function highpass(x: Float32Array, freq: number, rate: number, q = 0.707): Float32Array {
  const w = (2 * Math.PI * freq) / rate;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  const a0 = 1 + alpha;
  const b0 = (1 + cos) / 2 / a0;
  const b1 = -(1 + cos) / a0;
  const b2 = b0;
  const a1 = (-2 * cos) / a0;
  const a2 = (1 - alpha) / a0;
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = v;
    y[i] = v;
  }
  return y;
}

const coef = (sec: number, rate: number) => Math.exp(-1 / (sec * rate));

/**
 * De-esser: turns down the 5 kHz+ band only while it is loud compared with the whole voice
 * (harsh "s", "sh", "t" sounds), leaving the rest of the voice untouched.
 */
export function deEss(a: Audio, amount = 0.6): Audio {
  const r = a.sampleRate;
  const atk = coef(0.001, r);
  const rel = coef(0.06, r);
  return {
    sampleRate: r,
    channels: a.channels.map((x) => {
      const hi = highpass(highpass(x, 5000, r), 5000, r);
      const out = new Float32Array(x.length);
      let eh = 0;
      let ef = 0;
      let g = 1;
      for (let i = 0; i < x.length; i++) {
        const h = Math.abs(hi[i]);
        const f = Math.abs(x[i]);
        eh = h > eh ? atk * eh + (1 - atk) * h : rel * eh + (1 - rel) * h;
        ef = f > ef ? atk * ef + (1 - atk) * f : rel * ef + (1 - rel) * f;
        // sibilant when the high band carries more than ~45 % of the level and isn't tiny
        const ratio = ef > 1e-5 ? eh / ef : 0;
        const target = eh > 0.004 && ratio > 0.45 ? Math.max(1 - amount, 0.45 / ratio) : 1;
        g = target < g ? 0.9 * g + 0.1 * target : 0.995 * g + 0.005 * target;
        out[i] = x[i] - hi[i] * (1 - g);
      }
      return out;
    }),
  };
}

/**
 * Silence gate (downward expander): between words, where only leftover noise or breaths remain,
 * the level is pulled down by up to `depthDb`. Threshold follows the recording's own noise floor.
 */
export function gate(a: Audio, depthDb = 18): Audio {
  const r = a.sampleRate;
  const n = a.channels[0].length;
  // 10 ms RMS envelope across channels
  const win = Math.round(r * 0.01);
  const nw = Math.ceil(n / win);
  const rms = new Float32Array(nw);
  for (let w = 0; w < nw; w++) {
    let s = 0;
    let c = 0;
    for (const ch of a.channels) for (let i = w * win; i < Math.min(n, (w + 1) * win); i++) (s += ch[i] * ch[i]), c++;
    rms[w] = Math.sqrt(s / Math.max(1, c));
  }
  const sorted = Array.from(rms).filter((v) => v > 0).sort((x, y) => x - y);
  if (!sorted.length) return a;
  const floor = sorted[Math.floor(sorted.length * 0.1)];
  const loud = sorted[Math.floor(sorted.length * 0.9)];
  // halfway (in dB) between the noise floor and speech, at least 6 dB above the floor
  const th = Math.max(floor * 2, Math.sqrt(floor * loud) * 0.7);
  const minG = Math.pow(10, -depthDb / 20);
  // per-window target gain with 120 ms hold
  const tg = new Float32Array(nw);
  let hold = 0;
  for (let w = 0; w < nw; w++) {
    if (rms[w] >= th) hold = 12;
    tg[w] = hold > 0 ? 1 : Math.max(minG, Math.min(1, (rms[w] / th) ** 2));
    if (hold > 0) hold--;
  }
  // look-ahead: open 20 ms before speech starts
  for (let w = 0; w < nw - 2; w++) tg[w] = Math.max(tg[w], tg[w + 1], tg[w + 2]);
  const atk = coef(0.004, r);
  const rel = coef(0.12, r);
  const out = a.channels.map(() => new Float32Array(n));
  let g = 1;
  for (let i = 0; i < n; i++) {
    const t = tg[Math.floor(i / win)];
    g = t > g ? atk * g + (1 - atk) * t : rel * g + (1 - rel) * t;
    for (let c = 0; c < a.channels.length; c++) out[c][i] = a.channels[c][i] * g;
  }
  return { channels: out, sampleRate: r };
}
