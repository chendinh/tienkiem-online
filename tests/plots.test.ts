import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GARDEN, PIECES, SETS, tilesOf } from '../lib/decor';
import { key, newFarm, readFarm, type Farm } from '../lib/farm';
import { alive, AXIS, BEDS, COURTS, courtAt, courtOf, FH, FW, GROUNDS, GROVE, IDS, lift, settle, stand } from '../lib/plots';
import { buildWorld, idx, TILE } from '../lib/world';
const clash = (s: Farm) => { const seen = new Set<string>(Object.keys(s.fence)); for (const d of s.decor) for (const [x, y] of tilesOf(d)) { const k = key(x, y); assert.ok(!seen.has(k), `${d.k} on ${k}`); seen.add(k); } };
const count = (s: Farm) => s.decor.filter((d) => !d.t).length + Object.values(s.store).reduce((a, b) => a + b, 0);

test('every courtyard has a place for all eight inside its fence, one thing to a tile, and is a mirror of itself', () => {
  assert.deepEqual([...IDS].sort(), SETS.map((q) => q.id).sort()); for (const id of IDS) { const full = new Set<string>(), sl = COURTS[id].slots; assert.deepEqual([...new Set(sl.map((q) => q[0]))].sort(), ['ban', 'binh', 'chau', 'co', 'den', 'ghe', 'lon1', 'lon2']);
    for (const [k, x, y] of sl) for (const [a, b] of tilesOf({ k: `${id}_${k}`, x, y })) { assert.ok(a > 0 && a < FW - 1 && b > 0 && b < FH - 1, `${id} ${k} ${a},${b}`); assert.ok(!full.has(key(a, b)), `${id} ${k} on ${a},${b}`); full.add(key(a, b)); }
    for (const f of ['den', 'co', 'chau']) { const [a, b] = sl.filter((q) => q[0] === f); assert.equal(a[1] + b[1], FW - 1); assert.equal(a[2], b[2]); } }
  for (const k of ['pillar', 'koi', 'toad', 'bonsai', 'chime']) { const l = GROUNDS.filter((q) => q[0] === k); assert.equal(l[0][1] + l[1][1], AXIS * 2); }
});
test('the land of the garden is there, flat and free, in every style', () => {
  const w = buildWorld(1), s = newFarm('m'), ok = (x: number, y: number, why: string) => { assert.ok(w.zone[idx(x, y)] === 0 && w.tiles[idx(x, y)] !== TILE.cloud, `${why} ${x},${y} is off the land`); assert.ok(!w.solid[idx(x, y)], `${why} ${x},${y} is taken`); };
  for (let n = 0; n < 8; n++) { s.style = n; const at = new Set<string>(); for (const id of IDS) { const c = courtOf(s, id); at.add(`${c.x},${c.y}`); assert.equal(courtAt(s, c.x + 2, c.y + 2), id); for (let y = c.y; y < c.y + FH; y++) for (let x = c.x; x < c.x + FW; x++) ok(x, y, id); } assert.equal(at.size, 8); } for (const [x, y] of [...BEDS, ...GROVE]) ok(x, y, 'bed'); for (const [k, x, y] of GROUNDS) for (const [a, b] of tilesOf({ k, x, y })) ok(a, b, k);
});
test('whatever one gets goes to its own place, with its twin; nothing is lost in any style', () => {
  const s = newFarm('m'); s.store = { flowers: 5, tree: 3 }; for (const p of [...PIECES, ...GARDEN.slice(9)]) s.store[p.id] = 1; const all = count(s);
  for (let i = 0; i < 9; i++) { settle(s); clash(s); assert.equal(count(s), all); assert.equal(Object.keys(s.store).length, 0, JSON.stringify(s.store)); assert.equal(s.decor.filter((d) => d.k === 'sen_den').length, 2); assert.ok(!settle(s).changed); const b = readFarm(JSON.parse(JSON.stringify(s)))!; assert.deepEqual(b.decor, s.decor); assert.deepEqual([b.floor, b.fence], [s.floor, s.fence]); lift(s); assert.equal(count(s), all); s.style++; }
});
test('an empty garden is already a garden; one chair is enough to begin; what is put away stays away', () => {
  const s = newFarm('f'); s.store = {}; assert.ok(settle(s).changed); assert.ok(stand(s).filter((q) => q.k === 'tree').length === 8); assert.deepEqual(alive(s), []); s.store.sen_lon2 = 1; settle(s); assert.equal(stand(s).filter((q) => q.k === 'tree').length, 7); s.store.sen_co = 1; s.rest = ['sen_co']; settle(s); assert.ok(!s.decor.some((d) => d.k === 'sen_co')); s.decor.push({ k: 'tra_ban', x: 30, y: 30, h: 1 }); lift(s); assert.deepEqual(s.decor.map((d) => d.k), ['tra_ban']);
  const o = JSON.parse(JSON.stringify(newFarm('m'))); delete o.yard; o.decor = [{ k: 'koi', x: 20, y: 30 }, { k: 'tra_ban', x: 22, y: 33, h: 1 }]; o.store = {}; o.floor = { '20,31': 'soi' }; const q = readFarm(o)!; assert.equal(q.yard, 0); assert.equal(q.store.koi, 1); assert.equal(q.decor.length, 1); assert.deepEqual(q.floor, {});
});
