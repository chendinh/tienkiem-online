import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as F from '../lib/farm';
import { buildWorld, FINDS, findsToday, idx, ISLES, isleOf, MOUNTS, NPCS, TILE, TRAILS, WORLD } from '../lib/world';
import { PIECES, readSong, songLength } from '../components/minigames/farm/music';

const w = buildWorld(), scene = JSON.parse(fs.readFileSync('public/art/pixel/scene.json', 'utf8'));
// everywhere one can get to from the farm, on foot or in the air
const seen = new Uint8Array(WORLD.w * WORLD.h); { const q = [idx(6, 10)]; seen[q[0]] = 1; for (let i = 0; i < q.length; i++) { const c = q[i], x = c % WORLD.w, y = Math.floor(c / WORLD.w); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, n = Y * WORLD.w + X; if (X < 0 || Y < 0 || X >= WORLD.w || Y >= WORLD.h || seen[n] || w.solid[n]) continue; seen[n] = 1; q.push(n); } } }
const open = (x: number, y: number) => !!seen[idx(x, y)] && w.tiles[idx(x, y)] !== TILE.cloud, beside = (x: number, y: number) => [[0, 1], [1, 0], [-1, 0], [0, -1]].some(([a, b]) => open(x + a, y + b));

test('every person, stone, chest, seat and landing of the cloud sea can be reached', () => {
  for (const q of w.npcs) assert.ok(open(q.x, q.y) && beside(q.x, q.y), q.npc.id); for (const q of w.steles) assert.ok(beside(q.x, q.y), q.title); for (const q of w.boxes) assert.ok(beside(q.x, q.y), `box ${q.x},${q.y}`);
  for (const s of w.spots) assert.ok(open(Math.floor(s.x / 16), Math.floor(s.y / 16)), s.name); w.ports.forEach(([x, y], i) => assert.ok(open(x, y), ISLES[i].id)); assert.equal(w.ports.length, ISLES.length);
  ISLES.forEach((q, z) => { if (!q.find) return; for (let d = 1; d < 5; d++) { const t = findsToday(w, z, d); assert.equal(t.length, 12, q.id); assert.ok(t.filter(([x, y]) => open(x, y)).length >= 11, q.id); } }); assert.equal(new Set(w.steles.map((s) => s.title)).size, w.steles.length);
  for (const [a, b] of TRAILS) assert.ok(isleOf(a) >= 0 && isleOf(b) >= 0);
});
test('everything in the world has its picture', () => {
  for (const o of w.things) assert.ok(scene[o.s === 't' ? 'things' : o.s === 'b' ? 'build' : 'world'][o.k], o.k); for (const k in FINDS) assert.ok(scene.items.includes(k), k); assert.deepEqual(scene.mounts, MOUNTS.map((m) => m.id)); for (const k of ['box', 'box_open', 'kun']) assert.ok(scene.world[k]);
  for (const q of ISLES) if (q.look) for (const f of ['ground', 'things', 'edge']) assert.ok(fs.existsSync(`public/art/pixel/${f}_${q.look}.png`));
  for (const q of NPCS) { for (const id of q.want) assert.ok(F.itemName(id) && F.sellPrice(id) > 0, id); if (q.gift?.mount) assert.ok(MOUNTS.some((m) => m.id === q.gift!.mount)); if (q.gift?.decor) assert.ok(F.decorOf(q.gift.decor[0])); }
});
test('favours, treasures and chests: once a day, and friends give something to ride', () => {
  const s = F.newFarm('f'), q = NPCS.find((n) => n.id === 'tralao')!; assert.equal(F.help(s, q), null);
  for (let d = 1; d <= 3; d++) { s.day = d; const f = F.favor(s, q); s.bag[f.id] = f.n; const r = F.help(s, q)!; assert.ok(r.gold > 0); assert.equal(r.hearts, d); s.bag[f.id] = 99; assert.equal(F.help(s, q), null); assert.equal(r.mount, d === 3 ? 'may' : undefined); } assert.equal(s.mount, 'may');
  const z = isleOf('truc'), [x, y] = F.lying(s, z)[0]; assert.equal(F.gather(s, z, x, y), 'k:mang'); assert.equal(F.gather(s, z, x, y), null); assert.equal(F.lying(s, z).length, 11); const g = s.gold; assert.ok(F.openBox(s, 2)!.gold > 0); assert.ok(s.gold > g); assert.equal(F.openBox(s, 2), null); s.day++; assert.ok(F.openBox(s, 2)); assert.equal(F.lying(s, z).length, 12);
  for (const t of w.steles) F.learnStone(s, t.title); assert.ok(s.mounts.includes('rong')); s.gold = 5000; assert.ok(!F.buyMount(s, 'holo')); s.gold = 6000; assert.ok(F.buyMount(s, 'holo')); assert.equal(s.gold, 0);
  const back = F.readFarm(JSON.parse(JSON.stringify(s)))!; assert.deepEqual([back.mounts, back.friend, back.lore, back.today, back.bag], [s.mounts, s.friend, s.lore, s.today, s.bag]);
});
test('a save from before the cloud sea keeps its place among the errands', () => {
  const o = JSON.parse(JSON.stringify(F.newFarm('m'))); for (const k of ['world', 'been', 'lore', 'friend', 'mounts', 'mount', 'today', 'garden', 'plan', 'tree', 'arrays', 'past']) delete o[k]; const was = (q: number) => { o.quest = q; return F.QUESTS[F.readFarm(o)!.quest]?.text || ''; };
  assert.match(was(3), /Hòm Giao/); assert.match(was(4), /rìa đảo/); assert.match(was(5), /quy phục/); assert.match(was(6), /một đêm/); assert.match(was(9), /pha ra/); assert.match(was(14), /pha ra/); const s = F.readFarm(o)!; assert.equal(s.past, 21); s.quest = 15; s.done = {}; F.questDone(s); assert.match(F.QUESTS[s.quest].text, /chín vùng đất/); assert.deepEqual([s.been, s.mounts, s.mount], [['nha'], ['kiem'], 'kiem']);
});
test('the music: every part is eight full bars, with a chord for each, inside the range of the strings', () => {
  for (const [k, p] of Object.entries(PIECES)) for (const q of p.parts) { assert.equal(songLength(q.song), 32, k); q.song.split('|').forEach((b, i) => assert.equal(songLength(b.trim()), 4, `${k} bar ${i + 1}`)); assert.equal(q.chords.split(' ').length, 8); assert.ok(readSong(q.song).every((n) => n.i >= 0 && n.i <= 22 && n.len > 0)); }
});
