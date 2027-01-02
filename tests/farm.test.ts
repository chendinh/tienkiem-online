import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as F from '../lib/farm';
import { SPECIES } from '../lib/content';

const fresh = () => F.newFarm('f'), never = () => 1;
test('farm: a walk sows by itself, time ripens, a second walk picks, the chest pays at once', () => {
  const s = fresh(); s.bag = {}; s.plots = {}; s.junk = {}; const h = F.sow(s, 6, 14)!; assert.ok(h.free); assert.equal(F.sow(s, 6, 14), null); assert.equal(F.pick(s, 6, 14), null); assert.deepEqual(F.grow(s, F.STEP * h.days, () => 1), ['6,14']);
  const got = F.pick(s, 6, 14, () => 1)!; assert.equal(got.id, `h:${h.id}`); assert.deepEqual(s.plots['6,14'], {}); assert.equal(F.pick(s, 6, 14), null); const g = s.gold; assert.equal(F.sell(s, got.id, 9), h.sell); assert.equal(s.gold, g + h.sell); assert.equal(F.sow(s, 1, 1), null);
});
test('farm: no money is ever needed to go on sowing, and a drawn herb says what it lacks', () => {
  const s = fresh(); s.bag = {}; s.gold = 0; s.day = 9; s.lv = 9; for (let y = 12; y < 20; y++) for (let x = 2; x < 14; x++) { delete s.junk[F.key(x, y)]; delete s.plots[F.key(x, y)]; assert.ok(F.sow(s, x, y), `${x},${y}`); } assert.equal(s.gold, 0);
  const el = (x: number, y: number) => F.herbOf(s.plots[F.key(x, y)].h!).el; for (let y = 12; y < 20; y++) for (let x = 2; x < 13; x++) { assert.notEqual(el(x, y), el(x + 1, y)); if (y < 19) assert.notEqual(el(x, y), el(x, y + 1)); }
  s.plan['6,14'] = 'kimlien'; s.plots['6,14'] = {}; assert.equal(F.sow(s, 6, 14), null); assert.equal(F.lacks(s, F.herbOf('kimlien')), 'Thiếu 60 vàng'); s.gold = 60; assert.equal(F.sow(s, 6, 14)!.id, 'kimlien'); assert.equal(s.gold, 0); assert.equal(F.lacks(s, F.herbOf('nhansam')), 'Mùa Thu'); s.lv = 2; assert.equal(F.lacks(s, F.herbOf('nhansam')), 'Cấp 6');
});
test('farm: a new season keeps only what is ripe, until the tree holds the seasons; the field also grows while away', () => {
  const s = fresh(); s.day = 7; s.min = 1439; s.plots = { '6,14': { h: 'camlo', g: 2 }, '7,14': { h: 'bangtam', g: .4 } }; const m = F.sleep(s); assert.deepEqual([m.season, m.lost, s.plots['6,14'].h, s.plots['7,14'].h], [true, 1, 'camlo', undefined]);
  s.tree.lv = 2; s.day = 14; s.min = 1439; s.plots['7,14'] = { h: 'bangtam', g: .4 }; assert.equal(F.sleep(s).lost, 0); assert.ok(s.plots['7,14'].h);
  s.plots = { '6,14': { h: 'thanhlinh', g: 0 } }; s.at = 0; assert.equal(F.away(s, 5e9), 0); assert.equal(F.away(s, 5e9 + 30_000), 0); assert.equal(F.away(s, 5e9 + 70 * 60_000), 1);
});
test('farm: beauty is paid once, can be moved for free, and makes herbs grow faster', () => {
  const s = fresh(); s.store = {}; s.gold = 700; const v = F.vigor(s); assert.ok(F.place(s, 'bonsai', 5, 25)); assert.equal(s.gold, 0); assert.ok(F.vigor(s) > v); assert.ok(!F.place(s, 'fern', 5, 25)); assert.equal(F.lift(s, 5, 25), 'bonsai'); assert.ok(F.place(s, 'bonsai', 6, 25)); assert.equal(s.gold, 0);
  s.gold = 9999; assert.ok(!F.place(s, 'pillar', 7, 25)); s.deep = 30; assert.ok(F.place(s, 'pillar', 7, 25)); assert.deepEqual(F.readFarm(JSON.parse(JSON.stringify(s)))!.decor, s.decor);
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
  const bad = F.readFarm({ v: 1, sex: 'm', gold: 'x', bag: { zz: 1, 'h:camlo': -2, go: 3 }, map: 3, plots: { '99,99': {}, '5,13': { h: 'nope' } }, beasts: [{ sp: 'nope' }, null], quest: 999 })!;
  assert.equal(F.readFarm({ v: 1, sex: 'm', deep: 12 })!.deep, 20); { const old = F.readFarm({ v: 1, sex: 'm', plots: Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`${i},20`, { h: 'camlo', g: 1 }])) })!; assert.equal(Object.keys(old.plots).length, 80); }   // a save of the first version keeps its regions
  assert.deepEqual([bad.gold, bad.bag, bad.plots, bad.beasts, bad.quest], [0, { go: 3 }, { '5,13': {} }, [], 11]);
});
test('farm: the pixel sheets have every creature, herb and item the rules name', () => {
  const dir = path.join(process.cwd(), 'public/art/pixel'), beasts = JSON.parse(fs.readFileSync(path.join(dir, 'beasts.json'), 'utf8')), scene = JSON.parse(fs.readFileSync(path.join(dir, 'scene.json'), 'utf8'));
  for (const sp of SPECIES) for (const n of [sp.id, `${sp.id}_mut`]) { assert.ok(beasts[n], n); assert.ok(fs.existsSync(path.join(dir, 'beasts', `${n}.png`)), n); }
  assert.deepEqual(scene.herbs, F.HERBS.map((h) => h.id)); for (const k of [...Object.keys(F.ESSENCE), ...F.PHU.map((p) => p.id), 'dan', 'go', 'da']) assert.ok(scene.items.includes(k), k);
  for (const k of [...F.SEASON_KEY, ...F.REGIONS.map((r) => r.key)]) assert.ok(fs.existsSync(path.join(dir, `ground_${k}.png`)) && fs.existsSync(path.join(dir, `things_${k}.png`)), k);
  for (const d of F.DECOR) if (!d.set) assert.ok(d.build ? scene.build[d.id] : scene.things[d.id], d.id);
  for (const r of F.REGIONS) for (const k of ['sky', 'floor', 'cloud']) assert.ok(fs.existsSync(path.join(dir, `${k}_${r.key}.png`)), r.key);
});
test('farm: lessons offered are different, never past their limit, and run out quietly', () => {
  const have: F.Learned = {}; let n = 0;
  for (;;) { const o = F.offer(have, true); assert.equal(new Set(o).size, o.length); if (!o.length) break; for (const k of o) assert.ok((have[k] || 0) < F.SKILL(k).max); have[o[0]] = (have[o[0]] || 0) + 1; n++; }
  assert.equal(n, F.SKILLS.reduce((a, s) => a + s.max, 0)); for (let i = 0; i < 50; i++) assert.ok(!F.offer({}, false).includes('thu'));
  const scene = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public/art/pixel/scene.json'), 'utf8')); assert.deepEqual([...scene.skills].sort(), F.SKILLS.map((s) => s.id).sort());
});
