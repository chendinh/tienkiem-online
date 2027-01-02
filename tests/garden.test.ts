import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as F from '../lib/farm';
import { STELES } from '../lib/world';

const fresh = () => { const s = F.newFarm('f'); s.plots = {}; s.junk = {}; s.bag = {}; s.gold = 1e6; s.lv = 50; return s; }, put = (s: F.Farm, x: number, y: number, h: string, g = 99) => { s.plots[F.key(x, y)] = { h, g }; };
test('garden: one herb for every set of colours, and five for all of them', () => {
  const mix = F.HERBS.filter((h) => h.mix), by = new Map<string, number>(); assert.equal(mix.length, 30); for (const h of mix) { assert.equal([...'KMTHO'].filter((c) => h.el.includes(c)).join(''), h.el); by.set(h.el, (by.get(h.el) || 0) + 1); } assert.equal(by.size, 26); for (const [k, n] of by) assert.equal(n, k.length === 5 ? 5 : 1, k);
  assert.deepEqual(JSON.parse(fs.readFileSync('public/art/pixel/scene.json', 'utf8')).herbs, F.HERBS.map((h) => h.id));
  const s = fresh(); assert.equal(F.blend(s, 'thanhlinh', 'camlo')!.id, 'hoalan'); assert.equal(F.blend(s, 'camlo', 'xichviem'), undefined); assert.equal(F.blend(s, 'hoalan', 'camlo'), undefined); assert.equal(F.blend(s, 'hoalan', 'bangtam')!.el, 'MTH'); assert.equal(F.blend(s, 'phonglinh', 'camlo'), undefined);
  const five = new Set<string>(); for (const d of [1, 8, 15, 22]) { s.day = d; five.add(F.blend(s, 'amduong', 'kimlien')!.id); } s.min = 1200; five.add(F.blend(s, 'amduong', 'kimlien')!.id); assert.equal(five.size, 5);
});
test('garden: colours run together while picking; the first one comes at once; what was drawn stays', () => {
  const s = fresh(), at = (n: number) => { put(s, 5, 14, 'thanhlinh'); put(s, 6, 14, 'camlo'); return F.pick(s, 5, 14, () => .99)!; }; const got = at(1); assert.equal(got.child!.id, 'hoalan'); assert.equal(got.with, '6,14'); assert.equal(s.plots['5,14'].h, 'hoalan');
  s.plots['5,14'].g = 9; const f = F.pick(s, 5, 14, () => .99)!; assert.ok(f.first); assert.equal(F.kinds(s), 1); s.plan['5,14'] = 'thanhlinh'; put(s, 5, 14, 'thanhlinh'); assert.equal(F.pick(s, 5, 14, () => 0)!.child, undefined); assert.equal(F.sow(s, 5, 14)!.id, 'thanhlinh'); assert.deepEqual(F.readFarm(JSON.parse(JSON.stringify(s)))!.plan, s.plan);
});
test('garden: every formation can be set on any size of land, stands once sown, and falls with one herb', () => {
  const ids = ['camlo', 'thanhlinh', 'bangtam', 'tuyetlien', 'linhchi']; for (const a of F.ARRAYS) for (const lv of [1, 2, 3]) { const s = fresh(); s.tools.cuoc = lv; assert.ok(F.stamp(s, a, ids), a.id); for (const k in s.plan) { const [i, j] = k.split(',').map(Number); assert.ok(F.inLand(s, i, j)); F.plant(s, i, j); } assert.ok(F.active(s, a.id), `${a.id} ${lv}`); const t = fresh(); t.plots = JSON.parse(JSON.stringify(s.plots)); delete t.plots[Object.keys(s.plan).find((q) => s.plan[q] === 'camlo')!]; assert.ok(!F.active(t, a.id), a.id); assert.ok(STELES.some((q) => q.title === a.from)); }
  assert.ok(!F.stamp(fresh(), F.arrayOf('nguhanh'), ids.slice(0, 4)));
});
test('garden: bells stay, and the World Tree takes treasures of any kind and counts colours', () => {
  const s = fresh(); put(s, 5, 14, 'phonglinh'); assert.equal(F.pick(s, 5, 14), null); assert.ok(!F.treeHungry(s)); s.bag['k:mang'] = 2; assert.ok(F.treeHungry(s)); assert.equal(F.feed(s).gave, 'k:mang'); assert.ok(!F.feed(s).grew); assert.equal(F.readFarm(JSON.parse(JSON.stringify(s)))!.tree.fed, 2); s.bag['k:tra'] = 1; assert.ok(!F.feed(s).grew); s.herbs.hoalan = 1; assert.ok(F.treeHungry(s)); assert.ok(F.feed(s).grew); assert.equal(s.tree.lv, 1);
  for (const h of F.HERBS) s.herbs[h.id] = 1; s.bag['k:laphong'] = 999; for (let i = 0; i < 200; i++) F.feed(s); assert.equal(s.tree.lv, 5); assert.ok(s.mounts.includes('kimdiep')); assert.ok(F.guest(s)); assert.equal(F.sleep(s).fruit.length, 3); assert.ok(!F.treeHungry(s));
});
