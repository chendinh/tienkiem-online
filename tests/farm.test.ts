import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as F from '../lib/farm';
import { SPECIES } from '../lib/content';

const fresh = () => F.newFarm('f');
const dry = (s: F.Farm) => { while (F.rainy(s.day + 1)) s.day++; };
test('farm: till, sow, water, sleep until ripe, pick, ship, be paid in the morning', () => {
  const s = fresh(), x = 9, y = 13; delete s.junk[F.key(x, y)];
  assert.ok(F.till(s, x, y) && !F.till(s, x, y));
  s.seed = 's:thanhlinh'; assert.ok(F.sow(s, x, y)); assert.equal(s.bag['s:thanhlinh'], 5);
  assert.ok(F.water(s, x, y)); assert.ok(!F.water(s, x, y)); F.sleep(s);
  assert.equal(s.plots[F.key(x, y)].g, 1); assert.equal(F.pick(s, x, y), null);
  s.plots[F.key(x, y)].w = 1; F.sleep(s);
  const got = F.pick(s, x, y)!; assert.equal(got.herb.id, 'thanhlinh'); assert.equal(s.plots[F.key(x, y)].h, undefined);
  const gold = s.gold, price = F.sellPrice(got.id); F.toChest(s, got.id, 9); assert.equal(F.chestValue(s), price);
  F.sleep(s); assert.equal(s.gold, gold + price); assert.equal(F.chestValue(s), 0);
});
test('farm: a dry herb does not grow, a wrong season ends it, a fruit bush bears again', () => {
  const s = fresh(); dry(s); const k = F.key(6, 14); delete s.plots[k].w; const g = s.plots[k].g; F.sleep(s); assert.equal(s.plots[k].g, g);
  s.day = 7; s.plots[k] = { h: 'camlo', g: 1, w: 1 }; const m = F.sleep(s); assert.ok(m.season); assert.equal(s.plots[k].h, undefined); assert.ok(m.died >= 1);
  s.plots[k] = { h: 'xichviem', g: 4 }; F.pick(s, 6, 14); assert.deepEqual([s.plots[k].h, s.plots[k].g], ['xichviem', 2]);
});
test('farm: no work without strength, nothing outside the field', () => {
  const s = fresh(); assert.ok(!F.till(s, 1, 1)); s.en = 0; assert.ok(!F.till(s, 9, 13)); assert.ok(!F.water(s, 6, 15));
  const [k] = Object.keys(s.junk), [x, y] = k.split(',').map(Number); assert.equal(F.clear(s, x, y), null);
});
test('farm: upgrades take exactly their price', () => {
  const s = fresh(); assert.ok(!F.upgrade(s, 'kiem')); s.gold = 1450; s.bag.da = 20; s.bag['e:hoa'] = 2; s.bag['e:kim'] = 1;
  assert.ok(F.upgrade(s, 'kiem') && F.upgrade(s, 'kiem')); assert.deepEqual([s.gold, s.bag.da, F.essences(s), s.tools.kiem], [0, undefined, 0, 3]); assert.ok(!F.upgrade(s, 'kiem'));
});
test('farm: every floor has creatures, lords exist, and it only gets harder', () => {
  let hp = 0;
  for (let f = 1; f <= 150; f++) { const d = F.dwellers(f); assert.ok(d.length >= 4, `floor ${f}`); assert.ok(d.every(Boolean)); assert.ok(F.spOf(F.lordOf(f))); const h = F.foeStats(SPECIES[0], f).hp; assert.ok(h > hp); hp = h; }
  const met = new Set<string>(); for (let f = 1; f <= 800; f++) { F.dwellers(f).forEach((x) => met.add(x.id)); if (F.isLord(f)) met.add(F.lordOf(f)); }
  assert.equal(met.size, SPECIES.length);   // the album can be filled
});
test('farm: the first talisman always holds; a pen has limits; the same kind is not kept twice', () => {
  const s = fresh(); assert.equal(F.tameOdds(s, F.spOf('thienloi'), 0.4, 1), 1);
  assert.equal(F.keep(s, 'tho', false), 'new'); assert.equal(s.mate, s.beasts[0].id); assert.ok(F.tameOdds(s, F.spOf('tho'), 0.3, 1) < 1); assert.equal(F.keep(s, 'tho', false), 'same'); assert.equal(F.keep(s, 'tho', true), 'new');
  for (const sp of ['ho', 'loc', 'quy', 'am', 'xa']) F.keep(s, sp, false);
  assert.equal(s.beasts.length, 6); assert.equal(s.seen.xa, 2); s.beasts[0].pet = 1; const m = F.sleep(s); assert.deepEqual(m.gifts, ['e:moc']);
  F.release(s, s.mate); assert.equal(s.mate, 0);
});
test('farm: a save survives the round trip, a damaged one does not break the game', () => {
  const s = fresh(); F.keep(s, 'ho', false); F.keep(s, 'loc', false); s.mate = s.beasts[1].id; assert.deepEqual(F.readFarm(JSON.parse(JSON.stringify(s))), s);
  for (const v of [null, 3, {}, { v: 1 }, { v: 2, sex: 'm' }]) assert.equal(F.readFarm(v), null);
  const bad = F.readFarm({ v: 1, sex: 'm', gold: 'x', bag: { zz: 1, 'h:camlo': -2, go: 3 }, plots: { '99,99': {}, '5,13': { h: 'nope' } }, beasts: [{ sp: 'nope' }, null], quest: 999 })!;
  assert.equal(F.readFarm({ v: 1, sex: 'm', deep: 12 })!.deep, 20);   // a save of the first version keeps its regions
  assert.deepEqual([bad.gold, bad.bag, bad.plots, bad.beasts, bad.quest], [0, { go: 3 }, { '5,13': {} }, [], F.QUESTS.length]);
});
test('farm: the pixel sheets have every creature, herb and item the rules name', () => {
  const dir = path.join(process.cwd(), 'public/art/pixel'), beasts = JSON.parse(fs.readFileSync(path.join(dir, 'beasts.json'), 'utf8')), scene = JSON.parse(fs.readFileSync(path.join(dir, 'scene.json'), 'utf8'));
  for (const sp of SPECIES) for (const n of [sp.id, `${sp.id}_mut`]) { assert.ok(beasts[n], n); assert.ok(fs.existsSync(path.join(dir, 'beasts', `${n}.png`)), n); }
  assert.deepEqual(scene.herbs, F.HERBS.map((h) => h.id)); for (const k of [...Object.keys(F.ESSENCE), ...F.PHU.map((p) => p.id), 'dan', 'go', 'da']) assert.ok(scene.items.includes(k), k);
  for (const k of [...F.SEASON_KEY, ...F.REGIONS.map((r) => r.key)]) assert.ok(fs.existsSync(path.join(dir, `ground_${k}.png`)) && fs.existsSync(path.join(dir, `things_${k}.png`)), k);
  for (const r of F.REGIONS) for (const k of ['sky', 'floor', 'cloud']) assert.ok(fs.existsSync(path.join(dir, `${k}_${r.key}.png`)), r.key);
});
test('farm: lessons offered are different, never past their limit, and run out quietly', () => {
  const have: F.Learned = {}; let n = 0;
  for (;;) { const o = F.offer(have, true); assert.equal(new Set(o).size, o.length); if (!o.length) break; for (const k of o) assert.ok((have[k] || 0) < F.SKILL(k).max); have[o[0]] = (have[o[0]] || 0) + 1; n++; }
  assert.equal(n, F.SKILLS.reduce((a, s) => a + s.max, 0)); for (let i = 0; i < 50; i++) assert.ok(!F.offer({}, false).includes('thu'));
  const scene = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public/art/pixel/scene.json'), 'utf8')); assert.deepEqual([...scene.skills].sort(), F.SKILLS.map((s) => s.id).sort());
});
