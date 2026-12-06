export type Engine = "ai" | "fast";

export type DenoiseRequest = {
  channels: Float32Array[];
  engine: Engine;
  /** 0..100 */
  strength: number;
  wasmUrl: string;
};

export type DenoiseMessage =
  | { type: "download"; loaded: number; total: number }
  | { type: "stage"; stage: string }
  | { type: "progress"; value: number }
  | { type: "done"; channels: Float32Array[]; delay: number }
  | { type: "error"; message: string };
