// One-off helper: renders favicon and app icons from the brand mark.
// Needs sharp:  npm i -D sharp   then   node scripts/icons.mjs
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let sharp;
try { sharp = require('sharp'); } catch { sharp = require(process.env.SHARP_PATH); }

const mark = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="1.25" y="1.25" width="29.5" height="29.5" rx="9" fill="#0F172A" stroke="#D4B06A" stroke-width="1.5"/><path d="M9.5 22.5c0-5.5 3.2-6.5 6.5-6.5s6.5-1 6.5-6.5" fill="none" stroke="#D4B06A" stroke-width="2.2" stroke-linecap="round"/><circle cx="9.5" cy="22.5" r="2.9" fill="#D4B06A"/><circle cx="22.5" cy="9.5" r="2.6" fill="#0F172A" stroke="#E8CD97" stroke-width="1.8"/></svg>`;
// full-bleed tile for app icons (no transparent corners)
const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#0F172A"/><g transform="translate(3.2 3.2) scale(0.8)"><path d="M9.5 22.5c0-5.5 3.2-6.5 6.5-6.5s6.5-1 6.5-6.5" fill="none" stroke="#D4B06A" stroke-width="2.2" stroke-linecap="round"/><circle cx="9.5" cy="22.5" r="2.9" fill="#D4B06A"/><circle cx="22.5" cy="9.5" r="2.6" fill="#0F172A" stroke="#E8CD97" stroke-width="1.8"/></g></svg>`;

writeFileSync('src/static/root/favicon.svg', mark());
const png = (svg, size, out) => sharp(Buffer.from(svg), { density: 1200 }).resize(size, size).png({ compressionLevel: 9 }).toFile(out);
await png(mark(), 32, 'src/static/root/favicon-32.png');
await png(tile, 180, 'src/static/root/apple-touch-icon.png');
await png(tile, 192, 'src/static/img/icon-192.png');
await png(tile, 512, 'src/static/img/icon-512.png');
await png(mark(), 512, 'src/static/img/logo-512.png');
console.log('icons written');
