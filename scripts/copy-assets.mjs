#!/usr/bin/env node
/**
 * Copies the big browser engines from node_modules into public/ before dev and build, so they are
 * served from our own domain but never committed to git (they are 30+ MB each):
 *   public/ffmpeg/  FFmpeg.wasm (UMD class + worker chunk + single-thread core)
 *   public/engine/  DeepFilterNet3 wasm (model weights baked in)
 * Runs automatically through the predev / prebuild scripts in package.json.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const NM = path.join(ROOT, "node_modules");
const copies = [
  ["@ffmpeg/ffmpeg/dist/umd/ffmpeg.js", "public/ffmpeg/ffmpeg.js"],
  ["@ffmpeg/ffmpeg/dist/umd/814.ffmpeg.js", "public/ffmpeg/814.ffmpeg.js"],
  ["@ffmpeg/core/dist/umd/ffmpeg-core.js", "public/ffmpeg/ffmpeg-core.js"],
  ["@ffmpeg/core/dist/umd/ffmpeg-core.wasm", "public/ffmpeg/ffmpeg-core.wasm"],
  ["@lofcz/deepfilternet-web/dist/df_bg.wasm", "public/engine/df_bg.wasm"],
];

for (const [from, to] of copies) {
  const src = path.join(NM, from);
  const dst = path.join(ROOT, to);
  if (!fs.existsSync(src)) {
    console.error(`copy-assets: missing ${from}. Run pnpm install first.`);
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const same = fs.existsSync(dst) && fs.statSync(dst).size === fs.statSync(src).size;
  if (!same) fs.copyFileSync(src, dst);
  console.log(`copy-assets: ${same ? "up to date" : "copied"} ${to}`);
}
