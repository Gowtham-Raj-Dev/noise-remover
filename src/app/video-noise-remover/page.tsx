import { NoiseStudio } from "@/components/NoiseStudio";
import { PRESETS } from "@/lib/presets";
import { PageHero, TrustRow, NoiseTypesGrid, HowItWorks, Article, FaqSection, MoreTools } from "@/components/Sections";
import { JsonLd } from "@/components/JsonLd";
import { pageMeta, toolJsonLd } from "@/lib/seo";
import { FAQ_VIDEO } from "@/lib/content";

const DESC = "Remove background noise from video online for free. Clean the audio of MP4, MOV, MKV or WEBM and download the same video with clear sound. No upload, no watermark.";
const FEATURES = [
  "Remove noise from MP4, MOV, MKV, WEBM, AVI",
  "Video picture copied without re-encoding",
  "AI noise removal (DeepFilterNet3)",
  "Hum, rumble and wind low-cut",
  "Download the video or just the audio",
  "No upload: runs in your browser",
];

export const metadata = pageMeta({ title: "Remove Background Noise from Video Online Free", description: DESC, path: "/video-noise-remover/" });

export default function VideoNoiseRemoverPage() {
  return (
    <>
      <JsonLd data={toolJsonLd({ name: "Video Noise Remover", description: DESC, path: "/video-noise-remover/", features: FEATURES, faqs: FAQ_VIDEO, category: "MultimediaApplication" })} />
      <PageHero
        eyebrow="Video noise remover"
        title="Remove background noise"
        highlight="from any video"
        sub="Drop a vlog, interview, class or screen recording. The AI cleans the sound and you get the same video back, picture untouched, with clear voice."
      />
      <NoiseStudio mode="video" preset={PRESETS.noise} cta="Clean video audio" dropTitle="Drop a video to clean its audio" />
      <TrustRow />

      <HowItWorks
        title="Clean video audio in 3 steps"
        steps={[
          { title: "Drop the video", text: "MP4, MOV, MKV, WEBM, AVI or 3GP from your phone or camera." },
          { title: "Clean the sound", text: "The audio track is pulled out and cleaned by the AI on your device." },
          { title: "Download the video", text: "The clean sound goes back into the same video. The picture is copied, not re-encoded." },
        ]}
      />
      <NoiseTypesGrid title="Noise it takes out of your videos" />

      <Article>
        <h2>Why clean the audio of a video?</h2>
        <p>
          People will watch a video with average picture quality, but they leave quickly when the sound is noisy. A fan
          hum or traffic behind a vlog makes it tiring to listen to, and YouTube and Instagram compression makes that noise
          even harsher. Cleaning the sound is the single biggest upgrade most phone videos can get.
        </p>
        <h3>No quality loss on the picture</h3>
        <p>
          Many online tools re-encode the whole video, which takes long and softens the picture. Here the video stream is
          copied as is with FFmpeg, and only the audio track is replaced. That is why it is quick even for long videos and
          why the output looks exactly like your original.
        </p>
        <h3>Want Shorts from it too?</h3>
        <p>
          After cleaning, you can cut the video into parts or vertical 9:16 Shorts with{" "}
          <a href="https://videocut.codelove.in" target="_blank" rel="noopener">Video Cut</a>, another free CodeLove tool.
        </p>
      </Article>

      <FaqSection faqs={FAQ_VIDEO} />
      <MoreTools current="/video-noise-remover/" />
    </>
  );
}
