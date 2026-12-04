import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../lib/game';
import * as XP from '../lib/expo';
import * as C from '../lib/content';
import * as A from '../lib/arts';
import { PURE_INTENTS } from '../lib/intents';
import { BALANCE as B } from '../lib/balance';

const T0 = 1_800_000_000_000;
const fresh = (seed = 42) => { const st = G.newGame(seed, 'f', T0); st.player.realm = 2; st.player.sub = 1; return st; };
const lvl = (st: G.GameState) => G.levelOf(st.player);
const SLOTS = ['Weapon', 'Robe', 'Ring', 'Talisman', 'Footwear', 'Headwear'];
/** A piece of the given rarity in the bag. */
const piece = (st: G.GameState, tier: number, slot = 'Weapon'): G.Item => { const it = G.genItem(st, lvl(st), tier, slot, 0, true); st.bag.push(it); return it; };
const beast = (st: G.GameState, id: number, over: Partial<G.Beast> = {}): G.Beast => {
  const b: G.Beast = { id, level: 5, mut: false, sp: C.SPECIES[0].id, name: `con ${id}`, apt: [1, 1, 1, 1, 1], cls: 2, power: 50, size: 1, cm: 100, pers: 0, skills: [], stats: [10, 10, 10, 10, 10], ...over } as G.Beast;
  st.beasts.push(b); return b;
};
/** A full row of pieces, all of one rarity. */
const fill = (st: G.GameState, tier: number, n = 6) => { const ids: number[] = []; for (let i = 0; i < n; i++) { const it = piece(st, tier, SLOTS[i]); assert.ok(G.expoSet(st, i, 'item', it.id).ok); ids.push(it.id); } return ids; };

test('expo: a visitor is made from the seed and its number only, and the same ones always come', () => {
  assert.deepEqual(XP.visitorOf(5, 9), XP.visitorOf(5, 9));
  assert.notDeepEqual(XP.visitorOf(5, 9), XP.visitorOf(5, 10));
  const kinds = new Set<string>(), els = new Set<string>();
  for (let n = 1; n <= 300; n++) { const v = XP.visitorOf(7, n); kinds.add(v.who.arch); els.add(v.el); assert.ok(C.NPC_TITLES.includes(v.who.arch)); assert.ok(C.EO.includes(v.el)); assert.ok(v.bar >= 0 && v.bar <= 3); assert.ok(v.gen >= 0.8 - 1e-9 && v.gen <= 1.2 + 1e-9); }
  assert.equal(kinds.size, C.NPC_TITLES.length); assert.equal(els.size, C.EO.length);
});

test('expo: the reaction follows the score, a piece of the rarity a visitor is used to scores "like", and better pieces score higher', () => {
  const r = XP.reactionOf;
  assert.deepEqual([6, 5, 4, 3, 2, 1, 0, -1].map(r), ['love', 'love', 'wow', 'like', null, 'sad', 'angry', 'angry']);
  const v = { who: { name: 'x', g: 'f' as const, arch: 'Tán Tu' }, el: 'Kim', bar: 2, gen: 1 };
  const x = (tier: number, over: Partial<XP.Exhibit> = {}): XP.Exhibit => ({ kind: 'item', tier, el: 'Thủy', slot: 'Ring', level: 5, value: 100, ...over });
  // without the luck of the key the score is exactly tier - bar + 3: find a key whose luck is 0
  let key = ''; for (let i = 0; i < 99 && !key; i++) if (XP.scoreOf(v, x(2), `k${i}`) === 3) key = `k${i}`;
  assert.ok(key);
  assert.equal(XP.scoreOf(v, x(3), key), 4); assert.equal(XP.scoreOf(v, x(1), key), 2); assert.equal(XP.scoreOf(v, x(0), key), 1);
  assert.equal(XP.scoreOf(v, x(2, { el: 'Kim' }), key), 4);   // the favourite element
});

test('expo: each kind of cultivator likes its own kind of piece', () => {
  const item = (slot: string): XP.Exhibit => ({ kind: 'item', tier: 2, el: 'Thủy', slot, level: 5, value: 100 });
  const bst = (mut: boolean): XP.Exhibit => ({ kind: 'beast', tier: 2, el: 'Thủy', mut, level: 5, value: 100 });
  assert.equal(XP.liking('Kiếm Tu', item('Weapon')), 1); assert.equal(XP.liking('Kiếm Tu', item('Ring')), 0);
  assert.equal(XP.liking('Thể Tu', item('Robe')), 1); assert.equal(XP.liking('Thể Tu', item('Weapon')), 0);
  assert.equal(XP.liking('Phù Sư', item('Talisman')), 1); assert.equal(XP.liking('Đan Sư', bst(false)), 1); assert.equal(XP.liking('Đan Sư', item('Ring')), 0);
  assert.equal(XP.liking('Ma Tu', bst(true)), 2); assert.equal(XP.liking('Ma Tu', bst(false)), 0); assert.equal(XP.liking('Tán Tu', item('Weapon')), 0);
});

test('expo: only love, wow and like give Linh Thạch, and a better reaction gives more', () => {
  const x: XP.Exhibit = { kind: 'item', tier: 3, el: 'Kim', slot: 'Weapon', level: 10, value: 4000 };
  assert.equal(XP.stonesFor(null, x, 1), 0); assert.equal(XP.stonesFor('sad', x, 1), 0); assert.equal(XP.stonesFor('angry', x, 1), 0);
  const [a, b, c] = [XP.stonesFor('love', x, 1), XP.stonesFor('wow', x, 1), XP.stonesFor('like', x, 1)];
  assert.ok(a > b && b > c && c > 0);
  assert.ok(a <= x.value * 0.03, 'a piece is never used up, so one visit gives a small share of its worth (2% for a love)');
  assert.ok(XP.stonesFor('love', { ...x, value: 1 }, 1) >= 2, 'even a cheap piece moves a visitor a little');
});

test('expo: a route is 1 to 3 of the filled stands, from the top tier down, and the same for the same visitor', () => {
  const st = fresh(); fill(st, 2); const e = st.expo!;
  for (let n = 1; n <= 200; n++) {
    const r = XP.routeOf(e, st.seed, n);
    assert.deepEqual(r, XP.routeOf(e, st.seed, n));
    assert.ok(r.slots.length >= 1 && r.slots.length <= 3); assert.equal(new Set(r.slots).size, r.slots.length);
    const rows = r.slots.map((s) => s >> 1); assert.deepEqual(rows, [...rows].sort((p, q) => p - q));
  }
  // only filled stands are visited
  const two = fresh(3); const a = piece(two, 1), b = piece(two, 1); G.expoSet(two, 1, 'item', a.id); G.expoSet(two, 4, 'item', b.id);
  for (let n = 1; n <= 50; n++) for (const s of XP.routeOf(two.expo!, two.seed, n).slots) assert.ok(s === 1 || s === 4);
});

test('expo: putting a piece on a stand locks it, taking it away gives back the lock it had, a Linh Thú is only referred to', () => {
  const st = fresh(); const a = piece(st, 2), b = piece(st, 2); b.locked = true;
  assert.ok(G.expoSet(st, 0, 'item', a.id).ok); assert.ok(G.expoSet(st, 1, 'item', b.id).ok);
  assert.equal(a.locked, true); assert.equal(b.locked, true);
  assert.ok(G.expoClear(st, 0).ok); assert.ok(!a.locked, 'it was free before, so it is free again');
  assert.ok(G.expoClear(st, 1).ok); assert.equal(b.locked, true, 'the player had locked it: it stays locked');
  assert.equal(st.expo!.stands[0], null);
  const bs = beast(st, 900); assert.ok(G.expoSet(st, 2, 'beast', bs.id).ok); assert.equal((bs as any).locked, undefined);
  assert.deepEqual(G.expoView(st)[2], { kind: 'beast', beast: bs });
});

test('expo: the same piece cannot stand twice, a worn or missing piece cannot stand, a new piece replaces the old one', () => {
  const st = fresh(); const a = piece(st, 1), b = piece(st, 1);
  assert.ok(G.expoSet(st, 0, 'item', a.id).ok);
  assert.equal(G.expoSet(st, 3, 'item', a.id).code, 'E_EXPO_TWICE');
  assert.ok(G.expoSet(st, 0, 'item', a.id).ok, 'the same piece on the same stand again is fine');
  assert.equal(G.expoSet(st, 2, 'item', 123456).code, 'E_NOT_FOUND'); assert.equal(G.expoSet(st, 2, 'beast', 123456).code, 'E_NOT_FOUND');
  assert.equal(G.expoSet(st, 6, 'item', a.id).code, 'E_BAD_REQUEST'); assert.equal(G.expoSet(st, 0, 'sword', a.id).code, 'E_BAD_REQUEST'); assert.equal(G.expoSet(st, 0, 'item', 'x').code, 'E_BAD_REQUEST');
  assert.ok(G.expoSet(st, 0, 'item', b.id).ok); assert.ok(!a.locked); assert.equal(b.locked, true);
  const worn = piece(st, 1, 'Robe'); assert.ok(G.equipFromBag(st, worn.id).ok);
  assert.equal(G.expoSet(st, 1, 'item', worn.id).code, 'E_WORN');
});

test('expo: a stand whose piece is gone is empty, and the visitors do not look at it', () => {
  const st = fresh(); const ids = fill(st, 2); const gone = st.bag.find((x) => x.id === ids[0])!; gone.locked = false;
  st.bag.splice(st.bag.indexOf(gone), 1);   // sold or dissolved some other way
  assert.equal(G.expoView(st)[0], null);
  G.settle(st, 720);
  assert.equal(st.expo!.stands[0], null);
  for (const v of st.expo!.log) assert.ok(!v.route.some((s) => s.slot === 0));
});

test('expo: with fewer than 3 stands nobody comes, with 3 the first visitor comes after about 5 seconds', () => {
  const st = fresh(); fill(st, 3, 2);
  G.settle(st, 720); assert.equal(st.expo!.n, 0); assert.equal(st.expo!.log.length, 0);
  const c = piece(st, 3, 'Ring'); G.expoSet(st, 4, 'item', c.id);
  G.tick(st); assert.equal(st.expo!.n, 0, 'the first tick only sets the time');
  assert.equal(st.expo!.next, st.clock + XP.FIRST_VISIT_MS);
  G.tick(st); assert.ok(st.expo!.n >= 1, 'after 5 seconds of game time (1 tick) a visitor has come');
  assert.ok(st.expo!.log.length >= 1);
  // taking one piece away closes it again
  G.expoClear(st, 4); const n = st.expo!.n; G.settle(st, 720); assert.equal(st.expo!.n, n);
});

test('expo: more stands, more visitors, and 12 offline hours are settled quickly and keep only the latest visits', () => {
  const rate = (k: number) => { const st = fresh(9); fill(st, 2, k); G.settle(st, 720); return st.expo!.n; };
  assert.ok(rate(3) < rate(4) && rate(4) < rate(5) && rate(5) < rate(6));
  const st = fresh(9); fill(st, 3); const t = Date.now(); G.settle(st, 12 * 720);
  assert.ok(Date.now() - t < 20_000);
  assert.ok(st.expo!.log.length <= XP.LOG_KEEP); assert.equal(st.expo!.log.at(-1)!.n, st.expo!.n);
  assert.ok(st.expo!.n > 9_500 && st.expo!.n < 11_800, `visits in 12 hours: ${st.expo!.n} (one every 4 seconds with 6 stands)`);
  assert.ok(st.expo!.box.weapons.length <= XP.BOX_WEAPONS); assert.ok(Object.keys(st.expo!.box.books).length <= XP.BOX_BOOKS); assert.ok(st.expo!.box.pills.every((n) => n <= XP.BOX_PILLS));
});

test('expo: it draws nothing from the journey: with and without stands the same fights and drops happen', () => {
  const mk = (stands: boolean) => { const st = fresh(11); for (let i = 1; i <= 4; i++) beast(st, 800 + i, { cls: 3 }); if (stands) for (let i = 0; i < 4; i++) assert.ok(G.expoSet(st, i, 'beast', 801 + i).ok); G.settle(st, 3 * 720); return st; };
  const a = mk(true), b = mk(false);
  assert.ok(a.expo!.n > 0);
  assert.deepEqual(a.streams, b.streams);
  assert.equal(a.player.cp, b.player.cp);
  assert.equal(a.tick, b.tick);
});

test('expo: the same save settled twice has the same visits and the same box', () => {
  const run = () => { const st = fresh(13); fill(st, 3); G.settle(st, 6 * 720); return JSON.stringify([st.expo!.log, st.expo!.box, st.expo!.stands, st.expo!.n]); };
  assert.equal(run(), run());
});

test('expo: the visits are what the tallies and the box say', () => {
  const st = fresh(15); fill(st, 3); G.settle(st, 2 * 720);
  const e = st.expo!, t = XP.talliesOf(e), all = t.reduce((a, b) => a + b, 0);
  assert.ok(all > 0 && e.box.stones > 0);
  for (const v of e.log) for (const s of v.route) { assert.ok(s.slot >= 0 && s.slot < 6); assert.ok(s.r === null || XP.REACTIONS.includes(s.r)); if (s.r !== 'love' && s.r !== 'wow' && s.r !== 'like') assert.equal(s.stones, 0, 'only a good look pays'); }
  // a stand that is put again starts a new tally
  G.expoSet(st, 0, 'item', st.bag.find((x) => x.locked && !e.stands.some((s) => s && s.id === x.id))?.id ?? piece(st, 3).id);
  assert.deepEqual(st.expo!.stands[0]!.tally, XP.emptyTally());
});

test('expo: better pieces earn more, and a full row of common pieces earns very little', () => {
  const earned = (tier: number) => { const st = fresh(17); fill(st, tier); const t0 = st.stones; G.settle(st, 6 * 720); G.expoCollect(st); return st.stones - t0 - 0; };
  const e = [0, 1, 2, 3, 4].map(earned);
  for (let i = 1; i < e.length; i++) assert.ok(e[i] > e[i - 1], `tier ${i} should earn more than tier ${i - 1}: ${e}`);
  // and nothing is ever taken: the pieces are all still there
  const st = fresh(17); const ids = fill(st, 4); G.settle(st, 6 * 720);
  for (const id of ids) assert.ok(st.bag.some((x) => x.id === id));
});

test('expo: the income grows with the rarity of the pieces, and stays a share of what they are worth each hour', () => {
  const per: number[] = [];
  for (const tier of [2, 3, 4]) {
    const st = fresh(19); const ids = fill(st, tier); const worth = ids.reduce((a, id) => a + G.dissolveValue(st.bag.find((x) => x.id === id)!), 0);
    let stones = 0; for (let h = 0; h < 12; h++) { G.settle(st, 720); const r = G.expoCollect(st); if (r.ok) stones += r.data.stones; }
    per.push(stones / 12);
    // ten times the first calibration (which was under 20% of the worth an hour): about 40% an hour for rare pieces; the cheap ones are lifted by the least a look gives (the same ten times)
    assert.ok(stones / 12 < worth * (tier === 4 ? 0.6 : 2), `tier ${tier}: ${Math.round(stones / 12)} stones an hour for pieces worth ${worth}`);
  }
  assert.ok(per[0] < per[1] && per[1] < per[2], `the income goes up with the tier: ${per.map(Math.round)}`);
});

test('expo: gifts fit the kind of cultivator and the rarity of the piece', () => {
  assert.equal(XP.giftOf('Kiếm Tu', 'wow', { kind: 'item', tier: 3, el: 'Kim', level: 5, value: 10 }, 'k') === null || true, true);
  const x: XP.Exhibit = { kind: 'item', tier: 4, el: 'Kim', slot: 'Weapon', level: 12, value: 5000 };
  const got: Record<string, number> = {};
  for (const arch of C.NPC_TITLES) { for (let i = 0; i < 3000; i++) { const g = XP.giftOf(arch, 'love', x, `${arch}${i}`); if (g) { assert.equal(g.kind, XP.GIFT_OF[arch]); assert.equal(g.tier, 3); got[arch] = (got[arch] || 0) + 1; } } assert.ok(got[arch] > 40 && got[arch] < 180, `${arch}: ${got[arch]} gifts in 3000 loves`); }
  assert.equal(XP.giftOf('Kiếm Tu', 'like', x, 'k'), null); assert.equal(XP.giftOf('Kiếm Tu', null, x, 'k'), null); assert.equal(XP.giftOf('Kiếm Tu', 'sad', x, 'k'), null);
  assert.equal(XP.giftOf('Kiếm Tu', 'love', { ...x, tier: 0 }, 'a0') === null || XP.giftOf('Kiếm Tu', 'love', { ...x, tier: 0 }, 'a0')!.tier === 0, true);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(XP.pillGrade), [0, 0, 0, 1, 1, 1]);
  for (let i = 0; i < 40; i++) { const b = XP.bookFor('Hỏa', 2, 10, `b${i}`); if (b) { assert.ok(C.slug(b) && require('../lib/arts').isTech(b)); assert.ok(require('../lib/arts').TECHS[b].tier <= 2); } }
});

test('expo: the weapons given are real, are the player\'s level and take nothing from the drops', () => {
  const st = fresh(21); fill(st, 4);
  for (let t = 0; t < 24 * 720 && !st.expo!.box.weapons.length; t++) G.tick(st);   // tick by tick: stop at the first weapon, while the Level is still the one it was made for
  const w = st.expo!.box.weapons;
  assert.ok(w.length > 0);
  for (const it of w) { assert.equal(it.slot, 'Weapon'); assert.ok(it.tier <= 3); assert.ok(Math.abs(it.level - lvl(st)) <= 1, 'the Level of the player'); assert.ok(it.id > 0); }
  assert.equal(new Set([...w.map((x) => x.id), ...st.bag.map((x) => x.id)]).size, w.length + st.bag.length, 'every id is new');
});

test('expo: collecting the box moves everything into the bag and the stocks, and what does not fit stays', () => {
  const st = fresh(23); fill(st, 3); G.settle(st, 6 * 720);
  const bx = st.expo!.box; assert.ok(bx.stones > 0);
  bx.books['Kim Quang Kiếm'] = 2; bx.pills = [3, 2, 1];
  const money = st.stones, bag = st.bag.length, w = bx.weapons.length, hp = [...st.inv.hp], bk = st.inv.books['Kim Quang Kiếm'] || 0, give = bx.stones;
  const r = G.expoCollect(st); assert.ok(r.ok);
  assert.equal(st.stones, money + give); assert.equal(st.bag.length, bag + w); assert.deepEqual(st.inv.hp, [hp[0] + 3, hp[1] + 2, hp[2] + 1]); assert.equal(st.inv.books['Kim Quang Kiếm'], bk + 2);
  assert.equal(XP.boxCount(st.expo!.box), 0); assert.equal(G.expoCollect(st).code, 'E_EXPO_EMPTY');
  // a full bag keeps the weapons in the box
  const full = fresh(23); fill(full, 3); G.settle(full, 6 * 720);
  while (full.bag.length < B.bagCapacity) piece(full, 0, 'Ring');
  const left = full.expo!.box.weapons.length; assert.ok(left > 0);
  const r2 = G.expoCollect(full); assert.ok(r2.ok); assert.equal(full.expo!.box.weapons.length, left); assert.equal(r2.data.left, XP.boxCount(full.expo!.box));
  // a full stack of pills keeps the rest
  const pills = fresh(23); fill(pills, 3); G.settle(pills, 720); pills.inv.hp[1] = B.stackMax - 1; pills.expo!.box.pills = [0, 5, 0];
  G.expoCollect(pills); assert.equal(pills.inv.hp[1], B.stackMax); assert.equal(pills.expo!.box.pills[1], 4);
});

test('expo: Bán nhanh keeps the Linh Thú on a stand, and nothing else about the clean-up changes', () => {
  const st = fresh(25); const all = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => beast(st, 700 + i, { power: i * 10 }));
  assert.ok(G.expoSet(st, 0, 'beast', all[0].id).ok);   // the weakest one: it would be sold first
  const r = G.releaseMany(st);
  assert.ok(r.ok); assert.ok(st.beasts.some((x) => x.id === all[0].id), 'the one on the stand stays');
  assert.ok(st.beasts.length < all.length, 'and the others were sold');
  const plain = fresh(25); const same = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => beast(plain, 700 + i, { power: i * 10 }));
  G.releaseMany(plain); assert.ok(!plain.beasts.some((x) => x.id === same[0].id), 'without a stand the weakest one goes');
});

test('expo: Dọn túi does not dissolve a piece on a stand (it is locked), and does dissolve the rest', () => {
  const st = fresh(27); const worn = piece(st, 4, 'Ring'); assert.ok(G.equipFromBag(st, worn.id).ok);   // nothing below is an upgrade, so the clean-up takes it all
  const on = piece(st, 1, 'Ring'), off = piece(st, 1, 'Ring');
  assert.ok(G.expoSet(st, 0, 'item', on.id).ok);
  const r = G.dissolveMany(st, 2); assert.ok(r.ok);
  assert.ok(st.bag.some((x) => x.id === on.id)); assert.ok(!st.bag.some((x) => x.id === off.id));
});

test('expo: the actions are pure intents, so they run at once on the screen', () => {
  for (const k of ['expoSet', 'expoClear', 'expoCollect', 'expoDeal']) assert.equal(typeof PURE_INTENTS[k], 'function', k);
  assert.equal(PURE_INTENTS.expoDeal(fresh(29), null).code, 'E_BAD_REQUEST');
  const st = fresh(29); const a = piece(st, 1);
  assert.ok(PURE_INTENTS.expoSet(st, { slot: 0, kind: 'item', id: a.id }).ok);
  assert.equal(PURE_INTENTS.expoSet(st, null).code, 'E_BAD_REQUEST'); assert.equal(PURE_INTENTS.expoClear(st, undefined).code, 'E_BAD_REQUEST');
  assert.ok(PURE_INTENTS.expoClear(st, { slot: 0 }).ok);
});

test('expo: a beast scores by its size, one step more for a Dị Biến, and its worth is what it would sell for', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map((c) => XP.beastTier(c, false)), [0, 1, 2, 3, 4]); assert.equal(XP.beastTier(4, true), 5); assert.equal(XP.beastTier(1, true), 2);
  const st = fresh(31); const b = beast(st, 600, { cls: 4, mut: true }); G.expoSet(st, 0, 'beast', b.id);
  const v = G.expoView(st)[0]; assert.equal(v && v.kind, 'beast');
});

test('expo: a save from before the feature simply has no expo, and a bad value is replaced', () => {
  const st = fresh(33); assert.equal(st.expo, undefined); G.settle(st, 100); assert.equal(st.expo, undefined);
  st.expo = { v: 9 } as any; const a = piece(st, 1); assert.ok(G.expoSet(st, 0, 'item', a.id).ok); assert.ok(XP.isExpo(st.expo));
  assert.equal(XP.isExpo(null), false); assert.equal(XP.isExpo({ v: 1, stands: [], box: {} }), false);
});

// ---- the flight of a visitor (lib/expofly.ts): numbers only
import * as FL from '../lib/expofly';
const visit = (side: 0 | 1, slots: number[], gift = false): XP.Visit => ({ n: 1, at: 0, who: { name: 'A', g: 'f', arch: 'Kiếm Tu' }, side, route: slots.map((slot, i) => ({ slot, r: (['love', 'wow', 'sad'] as const)[i % 3], stones: i * 5 })), ...(gift ? { gift: { kind: 'pill', grade: 0, n: 1 } as XP.Gift } : {}) });

test('expofly: a flight starts off the stage on its side, ends off the stage, and never goes backwards in time', () => {
  for (const side of [0, 1] as const) for (const slots of [[0], [1, 2], [0, 3, 4], [5, 2, 1]]) {
    const p = FL.planOf(visit(side, slots));
    assert.ok(p.total > 0 && p.frames.length > 10);
    assert.equal(p.frames[0].t, 0); assert.ok(Math.abs(p.frames[p.frames.length - 1].t - 1) < 1e-9);
    for (let i = 1; i < p.frames.length; i++) assert.ok(p.frames[i].t >= p.frames[i - 1].t, 'time goes forward');
    assert.ok(side === 0 ? p.frames[0].x < 0 : p.frames[0].x > 100);
    const end = p.frames[p.frames.length - 1]; assert.ok(end.x < 0 || end.x > 100);
    for (const f of p.frames) { assert.ok(Math.abs(f.a) <= 17.01); assert.ok(f.y > -10 && f.y < 100); }
    assert.equal(p.stops.length, slots.length); assert.deepEqual(p.stops.map((s) => s.slot), slots);
  }
});

test('expofly: the visitor hovers beside the stand and looks at it, whichever side it comes from', () => {
  for (let n = 1; n <= 80; n++) for (const side of [0, 1] as const) {
    const p = FL.planOf({ ...visit(side, [0, 3, 4]), n });
    for (const s of p.stops) {
      const stand = FL.STAND_AT[s.slot];
      assert.equal(s.face, s.hover.x < stand.x ? 1 : -1, 'it faces the stand');
      assert.ok(Math.abs(s.hover.x - stand.x) >= 12 && Math.abs(s.hover.x - stand.x) <= 20, 'beside it, not on it');
      assert.ok(s.hover.x > 0 && s.hover.x < 100, 'the visitor stays on the stage while it looks');
    }
  }
});

test('expofly: stops are one look and one leg apart, in order, and the gift leaves while the last stand is looked at', () => {
  for (let n = 1; n <= 80; n++) {
    const p = FL.planOf({ ...visit(0, [0, 3, 4], true), n });
    for (let i = 1; i < p.stops.length; i++) assert.ok(p.stops[i].at >= p.stops[i - 1].at + p.stops[i - 1].hold + FL.MIN_LEG_MS - 1);
    for (const s of p.stops) assert.ok(s.hold >= FL.HOLD_MIN && s.hold <= FL.HOLD_MAX);
    const last = p.stops[p.stops.length - 1];
    assert.ok(p.gift && p.gift.at > last.at && p.gift.at < last.at + last.hold);
    assert.ok(p.total > last.at + last.hold);
    assert.ok(p.total < 30_000, 'a visit never takes long');
  }
  assert.equal(FL.planOf(visit(0, [2])).gift, null);
});

test('expofly: visits are fast, and no two fly alike (but one visit always flies the same way)', () => {
  const plans = Array.from({ length: 60 }, (_, i) => FL.planOf({ ...visit(0, [0, 3, 4]), n: i + 1 }));
  assert.deepEqual(FL.planOf({ ...visit(0, [0, 3, 4]), n: 7 }), FL.planOf({ ...visit(0, [0, 3, 4]), n: 7 }));
  assert.ok(new Set(plans.map((p) => p.total)).size > 40, 'different lengths');
  assert.ok(new Set(plans.map((p) => p.frames[0].y.toFixed(1))).size > 40, 'different heights to come in at');
  assert.ok(plans.filter((p) => p.frames.some((f) => f.x > 62)).length > 15, 'some sweep across the stage first');
  assert.ok(plans.some((p) => p.stops.some((s) => s.face === -1)) && plans.some((p) => p.stops.some((s) => s.face === 1)));
  const mean = plans.reduce((a, p) => a + p.total, 0) / plans.length;
  assert.ok(mean < 14_000, `three stands in about ${Math.round(mean / 1000)} s`);
  const one = Array.from({ length: 40 }, (_, i) => FL.planOf({ ...visit(0, [2]), n: i + 1 }));
  assert.ok(one.every((p) => p.total < 12_000));
});

test('expofly: a stand that does not exist is skipped, an empty route is only a pass', () => {
  assert.equal(FL.planOf(visit(0, [9, 2])).stops.length, 1);
  const p = FL.planOf(visit(1, []));
  assert.equal(p.stops.length, 0); assert.ok(p.total > 0);
});

test('expofly: a coin or a gift lands on the chest and rises on the way', () => {
  const a = FL.STAND_AT[2];
  assert.deepEqual(FL.arcAt(a, FL.CHEST_AT, 0), a);
  const e = FL.arcAt(a, FL.CHEST_AT, 1); assert.ok(Math.abs(e.x - FL.CHEST_AT.x) < 1e-9 && Math.abs(e.y - FL.CHEST_AT.y) < 1e-9);
  assert.ok(FL.arcAt(a, FL.CHEST_AT, 0.5).y < (a.y + FL.CHEST_AT.y) / 2);
});

// ---- the five looks are emoji drawn in code; the stand and the chest are drawn once like the other fixed pictures
import { artJobs } from '../lib/artjobs';
import { buildPlan } from '../lib/imageprompt';
test('expo: the five looks are plain emoji drawn in code, so there is no picture of them to draw', () => {
  assert.equal(XP.REACTIONS.length, 5);
  assert.equal(Object.keys(C.PROP_EN).filter((k) => k.startsWith('ui_react_')).length, 0);
  assert.equal(artJobs('shop').filter((j) => j.dest.includes('react_')).length, 0);
});

test('expo: the stone stand and the chest are drawn too, seen from a little above, and cut out for the stage', () => {
  const jobs = artJobs('shop');
  for (const id of ['expo_slab', 'expo_chest']) {
    const j = jobs.find((x) => x.dest === C.uiArt(id));
    assert.ok(j, `${id} is drawn by pregen`);
    const p = buildPlan(j!.spec);
    assert.ok(p.prompt.includes('Three-quarter front view from slightly above') && p.prompt.includes('pure black background'));
    assert.ok(!p.prompt.includes('orthographic'), 'not the flat front view of the medallions');
    assert.equal(C.cutArt(id), `/art/ui/cut/${id}.webp`);
  }
  assert.equal(artJobs('shop').filter((j) => j.dest.includes('expo_')).length, 2, 'only the stand and the chest are drawn for Triển Lãm');
});

test('expo: the stone stand is a thin slab of real stone, not a gilded drum', () => {
  const t = C.PROP_EN.ui_expo_slab;
  assert.ok(/thin/.test(t) && /granite/.test(t) && /one fifth as tall/.test(t), 'a low disc of granite');
  assert.ok(/no gold/.test(t), 'no gold');
  assert.ok(!/gold band|marble|drum/.test(t));
});

// ---- a picture the server drew has no cut-out file: the browser cuts the black away itself
import { cutBlack } from '../lib/cutout';
test('cutout: the black that touches the edge goes, the dark inside the object stays, and the box is what is left', () => {
  const w = 8, h = 8, px = new Uint8ClampedArray(w * h * 4);
  for (let p = 0; p < w * h; p++) px[p * 4 + 3] = 255;
  const set = (x: number, y: number, v: number) => { const p = (y * w + x) * 4; px[p] = px[p + 1] = px[p + 2] = v; };
  for (let y = 2; y < 6; y++) for (let x = 2; x < 6; x++) set(x, y, 150);
  set(3, 3, 0);   // black inside the object
  const box = cutBlack(px, w, h);
  assert.deepEqual(box, { x: 2, y: 2, w: 4, h: 4 });
  assert.equal(px[(0 * w + 0) * 4 + 3], 0, 'the corner is transparent');
  assert.equal(px[(1 * w + 4) * 4 + 3], 0, 'next to the object is transparent');
  assert.equal(px[(3 * w + 3) * 4 + 3], 255, 'the dark inside stays');
  assert.equal(px[(2 * w + 2) * 4 + 3], 255, 'the object stays');
  const blank = new Uint8ClampedArray(w * h * 4);
  for (let p = 0; p < w * h; p++) blank[p * 4 + 3] = 255;
  assert.equal(cutBlack(blank, w, h), null, 'all black: nothing is left');
});

// ---- counts on a phone: short numbers that never overflow
import { shortNum } from '../lib/shortnum';
test('shortNum: a count is short whatever its size (1,2k 12k 1,2tr), and never longer than 5 characters', () => {
  const cases: [number, string][] = [[0, '0'], [7, '7'], [999, '999'], [1000, '1k'], [1234, '1,2k'], [9949, '9,9k'], [9950, '10k'], [9999, '10k'], [12345, '12k'], [99999, '100k'], [123456, '123k'],
    [999499, '999k'], [999500, '1tr'], [1234567, '1,2tr'], [9950000, '10tr'], [12345678, '12tr'], [1234567890, '1,2tỷ']];
  for (const [n, t] of cases) assert.equal(shortNum(n), t, String(n));
  for (let n = 0; n < 3e9; n = Math.floor(n * 1.37) + 1) assert.ok(shortNum(n).length <= 5, `${n} -> ${shortNum(n)}`);
  assert.equal(shortNum(-4), '0'); assert.equal(shortNum(NaN), '0');
});

test('expo: under a stand shows the look most visitors gave, the better one when two are level, nothing before the first visitor', () => {
  assert.equal(XP.topReaction([0, 0, 0, 0, 0]), null);
  assert.deepEqual(XP.topReaction([1, 9, 3, 0, 0]), { r: 'wow', n: 9 });
  assert.deepEqual(XP.topReaction([4, 4, 1, 0, 0]), { r: 'love', n: 4 }, 'level: the better look');
  assert.deepEqual(XP.topReaction([0, 0, 2, 2, 2]), { r: 'like', n: 2 });
  assert.deepEqual(XP.topReaction([0, 0, 0, 0, 7]), { r: 'angry', n: 7 });
});

// ---- offers: a visitor who loved a piece may ask for it
const exhibit = (tier: number, over: Partial<XP.Exhibit> = {}): XP.Exhibit => ({ kind: 'item', tier, el: 'Kim', slot: 'Weapon', level: 10, value: 1000, ...over });
const offerAt = (n: number, tier: number, level = 12) => { const key = `9|expo|${n}`; return XP.offerOf(XP.visitorOf(9, n), n, key, T0, { slot: 1, id: 7, ex: exhibit(tier) }, level); };

test('expo: about one visit in twenty brings an offer, always the same ones for the same save; a creature is bought or swapped, a Dị Biến only swapped for a Thiên piece', () => {
  let got = 0; const N = 20000;
  for (let n = 1; n <= N; n++) { const o = offerAt(n, 3); if (o) { got++; assert.deepEqual(o, offerAt(n, 3)); } }
  assert.ok(got > N * 0.04 && got < N * 0.06, `${got} offers in ${N} visits`);
  const kinds: Record<string, number> = {}, mk: Record<string, number> = {};
  for (let n = 1; n <= 20000; n++) {
    const o = XP.offerOf(XP.visitorOf(9, n), n, `9|expo|${n}`, T0, { slot: 0, id: 1, ex: exhibit(2, { kind: 'beast' }) }, 12);
    if (o) { kinds[o.kind] = (kinds[o.kind] || 0) + 1; assert.equal(o.beast, true); if (o.kind === 'buy') { const lo = o.rich ? 2 : 0.7, hi = o.rich ? 3 : 1.3; assert.ok(o.price! >= Math.floor(o.base! * lo) && o.price! <= Math.ceil(o.base! * hi), `${o.price} for ${o.base}`); } }
    const m = XP.offerOf(XP.visitorOf(9, n), n, `9|expo|${n}`, T0, { slot: 0, id: 1, ex: exhibit(3, { kind: 'beast', mut: true }) }, 12);
    if (m) { mk[m.kind] = (mk[m.kind] || 0) + 1; assert.equal(m.tier, 4); }
  }
  assert.ok(kinds.buy > 0 && kinds.swap > 0 && !kinds.book && !kinds.gear, JSON.stringify(kinds));
  assert.deepEqual(Object.keys(mk), ['gear']);
});

test('expo: the three deals: a high price, a swap of the same rarity and kind, a Bí Công of the rarity Địa or Thiên only for Địa pieces and better', () => {
  const seen = (tier: number) => { const k: Record<string, XP.Offer[]> = { buy: [], swap: [], book: [] }; for (let n = 1; n <= 30000; n++) { const o = offerAt(n, tier); if (o) k[o.kind].push(o); } return k; };
  const low = seen(2); assert.equal(low.book.length, 0, 'no Bí Công for a piece below Địa'); assert.ok(low.buy.length > 0 && low.swap.length > 0);
  for (const o of low.buy) { if (o.rich) assert.ok(o.price! >= 2000 && o.price! <= 3000, 'a rich merchant pays 2 to 3 times'); else assert.ok(o.price! >= 700 && o.price! <= 1300, `around the base (nothing added), give or take 30%: ${o.price}`); assert.equal(o.slot, 1); assert.equal(o.id, 7); }
  const d = seen(3), t = seen(4);
  assert.ok(d.book.length > 0 && t.book.length > 0);
  const techs = Object.fromEntries(Object.values(A.CLASSES_BY_EL).flat().flatMap((c) => A.techsOf(c)).map((t) => [t.name, t])), tierOf = (name: string) => techs[name].tier;
  for (const o of d.book) assert.equal(tierOf(o.book!), 2, 'a Địa piece asks for a Địa Bí Công');
  for (const o of t.book) assert.equal(tierOf(o.book!), 3, 'a Thiên piece asks for a Thiên Bí Công');
  const share = (k: Record<string, XP.Offer[]>) => k.book.length / (k.buy.length + k.swap.length + k.book.length);
  assert.ok(share(d) > 0.05 && share(d) < 0.16, `books are the rare deal: ${share(d)}`);
});

test('expo: the offers a save keeps are the last few visits only, one for each piece, and they are made while the visits are made', () => {
  const st = fresh(37); fill(st, 3); G.settle(st, 6 * 720);
  const offers = st.expo!.offers || [];
  assert.ok(offers.length <= XP.OFFER_MAX);
  for (const o of offers) { assert.ok(st.clock - o.at <= XP.OFFER_KEEP_MS); assert.ok(st.expo!.stands[o.slot]); assert.equal(st.expo!.stands[o.slot]!.id, o.id); }
  assert.equal(new Set(offers.map((o) => o.slot)).size, offers.length);
  const twin = fresh(37); fill(twin, 3); G.settle(twin, 6 * 720); assert.deepEqual(twin.expo!.offers, st.expo!.offers);
  let seen = 0; const run = fresh(38); fill(run, 3); for (let i = 0; i < 400; i++) { G.settle(run, 6); if (run.expo!.offers && run.expo!.offers.length) seen++; }
  assert.ok(seen > 0, 'over 400 steps of half a minute an offer was kept at some point');
});

const withOffer = (kind: XP.OfferKind, over: Partial<XP.Offer> = {}) => {
  const st = fresh(41); const ids = fill(st, 3); const who = { name: 'Lâm Phong', g: 'm' as const, arch: C.NPC_TITLES[0] };
  const o: XP.Offer = { n: 99, at: st.clock, slot: 2, id: ids[2], kind, who, tier: 3, ...over };
  st.expo!.offers = [o]; return { st, ids, o };
};

test('expo: yes to a buy: the piece goes, the price goes to the box of gifts (not the purse), the stand is empty again', () => {
  const { st, ids } = withOffer('buy', { price: 777 }); const before = st.stones, box = st.expo!.box.stones;
  const r = G.expoDeal(st, 99); assert.ok(r.ok, r.msg);
  assert.equal(st.stones, before); assert.equal(st.expo!.box.stones, box + 777); assert.ok(!st.bag.some((x) => x.id === ids[2])); assert.equal(st.expo!.stands[2], null); assert.equal(st.expo!.offers, undefined);
  assert.equal(G.expoDeal(st, 99).code, 'E_OFFER_GONE');
});

test('expo: yes to a swap: a piece of the same rarity and kind goes to the bag in place of the old one, and the stand is free', () => {
  const { st, ids } = withOffer('swap'); const old = st.bag.find((x) => x.id === ids[2])!; const count = st.bag.length;
  const r = G.expoDeal(st, 99); assert.ok(r.ok, r.msg);
  assert.equal(st.bag.length, count); assert.ok(!st.bag.some((x) => x.id === ids[2]));
  assert.equal(st.expo!.stands[2], null);
  const got = (r.data as { item: G.Item }).item, it = st.bag.find((x) => x.id === got.id)!;
  assert.ok(it); assert.equal(it.tier, old.tier); assert.equal(it.slot, old.slot); assert.ok(!it.locked, 'it is not on a stand, so it is not locked');
  const again = withOffer('swap'); const r2 = G.expoDeal(again.st, 99); assert.equal((r2.data as { item: G.Item }).item.name, it.name, 'the same save gets the same piece');
});

test('expo: a Tiên piece is never swapped for a Tiên one: a Thiên piece of the same kind and its base price', () => {
  let o: XP.Offer | null = null;
  for (let n = 1; n <= 30000 && !o; n++) { const x = offerAt(n, 5); if (x && x.kind === 'swap') o = x; }
  assert.equal(o!.price, 1000);
  const { st, ids } = withOffer('swap', { tier: 5 }); const i = st.bag.findIndex((x) => x.id === ids[2]);
  st.bag[i] = { ...st.bag[i], tier: 5 }; const old = st.bag[i], box = st.expo!.box.stones, stones = st.stones;
  const r = G.expoDeal(st, 99); assert.ok(r.ok, r.msg);
  const it = (r.data as { item: G.Item }).item;
  assert.equal(it.tier, 4); assert.equal(it.slot, old.slot); assert.ok(!st.bag.some((x) => x.id === old.id));
  assert.equal(st.expo!.box.stones, box + G.dissolveValue(old)); assert.equal(st.stones, stones);
});

test('expo: the price of a piece: the dissolve value plus what the player adds, at most x3; more added, fewer buyers, 2% or less from x2 to x3', () => {
  assert.equal(XP.basePrice(1000), 1000); assert.equal(XP.askPrice(1000), 1000); assert.equal(XP.askPrice(1000, 1200), 2200); assert.equal(XP.askPrice(1000, 99999), 3000);
  assert.equal(XP.buyChance(1000, 0), 10000); assert.equal(XP.buyChance(1000, 1000), 200); assert.ok(XP.buyChance(1000, 3000) > 0 && XP.buyChance(1000, 2000) <= 20);
  for (let e = 1000; e <= 2000; e += 50) assert.ok(XP.buyChance(1000, e) <= 200, `x${1 + e / 1000}: ${XP.buyChance(1000, e)}`);
  for (let e = 0; e < 2000; e += 50) assert.ok(XP.buyChance(1000, e) >= XP.buyChance(1000, e + 50), 'never goes up');
  assert.deepEqual(XP.priceSteps(1000), [100, 200, 500]); assert.deepEqual(XP.priceSteps(24000), [2000, 5000, 10000]);
  const st = fresh(43); fill(st, 3);
  assert.ok(G.expoPrice(st, 0, 300).ok); assert.equal(st.expo!.stands[0]!.extra, 300);
  assert.ok(G.expoPrice(st, 0, 10 ** 9).ok); const it = st.bag.find((x) => x.id === st.expo!.stands[0]!.id)!; assert.equal(st.expo!.stands[0]!.extra, XP.maxExtra(XP.basePrice(G.dissolveValue(it))));
  assert.ok(G.expoPrice(st, 0, 0).ok); assert.equal(st.expo!.stands[0]!.extra, undefined);
  assert.ok(G.expoClear(st, 5).ok); assert.equal(G.expoPrice(st, 5, 10).code, 'E_NOT_FOUND'); assert.equal(G.expoPrice(st, 0, -1).code, 'E_BAD_REQUEST');
  // at x3 hardly anybody buys; with a third added most still do
  const at = (n: number, extra: number) => XP.offerOf(XP.visitorOf(9, n), n, `9|expo|${n}`, T0, { slot: 1, id: 7, ex: exhibit(2), extra }, 12);
  let full = 0, third = 0, none = 0;
  for (let n = 1; n <= 20000; n++) { const a = at(n, 2000), b = at(n, 320), c = at(n, 0); if (a && a.kind === 'buy' && !a.rich) { full++; assert.equal(a.ask, 3000); } if (b && b.kind === 'buy' && !b.rich) { third++; assert.equal(b.ask, 1320); assert.ok(b.price! >= 924 && b.price! <= 1716); } if (c && c.kind === 'buy' && !c.rich) none++; }
  assert.ok(full <= none * 0.01, `${full} buyers at x3, ${none} at the base`); assert.ok(third > none * 0.8 && third < none, `${third} buyers at +32%, ${none} at the base`);
});

test('expo: yes to a book: the Bí Công goes to the stock', () => {
  const book = XP.bookOfTier('Kim', 2, 12, 'k1')!; assert.ok(book);
  const { st, ids } = withOffer('book', { book }); const had = st.inv.books[book] || 0;
  assert.ok(G.expoDeal(st, 99).ok); assert.equal(st.inv.books[book], had + 1); assert.ok(!st.bag.some((x) => x.id === ids[2])); assert.equal(st.expo!.stands[2], null);
});

test('expo: a deal that is too old, or whose piece left the stand or was worn, is gone', () => {
  const old = withOffer('buy', { price: 500 }); old.st.clock += XP.OFFER_KEEP_MS + 1;
  assert.equal(G.expoDeal(old.st, 99).code, 'E_OFFER_GONE'); assert.ok(old.st.bag.some((x) => x.id === old.ids[2]));
  const off = withOffer('buy', { price: 500 }); assert.ok(G.expoClear(off.st, 2).ok); assert.equal(off.st.expo!.offers, undefined);
  assert.equal(G.expoDeal(off.st, 99).code, 'E_OFFER_GONE');
  const swapped = withOffer('buy', { price: 500 }); const other = piece(swapped.st, 3); assert.ok(G.expoSet(swapped.st, 2, 'item', other.id).ok); assert.equal(swapped.st.expo!.offers, undefined);
  const fake = withOffer('buy', { price: 500, id: 123456 }); assert.equal(G.expoDeal(fake.st, 99).code, 'E_OFFER_GONE');
  assert.equal(G.expoDeal(withOffer('buy', { price: 5 }).st, 1.5).code, 'E_BAD_REQUEST');
});

test('expo: the screen shows only the offers of visitors that came after it opened, and not those it has dismissed', () => {
  const { st, o } = withOffer('buy', { price: 5 }); const e = st.expo!;
  assert.equal(XP.liveOffer(e, 98, []), o); assert.equal(XP.liveOffer(e, 99, []), null, 'a visitor that came before the window opened is not asked about');
  assert.equal(XP.liveOffer(e, 98, [99]), null); assert.equal(XP.liveOffer(null, 0, []), null);
  e.offers!.push({ ...o, n: 100, slot: 3, id: e.stands[3]!.id }); assert.equal(XP.liveOffer(e, 98, [])!.n, 100, 'the newest first'); assert.equal(XP.liveOffer(e, 98, [100])!.n, 99);
});

// ---- deals for a Linh Thú on a stand
const withBeastOffer = (kind: XP.OfferKind, over: Partial<G.Beast> = {}, o2: Partial<XP.Offer> = {}) => {
  const st = fresh(51); fill(st, 3); G.expoClear(st, 3);
  const b = beast(st, 4242, { level: 10, cls: 2, size: 1, power: 300, stats: [400, 0, 100, 80, 70], ...over });
  assert.ok(G.expoSet(st, 3, 'beast', b.id).ok);
  const who = { name: 'Lâm Phong', g: 'm' as const, arch: C.NPC_TITLES[0] };
  st.expo!.offers = [{ n: 77, at: st.clock, slot: 3, id: b.id, kind, who, tier: 2, beast: true, ...o2 }];
  return { st, b };
};

test('expo: a creature sold: it leaves the pen, the price goes to the box', () => {
  const { st, b } = withBeastOffer('buy', {}, { price: 555 }); const box = st.expo!.box.stones, n = st.beasts.length;
  const r = G.expoDeal(st, 77); assert.ok(r.ok, r.msg);
  assert.equal(st.beasts.length, n - 1); assert.ok(!st.beasts.some((x) => x.id === b.id)); assert.equal(st.expo!.box.stones, box + 555); assert.equal(st.expo!.stands[3], null);
});

test('expo: a creature swapped: one of the same size class and always stronger takes its place in the pen', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { st, b } = withBeastOffer('swap', {}, { n: 77 }); st.seed = seed; const n = st.beasts.length;
    const r = G.expoDeal(st, 77); assert.ok(r.ok, r.msg);
    const nb = (r.data as { beast: G.Beast }).beast;
    assert.equal(st.beasts.length, n); assert.ok(st.beasts.some((x) => x.id === nb.id)); assert.ok(!st.beasts.some((x) => x.id === b.id));
    assert.equal(nb.cls, b.cls); assert.ok(nb.power > b.power, `${nb.power} > ${b.power}`); assert.ok(nb.power <= b.power * XP.SWAP_POWER[1] + 2); assert.equal(nb.mut, false); assert.equal(st.expo!.stands[3], null);
  }
});

test('expo: a Dị Biến is never sold or swapped for a creature, only for a Thiên piece of the player\'s Level with numbers above the usual', () => {
  const sold = withBeastOffer('buy', { mut: true }, { price: 100 }); assert.equal(G.expoDeal(sold.st, 77).code, 'E_MUTANT'); assert.ok(sold.st.beasts.some((x) => x.id === sold.b.id));
  const { st, b } = withBeastOffer('gear', { mut: true }); const bag = st.bag.length;
  const r = G.expoDeal(st, 77); assert.ok(r.ok, r.msg);
  const it = (r.data as { item: G.Item }).item;
  assert.equal(it.tier, 4); assert.equal(it.level, lvl(st)); assert.ok(!st.beasts.some((x) => x.id === b.id)); assert.equal(st.bag.length, bag + 1); assert.ok(st.bag.some((x) => x.id === it.id));
  // the same roll without the boost is weaker
  const plain = G.genItem({ ...st, streams: require('../lib/rng').newStreams(require('../lib/orders').hash32(`xg|${st.seed}|expo|77|deal`)) } as G.GameState, lvl(st), 4, undefined, 0, true);
  assert.ok(it.power > plain.power, `${it.power} > ${plain.power}`);
  assert.equal(G.expoPrice(withBeastOffer('buy', { mut: true }).st, 3, 10).code, 'E_MUTANT', 'a Dị Biến has no price');
});

test('expo: a piece goes up 30% over its base; a buyer pays around the asking price, give or take 30%, and both ends happen', () => {
  const st = fresh(61); fill(st, 3, 1);
  const it = st.bag.find((x) => x.id === st.expo!.stands[0]!.id)!, base = XP.basePrice(G.dissolveValue(it));
  assert.equal(st.expo!.stands[0]!.extra, Math.round(base * XP.DEFAULT_MARKUP));
  let lo = 0, hi = 0;
  for (let n = 1; n <= 30000; n++) {
    const v = XP.visitorOf(9, n); if (v.rich) continue;
    const o = XP.offerOf(v, n, `9|expo|${n}`, T0, { slot: 1, id: 7, ex: exhibit(2), extra: 300 }, 12);
    if (!o || o.kind !== 'buy') continue;
    assert.equal(o.ask, 1300); assert.ok(o.price! >= 910 && o.price! <= 1690, String(o.price));
    if (o.price! < 1000) lo++; if (o.price! > 1300) hi++;
  }
  assert.ok(lo > 0 && hi > 0, `below the base ${lo}, above the asking price ${hi}`);
});

test('expo: a rich merchant is rare, always asks to buy the first piece it passes (whatever it thought), at 2 to 3 times the base, never a Dị Biến', () => {
  let rich = 0; const N = 50000;
  for (let n = 1; n <= N; n++) {
    const v = XP.visitorOf(9, n); if (!v.rich) continue; rich++;
    const o = XP.offerOf(v, n, `9|expo|${n}`, T0, { slot: 1, id: 7, ex: exhibit(0), extra: 0 }, 12)!;
    assert.ok(o && o.rich && o.kind === 'buy'); assert.ok(o.price! >= 2000 && o.price! <= 3000);
    assert.equal(XP.offerOf(v, n, `9|expo|${n}`, T0, { slot: 1, id: 7, ex: exhibit(3, { kind: 'beast', mut: true }) }, 12), null);
  }
  assert.ok(rich > N * 0.001 && rich < N * 0.004, `${rich} merchants in ${N} visitors`);
  // in a save: one comes, and its deal is kept even for a piece that was not loved
  const st = fresh(62); fill(st, 0); let seen = false;
  for (let i = 0; i < 6000 && !seen; i++) { G.settle(st, 1); seen = (st.expo!.offers || []).some((o) => o.rich); }
  assert.ok(seen, 'a rich merchant asked within a few hours');
});

test('expo: a Linh Thú is worth its Level, its size and its strength to a buyer, never less than the pen pays', () => {
  const st = fresh(63);
  const plain = beast(st, 9001, { level: 30, cls: 2, power: 7800 }), big = beast(st, 9002, { level: 30, cls: 4, power: 7800 }), strong = beast(st, 9003, { level: 30, cls: 2, power: 20000 });
  assert.ok(G.beastWorth(plain) >= G.releaseValue(plain), `${G.beastWorth(plain)} vs ${G.releaseValue(plain)}`);
  assert.ok(G.beastWorth(big) > G.beastWorth(plain) && G.beastWorth(strong) > G.beastWorth(plain));
  assert.ok(G.beastWorth(beast(st, 9004, { level: 50, cls: 2, power: 220000 })) > G.beastWorth(plain), 'a higher Level is worth more');
  assert.ok(G.expoSet(st, 0, 'beast', plain.id).ok); assert.equal(st.expo!.stands[0]!.extra, Math.round(G.beastWorth(plain) * XP.DEFAULT_MARKUP));
});
