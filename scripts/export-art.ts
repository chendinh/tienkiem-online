// Moves the fixed pictures the server drew (kept in the database, shown through app/api/art) into public/art, so the CDN serves them and the database can forget them.
//   npx tsx scripts/export-art.ts --dry      list what would be written, writes nothing
//   npx tsx scripts/export-art.ts            write the files that are not in public/art yet (never overwrites a shipped file; --force does)
// Reads only. The database is not changed: a picture stays there until you decide to clear it, and the game prefers the file once it ships.
// Point it at the live database with DATABASE_URL=... on the command line (.env.local normally holds the local test database).
// After it: commit public/art, push (the build adds the webp twins), then run `npm run thumbs` first if monsters/sm copies are wanted.
try { (process as any).loadEnvFile('.env.local'); } catch {}
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { query, closeDb } from '../lib/server/db';

(async () => {
  const dry = process.argv.includes('--dry'), force = process.argv.includes('--force');
  const root = path.join(process.cwd(), 'public', 'art');
  // newest picture of each file wins (same rule as lib/server/artstatus.ts drawnArt)
  const rows = (await query<{ asset_key: string; id: string; ext: string; data: Buffer }>(
    `SELECT DISTINCT ON (x.asset_key) x.asset_key, i.id, i.ext, i.data FROM image_index x JOIN images i ON i.id = x.image_id WHERE starts_with(x.asset_key, 'art|') ORDER BY x.asset_key, x.style DESC, x.created DESC`)).rows;
  let wrote = 0, kept = 0, bad = 0, bytes = 0;
  for (const r of rows) {
    const rel = r.asset_key.slice(4);
    if (!/^[a-z0-9_-]+(\/[a-z0-9_-]+)*\.(jpg|webp|png)$/.test(rel)) { bad++; continue; }
    const to = path.join(root, rel);
    if (!force && fs.existsSync(to)) { kept++; continue; }
    const want = rel.split('.').pop()!, have = (r.ext || '').replace('jpeg', 'jpg');
    // the file must be what its name says: a png drawn for a .jpg name is converted
    const buf = have === want ? r.data : await (want === 'jpg' ? sharp(r.data).jpeg({ quality: 88, mozjpeg: true }) : want === 'webp' ? sharp(r.data).webp({ quality: 88 }) : sharp(r.data).png()).toBuffer();
    if (dry) console.log(`${rel}  ${(buf.length / 1024) | 0} KB`);
    else { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, buf); }
    wrote++; bytes += buf.length;
  }
  console.log(JSON.stringify({ dry, inDatabase: rows.length, written: wrote, alreadyFile: kept, skippedBadName: bad, mb: +(bytes / 1048576).toFixed(1) }));
  await closeDb();
})().catch((e) => { console.error('failed:', String(e?.message || e).slice(0, 200)); process.exit(1); });
