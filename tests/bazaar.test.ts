import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as F from '../lib/farm';
import * as B from '../lib/bazaar';
import { DECOR, FENCES, FLOORS, PIECES, SETS, tilesOf } from '../lib/decor';
import { buildWorld, idx, ISLES, STONES, TILE, WORLD } from '../lib/world';

const art = JSON.parse(fs.readFileSync('public/art/pixel/decor.json', 'utf8')), back = (s: F.Farm) => F.readFarm(JSON.parse(JSON.stringify(s)))!;

test('every piece, floor and fence has its picture and a name of its own', () => {
  assert.equal(PIECES.length, 64); for (const s of SETS) assert.equal(PIECES.filter((p) => p.set === s.id).length, 8); for (const p of PIECES) assert.ok(art.decor[p.id], p.id); assert.deepEqual(art.floors, FLOORS.map((f) => f.id)); for (const f of FENCES) for (const e of ['', '_r', '_d']) assert.ok(art.decor[`rao_${f.id}${e}`]); assert.equal(new Set(DECOR.map((d) => d.id)).size, DECOR.length); assert.equal(new Set(PIECES.map((d) => d.name)).size, 64);
  for (const p of PIECES) { const w = art.decor[p.id][2]; assert.ok((p.w || 1) * 16 >= w - 24 && (p.w || 1) * 16 <= w + 24, `${p.id} ${w}`); } assert.equal(tilesOf({ k: 'nguyet_lon1', x: 0, y: 0 }, true).length, 2); assert.equal(tilesOf({ k: 'flowers', x: 0, y: 0 }, true).length, 0);
});
test('prices move with the hour, stay within bounds, and are the same when asked twice', () => {
  const all = PIECES.map((p) => p.id); let lo = 9, hi = 0, sum = 0, n = 0; for (let t = 0; t < 200; t++) for (const id of all) { const r = B.rate(id, t); assert.equal(r, B.rate(id, t)); lo = Math.min(lo, r); hi = Math.max(hi, r); sum += r; n++; } assert.ok(lo >= .55 && lo < .7 && hi <= 1.7 && hi > 1.35, `${lo} ${hi}`); assert.ok(Math.abs(sum / n - 1) < .06, String(sum / n));
  const s = F.newFarm('m'); const a = new Set<number>(); for (const m of [360, 700, 1000, 1300]) { s.min = m; a.add(B.priceNow(s, 'sen_ban')); } assert.ok(a.size > 2); assert.equal(B.hourName(s), 'Tối'); s.min = F.DAY_END; assert.equal(B.hourName(s), 'Tối'); for (const id of all) assert.ok(B.offerFor(s, id) < B.priceNow(s, id));
});
test('shelves change each morning; what is bought is gone until then', () => {
  const s = F.newFarm('m'); s.gold = 1e6; for (const at of Object.keys(B.SHOPS) as B.Shop[]) { const a = B.shelf(s, at); assert.equal(a.length, B.SHOPS[at].n, at); assert.equal(new Set(a.map((q) => q.id)).size, a.length); }
  const one = B.shelf(s, 'nha').map((q) => q.id), id = one.find((x) => !x.includes(':') && !s.store[x])!, g = s.gold; assert.ok(B.purchase(s, 'nha', id)); assert.ok(s.gold < g); assert.equal(s.store[id], 1); assert.ok(s.own.includes(id)); assert.ok(!B.purchase(s, 'nha', id)); assert.ok(!B.purchase(s, 'nha', 'khong_co')); s.day++; assert.notDeepEqual(B.shelf(s, 'nha').map((q) => q.id), one);
  const pat = B.shelf(s, 'nha').find((q) => q.id.includes(':'))!.id; assert.ok(B.purchase(s, 'nha', pat)); assert.ok(!s.store[pat]); s.day += 7; s.gold = 0; assert.ok(!B.purchase(s, 'tran', B.shelf(s, 'tran')[0].id)); assert.ok(B.sellPiece(s, id) > 0); assert.equal(s.store[id], undefined); assert.equal(B.sellPiece(s, id), 0);
});
test('a strange box holds something new until the whole book is full', () => {
  const s = F.newFarm('f'); s.gold = 1e7; const all = PIECES.length + FLOORS.length + FENCES.length - 2, have = () => s.own.filter((k) => k !== 'lantern' && k !== 'flowers').length; while (have() < all) { const n = have(); assert.ok(B.openMystery(s)); assert.equal(have(), n + 1); if (!B.boxesLeft(s)) { assert.equal(B.openMystery(s), null); s.day++; } } s.day++; assert.ok(B.openMystery(s)); for (const q of SETS) assert.equal(B.ownedOf(s, q.id), 8);
});
test('the view: stars come with variety, not with a hundred of one thing, and each star is thanked once', () => {
  const s = F.newFarm('m'); s.store = { fern: 99 }; for (let i = 0; i < 90; i++) F.place(s, 'fern', 20 + i % 10, 30 + Math.floor(i / 10)); assert.equal(B.scenery(s).star, 0); s.decor = []; for (const p of PIECES.filter((p) => p.set === 'sen')) { s.store[p.id] = 1; F.place(s, p.id, 20, 30 + s.decor.length * 3); } const v = B.scenery(s); assert.ok(v.star >= 2, String(v.score)); assert.equal(B.shownOf(s, 'sen'), 8);
  const g = s.gold; let n = 0; while (B.newStar(s)) n++; assert.equal(n, v.star); assert.equal(B.newStar(s), null); assert.ok(s.gold > g); s.decor = []; for (const p of PIECES) { s.store[p.id] = 1; F.place(s, p.id, 0, s.decor.length * 3); } assert.equal(B.scenery(s).star, 5); assert.ok(B.greet(s, 0)); assert.equal(B.greet(s, 0), null);
});
test('floors, fences and turned pieces are kept; an older farm gets a first present', () => {
  const s = F.newFarm('m'); assert.ok(F.draw(s, 'floor', 'soi', 20, 30)); assert.ok(!F.draw(s, 'floor', 'ngoc', 21, 30)); s.own.push('nen:ngoc'); assert.ok(F.draw(s, 'floor', 'ngoc', 21, 30)); assert.ok(!F.draw(s, 'floor', 'soi', 5, 14)); assert.ok(F.draw(s, 'fence', 'truc', 20, 31)); assert.ok(F.place(s, 'tra_ban', 22, 33, 1)); const b = back(s); assert.deepEqual([b.floor, b.fence, b.decor, b.own.sort()], [s.floor, s.fence, s.decor, [...s.own].sort()]); assert.ok(F.draw(s, 'floor', '', 20, 30)); assert.ok(!F.draw(s, 'floor', '', 20, 30));
  assert.equal(F.fell(s, 20, 33), 'go'); assert.equal(F.fell(s, 20, 33), null); assert.deepEqual(back(s).cut, ['20,33']);
  const o = JSON.parse(JSON.stringify(F.newFarm('f'))); for (const k of ['own', 'floor', 'fence', 'cut', 'star']) delete o[k]; o.store = { koi: 1 }; o.decor = [{ k: 'arch', x: 20, y: 30 }, { k: 'arch', x: 15, y: 15 }]; const q = F.readFarm(o)!; assert.equal(q.store.tra_ghe, 2); assert.ok(q.own.includes('koi') && q.own.includes('arch')); assert.equal(q.decor.length, 1); assert.equal(q.store.arch, 1); assert.equal(F.readFarm(JSON.parse(JSON.stringify(q)))!.store.tra_ghe, 2);
});
test('the small islands are others every morning, and all of them can be walked', () => {
  const where = new Set<string>(), told = new Set<string>(); for (let day = 1; day <= 40; day++) {
    const w = buildWorld(day); assert.ok(w.islets.length >= 12, `day ${day}: ${w.islets.length}`); where.add(w.islets.map((q) => `${q.x},${q.y}`).join()); const open = (x: number, y: number) => w.tiles[idx(x, y)] !== TILE.cloud && !w.solid[idx(x, y)], side = (x: number, y: number) => [[0, 1], [1, 0], [-1, 0], [0, -1]].some(([a, b]) => open(x + a, y + b));
    w.islets.forEach((q, i) => { assert.ok(open(q.x, q.y + 2), `${day} ${q.kind}`); assert.ok(ISLES.every((s) => Math.hypot((q.x - s.cx) / s.rx, (q.y - s.cy) / s.ry) > 1.15)); if (q.kind === 'vuon' || q.kind === 'tinh') assert.ok(w.loot.filter((l) => l.z === i + 10).length >= 3, q.kind); });
    for (const l of w.loot) { assert.ok(open(l.x, l.y), l.id); assert.ok(F.itemName(l.id)); } for (const b of w.boxes) assert.ok(side(b.x, b.y)); for (const b of w.steles) { assert.ok(side(b.x, b.y)); if (b.z > 9) told.add(b.title); } assert.ok(w.orbs.length > 50); for (let i = 0; i < w.zone.length; i++) if (w.zone[i] < 10) { const b = buildWorld(1); if (b.zone[i] !== w.zone[i]) assert.fail(`land moved ${i % WORLD.w}`); }
  } assert.equal(where.size, 40); assert.equal(told.size, 8); assert.ok([...told].every((t) => STONES.includes(t)));
  const s = F.newFarm('m'); s.day = 3; const w = buildWorld(3), l = w.loot.find((q) => q.id[0] === 'd')!, n = F.lying(s, l.z).length; assert.equal(F.gather(s, l.z, l.x, l.y), l.id); assert.ok(s.store[l.id.slice(2)]); assert.equal(F.lying(s, l.z).length, n - 1); assert.ok(F.strand(s, 12)); assert.ok(!F.strand(s, 12)); assert.ok(B.skyGift(s, () => .1).id.startsWith('d:'));
});
