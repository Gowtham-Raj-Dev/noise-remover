import type { Faq } from "@/lib/content";
import type { StudioSettings } from "@/lib/presets";

export type Solution = {
  path: string;
  name: string;
  metaTitle: string;
  description: string;
  eyebrow: string;
  title: string;
  highlight: string;
  sub: string;
  cta: string;
  preset: StudioSettings;
  features: string[];
  steps: { title: string; text: string }[];
  article: { h: string; p: string[] }[];
  faqs: Faq[];
};

const BASE = { engine: "ai", rumble: true, hum: "auto", clarity: false, leveler: false, loudness: "off" } as const;

export const SOLUTION_PAGES: Record<string, Solution> = {
  background: {
    path: "/remove-background-noise-from-audio/",
    name: "Remove Background Noise from Audio",
    metaTitle: "Remove Background Noise from Audio Online Free (AI)",
    description: "Remove background noise from audio online for free with AI. Clean voice recordings, voice notes and interviews in your browser. No upload, no sign-up.",
    eyebrow: "Background noise remover",
    title: "Remove background noise",
    highlight: "from any recording",
    sub: "Room noise, people in the next room, traffic and hiss. Drop your recording and let the AI keep only the voice.",
    cta: "Remove background noise",
    preset: { ...BASE, strength: 90 },
    features: ["AI separates voice from noise", "Removes room tone and hiss", "Reduces distant voices and TV", "Keeps the voice natural", "Free, private, unlimited"],
    steps: [
      { title: "Drop the recording", text: "Any audio or the sound of a video." },
      { title: "Remove noise", text: "The AI takes the background down while keeping your words." },
      { title: "Save", text: "Compare Original and Cleaned, then download." },
    ],
    article: [
      {
        h: "How to remove background noise from audio",
        p: [
          "Drop your file above and press Remove background noise. The AI model listens to every 10 ms slice of the sound, works out which parts are speech and which are noise, and turns the noise down. Steady noise is removed almost completely.",
          "If the background is very loud, try Strength 100 %. If the voice sounds thin, go down to 70 % and press Apply changes. You can switch between Original and Cleaned at any moment to hear the difference.",
        ],
      },
      {
        h: "Record cleaner next time",
        p: [
          "Move the microphone closer to your mouth, turn off fans for the few minutes you record, and record in a room with curtains or a bed, which soak up echo. Then any noise left is easy for the AI to clean.",
        ],
      },
    ],
    faqs: [
      { q: "Can AI remove background noise from audio for free?", a: "Yes. This tool runs the DeepFilterNet3 AI model in your browser, so there is no cost, no sign-up and no limit." },
      { q: "Can it remove people talking in the background?", a: "It reduces distant voices a lot, because they sound different from the main, close voice. A second person talking right next to the mic is treated as speech and kept." },
      { q: "Does it work on WhatsApp voice notes?", a: "Yes. OPUS and OGG voice notes, M4A from iPhone and MP3 files all work." },
    ],
  },
  fan: {
    path: "/remove-fan-noise-from-audio/",
    name: "Remove Fan Noise from Audio",
    metaTitle: "Remove Fan & AC Noise from Audio Online Free",
    description: "Remove ceiling fan, table fan, AC and computer fan noise from audio and video for free. AI cleans the whoosh in your browser. No upload, no sign-up.",
    eyebrow: "Fan & AC noise remover",
    title: "Remove fan and AC noise",
    highlight: "from your audio",
    sub: "That steady whoosh of the ceiling fan or the AC hum behind your voice. The AI removes it almost completely.",
    cta: "Remove fan noise",
    preset: { ...BASE, strength: 90 },
    features: ["Removes ceiling and table fan whoosh", "Removes AC and cooler noise", "Removes laptop and PC fan hum", "Low-cut for motor rumble", "Works on audio and video"],
    steps: [
      { title: "Drop the recording", text: "Recorded with the fan or AC on? Drop it here." },
      { title: "Remove fan noise", text: "Steady fan noise is the easiest for the AI to remove." },
      { title: "Save", text: "Download clean audio or the clean video." },
    ],
    article: [
      {
        h: "Why fan noise is so easy to remove",
        p: [
          "A fan makes the same sound second after second. That makes it very different from speech, which changes all the time, so the AI can learn the fan's sound in a moment and take it out almost completely without touching your voice.",
          "Many fans also have a motor hum or a low rumble. The Low-cut filter, on by default, takes care of that, and the Hum filter removes electrical buzz from the regulator.",
        ],
      },
      {
        h: "Recording in a hot room?",
        p: ["In summer you can't always switch off the fan. Keep it on low speed, point it away from the mic, and clean the recording here afterwards."],
      },
    ],
    faqs: [
      { q: "Can I remove ceiling fan noise from a video?", a: "Yes. Use the Video Noise Remover to get the same video back with the fan noise removed, or drop the video here and download only the clean audio." },
      { q: "Will it remove AC noise?", a: "Yes. AC, air cooler and refrigerator noise are steady, and the AI removes them very well." },
      { q: "My computer fan is loud in screen recordings. Can it help?", a: "Yes. Laptop and PC fan noise is removed well. Leave Low-cut on to also catch the motor rumble." },
    ],
  },
  hum: {
    path: "/remove-hum-from-audio/",
    name: "Remove Hum from Audio",
    metaTitle: "Remove Hum & Buzz from Audio Online (50/60 Hz)",
    description: "Remove electrical hum and buzz from audio online for free. Finds 50 Hz or 60 Hz hum automatically and filters it with its harmonics. No upload.",
    eyebrow: "Hum & buzz remover",
    title: "Remove electrical hum",
    highlight: "and buzz",
    sub: "Ground-loop hum, tube-light buzz and charger noise. The filter finds 50 or 60 Hz by itself and cuts it with its harmonics.",
    cta: "Remove hum",
    preset: { ...BASE, strength: 60 },
    features: ["Auto-detects 50 Hz or 60 Hz", "Removes 6 harmonics of the hum", "Narrow filters keep the voice untouched", "AI cleans what is left", "Works on music and voice"],
    steps: [
      { title: "Drop the file", text: "A recording with a steady buzz under it." },
      { title: "Remove hum", text: "The hum frequency is found automatically, then filtered." },
      { title: "Save", text: "Compare and download." },
    ],
    article: [
      {
        h: "What causes hum in a recording",
        p: [
          "Mains power runs at 50 Hz in India, Europe and most of the world, and at 60 Hz in the USA and a few other countries. When a mic cable runs near power cables, or two devices are plugged into different sockets, that frequency leaks into the audio as a low hum, with buzzy harmonics at 100, 150, 200 Hz and up.",
          "This tool measures which one is in your file and puts very narrow notch filters on the hum and its first six harmonics. Because the notches are narrow, the voice around them is barely touched.",
        ],
      },
    ],
    faqs: [
      { q: "Do I need to know if my hum is 50 Hz or 60 Hz?", a: "No. The tool measures both and picks the one in your file; the settings panel shows which it found. It is usually 50 Hz in India, Europe, Africa, Australia and most of Asia, and 60 Hz in the USA, Canada and parts of South America." },
      { q: "Can it remove guitar amp hum?", a: "Yes, amp and ground-loop hum are the same kind of noise. For music, lower Strength so the AI doesn't treat the instrument as noise." },
    ],
  },
  podcast: {
    path: "/podcast-audio-cleaner/",
    name: "Podcast Audio Cleaner",
    metaTitle: "Podcast Audio Cleaner: Free Noise Removal & −16 LUFS",
    description: "Free podcast audio cleaner: remove noise, level voices and set −16 LUFS loudness for Spotify and Apple Podcasts. Runs in your browser, no upload.",
    eyebrow: "Podcast audio cleaner",
    title: "Clean podcast audio",
    highlight: "ready to publish",
    sub: "Noise removal, clarity, a leveler for even voices and −16 LUFS loudness for Spotify and Apple Podcasts.",
    cta: "Clean podcast",
    preset: { engine: "ai", strength: 80, rumble: true, hum: "auto", clarity: true, leveler: true, loudness: "-16" },
    features: ["AI noise removal", "Leveler for even voices", "Clarity EQ", "−16 LUFS podcast loudness", "Peaks under −1 dB", "Long episodes up to 3 hours"],
    steps: [
      { title: "Drop the episode", text: "A full episode, interview or Zoom recording." },
      { title: "Clean it", text: "Noise down, voices even, loudness at −16 LUFS." },
      { title: "Publish", text: "Save as MP3 and upload to your podcast host." },
    ],
    article: [
      {
        h: "What loudness should a podcast be?",
        p: [
          "Apple Podcasts recommends about −16 LUFS, and Spotify plays podcasts close to that. If your episode is quieter, listeners turn up the volume and then get blasted by the next show; if it's louder, the platform turns it down and it can sound squashed. The cleaner sets it to −16 LUFS with peaks under −1 dB.",
          "The leveler matters a lot for interviews, where one person is often much louder than the other. It brings them closer together so the listener doesn't have to keep adjusting the volume.",
        ],
      },
    ],
    faqs: [
      { q: "Can it clean a Zoom or Google Meet recording?", a: "Yes. Drop the MP4 or M4A. Call recordings often have hiss and keyboard noise, which the AI reduces well." },
      { q: "How long can an episode be?", a: "Up to 3 hours. Episodes over 20 minutes are processed in mono to save memory, which is normal for spoken podcasts." },
    ],
  },
  wind: {
    path: "/remove-wind-noise-from-audio/",
    name: "Remove Wind Noise from Audio",
    metaTitle: "Remove Wind Noise from Audio & Video Online Free",
    description: "Reduce wind noise in outdoor audio and video for free. Low-cut filter plus AI noise removal clean wind rumble from vlogs and interviews. No upload.",
    eyebrow: "Wind noise remover",
    title: "Reduce wind noise",
    highlight: "in outdoor recordings",
    sub: "Wind rumble on vlogs, outdoor interviews and bike rides. A low-cut filter takes the rumble and the AI cleans the rest.",
    cta: "Reduce wind noise",
    preset: { ...BASE, strength: 100 },
    features: ["Low-cut for wind rumble", "AI removes gust noise", "Works on phone videos", "Download video or audio", "Free and private"],
    steps: [
      { title: "Drop the clip", text: "An outdoor vlog, interview or voice note." },
      { title: "Reduce wind", text: "Rumble is filtered and the AI cleans the gusts." },
      { title: "Save", text: "Download the clean audio or video." },
    ],
    article: [
      {
        h: "How much wind can be removed?",
        p: [
          "Wind hitting a microphone makes a deep rumble plus bursts of noise. The rumble is mostly below 150 Hz, where there is little voice, so the low-cut filter removes it cleanly. The bursts are louder and change fast, so the AI reduces them but can't always remove them fully, especially when a gust is louder than the voice.",
          "For the next shoot, a foam or fur windscreen on the mic, or simply turning your back to the wind, makes a big difference.",
        ],
      },
    ],
    faqs: [
      { q: "Can I remove wind noise from a phone video?", a: "Yes. Use the Video Noise Remover to get the video back with cleaner sound, or drop it here for audio only." },
      { q: "Why is some wind still there?", a: "Strong gusts that are louder than the voice can only be reduced. Try Strength 100 % and keep Low-cut on." },
    ],
  },
};
