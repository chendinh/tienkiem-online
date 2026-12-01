import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../lib/game';
import * as PB from '../lib/pets';
import { PURE_INTENTS } from '../lib/intents';

const T0 = 1_800_000_000_000;
const fresh = (seed = 42) => G.newGame(seed, 'f', T0);

test('pets: a new character gets one Linh Noãn, and it hatches after the hatching time', () => {
  const st = fresh(5);
  assert.ok(st.pets);
  assert.equal(st.pets!.eggs.length, 1);
  assert.equal(st.pets!.list.length, 0);
  assert.equal(st.pets!.eggs[0].hatch, PB.PET.hatchTicks);
  G.settle(st, PB.PET.hatchTicks - 1);
  assert.equal(st.pets!.list.length, 0, 'not yet');
  G.settle(st, 1);
  assert.equal(st.pets!.list.length, 1);
  assert.equal(st.pets!.eggs.filter((e) => e.hatch <= st.tick).length, 0);
  const p = st.pets!.list[0];
  assert.equal(st.pets!.on, p.id, 'the first one follows at once');
  assert.ok(PB.PET_SPECIES.some((s) => s.id === p.sp));
  assert.ok(st.feed.some((f) => f.text.startsWith('Linh Noãn nứt vỡ.')));
});

test('pets: the same seed hatches the same species (no random numbers from the journey)', () => {
  const a = fresh(9), b = fresh(9);
  G.settle(a, PB.PET.hatchTicks); G.settle(b, PB.PET.hatchTicks);
  assert.equal(a.pets!.list[0].sp, b.pets!.list[0].sp);
});

test('pets: a Linh Sủng never changes its master\'s stats, following or not', () => {
  for (const sp of PB.PET_SPECIES) {
    const st = fresh(3);
    const S0 = G.pstats(st);
    st.pets!.list.push({ id: 900, sp: sp.id, lv: 20, xp: 0 }); st.pets!.on = 900;
    assert.deepEqual(G.pstats(st), S0);
    assert.equal(PURE_INTENTS.petOff(st, {}).ok, true);
    assert.deepEqual(G.pstats(st), S0);
  }
});

test('pets: its own stats grow with Level and form, Linh Mẫn has a ceiling', () => {
  for (const sp of PB.PET_SPECIES) {
    const at = (lv: number) => PB.petStats({ id: 1, sp: sp.id, lv, xp: 0 });
    assert.ok(at(1).luc > 0 && at(1).man > 0);
    assert.ok(at(8).luc >= at(1).luc);
    assert.ok(at(9).luc > at(8).luc && at(9).man > at(8).man, 'a new form is a clear step');
    assert.ok(at(17).luc > at(16).luc);
    assert.ok(at(200).man <= PB.PET.manCap);
    assert.match(PB.skillText({ id: 1, sp: sp.id, lv: 5, xp: 0 }), new RegExp(`${at(5).man}% cơ hội`));
  }
});

test('pets: each skill acts after won fights, about as often as its Linh Mẫn says', () => {
  const said: Record<string, RegExp> = { tho: /Ngọc Thố hồi/, meo: /Vân Miêu ngộ đạo/, ca: /Kim Lý chiêu tài/, hac: /Tiên Hạc hái được/, quy: /Huyền Quy hồi/ };
  for (const sp of PB.PET_SPECIES) {
    const st = fresh(11);
    st.starter = { done: ['tame'] }; Object.assign(st.set, { autoFight: true, autoBreak: true }); st.inv.trib = 10;   // let the journey run on its own
    st.pets!.eggs = [];
    st.pets!.list.push({ id: 900, sp: sp.id, lv: 1, xp: 0 }); st.pets!.on = 900;
    const seen = new Map<number, G.FeedEntry>();   // the feed keeps only its last rows: read it as it goes
    let stones = 0;
    for (let i = 0; i < 150; i++) {
      stones += G.settle(st, 20).stonesBy.pet || 0;
      for (const f of st.feed) if (f.kind === 'monster' && f.outcome === 'win') seen.set(f.id, f);
    }
    const rep = { stonesBy: { pet: stones } };
    const wins = [...seen.values()];
    const acted = wins.filter((f) => (f.chips || []).some((c) => said[sp.id].test(c)));
    // every row of a fight records the Linh Sủng that was there; the ones where its skill acted say what it did (for the battle replay)
    for (const f of wins) {
      assert.equal(f.pet?.sp, sp.id);
      const did = acted.includes(f);
      assert.equal(!!f.pet?.k, did);
      if (did) { assert.equal(f.pet!.k, sp.kind); assert.ok(f.pet!.n! > 0); assert.ok(f.chips!.some((c) => c.includes(f.pet!.n!.toLocaleString('vi-VN')))); }
    }
    if (sp.kind === 'stones') assert.ok((rep.stonesBy.pet || 0) > 0, 'Chiêu Tài shows in the Linh Thạch report');
    assert.ok(wins.length > 50, `enough fights to judge (${wins.length})`);
    const rate = acted.length / wins.length, man = PB.petStats(st.pets!.list[0]).man / 100;
    if (sp.kind === 'shield') continue;   // acts in the fight, not after it (its own test)
    if (sp.kind === 'heal') { assert.ok(acted.length > 0 && rate <= man + 0.1, `${sp.id}: acted ${rate.toFixed(2)}`); continue; }   // it heals only when the master is hurt
    assert.ok(Math.abs(rate - man) < 0.15, `${sp.id}: acted ${rate.toFixed(2)}, Linh Mẫn ${man}`);
  }
});

test('pets: a fight without a Linh Sủng that follows records none', () => {
  const st = fresh(21);
  st.starter = { done: ['tame'] }; Object.assign(st.set, { autoFight: true, autoBreak: true }); st.inv.trib = 10;
  st.pets!.eggs = []; st.pets!.on = null;
  G.settle(st, 400);
  const fights = st.feed.filter((f) => f.kind === 'monster' || f.kind === 'npc');
  assert.ok(fights.length > 0);
  assert.ok(fights.every((f) => !('pet' in f)));
});

test('pets: Hộ Chủ heals its master after each round of a journey fight, by form, and only with one that follows', () => {
  const run = (lv: number | null) => {
    const st = fresh(31);
    st.starter = { done: ['tame'] }; Object.assign(st.set, { autoFight: true, autoBreak: true }); st.inv.trib = 10;
    st.pets!.eggs = [];
    if (lv !== null) { st.pets!.list.push({ id: 900, sp: 'meo', lv, xp: 0, luc: 1, man: 0 }); st.pets!.on = 900; }
    const lines: { r: number; w: string; a?: number; hm: number; n: string; k: string }[] = [];
    for (let i = 0; i < 20; i++) {
      G.settle(st, 20);
      for (const f of st.feed) if ((f.kind === 'monster' || f.kind === 'npc') && f.log && !(f as any).seen) { (f as any).seen = 1; for (const l of f.log) if (l[0] === '~') { const j = JSON.parse(l.slice(1)); if (j.w === 'q') lines.push(j); } }
    }
    return lines;
  };
  assert.equal(run(null).length, 0);
  for (const [lv, st] of [[1, 0], [9, 1], [17, 2]]) {
    const q = run(lv);
    assert.ok(q.length > 5, `heals at Lv${lv}`);
    const pct = PB.PET.guardPct[st];
    for (const j of q) {
      assert.equal(j.n, 'Vân Miêu'); assert.equal(j.k, PB.GUARD);
      assert.ok(j.a! >= 1 && j.a! <= Math.max(1, Math.round(j.hm * pct / 100)), `${j.a} of ${j.hm} at ${pct}%`);
    }
    assert.ok(q.some((j) => j.a === Math.max(1, Math.round(j.hm * pct / 100))), 'a full heal when hurt enough');
  }
});

test('pets: a new one is told with its story and waits for its hatching scene until watched', () => {
  const st = fresh(8);
  G.settle(st, PB.PET.hatchTicks);
  const p = st.pets!.list[0], s = PB.PSP(p.sp);
  assert.deepEqual(st.pets!.news, [p.id]);
  const said = st.feed.find((f) => f.kind === 'event' && f.text.startsWith('Linh Noãn nứt vỡ.'));
  assert.ok(said && said.text.toLowerCase().includes(s.enter) && said.text.includes(s.name) && said.text.includes('tâm'), said?.text);
  assert.equal(PB.hatchLines(p.sp).length, 4);
  assert.ok(PB.hatchLines(p.sp)[1].toLowerCase().includes(s.enter));
  assert.equal(PURE_INTENTS.petMet(st, { id: 999999 }).ok, false);
  assert.equal(PURE_INTENTS.petMet(st, { id: p.id }).ok, true);
  assert.equal(st.pets!.news, undefined);
  assert.equal(PURE_INTENTS.petMet(st, { id: p.id }).ok, false, 'once');
  // one more of the same species: no scene, it joins the one in the heart
  st.pets!.eggs = [];
  for (let k = 0; k < 40 && st.pets!.list.length === 1; k++) { st.pets!.eggs.push({ id: 20_000 + k, hatch: st.tick + 1 }); G.settle(st, 1); if (st.pets!.list.length === 1) { assert.equal(st.pets!.news, undefined); assert.ok(st.feed.some((f) => f.text.startsWith('Linh Noãn nứt vỡ. Lại '))); break; } }
  for (const sp of PB.PET_SPECIES) assert.ok(sp.enter && sp.lore && ['light', 'qi', 'scent'].includes(sp.how));
});

test('pets: one egg at a time; none is found while one is in the nest', () => {
  const keep = PB.PET.eggDropP;
  try {
    PB.PET.eggDropP = 1;   // every won fight would find one
    const st = fresh(6);
    for (let i = 0; i < 40; i++) { G.settle(st, 20); assert.ok(st.pets!.eggs.length <= 1); }
    G.settle(st, PB.PET.hatchTicks);
    assert.ok(st.pets!.list.length >= 1);
    assert.ok(st.pets!.eggs.length <= 1);
    // an old save with several eggs: they hatch one after another, each with its full time
    st.pets!.eggs = [{ id: 7001, hatch: st.tick + 1 }, { id: 7002, hatch: st.tick + 1 }];
    G.settle(st, 1);
    assert.equal(st.pets!.eggs.length, 1);
    assert.equal(st.pets!.eggs[0].id, 7002);
    assert.ok(st.pets!.eggs[0].hatch >= st.tick + PB.PET.hatchTicks - 1);
  } finally { PB.PET.eggDropP = keep; }
});

test('pets: experience never takes it above its master, and the forms come at fixed Levels', () => {
  const p: PB.Pet = { id: 1, sp: 'meo', lv: 1, xp: 0 };
  PB.addXp(p, 10_000_000, 5);
  assert.equal(p.lv, 5);
  assert.equal(p.xp, PB.xpNeed(5), 'the bar stays full while the master has not climbed');
  const r = PB.addXp(p, 10_000_000, 12);
  assert.equal(p.lv, 12);
  assert.equal(r.stage, true);
  assert.equal(PB.stageOf(1), 0); assert.equal(PB.stageOf(8), 0); assert.equal(PB.stageOf(9), 1); assert.equal(PB.stageOf(17), 2);
});

test('pets: choosing and resting are pure intents; an unknown one is refused and changes nothing', () => {
  const st = fresh(4);
  st.pets!.list.push({ id: 500, sp: 'tho', lv: 3, xp: 0 }, { id: 501, sp: 'ca', lv: 2, xp: 0 });
  assert.equal(PURE_INTENTS.petOn(st, { id: 501 }).ok, true);
  assert.equal(st.pets!.on, 501);
  const before = JSON.stringify(st);
  assert.equal(PURE_INTENTS.petOn(st, { id: 77 }).ok, false);
  assert.equal(PURE_INTENTS.petOn(st, { id: 'x' }).ok, false);
  assert.equal(JSON.stringify(st), before);
  assert.equal(PURE_INTENTS.petOff(st, {}).ok, true);
  assert.equal(st.pets!.on, null);
  assert.equal(PURE_INTENTS.petOff(st, {}).ok, false);
});

test('pets: Linh Lực and Linh Mẫn are rolled once at hatching, within the species\' range, the same for the same seed', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 40; seed++) {
    const st = fresh(seed);
    G.settle(st, PB.PET.hatchTicks);
    const p = st.pets!.list[0], s = PB.PSP(p.sp);
    assert.ok(Number.isInteger(p.luc) && p.luc! >= s.luc[0] && p.luc! <= s.luc[1], `luc ${p.luc}`);
    assert.ok(Number.isInteger(p.man) && p.man! >= s.man[0] && p.man! <= s.man[1], `man ${p.man}`);
    seen.add(`${p.sp}|${p.luc}|${p.man}`);
    const again = fresh(seed); G.settle(again, PB.PET.hatchTicks);
    assert.deepEqual(again.pets!.list[0], p);
  }
  assert.ok(seen.size > 20, 'the rolls differ from one character to another');
  // the whole range can come out, and nothing outside it
  for (const sp of PB.PET_SPECIES) {
    assert.deepEqual(PB.rollBase(sp.id, 0, 0), { luc: sp.luc[0], man: sp.man[0] });
    assert.deepEqual(PB.rollBase(sp.id, 0.999999, 0.999999), { luc: sp.luc[1], man: sp.man[1] });
  }
  // a higher roll is a higher stat at every Level
  for (const lv of [1, 9, 17, 30]) assert.ok(PB.petStats({ id: 1, sp: 'meo', lv, xp: 0, luc: 20, man: 32 }).luc > PB.petStats({ id: 1, sp: 'meo', lv, xp: 0, luc: 10, man: 18 }).luc);
});

test('pets: a Linh Sủng from before the rolls gets its own, once', () => {
  const st = fresh(12);
  st.pets!.list.push({ id: 600, sp: 'ca', lv: 4, xp: 0 }, { id: 601, sp: 'tho', lv: 2, xp: 0, luc: 5, man: 18 });
  G.rollOldPets(st);
  const [a, b] = st.pets!.list;
  assert.ok(a.luc !== undefined && a.man !== undefined);
  assert.deepEqual([b.luc, b.man], [5, 18], 'a rolled one is never rolled again');
  const keep = { ...a }; G.rollOldPets(st); assert.deepEqual(st.pets!.list[0], keep);
});

test('pets: a second egg of a species already owned feeds that one instead of a copy', () => {
  const st = fresh(8);
  G.settle(st, PB.PET.hatchTicks);
  const first = st.pets!.list[0];
  // eggs until one opens into the same species
  for (let k = 0; k < 40 && st.pets!.list.length === 1; k++) {
    const xp = first.xp, lv = first.lv, luc = first.luc!, man = first.man!;
    st.pets!.eggs.push({ id: 10_000 + k, hatch: st.tick + 1 });
    G.settle(st, 1);
    if (st.pets!.list.length === 1) {
      assert.ok(first.xp > xp || first.lv > lv || first.lv >= G.levelOf(st.player));
      assert.ok(first.luc! >= luc && first.man! >= man, 'it keeps the better of each roll');
      break;
    }
  }
  assert.ok(new Set(st.pets!.list.map((p) => p.sp)).size === st.pets!.list.length, 'never two of one species');
});

test('pets: a save without Linh Sủng plays exactly as before', () => {
  const a = fresh(21), b = fresh(21);
  delete a.pets; delete b.pets;
  G.settle(a, 2000); G.settle(b, 2000);
  assert.equal(a.pets, undefined);
  assert.deepEqual(G.pstats(a), G.pstats(b));
});

test('pets: Huyền Quy takes one whole blow in about Linh Mẫn % of fights, never twice, and never acts after a win', () => {
  const st = fresh(12);
  st.starter = { done: ['tame'] }; Object.assign(st.set, { autoFight: true, autoBreak: true }); st.inv.trib = 10;
  st.pets!.eggs = [];
  st.pets!.list.push({ id: 901, sp: 'quy', lv: 1, xp: 0, luc: 4, man: 14 }); st.pets!.on = 901;
  const seen = new Map<number, { log: string[]; pet?: G.FeedEntry['pet'] }>();   // older rows lose their log: copy it while it is there
  for (let i = 0; i < 150; i++) { G.settle(st, 20); for (const f of st.feed) if (f.kind === 'monster' && f.log?.length && !seen.has(f.id)) seen.set(f.id, { log: [...f.log], pet: f.pet && { ...f.pet } }); }
  const fights = [...seen.values()];
  const blocks = fights.map((f) => f.log!.filter((l) => l.startsWith('~') && /"w":"q"/.test(l) && /"f":"block"/.test(l)).length);
  assert.ok(blocks.every((n) => n <= 1), 'once a fight');
  const rate = blocks.filter((n) => n === 1).length / fights.length, man = PB.petStats(st.pets!.list.find((p) => p.id === 901)!).man / 100;
  assert.ok(fights.length > 50 && Math.abs(rate - man) < 0.08, `rate ${rate} vs ${man}`);
  assert.ok(fights.every((f) => !f.pet?.k), 'no after-win skill');
  assert.match(PB.skillText({ id: 1, sp: 'quy', lv: 1, xp: 0, luc: 4, man: 14 }), /giảm 4% sát thương.*14% cơ hội đỡ trọn/);
});
