import { RATE, type Audio } from "./types";

export type HumMode = "off" | "auto" | "50" | "60";
export type LoudnessTarget = "off" | "-14" | "-16" | "-19" | "-23";

export type PolishOptions = {
  /** Low cut at 80 Hz: removes rumble, handling noise and desk thumps. */
  rumble: boolean;
  /** Notches the mains hum and its harmonics. */
  hum: HumMode;
  /** Voice EQ: less mud, more presence and air. */
  clarity: boolean;
  /** Gentle compressor that evens out loud and quiet words. */
  leveler: boolean;
  /** Integrated loudness target in LUFS, with a -1 dB peak ceiling. */
  loudness: LoudnessTarget;
};

/** Goertzel power at one frequency over up to 20 s of the signal. */
function tonePower(x: Float32Array, freq: number) {
  const n = Math.min(x.length, RATE * 20);
  const k = (2 * Math.PI * freq) / RATE;
  const coeff = 2 * Math.cos(k);
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < n; i++) {
    const s0 = x[i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  return (s1 * s1 + s2 * s2 - coeff * s1 * s2) / n;
}

/** Which mains hum is in the audio: 50 Hz (India, Europe…), 60 Hz (USA…), or none worth notching. */
export function detectHum(a: Audio): 50 | 60 | null {
  const x = a.channels[0];
  const p50 = tonePower(x, 50) + tonePower(x, 100) + tonePower(x, 150);
  const p60 = tonePower(x, 60) + tonePower(x, 120) + tonePower(x, 180);
  const ref = tonePower(x, 75) + tonePower(x, 135) + tonePower(x, 165) + 1e-12;
  const best = p50 >= p60 ? 50 : 60;
  return Math.max(p50, p60) / ref > 6 ? best : null;
}

/** Hum, rumble, voice EQ and leveller, rendered offline with the browser's own filters. */
export async function polish(a: Audio, o: PolishOptions, humFreq: 50 | 60 | null): Promise<Audio> {
  const len = a.channels[0].length;
  const nch = a.channels.length;
  const ctx = new OfflineAudioContext(nch, len, RATE);
  const buf = ctx.createBuffer(nch, len, RATE);
  a.channels.forEach((c, i) => buf.copyToChannel(c as Float32Array<ArrayBuffer>, i));
  const src = ctx.createBufferSource();
  src.buffer = buf;
  let node: AudioNode = src;
  const chain = (n: AudioNode) => {
    node.connect(n);
    node = n;
  };
  const biquad = (type: BiquadFilterType, freq: number, q: number, gain = 0) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = freq;
    b.Q.value = q;
    b.gain.value = gain;
    return b;
  };

  if (o.rumble) {
    chain(biquad("highpass", 80, 0.707));
    chain(biquad("highpass", 80, 0.707)); // 24 dB/octave in total
  }
  const hz = o.hum === "50" ? 50 : o.hum === "60" ? 60 : o.hum === "auto" ? humFreq : null;
  if (hz) for (let k = 1; k <= 6; k++) chain(biquad("notch", hz * k, 30 + k * 5));
  if (o.clarity) {
    chain(biquad("peaking", 250, 1.0, -2.5)); // mud
    chain(biquad("peaking", 3200, 0.9, 3)); // presence
    chain(biquad("highshelf", 9000, 0.7, 2)); // air
  }
  if (o.leveler) {
    const c = ctx.createDynamicsCompressor();
    c.threshold.value = -26;
    c.knee.value = 8;
    c.ratio.value = 3.5;
    c.attack.value = 0.004;
    c.release.value = 0.18;
    chain(c);
    if (o.loudness === "off") {
      const g = ctx.createGain();
      g.gain.value = 1.6; // make-up gain when loudness isn't normalised anyway
      chain(g);
    }
  }
  node.connect(ctx.destination);
  src.start();
  const out = await ctx.startRendering();
  return { channels: Array.from({ length: nch }, (_, i) => out.getChannelData(i).slice()), sampleRate: RATE };
}

// ── Loudness (ITU-R BS.1770-4) ──

/** Integrated loudness in LUFS (gated), or -Infinity for silence. */
export function measureLufs(a: Audio): number {
  const seg = RATE / 10; // 100 ms
  const nseg = Math.floor(a.channels[0].length / seg);
  if (nseg < 4) return -Infinity;
  const segPow = new Float64Array(nseg);
  for (const ch of a.channels) {
    const k = kWeight(ch);
    for (let s = 0; s < nseg; s++) {
      let sum = 0;
      for (let i = s * seg; i < (s + 1) * seg; i++) sum += k[i] * k[i];
      segPow[s] += sum / seg;
    }
  }
  // 400 ms blocks, 75 % overlap
  const blocks: number[] = [];
  for (let s = 0; s + 4 <= nseg; s++) blocks.push((segPow[s] + segPow[s + 1] + segPow[s + 2] + segPow[s + 3]) / 4);
  const lufs = (p: number) => -0.691 + 10 * Math.log10(p);
  const abs = blocks.filter((p) => p > 0 && lufs(p) > -70);
  if (!abs.length) return -Infinity;
  const rel = lufs(abs.reduce((x, y) => x + y, 0) / abs.length) - 10;
  const gated = abs.filter((p) => lufs(p) > rel);
  return lufs(gated.reduce((x, y) => x + y, 0) / gated.length);
}

/** K-weighting: the standard's pre-filter (high shelf) then RLB high-pass, 48 kHz coefficients. */
function kWeight(x: Float32Array) {
  const y = new Float32Array(x.length);
  const b = [1.53512485958697, -2.69169618940638, 1.19839281085285];
  const a = [-1.69065929318241, 0.73248077421585];
  const c = [1, -2, 1];
  const d = [-1.99004745483398, 0.99007225036621];
  let x1 = 0, x2 = 0, m1 = 0, m2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const m = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * m1 - a[1] * m2;
    x2 = x1;
    x1 = x[i];
    const o = c[0] * m + c[1] * m1 + c[2] * m2 - d[0] * y1 - d[1] * y2;
    m2 = m1;
    m1 = m;
    y2 = y1;
    y1 = o;
    y[i] = o;
  }
  return y;
}

/** Peak limiter with 5 ms look-ahead: nothing goes over `ceiling`, and gain changes stay smooth. */
export function limit(a: Audio, ceilingDb = -1): Audio {
  const ceil = Math.pow(10, ceilingDb / 20);
  const len = a.channels[0].length;
  const L = Math.round(RATE * 0.005);
  const peak = new Float32Array(len);
  for (const ch of a.channels) for (let i = 0; i < len; i++) peak[i] = Math.max(peak[i], Math.abs(ch[i]));
  // required gain, held over the look-ahead window (sliding max of the peak, via a deque)
  const need = new Float32Array(len);
  const dq = new Int32Array(len);
  let h = 0, t = 0;
  for (let i = len - 1; i >= 0; i--) {
    while (t > h && peak[dq[t - 1]] <= peak[i]) t--;
    dq[t++] = i;
    while (dq[h] > i + 2 * L) h++;
    const m = peak[dq[h]];
    need[i] = m > ceil ? ceil / m : 1;
  }
  // smooth the attack: average over the last L samples. `need` is held 2L ahead of every peak, so the
  // average is already down to the needed gain when the peak arrives, and the gain ramps instead of jumping.
  const g = new Float32Array(len);
  let acc = L; // as if the samples before the start needed no gain change
  for (let i = 0; i < len; i++) {
    acc += need[i] - (i >= L ? need[i - L] : 1);
    g[i] = acc / L;
  }
  const rel = 1 - Math.exp(-1 / (RATE * 0.08));
  let cur = 1;
  for (let i = 0; i < len; i++) {
    cur = g[i] < cur ? g[i] : cur + (g[i] - cur) * rel;
    g[i] = cur;
  }
  return { channels: a.channels.map((ch) => ch.map((v, i) => Math.max(-ceil, Math.min(ceil, v * g[i])))), sampleRate: a.sampleRate };
}

/** Brings integrated loudness to the target and keeps peaks under -1 dB. */
export function normalizeLoudness(a: Audio, target: LoudnessTarget): { audio: Audio; before: number; after: number } {
  const before = measureLufs(a);
  if (target === "off" || !isFinite(before)) return { audio: safetyPeak(a), before, after: before };
  const gain = Math.pow(10, (Number(target) - before) / 20);
  const scaled = { channels: a.channels.map((c) => c.map((v) => v * gain)), sampleRate: a.sampleRate };
  const out = limit(scaled, -1);
  return { audio: out, before, after: measureLufs(out) };
}

/** No normalising asked for: only pull it down if it would clip. */
export function safetyPeak(a: Audio): Audio {
  let p = 0;
  for (const ch of a.channels) for (let i = 0; i < ch.length; i++) p = Math.max(p, Math.abs(ch[i]));
  if (p <= 0.98) return a;
  const k = 0.98 / p;
  return { channels: a.channels.map((c) => c.map((v) => v * k)), sampleRate: a.sampleRate };
}
