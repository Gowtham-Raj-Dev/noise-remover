import { AudioEditor } from "@/components/AudioEditor";
import { PageHero, TrustRow, HowItWorks, FeatureList, Article, FaqSection, MoreTools } from "@/components/Sections";
import { JsonLd } from "@/components/JsonLd";
import { pageMeta, toolJsonLd } from "@/lib/seo";
import { FAQ_SPLITTER } from "@/lib/content";

const DESC = "Split audio into parts online for free: equal parts, every N seconds, at silences or at exact points. Download all parts as a ZIP, or join them with other files in the same editor.";
const FEATURES = [
  "Split into N equal parts or every N seconds",
  "Automatic split at silences (threshold and gap length)",
  "Split at the playhead with the S key",
  "Drag markers to fine-tune, double-click to remove",
  "Play, save or skip each part",
  "Download all parts as a ZIP",
  "Merge the parts you keep with a crossfade",
  "Zoom up to 400× for exact cuts",
  "MP3, WAV, M4A, FLAC, OGG, OPUS output",
];

export const metadata = pageMeta({ title: "Audio Splitter: Split MP3 into Parts Online Free", description: DESC, path: "/audio-splitter/", absoluteTitle: true });

export default function AudioSplitterPage() {
  return (
    <>
      <JsonLd data={toolJsonLd({ name: "Audio Splitter", description: DESC, path: "/audio-splitter/", features: FEATURES, faqs: FAQ_SPLITTER })} />
      <PageHero
        eyebrow="Free audio splitter"
        title="Split audio into parts,"
        highlight="automatically or by hand"
        sub="Equal parts, every 30 seconds, at every silence or exactly where you press S. Save all parts as a ZIP, or join the ones you keep with other files."
      />
      <AudioEditor initialMode="split" />
      <TrustRow />

      <HowItWorks
        title="Split audio in 3 steps"
        steps={[
          { title: "Drop the recording", text: "A long MP3, a podcast, a lecture, an album rip or the sound of a video." },
          { title: "Choose split points", text: "Equal parts, at silences, or press S while it plays. Drag markers to adjust." },
          { title: "Save parts or merge", text: "Download every part in one ZIP, or untick some and merge the rest." },
        ]}
      />
      <FeatureList features={FEATURES} title="Everything for splitting audio" />

      <Article>
        <h2>When to split audio</h2>
        <ul>
          <li><strong>Long recordings</strong>: split a 2-hour lecture or meeting into 10-minute parts for easier sharing on WhatsApp.</li>
          <li><strong>Albums and mixes</strong>: split a single file into tracks automatically at the silences between songs.</li>
          <li><strong>Shorts and Reels</strong>: split a voice-over into 30 or 60 second pieces.</li>
          <li><strong>Language practice</strong>: split an audio lesson into sentences at every pause.</li>
        </ul>
        <h3>How silence detection works</h3>
        <p>
          The splitter measures the level every 10 ms. Where it stays below your threshold (for example −40 dB) for at least
          the minimum gap (for example 0.6 s), it puts a split in the middle of the gap. Noisy recordings need a higher
          threshold such as −30 dB; very clean studio recordings work with −50 dB. Too many parts? Use a longer minimum gap.
        </p>
        <p>
          After splitting, press <strong>Join with other files</strong>: the ticked parts become clips you can reorder and mix with other recordings, the same as the <a href="/audio-joiner/">Audio Joiner</a>. Trim and Cut out are one tab away, like in the <a href="/audio-cutter/">Audio Cutter</a>.
        </p>
      </Article>

      <FaqSection faqs={FAQ_SPLITTER} />
      <MoreTools current="/audio-splitter/" />
    </>
  );
}
