const IS_PROD = process.env.NODE_ENV === "production";

export const SITE = {
  name: "Noise Remover",
  shortName: "NoiseRemover",
  domain: "noiseremover.codelove.in",
  tagline: "Free AI noise remover for audio and video",
  // ≤160 chars so Google shows it whole
  description:
    "Free AI noise remover: clean background noise, fan, AC, hiss and hum from voice, audio and video online. Runs in your browser. No upload, no sign-up.",
  url: IS_PROD ? "https://noiseremover.codelove.in" : "http://localhost:3000",
  creator: "Gowtham",
  creatorUrl: "https://gowtham.codelove.in",
  brand: "CodeLove",
  brandUrl: "https://codelove.in",
  email: "support@codelove.in",
} as const;

export const OG_IMAGE = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
  alt: "Noise Remover by CodeLove: free AI noise removal for voice, audio and video, right in the browser",
} as const;

/** Google Analytics 4 measurement ID for this site (create a property, paste it here; empty = off). */
export const GA_ID = "G-XT2WW1PRZE";

export type Tool = { slug: string; name: string; short: string; href: string; blurb: string };

/** The site's own tools, in menu order. */
export const TOOLS: Tool[] = [
  { slug: "noise-remover", name: "Noise Remover", short: "Noise Remover", href: "/", blurb: "AI removes background noise from voice and audio." },
  { slug: "voice-enhancer", name: "Voice Enhancer", short: "Voice Enhancer", href: "/voice-enhancer/", blurb: "Noise removal, clarity EQ, leveler and loudness in one click." },
  { slug: "video-noise-remover", name: "Video Noise Remover", short: "Video Noise Remover", href: "/video-noise-remover/", blurb: "Clean the sound of a video and get the same video back." },
  { slug: "audio-cutter", name: "Audio Cutter", short: "Cutter", href: "/audio-cutter/", blurb: "One editor: trim, cut out, split, then join with other files." },
  { slug: "audio-splitter", name: "Audio Splitter", short: "Splitter", href: "/audio-splitter/", blurb: "Split into equal parts or at silences, ZIP the parts or join them." },
  { slug: "audio-joiner", name: "Audio Joiner", short: "Joiner", href: "/audio-joiner/", blurb: "Merge MP3s with crossfades or gaps, trim and split in the same editor." },
  { slug: "audio-converter", name: "Audio Converter", short: "Converter", href: "/audio-converter/", blurb: "MP3, WAV, M4A, FLAC, OGG, OPUS. Trim, speed, loudness, video to MP3." },
];

/** Problem pages: the same studio, set up for one kind of noise. */
export const SOLUTIONS = [
  { name: "Remove background noise", href: "/remove-background-noise-from-audio/" },
  { name: "Remove fan & AC noise", href: "/remove-fan-noise-from-audio/" },
  { name: "Remove hum & buzz", href: "/remove-hum-from-audio/" },
  { name: "Podcast audio cleaner", href: "/podcast-audio-cleaner/" },
  { name: "Remove wind noise", href: "/remove-wind-noise-from-audio/" },
];

export const NAV_LINKS = [
  { label: "Noise Remover", href: "/" },
  { label: "Voice Enhancer", href: "/voice-enhancer/" },
  { label: "Video", href: "/video-noise-remover/" },
  { label: "Cut & Join", href: "/audio-cutter/" },
  { label: "Converter", href: "/audio-converter/" },
] as const;

/** Every CodeLove site, the same labels as the other sites' footers. */
export const NETWORK_LINKS: readonly { label: string; href: string; title?: string }[] = [
  { label: "CodeLove", href: "https://codelove.in", title: "CodeLove — Main Hub" },
  { label: "Gowtham", href: "https://gowtham.codelove.in", title: "Gowtham — Developer portfolio" },
  { label: "Free 3D Models", href: "https://models.codelove.in", title: "Free 3D model library" },
  { label: "Free 3D Games", href: "https://games.codelove.in", title: "Free 3D games in browser" },
  { label: "Insta Downloader", href: "https://downloader.codelove.in", title: "Free Instagram Reels, video & photo downloader" },
  { label: "Link in Bio", href: "https://linkinbio.codelove.in", title: "Free link-in-bio pages" },
  { label: "Video Cut", href: "https://videocut.codelove.in", title: "Free video cutter & YouTube Shorts cutter" },
  { label: "Video to GIF", href: "https://videotogif.codelove.in", title: "Convert video to GIF" },
  { label: "Video to Images", href: "https://videotoimages.codelove.in", title: "Extract frames, compress & convert videos" },
  { label: "Free AI Video Maker", href: "https://videomaker.codelove.in", title: "Free AI video maker: script to talking cartoon or text video" },
  { label: "Free YouTube Automation", href: "https://utubeflow.codelove.in", title: "Bulk upload & schedule YouTube videos" },
  { label: "Free Java Games", href: "https://javaplay.codelove.in", title: "Play old Java J2ME phone games" },
  { label: "VOLTARC Arcade", href: "https://voltarc.codelove.in", title: "Play 3,000+ instant HTML5 & 3D browser games" },
  { label: "Satisfying Video Maker", href: "https://satisfying-video-maker.codelove.in", title: "Browser physics simulation & ASMR video studio" },
  { label: "Toolkit – Free Online Tools", href: "https://toolkit.codelove.in", title: "Free online file, image & developer converters" },
  { label: "Webly – Website Tools", href: "https://webly.codelove.in", title: "Free website tools: analytics, SEO audit & site checks" },
  { label: "Minisites – Small Website", href: "https://minisites.codelove.in", title: "Free small website builder — your own site at minisites.codelove.in/yourname" },
  { label: "Audio to Text", href: "https://audiototext.codelove.in", title: "Free audio & video to text with timestamps: Tamil, Tanglish, English" },
  { label: "Audio Translator", href: "https://audiotranslator.codelove.in", title: "Free Tamil audio & video to English text, subtitles and voice" },
  { label: "CodeLove Apps", href: "https://apps.codelove.in", title: "Free Android games and tools (APK)" },
];
