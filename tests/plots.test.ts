import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PIECES, SETS, tilesOf } from '../lib/decor';
import { key, newFarm, readFarm, type Farm } from '../lib/farm';
import { alive, CORNERS, cornerOf, dress, lift, missing, PH, PLACES, PW, settle } from '../lib/plots';
import type { Site } from '../lib/arrange';
const ground: Site = (x, y) => x < -16 || x > 40 || y < -12 || y > 46 || (x > 1 && x < 15 && y > 11 && y < 24) ? 0 : (x * 7 + y * 3) % 9 === 0 ? 2 : 1;
const clash = (s: Farm) => { const seen = new Set<string>(Object.keys(s.fence)); for (const d of s.decor) for (const [x, y] of tilesOf(d)) { const k = key(x, y); assert.ok(!seen.has(k), `${d.k} on ${k}`); seen.add(k); } };
test('every corner has a place for all eight, inside its bounds, one thing to a tile; corners do not touch', () => {
  for (const id of [...SETS.map((q) => q.id), '']) { const c = CORNERS[id], full = new Set<string>(); if (id) assert.deepEqual([...new Set(c.slots.map((q) => q[0]))].sort(), ['ban', 'binh', 'chau', 'co', 'den', 'ghe', 'lon1', 'lon2']); for (const [k, x, y] of c.slots) for (const [a, b] of tilesOf({ k: id ? `${id}_${k}` : k, x, y })) { assert.ok(a >= 0 && a < PW && b >= 1 && b < PH, `${id} ${k} ${a},${b}`); assert.ok(!full.has(key(a, b)), `${id} ${k} on ${a},${b}`); full.add(key(a, b)); } for (const [y, a, b] of c.floor) assert.ok(a >= 0 && b < PW && y < PH); }
  PLACES.forEach(([x, y], i) => PLACES.forEach(([a, b], j) => { if (i !== j) assert.ok(Math.abs(x - a) > PW || Math.abs(y - b) > PH, `${i} ${j}`); }));
});
test('whatever one gets goes to its own place, in every style, and nothing is lost', () => {
  const s = newFarm('m'); s.store = { lantern: 3, flowers: 5, tree: 3, koi: 1, pillar: 2 }; for (const p of PIECES) s.store[p.id] = p.form === 'ghe' || p.form === 'den' ? 2 : 1; const n = () => s.decor.length + Object.values(s.store).reduce((a, b) => a + b, 0), all = n();
  for (let i = 0; i < 16; i++) { settle(s, ground); clash(s); assert.equal(n(), all); assert.equal(alive(s).length, 9); assert.equal(missing(s).length, 0); assert.ok(Object.values(s.store).reduce((a, b) => a + b, 0) <= 2, JSON.stringify(s.store)); assert.ok(!settle(s, ground).changed); const b = readFarm(JSON.parse(JSON.stringify(s)))!; assert.equal(b.decor.length, s.decor.length); assert.equal(b.style, s.style); lift(s); }
});
test('one by one: a chair today, the tower next month; what is put away stays away, what is placed by hand stays put', () => {
  const s = newFarm('f'); s.store = { sen_ghe: 1 }; assert.equal(settle(s, ground).put.length, 1); assert.deepEqual(alive(s), ['sen']); assert.equal(missing(s).length, 7); s.store.sen_lon2 = 1; settle(s, ground); assert.ok(s.decor.some((d) => d.k === 'sen_lon2')); s.own.push('nen:hoa'); assert.ok(dress(s)); assert.ok(Object.values(s.floor).includes('hoa')); s.store.sen_co = 1; s.rest = ['sen_co']; settle(s, ground); assert.ok(!s.decor.some((d) => d.k === 'sen_co'));
  s.decor.push({ k: 'tra_ban', x: 30, y: 30, h: 1 }); lift(s); assert.deepEqual(s.decor.map((d) => d.k), ['tra_ban']); const a = cornerOf(s, 'sen'); s.style = 0; assert.notDeepEqual([a.x, a.y], [cornerOf(s, 'sen').x, cornerOf(s, 'sen').y]);
});
