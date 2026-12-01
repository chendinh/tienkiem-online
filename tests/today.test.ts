import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../lib/game';
import * as TD from '../lib/today';
import * as R from '../lib/raid';
import * as C from '../lib/content';
import { fighterOf } from '../lib/raidfighter';
import { stackInfo } from '../lib/goods';

const T0 = Date.UTC(2026, 11, 7, 3);   // a Monday
const fresh = (seed = 5) => G.newGame(seed, undefined, T0);
const strong = (st: G.GameState) => { st.player.realm = 4; for (const s of C.SLOTS) st.eq[s] = G.genItem(st, 17, 3, s, 0, true); st.player.hp = G.pstats(st).maxHp; return st; };

test('tower: the foes and the rule are fixed by floor and day, never by the player', () => {
  assert.deepEqual(TD.towerFoe(12), TD.towerFoe(12));
  assert.ok(TD.towerFoe(20).boss && TD.towerFoe(20).stats[0] > TD.towerFoe(19).stats[0]);
  const rules = new Set<string>();
  for (let d = 1; d <= 7; d++) rules.add(TD.ruleOfDay(`2026-12-0${d}`).id);
  assert.equal(rules.size, 7);   // a different rule every day of a week
  for (let f = 1; f <= TD.TOWER.floors; f++) for (const x of TD.towerReward(f).goods) assert.ok(stackInfo(x.key), x.key);
});
test('tower: a win climbs and pays once; a loss costs a life; the journey streams are not touched', () => {
  const st = strong(fresh()), streams = JSON.stringify(st.streams), hp = st.player.hp, stones = st.stones;
  const start = TD.towerStart(17), r = G.towerFight(st);
  assert.ok(r.ok); assert.equal((r.data as any).outcome, 'win');
  assert.equal(st.tower!.best, start + 1);   // a Lv17 starts near its own strength
  assert.equal(TD.towerOn(undefined, '2026-12-07', 1).best, 0);
  assert.equal(TD.towerOn({ best: 28, day: '2026-12-07', lives: 1, climbed: 4, tries: 9 }, '2026-12-07', 28).best, TD.towerStart(28));   // the old curve starts again at the new start
  assert.equal(TD.towerOn({ best: 50, day: '2026-12-07', lives: 1, climbed: 4, tries: 9, v: 2 }, '2026-12-07', 28).best, 50); assert.equal(st.tower!.lives, TD.TOWER.lives); assert.ok(st.stones > stones);
  assert.equal(JSON.stringify(st.streams), streams); assert.equal(st.player.hp, hp);
  assert.ok((r.data as any).log.length > 2);
  const weak = fresh(); weak.tower = { best: 90, day: '2026-12-07', lives: 3, climbed: 0, tries: 0, v: 2 };
  for (let i = 0; i < TD.TOWER.lives; i++) assert.ok(G.towerFight(weak).ok);
  assert.equal(weak.tower!.best, 90); assert.equal(weak.tower!.lives, 0);
  assert.equal(G.towerFight(weak).code, 'E_TOWER_LIVES');
  weak.clock += 86400000;   // a new day gives the lives back
  assert.ok(G.towerFight(weak).ok); assert.equal(weak.tower!.lives, TD.TOWER.lives - 1);
});
test('tower: no more than TOWER.perDay floors in a day', () => {
  const st = strong(fresh());
  st.tower = { best: 60, day: '2026-12-07', lives: 3, climbed: TD.TOWER.perDay, tries: 0, v: 2 };
  assert.equal(G.towerFight(st).code, 'E_TOWER_DAY');
});
test('tower: the Linh Thú that go up can be picked, and the journey party is not touched', () => {
  const st = strong(fresh(31)), zone = C.ZONES[0];
  for (let i = 0; i < 6; i++) st.beasts.push(G.genBeast(st, zone, null, 5));
  const byPower = st.beasts.slice().sort((a, b) => b.power - a.power), weak = byPower[5];
  assert.deepEqual(G.towerParty(st).map((b) => b.id), byPower.slice(0, 3).map((b) => b.id));
  assert.ok(G.setTowerTeam(st, [weak.id]).ok);
  assert.deepEqual(G.towerParty(st).map((b) => b.id), [weak.id, byPower[0].id, byPower[1].id]);   // free places go to the strongest
  assert.deepEqual(G.bestParty(st).map((b) => b.id), byPower.slice(0, 3).map((b) => b.id));
  for (const bad of [[999999], [weak.id, weak.id], byPower.slice(0, 4).map((b) => b.id), 'x']) assert.equal(G.setTowerTeam(st, bad).ok, false);
  st.clock += 86400000; G.settle(st, 1);
  assert.deepEqual(st.tower!.team, [weak.id]);   // kept from day to day
  st.beasts = st.beasts.filter((b) => b.id !== weak.id);
  assert.equal(G.towerParty(st).length, 3);
  assert.ok(G.setTowerTeam(st, []).ok); assert.equal(st.tower!.team, undefined);
});
test('tower: a floor of one’s own strength is a fight of several rounds, and the foe grows without cliffs', () => {
  for (let f = 2; f <= 80; f++) {
    const a = TD.towerFoe(f - 1), b = TD.towerFoe(f);
    assert.ok(b.level >= a.level && b.level - a.level <= 1, `level at ${f}`);
  }
  const st = strong(fresh(33)); st.tower = { best: 29, day: '2026-12-07', lives: 3, climbed: 0, tries: 0, v: 2 };
  const log = (G.towerFight(st).data as any).log as string[];
  const rounds = Math.max(...log.filter((l) => l[0] === '~').map((l) => JSON.parse(l.slice(1)).r || 0));
  assert.ok(rounds >= 3, String(rounds));
});
test('fates: a few a day, they wait, at most FATE_MAX, and one does not come back at once', () => {
  let s = TD.fatesOn(undefined, '2026-12-07', 1);
  assert.equal(s.list.length, TD.FATE_PER_DAY);
  assert.equal(TD.fatesOn(s, '2026-12-07', 1), s);
  for (const d of ['2026-12-08', '2026-12-09', '2026-12-10']) s = TD.fatesOn(s, d, 1);
  assert.equal(s.list.length, TD.FATE_MAX);
  assert.equal(new Set(s.list.map((x) => x.k)).size, s.list.length);
  assert.equal(new Set(s.list.map((x) => x.id)).size, s.list.length);
});
test('fates: a day saved when only two arrived is topped up once, and what was answered stays', () => {
  const old: TD.FateState = { day: '2026-12-07', n: 2, list: [{ id: 2, k: TD.FATES[0].id }], recent: [TD.FATES[0].id, TD.FATES[1].id], done: [{ k: TD.FATES[1].id, risk: false, win: true, got: [] }] };
  const s = TD.fatesOn(old, '2026-12-07', 1);
  assert.equal(s.list.length, 1 + TD.FATE_PER_DAY - 2);
  assert.equal(s.done.length, 1);
  assert.equal(TD.fatesOn(s, '2026-12-07', 1), s);
});
test('fates: over a hundred, no two alike, and the odds and prices stay in their bands', () => {
  assert.ok(TD.FATES.length >= 115, String(TD.FATES.length));
  for (const key of ['id', 'title', 'text'] as const) assert.equal(new Set(TD.FATES.map((f) => f[key])).size, TD.FATES.length, `duplicate ${key}`);
  for (const f of TD.FATES) {
    assert.ok(!f.el || C.EO.includes(f.el), f.id);
    assert.ok(f.risk.p >= 0.3 && f.risk.p <= 0.65, f.id);
    if (f.risk.gain.item !== undefined) assert.ok(f.risk.p <= 0.55 && f.risk.gain.item === 3, f.id);
    assert.ok(Object.keys(f.safe.gain).length && Object.keys(f.risk.gain).length && Object.keys(f.risk.loss).length, f.id);
    assert.ok(f.safe.gain.item === undefined, f.id);
    assert.ok(f.title.length <= 30 && f.safe.label.length <= 28 && f.risk.label.length <= 28, f.id);
  }
});
test('fates: no repeat within the recent window', () => {
  let s: TD.FateState | undefined;
  const seen: string[] = [];
  for (let d = 0; d < TD.FATE_RECENT / TD.FATE_PER_DAY; d++) {
    s = TD.fatesOn(s, new Date(T0 + d * 86400000).toISOString().slice(0, 10), 7);
    seen.push(...s.list.map((x) => x.k));
    s = { ...s, list: [] };
  }
  assert.equal(seen.length, TD.FATE_RECENT);
  assert.equal(new Set(seen).size, TD.FATE_RECENT);
});
test('fates: every one can be answered both ways; a matching Linh Căn raises the odds', () => {
  for (const f of TD.FATES) for (const risk of [false, true]) {
    const st = fresh(9); st.stones = 5000; st.fates = { day: '2026-12-07', n: 1, list: [{ id: 1, k: f.id }], recent: [], done: [], got: TD.FATE_PER_DAY };
    const r = G.fateChoose(st, 1, risk);
    assert.ok(r.ok, f.id); assert.equal(st.fates!.list.length, 0); assert.ok(st.player.hp >= 1 && st.stones >= 0 && st.player.cp >= 0, f.id);
    assert.equal(G.fateChoose(st, 1, risk).ok, false);
  }
  const f = TD.FATES.find((x) => x.el)!;
  assert.ok(TD.fateOdds(f, [f.el!]) > TD.fateOdds(f, []));
});
test('week: five active days open a chest; two rest days are allowed; an unopened chest is kept', () => {
  const st = fresh(11);
  for (let d = 0; d < 7; d++) {
    if (d !== 2 && d !== 4) G.markDay(st);
    G.markDay(st); if (d === 2 || d === 4) st.weekGoal!.days.pop();
    st.clock += 86400000;
  }
  assert.equal(st.weekGoal!.days.length, TD.WEEK_NEED);
  const bag = st.bag.length;
  G.markDay(st);   // next week
  assert.equal(st.weekGoal!.owed, 1);
  const r = G.weekChest(st);
  assert.ok(r.ok); assert.ok(st.bag.length > bag); assert.equal(G.weekChest(st).code, 'E_WEEK_NOT_READY');
});
test('Phó Bản stance: the right one hits harder, takes less and pays more; others change nothing', () => {
  const day = '2026-12-07', om = TD.omenOfDay(day), wrong = TD.STANCES.find((s) => s.id !== om.answer)!.id;
  const fs = [1, 2, 3, 4].map((i) => fighterOf(fresh(i * 31), `p${i}`)), boss = R.bossOfDay(day);
  const plain = R.fight(boss, fs, day);
  assert.deepEqual(R.fight(boss, fs.map((f) => ({ ...f, plan: { day, s: wrong } })), day), plain);
  assert.deepEqual(R.fight(boss, fs.map((f) => ({ ...f, plan: { day: '2026-12-06', s: om.answer } })), day), plain);
  const right = fs.map((f) => ({ ...f, plan: { day, s: om.answer } })), res = R.fight(boss, right, day);
  assert.equal(res.max, plain.max);   // measured without the stances
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0), left = (r: R.Result) => r.rounds[r.rounds.length - 1].hp;
  assert.ok(left(res) < left(plain) || res.rounds.length < plain.rounds.length || sum(res.dmg) > sum(plain.dmg));
  assert.ok(R.rewardOf(boss, res, right, 0, day).stance);
  assert.ok(R.rewardOf(boss, plain, fs, 0, day).stance === undefined);
  assert.equal('plan' in R.unplanned(right[0]), false);
});
test('the tick keeps the day: lives, fates and week are there, and splitting settlement changes nothing', () => {
  const a = fresh(21), b = fresh(21);
  G.settle(a, 400); G.settle(b, 150); G.settle(b, 250);
  assert.ok(a.tower && a.fates && a.weekGoal);
  assert.deepEqual(a.fates, b.fates); assert.deepEqual(a.tames, b.tames);
});
