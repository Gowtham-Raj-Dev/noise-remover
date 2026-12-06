import { AudioEditor } from "@/components/AudioEditor";
import { PageHero, TrustRow, HowItWorks, FeatureList, Article, FaqSection, MoreTools } from "@/components/Sections";
import { JsonLd } from "@/components/JsonLd";
import { pageMeta, toolJsonLd } from "@/lib/seo";
import { FAQ_JOINER } from "@/lib/content";

const DESC = "Merge MP3 and audio files into one online for free. Reorder, add crossfades or gaps, even out volume and save as MP3, WAV or M4A. No upload, no watermark.";
const FEATURES = [
  "Join any number of audio files",
  "Mix formats: MP3, WAV, M4A, OGG, OPUS, FLAC, video sound",
  "Drag and drop to reorder",
  "Crossfade or silent gap between files",
  "Even out volume across files",
  "Per-file volume",
  "Fade in, fade out, normalize",
  "Live preview of the joined file",
  "Trim, cut or split any file in the same editor",
  "MP3, WAV, M4A, FLAC, OGG, OPUS output with tags",
];

export const metadata = pageMeta({ title: "Audio Joiner: Merge MP3 Files Online Free", description: DESC, path: "/audio-joiner/", absoluteTitle: true });

export default function AudioJoinerPage() {
  return (
    <>
      <JsonLd data={toolJsonLd({ name: "Audio Joiner", description: DESC, path: "/audio-joiner/", features: FEATURES, faqs: FAQ_JOINER })} />
      <PageHero
        eyebrow="Free audio joiner"
        title="Merge audio files"
        highlight="into one"
        sub="Drop your songs, voice notes or recordings, put them in order, choose a crossfade or a gap, and save a single MP3, WAV or M4A."
      />
      <AudioEditor initialMode="join" />
      <TrustRow />

      <HowItWorks
        title="Join audio in 3 steps"
        steps={[
          { title: "Add files", text: "Two or more audio files, or videos: any format, any length." },
          { title: "Order and blend", text: "Drag to reorder, pick a crossfade or a gap, and even out the volume." },
          { title: "Save one file", text: "Listen to the preview, then download as MP3, WAV, M4A and more." },
        ]}
      />
      <FeatureList features={FEATURES} title="A complete MP3 joiner" />

      <Article>
        <h2>Merge MP3 files without losing quality</h2>
        <p>
          Every file is decoded on your device, joined at 48 kHz in full quality, and encoded once at the end in the format
          and bitrate you choose. Pick WAV or FLAC for a lossless result, or MP3 at 192–320 kbps for a small file that
          sounds the same.
        </p>
        <h3>Crossfade, gap or straight join</h3>
        <p>
          <strong>Crossfade</strong> blends the end of one file into the start of the next, great for music mixes.{" "}
          <strong>Gap</strong> puts silence between files, good for audiobook chapters and playlists of voice notes.{" "}
          <strong>Straight</strong> joins them back to back with a tiny click-free fade.
        </p>
        <h3>Ideas</h3>
        <ul>
          <li>Join WhatsApp voice notes into one file to share or keep.</li>
          <li>Make a continuous music mix for a party, workout or wedding video.</li>
          <li>Put an intro and outro around a podcast episode.</li>
          <li>Merge audiobook chapters into one file.</li>
        </ul>
        <p>
          Need to trim a file or cut it into parts first? Switch to <strong>Trim</strong>, <strong>Cut out</strong> or <strong>Split</strong> at the top of the same editor: split parts land in Join as separate clips. To clean background
          noise in the joined file, open the <a href="/">Noise Remover</a>.
        </p>
      </Article>

      <FaqSection faqs={FAQ_JOINER} />
      <MoreTools current="/audio-joiner/" />
    </>
  );
}
