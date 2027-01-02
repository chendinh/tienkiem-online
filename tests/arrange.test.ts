import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrange, type Site } from '../lib/arrange';
import { DECOR, PIECES, tilesOf } from '../lib/decor';
import { hash, key, newFarm } from '../lib/farm';

const open: Site = (x, y) => x < -12 || x > 40 || y < -8 || y > 46 || (x > 0 && x < 16 && y > 2 && y < 26) ? 0 : hash(x, y, 3) < .12 ? 2 : 1;
const check = (items: string[], seed: number, site = open) => {
  const s = newFarm('m'), p = arrange(s, items, site, seed), full = new Set<string>(), cut = new Set(p.cut.map(([x, y]) => key(x, y)));
  assert.equal(p.put.length + p.left, items.length); assert.deepEqual([...p.put.map((q) => q.k)].sort().length, items.length - p.left);
  const free = (x: number, y: number) => { const k = key(x, y); assert.ok(!full.has(k), `two things on ${k}`); full.add(k); const t = site(x, y); assert.ok(t === 1 || (t === 2 && cut.has(k)), `${k} is ${t}`); };
  for (const q of p.put) for (const [x, y] of tilesOf(q)) free(x, y); for (const [x, y] of p.floor) free(x, y); for (const [x, y] of p.fence) free(x, y); assert.equal(p.corners.reduce((a, c) => a + c.to - c.from, 0), p.put.length); return p;
};
test('a whole store finds its place, nothing on top of anything, for any seed', () => {
  const t0 = Date.now(); for (let seed = 0; seed < 12; seed++) { const all = [...PIECES.map((d) => d.id), ...DECOR.filter((d) => !d.set).flatMap((d) => [d.id, d.id])]; const p = check(all, seed); assert.ok(p.left <= 4, `${seed}: ${p.left} left`); assert.ok(p.floor.length > 20); } assert.ok(Date.now() - t0 < 12000, String(Date.now() - t0));
});
test('random handfuls too, and another seed is another garden', () => {
  for (let i = 0; i < 60; i++) { const items = Array.from({ length: 1 + Math.floor(hash(i, 1) * 24) }, (_, j) => DECOR[Math.floor(hash(i, j, 2) * DECOR.length)].id); assert.equal(check(items, i).left, 0); }
  const l = PIECES.filter((p) => p.set === 'sen').map((p) => p.id); assert.notDeepEqual(check(l, 1).put, check(l, 2).put); const q = check(l, 1); assert.ok(Math.max(...q.put.map((d) => d.x)) - Math.min(...q.put.map((d) => d.x)) < 15); check(['sen_ghe'], 1, () => 0);
});
test('a new piece goes to its own kind', () => { const s = newFarm('m'); for (const [k, x, y] of [['tra_ban', 30, 34], ['tra_den', 33, 34]] as const) s.decor.push({ k, x, y }); const p = arrange(s, ['tra_co'], open, 5); assert.ok(Math.hypot(p.put[0].x - 31, p.put[0].y - 34) < 6); });
