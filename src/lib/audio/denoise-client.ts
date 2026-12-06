import type { DenoiseMessage, Engine } from "./denoise-types";

let worker: Worker | null = null;

function getWorker() {
  if (!worker) worker = new Worker(new URL("./denoise.worker.ts", import.meta.url), { type: "module" });
  return worker;
}

export type DenoiseEvents = {
  onDownload?: (loaded: number, total: number) => void;
  onStage?: (stage: string) => void;
  onProgress?: (value: number) => void;
};

/** Denoises 48 kHz channels in the worker. The input arrays are copied, never moved. */
export function denoise(channels: Float32Array[], engine: Engine, strength: number, ev: DenoiseEvents = {}): Promise<Float32Array[]> {
  const w = getWorker();
  const copies = channels.map((c) => c.slice());
  return new Promise((resolve, reject) => {
    w.onmessage = (e: MessageEvent<DenoiseMessage>) => {
      const m = e.data;
      if (m.type === "download") ev.onDownload?.(m.loaded, m.total);
      else if (m.type === "stage") ev.onStage?.(m.stage);
      else if (m.type === "progress") ev.onProgress?.(m.value);
      else if (m.type === "done") resolve(m.channels);
      else if (m.type === "error") reject(new Error(m.message));
    };
    w.onerror = (e) => {
      reject(new Error(e.message || "The noise engine stopped unexpectedly."));
      worker?.terminate();
      worker = null;
    };
    w.postMessage({ channels: copies, engine, strength, wasmUrl: `${location.origin}/engine/df_bg.wasm` }, copies.map((c) => c.buffer));
  });
}

/** Stops a running job; the next call starts a fresh worker (the AI engine reloads from the browser cache). */
export function cancelDenoise() {
  worker?.terminate();
  worker = null;
}
