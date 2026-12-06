import { NoiseStudio } from "@/components/NoiseStudio";
import { PRESETS } from "@/lib/presets";
import { PageHero, TrustRow, NoiseTypesGrid, HowItWorks, FeatureList, UseCases, Article, FaqSection, MoreTools } from "@/components/Sections";
import { JsonLd } from "@/components/JsonLd";
import { pageMeta, toolJsonLd } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { FAQ_NOISE, FEATURES_NOISE } from "@/lib/content";

export const metadata = pageMeta({
  title: "Noise Remover: Free AI Background Noise Removal Online",
  description: SITE.description,
  path: "/",
  absoluteTitle: true,
});

export default function Home() {
  return (
    <>
      <JsonLd data={toolJsonLd({ name: "AI Noise Remover", description: SITE.description, path: "/", features: FEATURES_NOISE, faqs: FAQ_NOISE })} />
      <PageHero
        eyebrow="Free AI noise remover"
        title="Remove background noise"
        highlight="from audio and video"
        sub="Fan, AC, traffic, hiss and hum, gone in one click. Drop a voice recording or video, hear the before and after, and download clean sound. No upload, no sign-up, no watermark."
      />
      <NoiseStudio preset={PRESETS.noise} cta="Remove noise" />
      <TrustRow />

      <NoiseTypesGrid />
      <HowItWorks
        steps={[
          { title: "Drop your file", text: "Any audio or video: MP3, WAV, M4A, WhatsApp voice notes, MP4, MOV. Or try the sample." },
          { title: "AI cleans it", text: "DeepFilterNet3 separates your voice from the noise on your own device, faster than real time." },
          { title: "Compare and save", text: "Switch between Original and Cleaned at the same spot, then download MP3, WAV or the clean video." },
        ]}
      />
      <FeatureList features={FEATURES_NOISE} />
      <UseCases />

      <Article>
        <h2>A free noise remover that keeps your voice natural</h2>
        <p>
          Most recordings are made in real rooms: a ceiling fan above the desk, an AC humming in the corner, a road outside
          the window. Your ears ignore it while you talk, but the microphone hears all of it. Noise Remover uses{" "}
          <strong>DeepFilterNet3</strong>, an open speech-enhancement model, to tell speech apart from everything else and
          take the noise down while keeping the voice clear and human.
        </p>
        <h3>Why it runs in your browser</h3>
        <p>
          The model and the audio engine are downloaded once and then run on your own computer or phone with WebAssembly.
          Your recording is never uploaded, so it is safe for interviews, classes, client calls and anything private. It
          also means there is no queue, no file-size paywall and no daily limit.
        </p>
        <h3>Tips for the cleanest result</h3>
        <ul>
          <li>Start with the default <strong>Strength</strong>. If the voice starts to sound thin or watery, lower it to 60–70 %.</li>
          <li>Leave <strong>Remove hum</strong> on: it finds 50 Hz (India, Europe) or 60 Hz (USA) buzz by itself.</li>
          <li>For YouTube or Reels, open the <a href="/voice-enhancer/">Voice Enhancer</a>, which also sets the loudness to −14 LUFS.</li>
          <li>Cleaning a video? Use the <a href="/video-noise-remover/">Video Noise Remover</a> to get the same video back with clean sound.</li>
        </ul>
        <h3>Noise removal vs noise reduction</h3>
        <p>
          Steady sounds such as fans, AC, fridge hum and microphone hiss are removed almost completely. Sounds that change
          all the time, like a crowd, music or another person talking over you, are turned down rather than erased. No tool
          can fully rebuild words that the noise was louder than, so for important recordings it is still worth moving the
          mic closer to your mouth.
        </p>
      </Article>

      <FaqSection faqs={FAQ_NOISE} />
      <MoreTools current="/" />
    </>
  );
}
