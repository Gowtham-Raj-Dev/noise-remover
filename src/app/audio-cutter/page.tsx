import { AudioCutter } from "@/components/AudioCutter";
import { PageHero, TrustRow, HowItWorks, Article, FaqSection, MoreTools } from "@/components/Sections";
import { JsonLd } from "@/components/JsonLd";
import { pageMeta, toolJsonLd } from "@/lib/seo";
import { FAQ_CUTTER } from "@/lib/content";

const DESC = "Free online audio cutter: trim MP3, WAV or M4A, cut out a part, add fade in and fade out, and make ringtones. Works in your browser, no upload, no watermark.";
const FEATURES = ["Trim start and end", "Cut out the middle", "Fade in and fade out", "Click-free cuts", "Save as MP3, WAV, M4A, FLAC, OGG, OPUS", "Make ringtones"];

export const metadata = pageMeta({ title: "Audio Cutter: Trim MP3 Online Free, Add Fades", description: DESC, path: "/audio-cutter/" });

export default function AudioCutterPage() {
  return (
    <>
      <JsonLd data={toolJsonLd({ name: "Audio Cutter", description: DESC, path: "/audio-cutter/", features: FEATURES, faqs: FAQ_CUTTER })} />
      <PageHero
        eyebrow="Free audio cutter"
        title="Trim and cut audio"
        highlight="in your browser"
        sub="Drag the handles on the waveform, keep a part or cut it out, add fades, and save in the format you want."
      />
      <AudioCutter />
      <TrustRow />

      <HowItWorks
        title="Cut audio in 3 steps"
        steps={[
          { title: "Drop a file", text: "MP3, WAV, M4A, OGG, FLAC or the sound of any video." },
          { title: "Select the part", text: "Drag the black handles or type exact times. Keep the selection or cut it out." },
          { title: "Save", text: "Add a fade if you like and download in any format." },
        ]}
      />

      <Article>
        <h2>Cut audio without clicks</h2>
        <p>
          Cutting audio at a random point often leaves a small click where the wave jumps. The cutter adds a tiny fade at
          every edge and a short crossfade where two parts join, so your cuts sound smooth even without a fade.
        </p>
        <h3>Make a ringtone</h3>
        <p>
          Select up to 30 seconds of a song or recording, choose a 1 second fade in and fade out, and save as M4A for an
          iPhone or MP3 for Android.
        </p>
        <p>
          Got background noise in the clip? Clean it first with the <a href="/">Noise Remover</a>.
        </p>
      </Article>

      <FaqSection faqs={FAQ_CUTTER} />
      <MoreTools current="/audio-cutter/" />
    </>
  );
}
