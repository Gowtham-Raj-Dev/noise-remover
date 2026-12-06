import type { Audio } from "./types";

/** 16-bit (or 24-bit) PCM WAV, interleaved. */
export function encodeWav(a: Audio, bits: 16 | 24 = 16): Blob {
  const nch = a.channels.length;
  const len = a.channels[0].length;
  const bps = bits / 8;
  const dataLen = len * nch * bps;
  const buf = new ArrayBuffer(44 + dataLen);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + dataLen, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, nch, true);
  v.setUint32(24, a.sampleRate, true);
  v.setUint32(28, a.sampleRate * nch * bps, true);
  v.setUint16(32, nch * bps, true);
  v.setUint16(34, bits, true);
  str(36, "data");
  v.setUint32(40, dataLen, true);
  let o = 44;
  if (bits === 16) {
    for (let i = 0; i < len; i++)
      for (let c = 0; c < nch; c++) {
        const s = Math.max(-1, Math.min(1, a.channels[c][i]));
        v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        o += 2;
      }
  } else {
    for (let i = 0; i < len; i++)
      for (let c = 0; c < nch; c++) {
        const s = Math.round(Math.max(-1, Math.min(1, a.channels[c][i])) * 0x7fffff);
        v.setUint8(o, s & 0xff);
        v.setUint8(o + 1, (s >> 8) & 0xff);
        v.setUint8(o + 2, (s >> 16) & 0xff);
        o += 3;
      }
  }
  return new Blob([buf], { type: "audio/wav" });
}
