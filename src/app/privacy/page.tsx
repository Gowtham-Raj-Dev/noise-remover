import { InfoPage } from "@/components/Sections";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Privacy Policy",
  description: "Noise Remover processes your audio and video in your browser. Files are never uploaded. Read what little data the site collects.",
  path: "/privacy/",
});

export default function PrivacyPage() {
  return (
    <InfoPage title="Privacy Policy" intro="Last updated: 6 December 2026">
      <h2>Your files stay on your device</h2>
      <p>
        Every tool on noiseremover.codelove.in runs in your browser. The audio and video files you open are read,
        cleaned, converted and saved on your own device. They are <strong>never uploaded</strong> to our servers or
        anyone else&apos;s.
      </p>
      <h2>What is downloaded to your browser</h2>
      <p>
        To work, the page downloads the noise-removal model and the FFmpeg audio engine from this website. Your browser
        may cache them so the next visit is faster. Nothing about your files is sent back.
      </p>
      <h2>Analytics</h2>
      <p>
        We use a small first-party visit counter from CodeLove (admin.codelove.in) and may use Google Analytics to count
        page views, which pages are popular and roughly where visitors come from. These do not receive your files or
        what you do inside the tools.
      </p>
      <h2>Advertising</h2>
      <p>
        The site may show ads from Google AdSense. Google and its partners may use cookies to show ads based on your
        visits to this and other websites. You can turn off personalised ads at{" "}
        <a href="https://adssettings.google.com" target="_blank" rel="noopener">Google Ads Settings</a>. See how Google
        uses data at{" "}
        <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener">
          policies.google.com/technologies/partner-sites
        </a>
        .
      </p>
      <h2>Children</h2>
      <p>The site is not aimed at children under 13 and does not knowingly collect their personal data.</p>
      <h2>Contact</h2>
      <p>
        Questions about privacy? Email <a href="mailto:gowtham@codelove.in">gowtham@codelove.in</a>.
      </p>
    </InfoPage>
  );
}
