// Turns your own photos into light WebP files with fixed sizes (no layout shift).
//   1. Put JPG/PNG photos in the folder  photos/
//      sedan.jpg, van.jpg        → vehicle photos (1200 × 750)
//      rovinj-hero.jpg           → photo shown when a browser cannot run the 3D map (1600 × 1200)
//   2. npm i -D sharp && npm run images
//   3. In config.js set  photo: 'sedan.webp'  (vehicles) or  fallbackImage: 'img/rovinj-hero.webp'  (hero)
import { readdirSync, mkdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, extname, join } from 'node:path';

const require = createRequire(import.meta.url);
let sharp;
try { sharp = require('sharp'); } catch { sharp = require(process.env.SHARP_PATH || 'sharp'); }

const SRC = 'photos';
const OUT = 'src/static/img';
if (!existsSync(SRC)) {
  console.log('Create a photos/ folder with your JPG or PNG files first.');
  process.exit(0);
}
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(SRC).filter((x) => /\.(jpe?g|png|webp|tiff?)$/i.test(x))) {
  const name = basename(f, extname(f)).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  const [w, h] = name.includes('hero') ? [1600, 1200] : [1200, 750];
  await sharp(join(SRC, f)).rotate().resize(w, h, { fit: 'cover', position: 'attention' }).webp({ quality: 78 }).toFile(join(OUT, `${name}.webp`));
  console.log(`${f} → ${OUT}/${name}.webp (${w}×${h})`);
}
