import { AudioConverter } from "@/components/AudioConverter";
import { PageHero, TrustRow, HowItWorks, FeatureList, Article, FaqSection, MoreTools } from "@/components/Sections";
import { JsonLd } from "@/components/JsonLd";
import { pageMeta, toolJsonLd } from "@/lib/seo";
import { FAQ_CONVERTER } from "@/lib/content";

const DESC = "Free online audio converter: MP3, WAV, M4A, FLAC, OGG, OPUS and video to MP3. Batch convert, trim, change speed and loudness. No upload, no watermark.";
const FEATURES = [
  "MP3, WAV, M4A, FLAC, OGG, OPUS output",
  "Video to MP3 with audio track choice",
  "Batch convert many files, save all as ZIP",
  "Bitrate 64–320 kbps, sample rate, mono or stereo",
  "Trim start and end while converting",
  "Volume, loudness normalize (EBU R128), speed 0.5–2×",
  "Fade in, fade out, trim silence",
  "Title, artist and album tags",
  "No upload, no watermark",
];

export const metadata = pageMeta({ title: "Audio Converter: MP3, WAV, M4A, FLAC & Video to MP3 Free", description: DESC, path: "/audio-converter/", absoluteTitle: true });

export default function AudioConverterPage() {
  return (
    <>
      <JsonLd data={toolJsonLd({ name: "Audio Converter", description: DESC, path: "/audio-converter/", features: FEATURES, faqs: FAQ_CONVERTER })} />
      <PageHero
        eyebrow="Free audio converter"
        title="Convert any audio or video"
        highlight="to MP3, WAV, M4A"
        sub="Drop as many files as you like, choose the format and quality, and trim, speed up or normalize them on the way. Video to MP3 works too."
      />
      <AudioConverter />
      <TrustRow />

      <HowItWorks
        title="Convert in seconds"
        steps={[
          { title: "Add files", text: "Audio or video, one file or a whole folder's worth." },
          { title: "Pick a format", text: "MP3 for anywhere, M4A for iPhone, WAV or FLAC for editing, OPUS for small files." },
          { title: "Save", text: "Each file converts on your device and gets its own Save button." },
        ]}
      />

      <FeatureList features={FEATURES} title="More than a converter" />

      <Article>
        <h2>Which audio format should I use?</h2>
        <ul>
          <li><strong>MP3</strong> plays everywhere. 192 kbps sounds great for voice and music.</li>
          <li><strong>M4A (AAC)</strong> sounds a little better than MP3 at the same size and is the iPhone default.</li>
          <li><strong>WAV</strong> is uncompressed: the best choice to edit further, but the files are big.</li>
          <li><strong>FLAC</strong> is lossless like WAV at about half the size.</li>
          <li><strong>OPUS</strong> is the most efficient for voice; WhatsApp voice notes use it.</li>
          <li><strong>OGG (Vorbis)</strong> is an open format used by games and some apps.</li>
        </ul>
        <p>
          Need to clean the sound first? Run it through the <a href="/">Noise Remover</a> and export in the format you
          want straight from there.
        </p>
      </Article>

      <FaqSection faqs={FAQ_CONVERTER} />
      <MoreTools current="/audio-converter/" />
    </>
  );
}
