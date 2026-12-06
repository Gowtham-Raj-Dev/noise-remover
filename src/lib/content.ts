export type Faq = { q: string; a: string };

export const FEATURES_NOISE = [
  "AI noise removal (DeepFilterNet3)",
  "Fast mode (RNNoise) for slower devices",
  "Automatic 50/60 Hz hum removal",
  "Rumble and wind low-cut",
  "Voice clarity EQ and leveler",
  "Loudness to −14 or −16 LUFS",
  "Before/after A/B compare",
  "MP3, WAV, M4A, FLAC, OGG, OPUS export",
  "Works on video files",
  "Runs in the browser: no upload, no sign-up, no watermark",
];

export const FAQ_NOISE: Faq[] = [
  {
    q: "Is this noise remover really free?",
    a: "Yes. There is no sign-up, no watermark, no daily limit and no paid plan. It runs in your own browser, so it costs us nothing per file and we don't need to charge for it.",
  },
  {
    q: "Is my audio uploaded anywhere?",
    a: "No. Your file is read and cleaned on your own device. Nothing is sent to a server, which also means it works with private recordings and keeps working on slow internet once the page is open.",
  },
  {
    q: "What kind of noise can it remove?",
    a: "Steady and semi-steady noise is removed very well: fans, AC, fridge and computer hum, traffic, hiss from cheap microphones, room tone, 50/60 Hz electrical hum and low rumble. Keyboard clicks, distant voices and light echo are reduced. Very loud music or a crowd talking over the voice can only be reduced, not erased.",
  },
  {
    q: "Which engine should I pick: AI Studio or Fast?",
    a: "AI Studio uses DeepFilterNet3, a speech-enhancement model, and gives the cleanest, most natural voice. It downloads 34 MB once and the browser keeps it. Fast uses RNNoise: it is tiny and quick, good for steady fan or AC noise, and better on old phones.",
  },
  {
    q: "Will it make my voice sound robotic?",
    a: "Not at the default strength. If you hear any warble, lower Strength to 60–70 % and press Apply changes. Natural strength keeps a little room sound so the voice stays human.",
  },
  {
    q: "Can I remove noise from a video?",
    a: "Yes. Open the Video Noise Remover, drop your MP4, MOV, MKV or WEBM, and download the same video with clean audio. The picture is copied as is, so there is no quality loss and it is fast.",
  },
  {
    q: "How long can my file be?",
    a: "Up to 3 hours and 2 GB. On a normal laptop the AI engine cleans audio several times faster than real time, so a 10-minute recording takes about a minute or two. Phones are slower; use Fast mode for long files there.",
  },
  {
    q: "What does LUFS loudness mean?",
    a: "LUFS is how loud a track feels. YouTube, Instagram and Spotify play at about −14 LUFS and podcasts at −16. Pick one under Loudness and your voice comes out at the right level, with peaks kept under −1 dB so it never distorts.",
  },
];

export const FAQ_ENHANCE: Faq[] = [
  {
    q: "What does the Voice Enhancer do?",
    a: "In one pass it removes background noise with AI, cuts rumble and hum, adds clarity (less mud, more presence and air), evens out loud and quiet words with a leveler, and sets the loudness for YouTube (−14 LUFS) or podcasts (−16 LUFS).",
  },
  {
    q: "Is it like Adobe Podcast Enhance?",
    a: "It does the same job of making a voice recording sound cleaner and more professional, but it runs fully in your browser, so your recording stays private and it's free. It cleans and polishes the real voice; it does not re-generate it with AI, so the voice always sounds like you.",
  },
  {
    q: "Which loudness should I choose?",
    a: "YouTube, Instagram Reels and Spotify: −14 LUFS. Podcasts and Apple Podcasts: −16 LUFS. A calm voice-over under music: −19 LUFS. TV broadcast: −23 LUFS.",
  },
  {
    q: "Can I enhance voice in a phone recording?",
    a: "Yes. Phone voice notes, WhatsApp audio (OPUS/OGG), M4A from iPhone and MP3 all work. Phone recordings often have hiss and room noise, and the AI engine is very good at that.",
  },
  ...FAQ_NOISE.slice(0, 2),
];

export const FAQ_VIDEO: Faq[] = [
  {
    q: "How do I remove background noise from a video?",
    a: "Drop the video here, press Clean video audio, listen to the before and after, then press Download video. You get the same video with the cleaned sound.",
  },
  {
    q: "Does it reduce my video quality?",
    a: "No. The video stream is copied without re-encoding, so the picture stays exactly the same. Only the audio is replaced with the cleaned version.",
  },
  {
    q: "Which video formats work?",
    a: "MP4, MOV, M4V, MKV, WEBM, AVI and 3GP. MP4 and MOV come back as MP4, MKV stays MKV, WEBM stays WEBM.",
  },
  {
    q: "Can I clean the audio of a YouTube video or Reel I recorded?",
    a: "Yes, any video file on your device works: phone videos, screen recordings, vlogs, interviews, online class recordings and Reels. Clean it here, then upload it wherever you like.",
  },
  ...FAQ_NOISE.slice(1, 2),
  ...FAQ_NOISE.slice(6, 7),
];

export const FAQ_CONVERTER: Faq[] = [
  {
    q: "Which formats can I convert to?",
    a: "MP3, WAV, M4A (AAC), FLAC, OGG (Vorbis) and OPUS. You can also choose the bitrate, sample rate and mono or stereo.",
  },
  {
    q: "Can I convert video to MP3?",
    a: "Yes. Drop an MP4, MOV, MKV, WEBM or AVI and pick MP3. The sound is pulled out of the video and saved as an audio file.",
  },
  {
    q: "Can I convert several files at once?",
    a: "Yes. Drop as many files as you like; they are converted one after another and each gets its own Save button.",
  },
  {
    q: "Are my files uploaded?",
    a: "No. Conversion happens in your browser with FFmpeg compiled to WebAssembly. Nothing is uploaded.",
  },
];

export const FAQ_CUTTER: Faq[] = [
  {
    q: "How do I cut an MP3 online?",
    a: "Drop the MP3, drag the two black handles to the start and end you want, listen, and press Save. You can also choose Cut it out to remove the middle part instead.",
  },
  {
    q: "Can I add a fade in or fade out?",
    a: "Yes. Pick a fade in and fade out of 0.5 to 5 seconds. Cuts always get a tiny fade so they never click.",
  },
  {
    q: "Can I make a ringtone?",
    a: "Yes. Select up to 30 seconds, add a short fade in and out, and save as M4A for iPhone or MP3 for Android.",
  },
  {
    q: "Is the audio cutter free and private?",
    a: "Yes, free with no watermark, and your file never leaves your device.",
  },
];

/** What the AI removes, for the "what it cleans" grid. */
export const NOISE_TYPES = [
  { title: "Fan & AC", text: "The constant whoosh of ceiling fans, table fans and air conditioners.", level: "Removes" },
  { title: "Traffic & street", text: "Horns, engines and road noise coming through the window.", level: "Removes" },
  { title: "Hiss & static", text: "The hiss of cheap microphones, laptop mics and old recordings.", level: "Removes" },
  { title: "Electrical hum", text: "50 Hz and 60 Hz buzz from lights, cables and chargers, found automatically.", level: "Removes" },
  { title: "Room & echo", text: "Hollow room sound and light echo in empty rooms.", level: "Reduces" },
  { title: "Keyboard & clicks", text: "Typing, mouse clicks and desk taps during calls and classes.", level: "Reduces" },
  { title: "Wind & rumble", text: "Low rumble, wind gusts on outdoor mics and handling thumps.", level: "Reduces" },
  { title: "Background voices", text: "People talking far away, TV in the next room.", level: "Reduces" },
];

export const USE_CASES = [
  { title: "YouTube & Reels", text: "Clean voice-overs, vlogs and talking-head videos before you upload." },
  { title: "Podcasts & interviews", text: "Even, clear voices at −16 LUFS, ready for Spotify and Apple." },
  { title: "Online classes", text: "Remove fan and street noise from lecture and tuition recordings." },
  { title: "Voice notes & calls", text: "WhatsApp audio, call recordings and phone voice memos." },
  { title: "Music practice demos", text: "Take room hiss and hum off a vocal or instrument take." },
  { title: "Old recordings", text: "Lift the hiss off cassette transfers and old family audio." },
];
