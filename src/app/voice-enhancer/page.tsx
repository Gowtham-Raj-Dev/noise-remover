import { NoiseStudio } from "@/components/NoiseStudio";
import { PRESETS } from "@/lib/presets";
import { PageHero, TrustRow, HowItWorks, FeatureList, UseCases, Article, FaqSection, MoreTools } from "@/components/Sections";
import { JsonLd } from "@/components/JsonLd";
import { pageMeta, toolJsonLd } from "@/lib/seo";
import { FAQ_ENHANCE } from "@/lib/content";

const DESC = "Free AI voice enhancer: remove noise, add clarity, even out levels and set loudness for YouTube or podcasts in one click. Runs in your browser, no upload.";
const FEATURES = [
  "AI background noise removal",
  "Clarity EQ: less mud, more presence and air",
  "Leveler evens out loud and quiet words",
  "Loudness to −14 LUFS (YouTube) or −16 LUFS (podcasts)",
  "Peak limiter at −1 dB, never distorts",
  "Automatic 50/60 Hz hum removal",
  "Before/after A/B compare",
  "Export MP3, WAV, M4A, FLAC, OGG or OPUS",
];

export const metadata = pageMeta({ title: "Voice Enhancer: Make Voice Recordings Sound Studio Clear", description: DESC, path: "/voice-enhancer/" });

export default function VoiceEnhancerPage() {
  return (
    <>
      <JsonLd data={toolJsonLd({ name: "AI Voice Enhancer", description: DESC, path: "/voice-enhancer/", features: FEATURES, faqs: FAQ_ENHANCE })} />
      <PageHero
        eyebrow="One-click voice enhancer"
        title="Make your voice sound"
        highlight="studio clear"
        sub="Noise removal, clarity, leveling and loudness in one pass. Ideal for YouTube voice-overs, podcasts, Reels and online classes."
      />
      <NoiseStudio preset={PRESETS.enhance} cta="Enhance voice" dropTitle="Drop a voice recording to enhance" />
      <TrustRow />

      <HowItWorks
        title="From phone recording to polished voice"
        steps={[
          { title: "Drop your voice", text: "A voice-over, podcast, phone memo or the sound of a video." },
          { title: "Pick a loudness", text: "−14 LUFS for YouTube and Reels, −16 for podcasts. Everything else is already set." },
          { title: "Download", text: "Listen to the before and after, then save as MP3, WAV or M4A." },
        ]}
      />
      <FeatureList features={FEATURES} title="What the enhancer does to your voice" />
      <UseCases />

      <Article>
        <h2>What a voice enhancer actually does</h2>
        <p>
          Sound engineers run a voice through a chain of steps before it goes on air. The Voice Enhancer runs the same
          chain for you, in the browser:
        </p>
        <ol>
          <li><strong>Noise removal</strong> with the DeepFilterNet3 AI model takes away fan, AC, traffic and hiss.</li>
          <li><strong>Low cut</strong> removes rumble below 80 Hz from desks, footsteps and wind.</li>
          <li><strong>Hum filter</strong> finds and removes 50 or 60 Hz electrical buzz and its harmonics.</li>
          <li><strong>Clarity EQ</strong> trims the boxy low-mids and lifts presence so words are easier to follow.</li>
          <li><strong>Leveler</strong> brings quiet words up and loud ones down so listeners don't keep reaching for the volume.</li>
          <li><strong>Loudness</strong> sets the final level in LUFS, with a limiter so peaks never pass −1 dB.</li>
        </ol>
        <p>
          It never re-creates your voice with AI. It only cleans and balances the real recording, so the result always
          sounds like you. If you only want the noise gone and nothing else changed, use the plain{" "}
          <a href="/">Noise Remover</a>.
        </p>
      </Article>

      <FaqSection faqs={FAQ_ENHANCE} />
      <MoreTools current="/voice-enhancer/" />
    </>
  );
}
