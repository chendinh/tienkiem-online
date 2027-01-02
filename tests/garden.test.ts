import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as F from '../lib/farm';
import { STELES } from '../lib/world';

const fresh = () => { const s = F.newFarm('f'); s.plots = {}; s.junk = {}; s.bag = {}; s.gold = 1e6; s.lv = 50; return s; }, put = (s: F.Farm, x: number, y: number, h: string, g = 99) => { s.plots[F.key(x, y)] = { h, g }; };
test('garden: thirty crosses, each from its own pair, all within reach of what can be grown', () => {
  const mix = F.HERBS.filter((h) => h.mix); assert.equal(mix.length, 30); assert.equal(new Set(mix.map((h) => [...h.mix!].sort().join())).size, 30); assert.equal(new Set(F.HERBS.map((h) => h.id)).size, F.HERBS.length);
  const have = new Set(F.HERBS.filter((h) => !h.mix).map((h) => h.id)); for (let i = 0; i < 4; i++) for (const h of mix) if (h.mix!.every((x) => have.has(x))) have.add(h.id); assert.equal(have.size, F.HERBS.length);
  assert.deepEqual(JSON.parse(fs.readFileSync('public/art/pixel/scene.json', 'utf8')).herbs, F.HERBS.map((h) => h.id));
});
test('garden: a bare tile between two ripe herbs that suit each other brings forth their child', () => {
  const s = fresh(); put(s, 5, 14, 'thanhlinh'); put(s, 7, 14, 'camlo', 1); assert.equal(F.breed(s, 6, 14, 1, () => 0), null); put(s, 7, 14, 'camlo'); assert.equal(F.breed(s, 6, 14, .4, () => .9), null); assert.equal(F.breed(s, 6, 14, .4, () => 0)!.id, 'nguyetquang'); assert.equal(s.plots['6,14'].own, 1);
  const t = fresh(); put(t, 5, 14, 'thanhlinh', 1.9); put(t, 7, 14, 'camlo'); const born: string[] = []; F.grow(t, 240, () => 0, born); assert.deepEqual(born, ['6,14']);
  s.plots['6,14'].g = 99; const got = F.pick(s, 6, 14, () => .99)!; assert.ok(got.first); assert.equal(s.bag['s:nguyetquang'], 3); assert.ok(F.known(s, got.herb)); assert.equal(s.done.mix, 1);
  const u = fresh(); put(u, 5, 14, 'thanhlinh'); put(u, 6, 14, 'camlo'); assert.equal(F.pick(u, 5, 14, () => 0)!.seed!.id, 'nguyetquang'); u.seed = 's:thanhlinh'; assert.equal(F.readySeed(u, 9, 14)!.id, 'nguyetquang');
});
test('garden: what is drawn is what grows, again and again', () => {
  const s = fresh(); s.seed = 's:thanhlinh'; s.plan = { '5,14': 'camlo', '6,14': '' }; assert.equal(F.sow(s, 5, 14)!.id, 'camlo'); assert.equal(F.sow(s, 6, 14), null); assert.equal(F.sow(s, 7, 14)!.id, 'thanhlinh');
  put(s, 6, 14, 'camlo', 1); assert.ok(F.plant(s, 6, 14)); assert.equal(s.plots['6,14'].h, undefined); assert.equal(s.bag['s:camlo'], 1); s.plan['7,14'] = 'camlo'; s.plots['7,14'].g = 99; assert.equal(F.plant(s, 7, 14)!.got!.id.slice(2), 'thanhlinh'); assert.equal(s.plots['7,14'].h, 'camlo');
  s.plan['8,14'] = 'linhchi'; assert.ok(F.plant(s, 8, 14)!.poor); s.tree.lv = 2; assert.equal(F.plant(s, 8, 14)!.sown!.id, 'linhchi'); assert.deepEqual(F.readFarm(JSON.parse(JSON.stringify(s)))!.plan, s.plan);
});
test('garden: every formation can be drawn anywhere, stands once sown, and falls with one herb', () => {
  const ids = ['thanhlinh', 'camlo', 'tuvan', 'uminh', 'phonglinh']; for (const a of F.ARRAYS) for (const [x, y] of [[3, 12], [8, 15], [13, 18]]) { const s = fresh(); assert.ok(F.stamp(s, a, x, y, ids), a.id); for (const k in s.plan) { const [i, j] = k.split(',').map(Number); assert.ok(F.inField(i, j)); if (s.plan[k]) put(s, i, j, s.plan[k], 0); } assert.ok(F.active(s, a.id), `${a.id} ${x}`); const t = fresh(); t.plots = JSON.parse(JSON.stringify(s.plots)); const k = Object.keys(s.plan).find((q) => s.plan[q] === 'thanhlinh')!; delete t.plots[k]; assert.ok(!F.active(t, a.id), a.id); assert.ok(STELES.some((q) => q.title === a.from)); }
  const s = fresh(), v = F.vigor(s); F.stamp(s, F.arrayOf('vu'), 8, 15, ids); for (const k in s.plan) F.plant(s, ...k.split(',').map(Number) as [number, number]); assert.ok(Math.abs(F.vigor(s) - v - .25) < 1e-9); assert.ok(!F.stamp(fresh(), F.arrayOf('nguhanh'), 8, 15, ids.slice(0, 4)));
});
test('garden: bells stay, and the World Tree grows to the sky on what it is given', () => {
  const s = fresh(); put(s, 5, 14, 'phonglinh'); assert.equal(F.pick(s, 5, 14), null); assert.ok(!F.ready(s.plots['5,14'])); assert.ok(!F.treeHungry(s));
  for (let lv = 0; lv < F.TREE.length; lv++) { for (const q of F.TREE[lv].need) s.bag[q.id === 'mix' ? 'h:hoalan' : q.id] = q.n; const half = F.TREE[lv].need[0]; s.bag[half.id]--; assert.ok(!F.feed(s).grew); assert.equal(F.readFarm(JSON.parse(JSON.stringify(s)))!.tree.fed[half.id], half.n - 1); s.bag[half.id] = 1; assert.ok(F.feed(s).grew); } assert.equal(s.tree.lv, 5); assert.ok(s.mounts.includes('kimdiep')); assert.ok(F.guest(s)); assert.equal(F.sleep(s).fruit.length, 3);
  const t = fresh(); t.tree.lv = 1; t.bag = { 'h:hoalan': 5, 'h:honnguyen': 1, 'h:camlo': 2 }; assert.equal(F.spare(t, 'h:hoalan'), 2); assert.equal(F.spare(t, 'h:honnguyen'), 0); assert.ok(F.forSale(t).includes('h:honnguyen'));
});
