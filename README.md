# Noise Remover

Free AI noise remover and audio tools at **https://noiseremover.codelove.in**, by CodeLove.

Everything runs in the browser. Files are never uploaded.

| Tool | Path |
| --- | --- |
| Noise Remover (DeepFilterNet3 / RNNoise) | `/` |
| Voice Enhancer (noise + clarity + leveler + LUFS) | `/voice-enhancer/` |
| Video Noise Remover (clean audio, `-c:v copy`) | `/video-noise-remover/` |
| Audio Converter (FFmpeg.wasm) | `/audio-converter/` |
| Audio Cutter | `/audio-cutter/` |

The five problem pages (`/remove-…/`, `/podcast-audio-cleaner/`) use the same studio with other presets. Their text is in `src/lib/solutions.ts`.

## Run

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm build      # static export → out/
```

`predev` / `prebuild` run `scripts/copy-assets.mjs`, which copies the FFmpeg core and the DeepFilterNet3 wasm (34 MB, weights included) from `node_modules` into `public/ffmpeg` and `public/engine`. Both folders are gitignored.

`node scripts/make-icons.mjs` regenerates the icons, favicon and `og-image.png`.

## How the noise removal works

- `src/lib/audio/denoise.worker.ts` runs in a Web Worker. It feeds 480-sample frames at 48 kHz to DeepFilterNet3 (`src/vendor/deepfilter.ts`, wasm-bindgen glue from `@lofcz/deepfilternet-web`), or to RNNoise in Fast mode. It then measures the model's delay by cross-correlation and trims it, so Original and Cleaned line up for A/B.
- `src/lib/audio/dsp.ts` handles the rest in an OfflineAudioContext: low-cut, auto 50/60 Hz hum notches, clarity EQ and leveler. It then does BS.1770 loudness measurement, normalisation, and a −1 dB look-ahead limiter.
- `src/lib/audio/ffmpeg.ts` uses FFmpeg.wasm with WORKERFS mounts, so big videos aren't copied into wasm memory. It handles extraction, encoding and putting clean audio back into the video.

## Deploy

GitHub Pages via `.github/workflows/deploy.yml` on push to `main`. After deploying, the workflow pings IndexNow. `public/CNAME` is `noiseremover.codelove.in`. The DNS needs a CNAME `noiseremover` → `<user>.github.io`.

Settings: `GA_ID` in `src/lib/site.ts` (empty means off). The AdSense ID is in `src/lib/adsense.ts`.
