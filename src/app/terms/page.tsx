import { InfoPage } from "@/components/Sections";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Terms of Use",
  description: "Terms of use for Noise Remover, the free in-browser noise remover and audio toolkit by CodeLove.",
  path: "/terms/",
});

export default function TermsPage() {
  return (
    <InfoPage title="Terms of Use" intro="Last updated: 6 December 2026">
      <h2>Using the tools</h2>
      <p>
        Noise Remover is free to use for personal and commercial work. You keep all rights to your files and to the
        audio and video you make with the tools. No watermark is added.
      </p>
      <h2>Your content</h2>
      <p>
        Only process files you own or have permission to use. You are responsible for how you use the output, including
        copyright in the original recordings.
      </p>
      <h2>No warranty</h2>
      <p>
        The tools are provided as is. Noise removal depends on the recording, and we can&apos;t promise a perfect result
        for every file. Keep a copy of your original files. We are not liable for any loss arising from use of the site.
      </p>
      <h2>Open-source parts</h2>
      <p>
        The site uses DeepFilterNet, RNNoise and FFmpeg, each under its own open-source licence. See the{" "}
        <a href="/about/">About page</a> for credits.
      </p>
      <h2>Changes</h2>
      <p>We may update these terms. The date above shows the latest version.</p>
    </InfoPage>
  );
}
