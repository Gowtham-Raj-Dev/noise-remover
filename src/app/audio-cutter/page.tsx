import { AudioEditor } from "@/components/AudioEditor";
import { PageHero, TrustRow, HowItWorks, FeatureList, Article, FaqSection, MoreTools } from "@/components/Sections";
import { JsonLd } from "@/components/JsonLd";
import { pageMeta, toolJsonLd } from "@/lib/seo";
import { FAQ_CUTTER } from "@/lib/content";

const DESC = "Free online audio cutter and joiner in one editor: trim MP3, cut out parts, split, then join the parts with other files. Fades, volume, speed, MP3/WAV/M4A. No upload.";
const FEATURES = [
  "Trim start and end with draggable handles",
  "Cut out the middle and join the rest smoothly",
  "Split into parts: at the playhead, equally or at silences",
  "Join: add more files, reorder clips, crossfade or gap",
  "Split parts become clips you can join with other files",
  "Zoom the waveform for exact cuts",
  "Fade in and fade out up to 10 s",
  "Volume, normalize (−1 dB / LUFS) and speed 0.5–2×",
  "Reverse and trim silence",
  "MP3, WAV, M4A, FLAC, OGG, OPUS with quality, sample rate and mono/stereo",
  "Title and artist tags",
  "Keyboard shortcuts and undo",
  "Works with the sound of videos (choose the audio track)",
];

export const metadata = pageMeta({ title: "Audio Cutter & Joiner: Trim, Split & Merge MP3 Online Free", description: DESC, path: "/audio-cutter/", absoluteTitle: true });

export default function AudioCutterPage() {
  return (
    <>
      <JsonLd data={toolJsonLd({ name: "Audio Cutter", description: DESC, path: "/audio-cutter/", features: FEATURES, faqs: FAQ_CUTTER })} />
      <PageHero
        eyebrow="Free audio cutter & editor"
        title="Cut, split and join audio"
        highlight="in your browser"
        sub="One editor for everything: trim, cut out a part, split into pieces, then join them with other files. Fades, volume, speed and every format, with nothing uploaded."
      />
      <AudioEditor initialMode="trim" />
      <TrustRow />

      <HowItWorks
        title="Cut audio in 3 steps"
        steps={[
          { title: "Drop a file", text: "MP3, WAV, M4A, OGG, FLAC or the sound of any video." },
          { title: "Trim, cut, split or join", text: "Drag the handles, split at the playhead, equally or at silences, and add more files in Join. Zoom in for exact cuts." },
          { title: "Save", text: "Add fades, volume or speed, pick a format and download one file, a ZIP of parts or a merged file." },
        ]}
      />
      <FeatureList features={FEATURES} title="A full audio editor, free" />

      <Article>
        <h2>Three ways to cut audio</h2>
        <ul>
          <li><strong>Trim</strong> keeps only what is between the two handles: perfect for ringtones, intros and clips.</li>
          <li><strong>Cut out</strong> removes the part between the handles and joins the rest with a short crossfade, so mistakes, coughs or ads disappear without a click.</li>
          <li><strong>Split</strong> cuts the file into many parts. Save them all as a ZIP, or untick the ones you don&apos;t want and merge the rest into one file.</li>
        </ul>
        <h3>Precise cuts with zoom and shortcuts</h3>
        <p>
          Hold Ctrl (⌘ on Mac) and scroll on the waveform to zoom up to 400×, and drag the overview strip to move around.
          Press <strong>I</strong> and <strong>O</strong> to set the start and end at the playhead, <strong>S</strong> to split,
          <strong> Space</strong> to play and <strong>Ctrl+Z</strong> to undo. The arrow keys move the playhead by 1 second (5 with Shift).
        </p>
        <h3>Clean the sound too</h3>
        <p>
          Background noise in your clip? Run it through the <a href="/">Noise Remover</a> first. To join several files, open the <strong>Join</strong> tab (or drop several files at once): it works like the <a href="/audio-joiner/">Audio Joiner</a>.
        </p>
      </Article>

      <FaqSection faqs={FAQ_CUTTER} />
      <MoreTools current="/audio-cutter/" />
    </>
  );
}
