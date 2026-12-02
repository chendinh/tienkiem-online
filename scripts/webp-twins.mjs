// A lighter twin for every jpg in public/art and public/brand: x.jpg -> x.jpg.webp. next.config.mjs sends a browser that accepts webp to the twin; the code keeps asking for .jpg.
// Runs before every build (npm run build), so a jpg added later gets its twin without anyone remembering. Only jpgs without a current twin are converted; --force redoes all.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const force = process.argv.includes('--force');
const jpgs = [];
const walk = (dir) => { for (const e of fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else if (/\.jpg$/i.test(e.name)) jpgs.push(p); } };
for (const d of ['art', 'brand']) walk(path.join(process.cwd(), 'public', d));
let made = 0, from = 0, to = 0;
for (const src of jpgs) {
  const dst = `${src}.webp`;
  if (!force && fs.existsSync(dst) && fs.statSync(dst).mtimeMs >= fs.statSync(src).mtimeMs) continue;
  await sharp(src).webp({ quality: 82, effort: 5 }).toFile(dst);
  made++; from += fs.statSync(src).size; to += fs.statSync(dst).size;
}
console.log(`webp twins: ${made} made of ${jpgs.length} jpg${made ? ` (${(from / 1048576).toFixed(1)} MB -> ${(to / 1048576).toFixed(1)} MB)` : ''}`);
