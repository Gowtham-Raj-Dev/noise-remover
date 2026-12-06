/// <reference lib="webworker" />
/**
 * Removes noise from 48 kHz audio, off the main thread.
 *   ai:   DeepFilterNet3 (best for voice; one-time 34 MB download, then cached by the browser)
 *   fast: RNNoise (small and quick; good for steady noise like fans and AC)
 * Both work on 480-sample frames and delay their output a little, so the delay is measured
 * and cut off, and the result lines up with the original sample for sample.
 */
import { initDeepFilter, isDeepFilterReady, DeepFilterState } from "@/vendor/deepfilter";
import type { DenoiseRequest, DenoiseMessage } from "./denoise-types";

declare const self: DedicatedWorkerGlobalScope;

const FRAME = 480;
const TAIL = 4800; // zeros pushed after the audio so the last real samples come out
let rnnoise: { frameSize: number; createDenoiseState(): { processFrame(f: Float32Array): number; destroy(): void } } | null = null;

const post = (m: DenoiseMessage, transfer: Transferable[] = []) => self.postMessage(m, transfer);

async function loadDeepFilter(url: string) {
  if (isDeepFilterReady()) return;
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Couldn't download the AI engine (${res.status}).`);
  const total = Number(res.headers.get("content-length")) || 34_135_648;
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let loaded = 0;
  let last = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    loaded += value.length;
    if (loaded - last > 400_000) {
      last = loaded;
      post({ type: "download", loaded, total });
    }
  }
  post({ type: "download", loaded: total, total });
  const bytes = new Uint8Array(loaded);
  let o = 0;
  for (const p of parts) {
    bytes.set(p, o);
    o += p.length;
  }
  post({ type: "stage", stage: "Starting the AI engine…" });
  await initDeepFilter(bytes.buffer);
}

async function loadRnnoise() {
  if (rnnoise) return;
  const mod = await import("@shiguredo/rnnoise-wasm");
  rnnoise = await mod.Rnnoise.load();
}

/** Lag (in samples) by which `out` trails `inp`, searched up to maxLag on the loudest second. */
function estimateDelay(inp: Float32Array, out: Float32Array, maxLag = 4096): number {
  const win = 48000;
  if (inp.length < win + maxLag) return -1;
  // loudest 1 s window in the first 60 s
  let best = 0;
  let bestE = -1;
  const limit = Math.min(inp.length - win - maxLag, 60 * 48000);
  for (let s = 0; s < limit; s += 12000) {
    let e = 0;
    for (let i = s; i < s + win; i += 8) e += inp[i] * inp[i];
    if (e > bestE) {
      bestE = e;
      best = s;
    }
  }
  if (bestE <= 1e-6) return -1; // silence: nothing to line up on
  const corr = (lag: number, step: number) => {
    let c = 0;
    for (let i = best; i < best + win; i += step) c += inp[i] * out[i + lag];
    return c;
  };
  let lag0 = 0;
  let c0 = -Infinity;
  for (let lag = 0; lag <= maxLag; lag += 4) {
    const c = corr(lag, 4);
    if (c > c0) {
      c0 = c;
      lag0 = lag;
    }
  }
  let lag1 = lag0;
  let c1 = -Infinity;
  for (let lag = Math.max(0, lag0 - 6); lag <= lag0 + 6; lag++) {
    const c = corr(lag, 1);
    if (c > c1) {
      c1 = c;
      lag1 = lag;
    }
  }
  return c1 > 0 ? lag1 : -1;
}

/** Runs one channel through a frame processor; returns the raw (delayed) output, TAIL samples longer. */
function runFrames(input: Float32Array, frameLen: number, process: (frame: Float32Array) => Float32Array, onFrame: (done: number) => void) {
  const total = input.length + TAIL;
  const frames = Math.ceil(total / frameLen);
  const out = new Float32Array(frames * frameLen);
  const frame = new Float32Array(frameLen);
  for (let f = 0; f < frames; f++) {
    const start = f * frameLen;
    frame.fill(0);
    if (start < input.length) frame.set(input.subarray(start, Math.min(start + frameLen, input.length)));
    out.set(process(frame), start);
    if ((f & 127) === 0) onFrame(f / frames);
  }
  return out;
}

const sameChannels = (a: Float32Array, b: Float32Array) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 97) if (Math.abs(a[i] - b[i]) > 1e-4) return false;
  return true;
};

async function run(req: DenoiseRequest) {
  const { channels, engine, strength } = req;
  if (engine === "ai") {
    post({ type: "stage", stage: "Loading the AI engine…" });
    await loadDeepFilter(req.wasmUrl);
  } else {
    post({ type: "stage", stage: "Loading the fast engine…" });
    await loadRnnoise();
  }
  post({ type: "stage", stage: "Removing noise…" });

  const s = Math.max(0, Math.min(100, strength)) / 100;
  const unique = channels.length === 2 && sameChannels(channels[0], channels[1]) ? [channels[0]] : channels;
  const results: Float32Array[] = [];
  let delay = -1;

  for (let ci = 0; ci < unique.length; ci++) {
    const input = unique[ci];
    const report = (p: number) => post({ type: "progress", value: (ci + p) / unique.length });
    let raw: Float32Array;
    if (engine === "ai") {
      // strength → how far noise may be pushed down (dB); 100 = no limit
      const atten = s >= 0.99 ? 100 : 6 + s * 44;
      const st = new DeepFilterState(atten);
      if (s >= 0.9) st.setPostFilterBeta(0.02);
      raw = runFrames(input, st.frameLength, (f) => st.process(f), report);
      st.destroy();
    } else {
      const st = rnnoise!.createDenoiseState();
      const n = rnnoise!.frameSize || FRAME;
      const buf = new Float32Array(n);
      raw = runFrames(
        input,
        n,
        (f) => {
          for (let i = 0; i < n; i++) buf[i] = f[i] * 32768;
          st.processFrame(buf);
          for (let i = 0; i < n; i++) buf[i] /= 32768;
          return buf;
        },
        report,
      );
      st.destroy();
    }
    if (delay < 0) delay = estimateDelay(input, raw);
    if (delay < 0) delay = engine === "ai" ? 960 : FRAME; // fallback when the audio gives nothing to line up on
    const out = raw.slice(delay, delay + input.length);
    if (engine === "fast" && s < 1) for (let i = 0; i < out.length; i++) out[i] = input[i] + s * (out[i] - input[i]);
    results.push(out);
  }
  const final = unique.length === 1 && channels.length === 2 ? [results[0], results[0].slice()] : results;
  post({ type: "done", channels: final, delay }, final.map((c) => c.buffer));
}

self.onmessage = (e: MessageEvent<DenoiseRequest>) => {
  run(e.data).catch((err) => post({ type: "error", message: err instanceof Error ? err.message : String(err) }));
};
