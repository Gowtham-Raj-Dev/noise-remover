import { InfoPage } from "@/components/Sections";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "About Noise Remover",
  description: "Noise Remover is a free CodeLove tool that removes background noise from voice, audio and video with AI, right in your browser. Made by Gowtham.",
  path: "/about/",
});

export default function AboutPage() {
  return (
    <InfoPage title="About Noise Remover" intro="A free, private noise remover and audio toolkit that runs fully in your browser.">
      <h2>Why we built it</h2>
      <p>
        Good sound makes people stay. But most of us record in real rooms with fans, AC, traffic and cheap microphones,
        and the tools that fix it either cost money every month, add a watermark, or ask you to upload private recordings
        to someone else&apos;s server. Noise Remover does the job for free on your own device.
      </p>
      <h2>How it works</h2>
      <p>
        Noise removal uses <strong>DeepFilterNet3</strong>, an open-source speech enhancement model, compiled to
        WebAssembly. Fast mode uses <strong>RNNoise</strong>. Hum filters, the clarity EQ, the leveler and loudness
        measurement (ITU-R BS.1770) run with the Web Audio API, and conversion and video muxing use{" "}
        <strong>FFmpeg</strong> compiled to WebAssembly. Everything runs inside your browser tab.
      </p>
      <h2>Who made it</h2>
      <p>
        Noise Remover is made by <a href="https://gowtham.codelove.in" target="_blank" rel="noopener">Gowtham</a> as
        part of <a href="https://codelove.in" target="_blank" rel="noopener">CodeLove</a>, a family of free web tools,
        apps and games for creators, students and developers. If you make videos, try{" "}
        <a href="https://videocut.codelove.in" target="_blank" rel="noopener">Video Cut</a> and the{" "}
        <a href="https://videomaker.codelove.in" target="_blank" rel="noopener">AI Video Maker</a> too.
      </p>
      <h2>Credits</h2>
      <ul>
        <li>DeepFilterNet by Hendrik Schröter et al. (MIT / Apache-2.0)</li>
        <li>RNNoise by Jean-Marc Valin / Xiph.Org (BSD)</li>
        <li>FFmpeg and ffmpeg.wasm (LGPL)</li>
      </ul>
    </InfoPage>
  );
}
