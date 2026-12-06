/** Decoded audio we work on: always 48 kHz, 1 or 2 channels. */
export type Audio = { channels: Float32Array[]; sampleRate: number };

export const RATE = 48000;

export const duration = (a: Audio) => (a.channels[0]?.length ?? 0) / a.sampleRate;
