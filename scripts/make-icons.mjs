// Generates the app icons, favicon.ico and og-image.png from SVG with sharp.
// Run: node scripts/make-icons.mjs
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";

const BARS = [
  [2, 10, 13],
  [6, 6, 17],
  [10, 3, 21],
  [14, 8, 15],
  [18, 5, 18],
  [22, 10, 13],
];

function iconSvg(size = 64, pad = 0, rx = 15) {
  const inner = size - pad * 2;
  const s = (inner * 0.58) / 24;
  const off = pad + (inner - 24 * s) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a0a0a"/><stop offset="1" stop-color="#262626"/></linearGradient>
    <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${pad ? 0 : (rx * size) / 64}" fill="url(#g)"/>
  <rect width="${size}" height="${size}" rx="${pad ? 0 : (rx * size) / 64}" fill="url(#shine)"/>
  <g transform="translate(${off} ${off}) scale(${s})" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round">
    ${BARS.map(([x, a, b]) => `<path d="M${x} ${a}v${b - a}"/>`).join("")}
  </g>
</svg>`;
}

const png = (svg, w, h = w) => sharp(Buffer.from(svg)).resize(w, h).png().toBuffer();

mkdirSync("public/icons", { recursive: true });
const svg = iconSvg();
writeFileSync("src/app/icon.svg", svg);
writeFileSync("public/icon.svg", svg);
writeFileSync("src/app/apple-icon.png", await png(iconSvg(180, 0, 0), 180));
writeFileSync("public/icons/icon-192.png", await png(iconSvg(192), 192));
writeFileSync("public/icons/icon-512.png", await png(iconSvg(512), 512));
writeFileSync("public/icons/icon-maskable-512.png", await png(iconSvg(512, 80), 512));

// favicon.ico with 16/32/48 PNG images inside
const sizes = [16, 32, 48];
const imgs = await Promise.all(sizes.map((s) => png(iconSvg(s), s)));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(0, 0);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
sizes.forEach((s, i) => {
  const e = 6 + i * 16;
  head.writeUInt8(s, e);
  head.writeUInt8(s, e + 1);
  head.writeUInt16LE(1, e + 4);
  head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(imgs[i].length, e + 8);
  head.writeUInt32LE(offset, e + 12);
  offset += imgs[i].length;
});
writeFileSync("public/favicon.ico", Buffer.concat([head, ...imgs]));

// Open Graph image 1200x630
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const env = (i, n) => {
  const t = i / n;
  return Math.max(0.12, Math.abs(Math.sin(t * 9.5)) * Math.sin(t * Math.PI) * 0.9 + Math.abs(Math.sin(t * 31)) * 0.2);
};
const N = 42;
let bars = "";
for (let i = 0; i < N; i++) {
  const x = 708 + i * 10.5;
  const noisy = 70 + rnd() * 70;
  const clean = env(i, N) * 180;
  bars += `<rect x="${x}" y="${290 - noisy / 2}" width="6" height="${noisy}" rx="3" fill="#d4d4d4"/>`;
  bars += `<rect x="${x}" y="${290 - clean / 2}" width="6" height="${clean}" rx="3" fill="#0a0a0a"/>`;
}
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" stroke="#efefef" stroke-width="1"/></pattern>
    <radialGradient id="fade" cx="0.5" cy="0" r="0.9"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></radialGradient>
  </defs>
  <rect width="1200" height="630" fill="#fff"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <rect width="1200" height="630" fill="url(#fade)"/>
  <g transform="translate(72 72)">${iconSvg(64).replace(/<\/?svg[^>]*>/g, "")}</g>
  <text x="156" y="104" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="700" fill="#0a0a0a">Noise Remover</text>
  <text x="156" y="130" font-family="Segoe UI, Arial, sans-serif" font-size="17" fill="#737373">by CodeLove</text>
  <text font-family="Segoe UI, Arial, sans-serif" font-size="54" font-weight="800" fill="#0a0a0a" letter-spacing="-1.5">
    <tspan x="72" y="262">Remove background</tspan><tspan x="72" y="326">noise from audio</tspan><tspan x="72" y="390" fill="#525252">and video, free.</tspan>
  </text>
  <text x="72" y="456" font-family="Segoe UI, Arial, sans-serif" font-size="24" fill="#525252">AI noise removal in your browser. No upload, no sign-up.</text>
  <g font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="600" fill="#0a0a0a">
    <rect x="72" y="520" width="150" height="44" rx="22" fill="#fff" stroke="#e5e5e5"/><text x="147" y="548" text-anchor="middle">Fan &amp; AC</text>
    <rect x="234" y="520" width="150" height="44" rx="22" fill="#fff" stroke="#e5e5e5"/><text x="309" y="548" text-anchor="middle">Hum &amp; hiss</text>
    <rect x="396" y="520" width="150" height="44" rx="22" fill="#fff" stroke="#e5e5e5"/><text x="471" y="548" text-anchor="middle">Traffic</text>
  </g>
  <rect x="680" y="150" width="484" height="300" rx="28" fill="#fff" stroke="#e5e5e5"/>
  <text x="708" y="190" font-family="Segoe UI, Arial, sans-serif" font-size="15" font-weight="700" fill="#737373" letter-spacing="1.5">ORIGINAL vs CLEANED</text>
  ${bars}
  <rect x="708" y="400" width="12" height="12" rx="3" fill="#d4d4d4"/><text x="728" y="411" font-family="Segoe UI, Arial, sans-serif" font-size="15" fill="#525252">Noise</text>
  <rect x="788" y="400" width="12" height="12" rx="3" fill="#0a0a0a"/><text x="808" y="411" font-family="Segoe UI, Arial, sans-serif" font-size="15" fill="#525252">Clean voice</text>
  <text x="1136" y="590" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="600" fill="#0a0a0a">noiseremover.codelove.in</text>
</svg>`;
writeFileSync("public/og-image.png", await sharp(Buffer.from(og)).png().toBuffer());
console.log("icons + og-image done");
