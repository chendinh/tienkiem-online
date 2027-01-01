// Game engine: pure functions over GameState. It runs only on the server (lib/server/service.ts); the browser imports types and read-only helpers from here.
import { type Streams, newStreams, next, int, pick, weighted, truncNormal, shuffle } from './rng';
import * as TD from './today';
import { giveStack, stackInfo } from './goods';
import * as C from './content';
import * as A from './arts';
import * as D from './daily';
import * as ST from './starter';
import * as X from './codex';
import * as W from './weekly';
import * as T from './tasks';
import * as O from './orders';
import * as J from './jobs';
import * as XP from './expo';
import * as WK from './work';
import * as PB from './pets';
import * as MP from './minipay';
import { BALANCE as B, BALANCE_VERSION, CATALOG_VERSION, GENERATOR_VERSION, rates, cultRate, cultThreshold, baseStat as baseStatOf } from './balance';
import { type Look, makeLook } from './look';
import { ERR, type ErrCode } from './strings';

export interface Bio { bio: string; motto: string; secret: string }
// Portrait state: base = plain portrait, pose = the same portrait in a graceful standing pose (an edit of base, drawn right after it),
// url = what is shown now, sig = equipment that image shows (see avatarSpec), art = art direction version (ART_V).
export interface Avatar { base?: string; pose?: string; url?: string; sig?: string; crop?: number; art?: number; at?: number }
export interface Player { showcase?: { kind: 'item' | 'beast'; id: number }; title?: string; titleHist?: string[]; daoFix?: boolean; avatar?: Avatar; origin: number; bio?: Bio; chapters?: { realm: number; text: string }[]; prologueSeen?: boolean; tour?: string[]; guestFate?: boolean; fresh?: boolean; look: Look; name: string; dao: string; linh: string[]; purity: number; pers: number; realm: number; sub: number; cp: number; hp: number; heartDemon: number; injury?: number }
export interface AffixRoll { id: string; label: string; stat: string; value: number }
// locked: the player chose this item (or locked it by hand). Auto-equip never replaces a locked worn item and a full bag never dissolves a locked one.
export interface Item { id: number; base: string; slot: string; name: string; tier: number; level: number; el: string; impl: { stat: string; value: number }; affixes: AffixRoll[]; tien?: string; power: number; locked?: boolean; art?: number; rel?: string }
export interface Beast { id: number; sp: string; name: string; level: number; size: number; cm: number; cls: number; mut: boolean; pers: number; apt: number[]; skills: string[]; stats: number[]; power: number; elite?: boolean }
export interface BestEntry { seen: number; tamed: number; maxCm: number; minCm: number; mutSeen: number; mutTamed: number }
export interface FeedEntry { id: number; tick: number; kind: string; text: string; beast?: Beast; item?: Item; outcome?: string; chips?: string[]; log?: string[]; pet?: PB.PetSeen; logCut?: true /* only in an answer to a poll (lib/feedlogs.ts), never in a save */ }
export interface Highlight { prio: number; kind: string; text: string; item?: Item; beast?: Beast; log?: string[]; book?: { name: string; method?: boolean } }
export interface Report {
  id: string; at: number; seen: boolean; ticks: number; elapsedSec: number; mode: string; zone: string; recoveryTicks: number;
  enc: { monster: number; npc: number; resource: number; event: number };
  encounters: number; wins: number; losses: number; draws: number; cp: number; levels: number; epiphanies: number;
  stones: number; stonesBy: Record<string, number>; lostStones: number; items: number[]; stashed: number; dissolved: number; dissolvedFull: number; equipped: number;
  mats: Record<string, number>; gain: { taming: number; hp: number; trib: number }; used: { taming: number; hp: number; trib: number; bt: number };
  tameTry: number; tamed: number; mutTamed: number; newSpecies: string[]; skipPen: number; skipTalisman: number;
  bt: { ok: number; fail: number; lostCp: number }; phen: Record<string, number>; highlights: Highlight[]; blockedTicks: number; robbed: number; upkeep: number;
  fromLevel: number; toLevel: number; beforeTier: number; afterTier: number;
}
// Auto tame (2026-11-29, two buttons): all: every creature. special: only the kinds ticked, any of them:
//   mut: a Dị Biến; strong: a creature stronger than the weakest of the Party, or any creature while the Party is not full; pick: one of the chosen species.
// A Dị Biến always uses the best Khế Ước Phù the player has. grade: the highest talisman grade any other creature may use (all, strong, pick);
// when none of it is left the next lower grade the player owns is used.
export type TameMode = 'all' | 'special';
export const TAME_MODES: TameMode[] = ['all', 'special'];
export interface TameFilter { mode: TameMode; mut: boolean; strong: boolean; pick: boolean; species: string[]; grade: number }
// A save from before the two buttons (one of four modes, or the older filters before those) is moved to them: what it caught, it still catches.
export function fixTame(set: Settings) {
  const t = set.tame as any;
  if (TAME_MODES.includes(t.mode) && typeof t.mut === 'boolean' && typeof t.pick === 'boolean' && typeof t.strong === 'boolean') return;
  const old: string = ['mut', 'strong', 'pick', 'all', 'special'].includes(t.mode) ? t.mode : t.strong ? 'strong' : t.species && t.species.length > 0 ? 'pick' : 'all';
  set.tame = { mode: old === 'all' ? 'all' : 'special', mut: true, strong: old === 'strong' || (old === 'special' && !!t.strong), pick: old === 'pick' || (old === 'special' && !!t.pick),
    species: Array.isArray(t.species) ? t.species : [], grade: Number.isInteger(t.grade) ? t.grade : 0 };
}
export interface Settings {
  mode: 'adventure' | 'retreat'; autoTame: boolean; autoEquip: boolean; autoBreak: boolean; autoPill: boolean; autoFight: boolean; autoLearn: boolean; autoBuyPill: boolean; autoBuyTal: boolean;
  retreatPct: number; resumePct: number; dissolveMax: number; tame: TameFilter;
}
export interface Stacks { taming: number[]; hp: number[]; bt: number[]; trib: number; mat: Record<string, number>; books: Record<string, number> }
// Môn pháp (lib/arts.ts): techniques learned from Bí Công, and which of them sit in each môn's slots.
export interface Arts { learned: string[]; loadout: Record<string, string[]>; methods: string[]; method: string }
export interface LedgerRow { t: number; reason: string; amt: number; src: string }
export interface LedgerDaily { day: string; reason: string; amt: number; n: number }
export interface GameState {
  v: number; seed: number; streams: Streams; tick: number; clock: number; uid: number; settleSeq: number;
  player: Player; arts: Arts; bag: Item[]; stash: Item[]; eq: Record<string, Item | null>;
  beasts: Beast[]; best: Record<string, BestEntry>; stones: number; inv: Stacks; pity: { mut: number; item: number };
  set: Settings; recovery: boolean; zone: string; feed: FeedEntry[]; recent: string[]; kills: number;
  pend: Record<string, number>; ledger: LedgerRow[]; ledgerBase: number; ledgerDaily: LedgerDaily[];
  reqs: Record<string, { t: number; res: any }>; reports: Report[]; auditQ: any[];
  decision: Decision | null; breakSnooze: number;
  dailySeen?: string;   // the last day whose chronicle chapter was announced in the feed
  relicQ?: D.RelicOp[];   // what the server must do with the shared relic pool for this save: claim a relic that was found, give back one that was dissolved (never sent to the browser)
  relicDay?: { day: string; n: number };
  album?: X.Album;   // the best rarity of every kind and element of artifact the player has held (lib/codex.ts); built from the held items for a save older than the album
  quest?: DayQuest;   // today's quest: tame the day's creature (new if there is one, otherwise an old one)
  tot?: { items: number[]; byDay?: Record<string, number[]> };   // lifetime counters for the report page (lib/server/report.ts): items found by rarity since this field was added. Never read by the game itself
  questDays?: string[];   // the days (UTC) the daily quest was finished, the latest 30
  tasks?: T.DayTasks;   // the three extra jobs of today (Easy, Medium, Hard; lib/tasks.ts), made on the first tick of the UTC day
  starter?: { done: string[] };   // Nhập Môn (lib/starter.ts): the first jobs already finished and paid. A save older than the feature gets it in the server's upgrade()
  questDone?: number;   // how many times the daily quest was finished in all (questDays keeps only the latest 30); shown as a tag on the ranking
  orders?: O.Board;   // Khách Cầu Mua (lib/orders.ts): the buyers waiting at Phường Thị. They stay until everything they ask is handed over; a save older than the feature, or from its first version, simply gets a new board on its next tick
  work?: WK.WorkBoard;   // Thú đi làm (lib/work.ts): the six postings and the creatures sent to them. Made and replaced on the server's tick; the player sends, collects and sends away.
  expo?: XP.Expo;   // Triển Lãm (lib/expo.ts): up to 6 stands with pieces or Linh Thú on them, the latest visits and the box of gifts. Made when the first piece is put on a stand; visitors come on the server's tick.
  pets?: PB.PetBox;   // Linh Sủng (lib/pets.ts): the spirit pets, the one that follows (the Linh Sủng slot of the equipment screen) and the eggs being hatched. Given in newGame and, for an older save, in the server's upgrade()
  tames?: TameAsk[];   // creatures waiting for the player's answer: asked without stopping the journey and without a time limit (the oldest leaves when a sixth arrives)
  mini?: { day: string; got: number; last: Partial<Record<MP.MiniGame, number>> };   // Linh Thạch from the mini games today (lib/minipay.ts)
  tower?: TD.TowerState;   // Tháp Thử Luyện (lib/today.ts)
  fates?: TD.FateState;   // Kỳ Ngộ with a choice, waiting for an answer
  weekGoal?: TD.WeekGoal;   // the days of this week on which the player did something of "Hôm Nay"
  raidPlan?: TD.RaidPlan;   // the stance chosen for the day's Phó Bản
  jobs?: J.JobBoard;   // Công việc Tìm thú, Đặt đan, Nguyên liệu (lib/jobs.ts): the buyers who ask for a number of beasts, pills or materials. Made and replaced on the server's tick, like `orders`.
}
// A question the journey waits for (only asked when the matching auto setting is off). While it is open there are no new encounters.
export interface NpcFoe { name: string; level: number; el: string[]; stats: number[]; pers: number; power: number; elite?: boolean }
export type TameAsk = { id: number; kind: 'tame'; beast: Beast; log: string[]; tutor?: true };
export type Decision = TameAsk | { id: number; kind: 'npc'; npc: NpcFoe } | { id: number; kind: 'break' };
// Daily quest: tame `need` of today's creature: the creature that is new today when the daily job made one, otherwise (`old`) a creature the player already knows how to meet.
// The reward (a share of the Tu Vi of this Level) is paid once, when the last one is tamed; an `old` quest also gives one Địa item of the player's Level with random numbers (`gift` = its name).
export interface DayQuest { day: string; sp: string; n: number; need: number; done: boolean; reward: number; old?: boolean; gift?: string }
export interface Res { ok: boolean; code?: ErrCode; msg: string; data?: any }
export type InvResult = Res;

export const TICK_SEC = B.tickSec;
export const OFFLINE_CAP_H = B.offlineCapH;
export const MIN_OFFLINE_SEC = B.minOfflineSec;
export const BAG_MAX = B.bagCapacity;
export const TUNE = { z: B.monsterLevelGrowth, gear: B.gearScale };
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
// A daily creature the browser has not downloaded yet shows as this placeholder instead of breaking the page.
const UNKNOWN_SP: C.Species = { id: '?', name: 'Dị Thú', el: ['Dương'], cm: 100, f: [1, 1, 1, 1, 1], tame: 1 };
export const SP = (id: string) => C.SPECIES.find((s) => s.id === id) || D.dailySpecies().find((s) => s.id === id) || { ...UNKNOWN_SP, id };
export const levelOf = (p: Player) => p.realm * 4 + p.sub + 1;
export const threshold = cultThreshold;
export const baseStat = baseStatOf;
export const sizeClass = (s: number) => B.sizeClassThresholds.filter((t) => s >= t).length;
export const pityP = (p: number, c: number, S: number, H: number) => p + (1 - p) * clamp((c - S) / (H - S), 0, 1);
export const ok = (msg: string, data?: any): Res => ({ ok: true, msg, data });
export const fail = (code: ErrCode, msg?: string): Res => ({ ok: false, code, msg: msg || ERR[code] });

// Element_Matrix (prototype ring): Strong against the next two Elements on the ring, Weak against the previous two.
export function elemMult(att: string, defs: string[]): number {
  const i = C.EO.indexOf(att);
  const m = defs.map((d) => { const diff = (C.EO.indexOf(d) - i + 8) % 8; return diff === 1 || diff === 2 ? B.strongMult : diff === 6 || diff === 7 ? B.weakMult : B.neutralMult; });
  return m.reduce((a, b) => a + b, 0) / m.length;
}

// ---------- time and Zone_Phenomenon
function worldSeed(): string { return (typeof process !== 'undefined' && process.env && process.env.TUTIEN_WORLD_SEED) || 'tutien-dev-world-seed'; }
// 53-bit string hash mapped to [0, 1) (cyrb53)
export function hash01(s: string): number {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)) / 9007199254740992;
}
export const phenSlot = (ms: number) => Math.floor(ms / 1000 / B.phenomenonSlotSec);
// The Zone_Phenomenon of a Zone in a time slot depends only on World_Seed, Zone and slot (Requirement 6.8).
export function phenomenonInSlot(zoneId: string, slot: number, seed = worldSeed()): C.Phenomenon | null {
  const z = C.ZONE(zoneId);
  if (!z.phen.length) return null;
  if (hash01(`${seed}|${z.id}|${slot}|p`) >= B.phenomenonP) return null;
  const tot = z.phen.reduce((a, x) => a + x.w, 0);
  let r = hash01(`${seed}|${z.id}|${slot}|w`) * tot;
  for (const x of z.phen) { r -= x.w; if (r < 0) return C.PHEN(x.id); }
  return C.PHEN(z.phen[z.phen.length - 1].id);
}
// What bends the game in a zone at a moment: the zone's own Dị Tượng with the week's theme laid over it (lib/weekly.ts). The zone list shows the Dị Tượng alone (phenomenonInSlot) and the week next to it.
export const phenomenonAt = (zoneId: string, ms: number) => W.merge(phenomenonInSlot(zoneId, phenSlot(ms)), W.weekAt(ms));
// Thiên/Tiên drop event: some 15-minute windows raise the chance of a Thiên or Tiên drop in ONE zone. Like the phenomena it depends only on World_Seed and the window.
export const dropSlot = (ms: number) => Math.floor(ms / 1000 / B.dropEventSlotSec);
export function dropEventZone(slot: number, seed = worldSeed()): string | null {
  if (hash01(`${seed}|dropev|${slot}`) >= B.dropEventP) return null;
  return C.ZONES[Math.floor(hash01(`${seed}|dropevz|${slot}`) * C.ZONES.length)].id;
}
export const dropEventAt = (zoneId: string, ms: number) => dropEventZone(dropSlot(ms)) === zoneId;
// The windows that are running or coming up (what the news announces): `ahead` windows from the current one.
export function eventsView(nowMs: number, ahead = 12) {
  const s0 = dropSlot(nowMs), ms = B.dropEventSlotSec * 1000, out: { zone: string; name: string; startsAt: number; endsAt: number; active: boolean; bonus: number }[] = [];
  for (let k = 0; k < ahead; k++) { const z = dropEventZone(s0 + k); if (z) out.push({ zone: z, name: C.ZONE(z).name, startsAt: (s0 + k) * ms, endsAt: (s0 + k + 1) * ms, active: k === 0, bonus: B.dropEventShown }); }
  return out;
}
// What a phenomenon does, in numbers (the zone list and the news show these, not only the sentence).
export function phenEffects(ph: C.Phenomenon): string[] {
  const out: string[] = [];
  if (ph.cult) out.push(`Tu Vi ${ph.cult > 1 ? '+' : '−'}${Math.round(Math.abs(ph.cult - 1) * 100)}%`);
  if (ph.luck) out.push(`May mắn ${ph.luck > 0 ? '+' : '−'}${Math.abs(ph.luck)}`);
  if (ph.species) out.push('Yêu thú theo hệ ×3');
  if (ph.enc) for (const [k, v] of Object.entries(ph.enc)) out.push(`${({ monster: 'Yêu thú', npc: 'Tu sĩ', resource: 'Tài nguyên', event: 'Kỳ ngộ' } as Record<string, string>)[k]} ×${v}`);
  return out;
}

// ---------- stats
// The read-only helpers below also run in the browser on the view the server sends, which has no seeds.
export type Sheet = Pick<GameState, 'player' | 'eq'> & { arts?: Pick<Arts, 'method'> };
export function pstats(st: Sheet) {
  const L = levelOf(st.player);
  const add: Record<string, number> = { hp: 0, spirit: 0, atk: 0, def: 0, spd: 0, crit: 0, critdmg: 0, luck: 0, cult: 0 };
  for (const it of Object.values(st.eq)) if (it) { add[it.impl.stat] += it.impl.value; for (const a of it.affixes) add[a.stat] += a.value; }
  // the Công Pháp in use adds a share of the base stat to the stats it favours (Method_Stat_Bias)
  const bias = (key: 'hp' | 'spirit' | 'atk' | 'def' | 'spd', i: number) => (st.arts && A.methodOf(st.arts.method).bias.includes(key) ? Math.round(baseStat(L, i) * B.methodStatBias) : 0);
  const f = (st.player.injury || 0) > 0 ? B.injuryFactor : 1;   // Thương Thế
  return {
    maxHp: Math.round(baseStat(L, 0)) + add.hp + bias('hp', 0), maxSpirit: Math.round(baseStat(L, 1)) + add.spirit + bias('spirit', 1), atk: Math.round((Math.round(baseStat(L, 2)) + add.atk + bias('atk', 2)) * f),
    def: Math.round((Math.round(baseStat(L, 3)) + add.def + bias('def', 3)) * f), spd: Math.round((Math.round(baseStat(L, 4)) + add.spd + bias('spd', 4)) * f), crit: Math.min(B.critCap * 100, B.baseCrit + add.crit), critdmg: B.baseCritDmg + add.critdmg, luck: add.luck, cult: add.cult,
  };
}
export const outfitTier = (st: Sheet) => (st.eq.Robe ? st.eq.Robe.tier : 0);
export function auraElement(st: Sheet): string { return (st.eq.Weapon && st.eq.Weapon.el) || st.player.linh[0]; }
const effLuck = (st: GameState, bonus = 0) => clamp(pstats(st).luck + bonus, 0, B.luckCap);

// ---------- mini games: the browser reports what happened, the amount is worked out here (lib/minipay.ts)
export function miniPay(st: GameState, b: any, now: number): Res {
  const g = b?.game as MP.MiniGame, int = (v: unknown, hi: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= hi;
  let amt = 0;
  if (g === 'blocks' && int(b.score, 1_000_000)) amt = MP.blocksPay(b.score);
  else if (g === 'memory' && typeof b.level === 'string' && int(b.sec, 86400)) amt = MP.memoryPay(b.level, b.sec);
  else if (g === 'slide' && typeof b.level === 'string' && int(b.sec, 86400)) amt = MP.slidePay(b.level, b.sec);
  else if (g === 'link' && int(b.level, 1000) && int(b.sec, 86400)) amt = MP.linkPay(b.level, b.sec);
  else if (g === 'fish' && typeof b.sp === 'string' && int(b.cm, 100_000)) {
    const water = C.SPECIES.filter((s) => s.el.includes('Thủy')), sp = water.find((s) => s.id === b.sp);
    if (!sp || b.cm > Math.ceil(sp.cm * 1.3)) return fail('E_BAD_REQUEST');
    amt = MP.fishPay(b.cm, sp.cm, Math.min(...water.map((s) => s.cm)), Math.max(...water.map((s) => s.cm)), b.mut === true);
  } else return fail('E_BAD_REQUEST');
  const day = D.dayKey(now + 7 * 3600e3);   // the day turns at midnight in Vietnam; `now` and not the game clock, which moves a tick at a time
  if (st.mini?.day !== day) st.mini = { day, got: 0, last: st.mini?.last || {} };
  const m = st.mini, since = now - (m.last[g] ?? 0);
  if (amt <= 0 || since < MP.GAP_SEC[g] * 1000) return { ok: true, msg: '', data: { got: 0, today: m.got, cap: MP.DAY_CAP } };
  m.last[g] = now;
  const got = earn(st, Math.min(amt, MP.DAY_CAP - m.got), 'minigame');
  m.got += got;
  return { ok: true, msg: '', data: { got, today: m.got, cap: MP.DAY_CAP } };
}

// ---------- economy: every Spirit_Stone change goes through earn/spend and is written to the Economy_Ledger
export function earn(st: GameState, amt: number, reason: string, rep?: Report): number {
  amt = Math.floor(amt);
  if (amt <= 0) return 0;
  const add = Math.min(amt, B.stoneMax - st.stones);
  st.stones += add;
  if (add > 0) st.pend[reason] = (st.pend[reason] || 0) + add;
  if (rep) { rep.stones += add; rep.stonesBy[reason] = (rep.stonesBy[reason] || 0) + add; rep.lostStones += amt - add; }
  return add;
}
function spend(st: GameState, amt: number, reason: string) { st.stones -= amt; st.pend[reason] = (st.pend[reason] || 0) - amt; }
const dayOf = (t: number) => new Date(t).toISOString().slice(0, 10);
// One row per (source, reason) with a non-zero sum. Old rows fold into the check balance and the daily summaries (Requirement 24.15).
export function flushLedger(st: GameState, src: string, now: number) {
  for (const [reason, amt] of Object.entries(st.pend)) if (amt !== 0) st.ledger.push({ t: now, reason, amt, src });
  st.pend = {};
  const cutoff = now - B.ledgerRetentionDays * 86400000;
  while (st.ledger.length > 0 && (st.ledger[0].t < cutoff || st.ledger.length > B.ledgerMaxRows)) {
    const r = st.ledger.shift()!;
    st.ledgerBase += r.amt;
    const day = dayOf(r.t), d = st.ledgerDaily.find((x) => x.day === day && x.reason === r.reason);
    if (d) { d.amt += r.amt; d.n++; } else st.ledgerDaily.push({ day, reason: r.reason, amt: r.amt, n: 1 });
  }
}
export const ledgerSum = (st: GameState) => st.ledgerBase + st.ledger.reduce((a, r) => a + r.amt, 0);

// ---------- generation
export function tierProbs(luck: number): number[] {
  const R = rates();
  const w = B.rarityWeights.map((x, k) => x * Math.pow(1 + B.luckRarityGain * luck, k) * (k >= 2 ? R.boost : 1));
  const tot = w.reduce((a, b) => a + b, 0);
  return w.map((x) => x / tot);
}
function rollTier(st: GameState, luckBonus = 0): number {
  const R = rates(), luck = effLuck(st, luckBonus);
  const w = B.rarityWeights.map((x, k) => x * Math.pow(1 + B.luckRarityGain * luck, k) * (k >= 2 ? R.boost : 1));
  const tot = w.reduce((a, b) => a + b, 0);
  // the Thiên/Tiên drop event adds a little to each of the two (Thiên +0.5%, Tiên +0.25%); the news announces it as "+1%"
  const ev = dropEventAt(st.zone, st.clock), b4 = ev ? B.dropEventBonusThien : 0, b5 = ev ? B.dropEventBonusTien : 0;
  const P0 = pityP((w[4] + w[5]) / tot, st.pity.item, R.itemS, R.itemH), P = P0 + b4 + b5;
  if (next(st.streams, 'loot') < P) {
    st.pity.item = 0;
    const tien5 = B.rarityWeights[5] / (B.rarityWeights[4] + B.rarityWeights[5]);
    return next(st.streams, 'loot') < (P0 * tien5 + b5) / P ? 5 : 4;
  }
  st.pity.item++;
  return weighted(st.streams, 'loot', w.slice(0, 4));
}

// `exact`: the Item_Instance has exactly `level` (starting items are Level 1), otherwise Level varies by Item_Level_Spread around the source Level.
export function genItem(st: GameState, level: number, forceTier?: number, forceSlot?: string, luckBonus = 0, exact = false): Item {
  const g = st.streams;
  const tier = forceTier !== undefined ? forceTier : rollTier(st, luckBonus);
  const slot = forceSlot || pick(g, 'loot', C.SLOTS);
  const lvl = clamp(level + (exact ? 0 : int(g, 'gen', -B.itemLevelSpread, B.itemLevelSpread)), 1, B.playableLevelCap);
  const scale = (1 + 0.12 * (lvl - 1)) * TUNE.gear;
  let el = pick(g, 'gen', C.EO);
  const im = C.SLOT_IMPL[slot];
  const implV = Math.max(1, Math.round((im.r[0] + next(g, 'gen') * (im.r[1] - im.r[0])) * scale));
  const n = int(g, 'gen', B.affixCountByTier[tier][0], B.affixCountByTier[tier][1]);
  let pre = 0, suf = 0;
  const used = new Set<string>(), affixes: AffixRoll[] = [];
  for (let i = 0; i < n; i++) {
    const cand = C.AFFIX.filter((a) => !used.has(a.id) && !(a.kind === 'p' && pre >= B.maxPrefix) && !(a.kind === 's' && suf >= B.maxSuffix));
    if (!cand.length) break;
    const a = pick(g, 'gen', cand);
    used.add(a.id); if (a.kind === 'p') pre++; else suf++;
    const fl = B.rollFloorByTier[tier], u = fl + (1 - fl) * next(g, 'gen');
    affixes.push({ id: a.id, label: a.label, stat: a.stat, value: Math.max(1, Math.round((a.r[0] + u * (a.r[1] - a.r[0])) * scale)) });
  }
  // Weapons added by the daily job share the draw with the static list (one extra number, only while such weapons exist).
  const extra = slot === 'Weapon' ? D.weaponPool(tier, st.clock) : [];
  let base: string;
  if (extra.length) {
    const tw = extra.reduce((a, x) => a + x.w, 0), n = C.SLOT_BASE[slot].length;
    base = next(g, 'gen') < tw / (n + tw) ? extra[weighted(g, 'gen', extra.map((x) => x.w))].base : pick(g, 'gen', C.SLOT_BASE[slot]);
  } else base = pick(g, 'gen', C.SLOT_BASE[slot]);
  let name = base, tien: string | undefined;
  if (tier >= 4) name = `${pick(g, 'gen', C.PROPER1)} ${pick(g, 'gen', C.PROPER2)} ${base}`;
  else if (tier >= 1) {
    const sa = affixes.find((a) => C.AFFIX.find((d) => d.id === a.id)!.kind === 's');
    name = `${C.EL_PREFIX[el]} ${base}` + (tier >= 2 && sa ? ` · ${C.AFFIX.find((d) => d.id === sa.id)!.name}` : '');
  }
  if (tier === 5) {
    tien = pick(g, 'gen', C.TIEN_VAN);
    name += ` · ${tien.replace(' Tiên Văn', '')}`;
    affixes.push({ id: 'tien_atk', label: 'Tiên Văn · Công Kích', stat: 'atk', value: Math.round(8 * scale) }, { id: 'tien_hp', label: 'Tiên Văn · Sinh Lực', stat: 'hp', value: Math.round(60 * scale) });
  }
  let power = implV * C.PW[im.stat];
  for (const a of affixes) power += a.value * C.PW[a.stat];
  // Picture look: common items share one picture per kind; Địa has a few looks; Thiên takes the look of a Thiên picture that already exists (shared by all players);
  // only Tiên always gets its own.
  let rel: string | undefined;
  let art = tier >= 5 ? int(g, 'gen', 1000, 2 ** 30) : tier === 3 ? int(g, 'gen', 1, B.artVariantsDia) : undefined;
  if (tier === 3) {   // only the looks of this kind and element that already have a picture (no extra draw: the rolled number picks among them)
    let have = D.diaArtsFor(slot, base, el);
    if (!have.length && slot === 'Weapon' && art !== undefined) {   // a mẫu with no picture yet (a new one): a mẫu of the same môn that has one stands in, so the môn keeps its even chance and no Địa weapon is left without a picture
      const kin = C.basesOf(slot).filter((b) => b !== base && C.WEAPON_CLASS[b] === C.WEAPON_CLASS[base] && D.diaArtsFor(slot, b, el).length);
      if (kin.length) { const nb = kin[(art - 1) % kin.length]; name = name.split(base).join(nb); base = nb; have = D.diaArtsFor(slot, nb, el); }
    }
    if (have.length && art !== undefined) art = have[(art - 1) % have.length];
  }
  if (tier === 4) {   // one draw, only while such pictures exist: the name keeps its two proper words, the kind, element and picture are the existing one's, the numbers stay rolled above
    let pool = D.thienLooksFor(slot);
    if (slot === 'Weapon' && pool.length) {   // the môn that was rolled stays (every môn is equally likely): the same mẫu first, else the same môn, else any picture
      const cls = C.WEAPON_CLASS[base], same = pool.filter((l) => l.base === base), kin = pool.filter((l) => C.WEAPON_CLASS[l.base] === cls);
      pool = same.length ? same : kin.length ? kin : pool;
    }
    if (pool.length) { const l = pool[int(g, 'gen', 0, pool.length - 1)]; name = name.slice(0, name.length - base.length) + l.base; base = l.base; el = l.el; art = l.art; }
  }
  // A Tiên item may be a dissolved one found again: it takes that item's name and picture (already drawn), never its numbers.
  if (tier >= 5) {
    const today = D.dayKey(st.clock), pool = D.relicsFor(tier, slot);
    if (pool.length && (!st.relicDay || st.relicDay.day !== today || st.relicDay.n < D.RELIC_PER_DAY) && next(g, 'gen') < D.RELIC_P) {
      const r = pool[int(g, 'gen', 0, pool.length - 1)];
      base = r.base; name = r.name; el = r.el; tien = r.tien; art = r.art; rel = D.relicSig(r);
      (st.relicQ || (st.relicQ = [])).push({ op: 'take', sig: rel });   // the server claims it for this save; if somebody else got it first, the item gets a new look
      st.relicDay = { day: today, n: (st.relicDay && st.relicDay.day === today ? st.relicDay.n : 0) + 1 };
    }
  }
  return { id: ++st.uid, base, slot, name, tier, level: lvl, el, art, impl: { stat: im.stat, value: implV }, affixes, tien, power: Math.round(power), ...(rel ? { rel } : {}) };
}

export function sizeFactors(size: number) { return [1 + B.sizeHpCoef * (size - 1), 1, 1, 1, 1 - B.sizeSpeedCoef * (size - 1)]; }
export function genBeast(st: GameState, zone: C.Zone, ph: C.Phenomenon | null, L: number, rep?: Report): Beast {
  const tutor = tutorTame(st);
  const elite = next(st.streams, 'enc') < B.eliteChance && !tutor;
  const g = st.streams, R = rates();
  const ws = [...C.SPECIES.map((s) => (zone.species[s.id] || 0) * ((ph && ph.species && ph.species[s.id]) || 1)), ...D.dailyWeights(zone.id, st.clock)];
  const sp = D.allSpecies()[weighted(g, 'enc', ws)];
  const level = clamp(L + (tutor ? Math.min(0, int(g, 'gen', -1, 2)) - 1 : int(g, 'gen', -1, 2)), zone.lv[0], Math.min(zone.lv[1], B.playableLevelCap));   // the taming job: a little below the player
  const apt = [0, 0, 0, 0, 0].map(() => B.aptMin + next(g, 'gen') * (B.aptMax - B.aptMin));
  const pers = int(g, 'gen', 0, C.PERS.length - 1);
  const size = truncNormal(g, 'gen', B.sizeMean, B.sizeSigma, B.sizeMin, B.sizeMax);
  const pm = pityP(R.mutP, st.pity.mut, R.mutS, R.mutH);
  const mut = next(g, 'gen') < pm;
  st.pity.mut = mut ? 0 : st.pity.mut + 1;
  const sf = sizeFactors(size);
  const stats = [0, 1, 2, 3, 4].map((i) => Math.max(1, Math.round(baseStat(level, i) * (1 + TUNE.z * level) * sp.f[i] * apt[i] * (1 + C.PERS[pers].dev[i]) * sf[i] * (mut ? 1 + B.mutationStatBonus : 1) * (elite ? B.eliteStatMult : 1))));
  const pool = [...C.SKILLS[sp.el[0]], C.NEUTRAL_SKILL];
  const skills = shuffle(g, 'gen', pool).slice(0, int(g, 'gen', B.monsterSkillMin, B.monsterSkillMax));
  const cm = Math.round(sp.cm * size);
  const e = st.best[sp.id] || (st.best[sp.id] = { seen: 0, tamed: 0, maxCm: 0, minCm: 9999, mutSeen: 0, mutTamed: 0 });
  if (e.seen === 0 && rep) rep.newSpecies.push(sp.name);
  e.seen++; e.maxCm = Math.max(e.maxCm, cm); e.minCm = Math.min(e.minCm, cm); if (mut) e.mutSeen++;
  return { id: ++st.uid, sp: sp.id, name: sp.name, level, size, cm, cls: sizeClass(size), mut, elite: elite || undefined, pers, apt, skills, stats, power: stats[2] + stats[3] + stats[4] + Math.round(stats[0] / 8) };
}

// ---------- inventory (Requirement 21)
const aptTotal = (b: Beast) => b.apt.reduce((a, x) => a + x, 0) / b.apt.length;
export const dissolveValue = (it: Item) => B.dissolveValueByTier[it.tier] * it.level;
/** What a Linh Thú is worth to a buyer of Triển Lãm (not what the pen pays): its Level times a value for its size class (the class is its rarity, as for a piece of
 *  equipment, lib/expo.ts beastTier), times how strong it is against a plain creature of its Level (0.5 to 3 times). Never below what the pen pays. */
const BEAST_WORTH = [3, 6, 12, 40, 150, 600];
const plainPower = (level: number) => { const s = [0, 1, 2, 3, 4].map((j) => baseStat(level, j) * (1 + TUNE.z * level)); return Math.max(1, s[2] + s[3] + s[4] + s[0] / 8); };
export const beastWorth = (b: Beast): number => Math.max(releaseValue(b), Math.round(b.level * BEAST_WORTH[XP.beastTier(b.cls, b.mut)] * clamp(b.power / plainPower(b.level), 0.5, 3)));
/** What a Linh Thú is worth (the pen pays it, a buyer of Tìm thú pays 3 times it): its Level, aptitudes and size, times how strong it is against a plain creature of its
 *  Level (0.5 to 3 times). A Dị Biến is worth 5 times that and never less than releaseMutationMin. Ten times what it was before 2026-11-28 (too low). */
export const releaseValue = (b: Beast) => {
  const v = Math.floor(B.releaseBase * b.level * aptTotal(b) * B.releaseSizeFactors[b.cls] * clamp(b.power / plainPower(b.level), 0.5, 3) * (b.mut ? B.releaseMutationFactor : 1));
  return b.mut ? Math.max(B.releaseMutationMin, v) : v;
};
// A dissolved Thiên or Tiên item goes to the shared relic pool (the server stores it): only its look, not its numbers.
function shareRelic(st: GameState, it: Item) {
  if (it.tier >= 5 && it.art) { const q = st.relicQ || (st.relicQ = []); if (q.length < 50) q.push({ op: 'give', tier: it.tier, slot: it.slot, base: it.base, el: it.el, art: it.art, name: it.name, ...(it.tien ? { tien: it.tien } : {}) }); }
}
function dissolveItem(st: GameState, it: Item, rep?: Report, full = false) {
  shareRelic(st, it);
  earn(st, dissolveValue(it), 'dissolve', rep); if (rep) { rep.dissolved++; if (full) rep.dissolvedFull++; } }
function feed(st: GameState, e: Omit<FeedEntry, 'id' | 'tick'>) { st.feed.unshift({ id: ++st.uid, tick: st.tick, ...e }); if (st.feed.length > B.feedSize) st.feed.length = B.feedSize; for (let i = B.feedLogKeep; i < st.feed.length; i++) if (st.feed[i].log) delete st.feed[i].log; }

// An artifact that arrives from outside the journey (bought on the market) goes into the album too.
export function noteAlbum(st: GameState, it: Item) { X.noteItem(st, it); }

// Put an Item_Instance away: auto-dissolve, bag, stash, or the rule for when both are full (Requirement 21.2 to 21.5). `x` is never locked.
function shelve(st: GameState, x: Item, rep?: Report): 'bag' | 'stash' | 'dissolved' | 'auto' {
  const cur = st.eq[x.slot];
  if (!x.locked && st.set.dissolveMax >= 0 && x.tier <= st.set.dissolveMax && cur && !O.keepNew(st.orders, [...st.bag, ...st.stash], x)) { dissolveItem(st, x, rep); return 'auto'; }   // a piece a buyer is waiting for (and nothing held fits yet) is not dissolved
  if (st.bag.length < B.bagCapacity) { st.bag.push(x); return 'bag'; }
  if (st.stash.length < B.overflowCapacity) { st.stash.push(x); if (rep) rep.stashed++; return 'stash'; }
  // both full: dissolve the weakest of {x} plus the unlocked stash items (lowest tier, then lowest power, then earliest in the stash; x counts as the latest)
  let wi = -1;
  for (let i = 0; i < st.stash.length; i++) {
    const s = st.stash[i]; if (s.locked) continue;
    if (wi < 0) { wi = i; continue; }
    const w = st.stash[wi];
    if (s.tier < w.tier || (s.tier === w.tier && s.power < w.power)) wi = i;
  }
  if (wi >= 0 && (st.stash[wi].tier < x.tier || (st.stash[wi].tier === x.tier && st.stash[wi].power < x.power))) {
    const gone = st.stash.splice(wi, 1)[0]; dissolveItem(st, gone, rep, true); st.stash.push(x); if (rep) rep.stashed++; return 'stash';
  }
  dissolveItem(st, x, rep, true); return 'dissolved';
}
// A new Item_Instance is given to the player: auto-equip first, then the shelving rules.
export function giveItem(st: GameState, it: Item, rep?: Report, from = '') {
  X.noteItem(st, it);
  const L = levelOf(st.player), cur = st.eq[it.slot];
  const tot = st.tot || (st.tot = { items: [0, 0, 0, 0, 0, 0] }); tot.items[it.tier]++;
  // the same count per UTC day (the last 30 days), for the daily chart on the report page; the game itself never reads it
  const bd = tot.byDay || (tot.byDay = {}), dk = D.dayKey(st.clock); (bd[dk] || (bd[dk] = [0, 0, 0, 0, 0, 0]))[it.tier]++;
  const old = Object.keys(bd); if (old.length > 30) old.sort().slice(0, old.length - 30).forEach((k) => delete bd[k]);
  if (rep) {
    rep.items[it.tier]++;
    const pr = it.tier === 5 ? 100 : it.tier === 4 ? 80 : it.tier === 3 ? 60 : it.tier === 2 ? 45 : it.tier === 1 ? 30 : 0;   // every item above Phàm can show in the welcome-back window
    if (pr) rep.highlights.push({ prio: pr, kind: 'item', text: `Nhặt được pháp khí hạng ${C.RARITY[it.tier]}`, item: it });
  }
  if (st.set.autoEquip && it.level <= L && (!cur || (!cur.locked && cur.power < it.power))) {
    st.eq[it.slot] = it; if (rep) rep.equipped++;
    feed(st, { kind: 'equip', text: `${from}Tự động mặc ${it.name}`, item: it });
    if (cur) shelve(st, cur, rep);
    return;
  }
  const where = shelve(st, it, rep);
  feed(st, { kind: 'item', text: `${from}Nhặt được ${it.name} (${where === 'bag' ? 'vào túi' : where === 'stash' ? 'vào kho tạm, túi đã đầy' : where === 'auto' ? 'tự động phân giải theo cài đặt' : 'túi và kho đã đầy nên bị phân giải'})`, item: it });
}
const clampHp = (st: GameState) => { st.player.hp = Math.min(st.player.hp, pstats(st).maxHp); };
const findIn = (st: Pick<GameState, 'bag' | 'stash' | 'eq'>, id: number): { it: Item; where: 'bag' | 'stash' | 'eq'; i: number; slot?: string } | null => {
  let i = st.bag.findIndex((x) => x.id === id); if (i >= 0) return { it: st.bag[i], where: 'bag', i };
  i = st.stash.findIndex((x) => x.id === id); if (i >= 0) return { it: st.stash[i], where: 'stash', i };
  for (const [slot, x] of Object.entries(st.eq)) if (x && x.id === id) return { it: x, where: 'eq', i: -1, slot };
  return null;
};

// Wear an item from the bag or the stash. The item that was worn goes back to the exact place the new one leaves. The chosen item is locked so that auto-equip keeps it.
export function equipFromBag(st: GameState, id: number): Res {
  const f = findIn(st, id);
  if (!f || f.where === 'eq') return fail('E_NOT_FOUND');
  const it = f.it, L = levelOf(st.player);
  if (it.level > L) return fail('E_LEVEL_TOO_LOW', `${it.name} cần Lv${it.level}, ngươi mới Lv${L}.`);
  const list = f.where === 'bag' ? st.bag : st.stash;
  const cur = st.eq[it.slot];
  if (cur) { cur.locked = false; list[f.i] = cur; } else list.splice(f.i, 1);
  it.locked = true;
  st.eq[it.slot] = it;
  clampHp(st);
  return ok(`Đã mặc ${it.name} vào ô ${C.SLOT_VI[it.slot]}${cur ? `, ${cur.name} về ${f.where === 'bag' ? 'túi' : 'kho tạm'}` : ''}. Món này được khóa nên game không tự thay.`);
}
export function unequip(st: GameState, slot: string): Res {
  const it = st.eq[slot];
  if (!it) return fail('E_SLOT_EMPTY');
  if (st.bag.length >= B.bagCapacity) return fail('E_BAG_FULL');
  st.eq[slot] = null; it.locked = false; st.bag.push(it);
  clampHp(st);
  return ok(`Đã tháo ${it.name} về túi.`);
}
export function unstash(st: GameState, id: number): Res {
  const i = st.stash.findIndex((x) => x.id === id);
  if (i < 0) return fail('E_NOT_FOUND');
  if (st.bag.length >= B.bagCapacity) return fail('E_BAG_FULL');
  st.bag.push(st.stash.splice(i, 1)[0]);
  return ok('Đã chuyển vào Túi Càn Khôn.');
}
// Trưng Bày: one item or one beast of the player's own, shown in a frame on the character's page (what others see when they open the profile from the ranking).
// It is kept by number; if the item or beast is gone later the frame is simply empty.
export type ShowView = { kind: 'item'; item: Item } | { kind: 'beast'; beast: Beast } | null;
export function showcaseOf(st: GameState): ShowView {
  const s = st.player.showcase;
  if (!s) return null;
  if (s.kind === 'item') { const f = findIn(st, s.id); return f ? { kind: 'item', item: f.it } : null; }
  const b = ownedBeasts(st).find((x) => x.id === s.id);   // a framed creature away at work stays in its frame
  return b ? { kind: 'beast', beast: b } : null;
}
export function setShowcase(st: GameState, kind: unknown, id: unknown): Res {
  if (kind === 'none') { delete st.player.showcase; return ok('Đã gỡ vật trưng bày khỏi khung.'); }
  if (!Number.isInteger(id)) return fail('E_BAD_REQUEST');
  if (kind === 'item') {
    const f = findIn(st, id as number);
    if (!f) return fail('E_NOT_FOUND');
    f.it.locked = true;   // a framed item must not vanish into the auto-dissolve
    st.player.showcase = { kind: 'item', id: id as number };
    return ok(`Đã đặt ${f.it.name} vào khung trưng bày. Món này được khóa để không bị tự phân giải.`);
  }
  if (kind === 'beast') {
    const b = st.beasts.find((x) => x.id === id);
    if (!b) return fail('E_NOT_FOUND');
    st.player.showcase = { kind: 'beast', id: id as number };
    return ok(`Đã đặt ${b.name} vào khung trưng bày.`);
  }
  return fail('E_BAD_REQUEST');
}
export function toggleLock(st: GameState, id: number): Res {
  const f = findIn(st, id);
  if (!f) return fail('E_NOT_FOUND');
  f.it.locked = !f.it.locked;
  return ok(f.it.locked ? `Đã khóa ${f.it.name}: game không tự thay hay tự phân giải món này.` : `Đã mở khóa ${f.it.name}.`);
}
export function dissolveBagItem(st: GameState, id: number): Res {
  const f = findIn(st, id);
  if (!f) return fail('E_NOT_FOUND');
  if (f.where === 'eq') return fail('E_WORN');
  if (f.it.locked) return fail('E_LOCKED');
  (f.where === 'bag' ? st.bag : st.stash).splice(f.i, 1);
  shareRelic(st, f.it);
  const v = earn(st, dissolveValue(f.it), 'dissolve');
  return ok(`Đã phân giải ${f.it.name}, nhận ${v} Linh Thạch.`, { stones: v });
}

// ---------- shop, pills, release (Requirement 24)
const stackOf = (st: GameState, s: C.ShopItem): number => (s.kind === 'taming' ? st.inv.taming[s.idx] : s.kind === 'hp' ? st.inv.hp[s.idx] : s.kind === 'bt' ? st.inv.bt[s.idx] : st.inv.trib);
const addStack = (st: GameState, s: C.ShopItem, q: number) => { if (s.kind === 'taming') st.inv.taming[s.idx] += q; else if (s.kind === 'hp') st.inv.hp[s.idx] += q; else if (s.kind === 'bt') st.inv.bt[s.idx] += q; else st.inv.trib += q; };
const validQty = (q: any, max: number) => Number.isInteger(q) && q >= 1 && q <= max;
export function buy(st: GameState, id: string, q: number): Res {
  const s = C.SHOP_ITEM(id);
  if (!s) return fail('E_NOT_FOR_SALE');
  if (!validQty(q, B.maxPurchaseQty)) return fail('E_BAD_QTY');
  const total = s.price * q;
  if (total > st.stones) return fail('E_FUNDS');
  if (stackOf(st, s) + q > B.stackMax) return fail('E_STACK_MAX');
  spend(st, total, 'purchase'); addStack(st, s, q);
  return ok(`Đã mua ${q} ${s.name} với ${total} Linh Thạch.`);
}
export const sellPrice = (s: C.ShopItem) => Math.floor(B.sellBackRatio * s.price);
export function sell(st: GameState, id: string, q: number): Res {
  if (id.startsWith('mat:')) {
    const m = C.MATERIALS.find((x) => x.id === id.slice(4));
    if (!m) return fail('E_NOT_FOR_SALE');
    const have = st.inv.mat[m.id] || 0;
    if (!validQty(q, have)) return fail(have <= 0 ? 'E_NO_STOCK' : 'E_BAD_QTY');
    st.inv.mat[m.id] = have - q;
    const v = earn(st, m.price * q, 'sell_material');
    return ok(`Đã bán ${q} ${m.name}, nhận ${v} Linh Thạch.`, { stones: v });
  }
  const s = C.SHOP_ITEM(id);
  if (!s) return fail('E_NOT_FOR_SALE');
  const have = stackOf(st, s);
  if (!validQty(q, have)) return fail(have <= 0 ? 'E_NO_STOCK' : 'E_BAD_QTY');
  addStack(st, s, -q);
  const v = earn(st, sellPrice(s) * q, 'sell_back');
  return ok(`Đã bán lại ${q} ${s.name}, nhận ${v} Linh Thạch.`, { stones: v });
}
function applyHpPill(st: GameState, grade: number) {
  const S = pstats(st), p = st.player;
  p.hp = Math.min(S.maxHp, p.hp + Math.floor(B.pillRestore[grade] * S.maxHp));
  if (grade >= B.injuryCurePillGrade) p.injury = 0;
}
// Auto pills: as soon as health is missing (right after a fight) the pills are used so that the next fight starts full. The smallest pill that fills what
// is missing; if none does, the biggest one, again and again. A pill is not wasted on a scratch: it must make up at least `pillMinUse` of what it can restore.
// Auto-buy: the price is the shop price times B.autoBuy.markup (rounded up). Returns the grade bought, or -1 when nothing was bought.
const autoPrice = (s: C.ShopItem) => Math.ceil(s.price * B.autoBuy.markup);
function autoBuyPill(st: GameState, missing: number, amt: (i: number) => number, bought: { n: number; cost: number }): number {
  const L = levelOf(st.player);
  let g = -1;
  for (let i = 0; i <= B.autoBuy.pillMaxGrade; i++) if (L >= B.autoBuy.pillFromLevel[i]) g = i;
  if (g < 0) g = 0;
  while (g > 0 && (missing < B.pillMinUse * amt(g) || autoPrice(C.SHOP_ITEM(`hp${g}`)!) > st.stones)) g--;   // a smaller pill when that is all that is missing or all the player can pay
  const s = C.SHOP_ITEM(`hp${g}`)!, cost = autoPrice(s);
  if (cost > st.stones || missing < B.pillMinUse * amt(g) || st.inv.hp[g] + 1 > B.stackMax) return -1;
  spend(st, cost, 'auto_buy'); st.inv.hp[g]++; bought.n++; bought.cost += cost;
  return g;
}
// The same for a Khế Ước Phù of the grade the player chose to tame with: bought when it is missing and the player can pay.
function autoBuyTal(st: GameState, g: number, chips: string[]): boolean {
  if (!st.set.autoBuyTal || st.inv.taming[g] > 0) return false;
  const s = C.SHOP_ITEM(`taming${g}`);
  if (!s) return false;
  const cost = autoPrice(s);
  if (cost > st.stones) return false;
  spend(st, cost, 'auto_buy'); st.inv.taming[g]++;
  chips.push(`Hết Khế Ước Phù, tự mua hạng ${C.GRADES[g]} (-${cost} Linh Thạch)`);
  return true;
}
// The Khế Ước Phù an automatic taming uses: a Dị Biến takes the best grade, any other creature the chosen grade or a lower one.
// The grade the player owns is used first (the highest allowed one); with none left, one is bought (the chosen grade, or a lower one the player can pay). -1: nothing to use.
function autoTalisman(st: GameState, m: Beast, chips: string[]): number {
  const top = m.mut ? st.inv.taming.length - 1 : st.set.tame.grade;
  for (let i = top; i >= 0; i--) if (st.inv.taming[i] > 0) return i;
  for (let i = top; i >= 0; i--) if (autoBuyTal(st, i, chips)) return i;
  return -1;
}
export function autoHeal(st: GameState, rep?: Report) {
  const S = pstats(st), p = st.player, used: number[] = [0, 0, 0], bought = { n: 0, cost: 0 };
  if (st.set.mode !== 'adventure') return;   // Bế Quan heals 4% a tick and fights nothing: a pill there was thrown away (2026-11-26)
  for (let n = 0; n < 12 && p.hp < S.maxHp; n++) {
    const missing = S.maxHp - p.hp, amt = (i: number) => Math.floor(B.pillRestore[i] * S.maxHp);
    let g = -1;
    for (let i = 0; i < 3; i++) if (st.inv.hp[i] > 0 && amt(i) >= missing) { g = i; break; }
    if (g < 0) for (let i = 2; i >= 0; i--) if (st.inv.hp[i] > 0) { g = i; break; }
    // Smart (2026-11-26): a big pill that would be mostly wasted on a small wound is kept for a big one; the wound gets a cheap grade 1 pill (bought if
    // none is left). Before, it was left unhealed, and with only grade 2 pills found in the bag the character went into the next fights half hurt.
    if (g > 0 && missing < B.pillMinUse * amt(g)) g = -1;
    if (g < 0 && st.set.autoBuyPill) g = autoBuyPill(st, missing, amt, bought);   // nothing fitting is left: buy the cheapest pill for the health it gives
    if (g < 0 || missing < B.pillMinUse * amt(g)) break;
    st.inv.hp[g]--; applyHpPill(st, g); used[g]++; if (rep) rep.used.hp++;
  }
  const parts = used.map((n, i) => (n ? `hạng ${i + 1} ×${n}` : '')).filter(Boolean);
  if (parts.length && bought.n) feed(st, { kind: 'system', text: `Tự dùng Hồi Khí Đan ${parts.join(', ')} cho đầy sinh lực. Hết đan nên tự mua ${bought.n} viên, tốn ${bought.cost} Linh Thạch (giá ×${B.autoBuy.markup}).` });
}
// ---------- Luyện Đan: herbs and minerals become Hồi Khí Đan, free of charge (the Alchemy window)
export function craft(st: GameState, id: any, qty: any): Res {
  const r = C.RECIPES.find((x) => x.id === id);
  if (!r) return fail('E_NOT_FOUND');
  if (!Number.isInteger(qty) || qty < 1 || qty > B.maxPurchaseQty) return fail('E_BAD_QTY');
  for (const [m, n] of Object.entries(r.need)) if ((st.inv.mat[m] || 0) < n * qty) return fail('E_NO_STOCK', `Không đủ ${C.MAT(m).name} để luyện ${qty} viên.`);
  if (st.inv.hp[r.grade] + qty > B.stackMax) return fail('E_STACK_MAX');
  for (const [m, n] of Object.entries(r.need)) { st.inv.mat[m] -= n * qty; if (st.inv.mat[m] <= 0) delete st.inv.mat[m]; }
  st.inv.hp[r.grade] += qty;
  return ok(`Đã luyện ${qty} Hồi Khí Đan hạng ${r.grade + 1}.`);
}
export function useHpPill(st: GameState, grade: number): Res {
  if (!Number.isInteger(grade) || grade < 0 || grade > 2) return fail('E_BAD_REQUEST');
  if (st.inv.hp[grade] <= 0) return fail('E_NO_STOCK');
  if (st.player.hp >= pstats(st).maxHp) return fail('E_HP_FULL');
  st.inv.hp[grade]--; applyHpPill(st, grade);
  return ok(`Đã dùng Hồi Khí Đan hạng ${grade + 1}.`);
}
export function releaseBeast(st: GameState, id: number): Res {
  const i = st.beasts.findIndex((b) => b.id === id);
  if (i < 0) return fail('E_NOT_FOUND');
  if (st.beasts[i].mut) return fail('E_MUTANT');   // a Dị Biến is never sold or let go: it is too rare and other features use it
  if (WK.bookedIds(st.work).has(id)) return fail('E_BEAST_BUSY');   // it is out at work
  const b = st.beasts.splice(i, 1)[0];
  if (st.player.showcase && st.player.showcase.kind === 'beast' && st.player.showcase.id === id) delete st.player.showcase;
  const v = earn(st, releaseValue(b), 'release');
  return ok(`Đã thả ${b.name}, nhận ${v} Linh Thạch.`, { stones: v });
}

// ---------- bulk actions the player starts by hand
// Dissolve every item that is not locked and not worn, up to a rarity (the player picks it; nothing happens on its own).
// "Dọn túi": dissolves what is not locked up to a rarity, but always keeps an upgrade (the green arrow: stronger than what is worn in that slot, or the slot is empty), so the player decides about those by hand.
export function dissolveMany(st: GameState, maxTier: number): Res {
  if (!Number.isInteger(maxTier) || maxTier < 0 || maxTier > 5) return fail('E_BAD_REQUEST');
  let n = 0, gain = 0, kept = 0;
  for (const list of [st.bag, st.stash]) {
    for (let i = list.length - 1; i >= 0; i--) {
      const it = list[i];
      if (it.locked || it.tier > maxTier) continue;
      const cur = st.eq[it.slot];
      if (!cur || it.power > cur.power) { kept++; continue; }
      list.splice(i, 1); shareRelic(st, it); gain += earn(st, dissolveValue(it), 'dissolve'); n++;
    }
  }
  const keepNote = (kept > 0 ? ` Giữ lại ${kept} món mạnh hơn đồ đang mặc (mũi tên xanh) để ngươi tự quyết.` : '');
  return n === 0 ? fail('E_NOT_FOUND', `Không có món nào phù hợp để phân giải.${keepNote}`) : ok(`Đã phân giải ${n} món, nhận ${gain} Linh Thạch.${keepNote}`, { n, stones: gain, kept });
}
// Sell every Linh Thú that is not in the Party and not a Dị Biến.
export function releaseMany(st: GameState): Res {
  const keep = new Set(bestParty(st).map((b) => b.id));
  if (st.player.showcase && st.player.showcase.kind === 'beast') keep.add(st.player.showcase.id);   // the framed beast stays
  if (XP.isExpo(st.expo)) for (const s of st.expo.stands) if (s && s.kind === 'beast') keep.add(s.id);   // so do the ones on a stand of Triển Lãm
  for (const id of WK.bookedIds(st.work)) keep.add(id);   // and the ones out at work (Thú đi làm)
  let n = 0, gain = 0;
  st.beasts = st.beasts.filter((b) => { if (keep.has(b.id) || b.mut) return true; gain += earn(st, releaseValue(b), 'release'); n++; return false; });
  const mutKept = st.beasts.filter((b) => b.mut).length, keepNote = (mutKept ? ` Giữ lại ${mutKept} Dị Biến.` : '');
  return n === 0 ? fail('E_NOT_FOUND', `Không có Linh Thú nào phù hợp để bán.${keepNote}`) : ok(`Đã bán ${n} Linh Thú, nhận ${gain} Linh Thạch.${keepNote}`, { n, stones: gain });
}

// ---------- answering the question the journey waits for
export function decide(st: GameState, b: { id: number; choice: string; grade?: number; pill?: boolean; trib?: boolean }): Res {
  const queued = st.tames?.find((x) => x.id === b.id);
  const d = st.decision && st.decision.id === b.id ? st.decision : queued;
  if (!d) return fail('E_NO_DECISION');
  const close = () => { if (queued) { st.tames = st.tames!.filter((x) => x !== queued); } else st.decision = null; };
  if (d.kind === 'tame') {
    const m = d.beast, sp = SP(m.sp);
    if (b.choice === 'skip' && d.tutor) return fail('E_TUTOR');
    if (b.choice === 'skip') { close(); return ok(`Đã bỏ qua ${m.name}.`); }
    if (b.choice !== 'tame' || !Number.isInteger(b.grade) || b.grade! < 0 || b.grade! > 3) return fail('E_BAD_REQUEST');
    if (st.beasts.length >= B.penCapacity) return fail('E_PEN_FULL');
    if (st.inv.taming[b.grade!] <= 0) return fail('E_NO_STOCK');
    const chips: string[] = [];
    const pct = tamePct(st, m, sp, b.grade!);
    const won = rollTame(st, m, sp, b.grade!, chips, undefined, d.log);
    close();
    feedTame(st, tameNote(m, b.grade!, won, pct));
    return ok(chips[0], { won });
  }
  if (d.kind === 'npc') {
    const zone = C.ZONE(st.zone);
    if (b.choice === 'avoid') { st.decision = null; feed(st, { kind: 'system', text: `Tránh được ${d.npc.name}.` }); return ok('Đã tránh đi.'); }
    if (b.choice !== 'fight') return fail('E_BAD_REQUEST');
    st.decision = null;
    fightNpc(st, zone, phenomenonAt(zone.id, st.clock), d.npc);
    return ok('Giao chiến xong.');
  }
  if (b.choice === 'later') { st.decision = null; st.breakSnooze = st.tick + B.breakSnoozeTicks; return ok('Để sau.'); }
  if (b.choice === 'break') return attemptBreakthrough(st, { pill: b.pill === true, trib: b.trib === true, src: 'player' });
  return fail('E_BAD_REQUEST');
}

// ---------- settings, mode, zone
export function setMode(st: GameState, mode: string): Res {
  if (mode !== 'adventure' && mode !== 'retreat') return fail('E_BAD_REQUEST');
  st.set.mode = mode;
  if (mode === 'retreat') st.recovery = false;
  return ok(mode === 'retreat' ? 'Đã chuyển sang Bế Quan.' : 'Đã chuyển sang Lịch Luyện.');
}
export function setZone(st: GameState, id: string): Res {
  const z = C.ZONES.find((x) => x.id === id);
  if (!z) return fail('E_BAD_ZONE');
  if (z.minLevel > levelOf(st.player)) return fail('E_ZONE_LOCKED', `Cần Lv${z.minLevel} để vào ${z.name}.`);
  st.zone = z.id;
  return ok(`Đã tới ${z.name}.`);
}
const isBool = (x: any) => typeof x === 'boolean';
export function setSettings(st: GameState, patch: any): Res {
  if (!patch || typeof patch !== 'object') return fail('E_BAD_REQUEST');
  const cur = st.set, next_: Settings = { ...cur, tame: { ...cur.tame } };
  for (const k of ['autoTame', 'autoEquip', 'autoBreak', 'autoPill', 'autoFight', 'autoLearn', 'autoBuyPill', 'autoBuyTal'] as const) if (k in patch) { if (!isBool(patch[k])) return fail('E_BAD_SETTING'); next_[k] = patch[k]; }
  for (const k of ['retreatPct', 'resumePct'] as const) if (k in patch) { if (!Number.isInteger(patch[k])) return fail('E_BAD_THRESHOLDS'); next_[k] = patch[k]; }
  if (!(next_.retreatPct >= B.minRetreatPct && next_.retreatPct < next_.resumePct && next_.resumePct <= 100)) return fail('E_BAD_THRESHOLDS');
  if ('dissolveMax' in patch) { if (!Number.isInteger(patch.dissolveMax) || patch.dissolveMax < -1 || patch.dissolveMax > 5) return fail('E_BAD_SETTING'); next_.dissolveMax = patch.dissolveMax; }
  if (patch.tame !== undefined) {
    const t = patch.tame;
    if (!t || typeof t !== 'object') return fail('E_BAD_SETTING');
    if ('mode' in t) { if (!TAME_MODES.includes(t.mode)) return fail('E_BAD_SETTING'); next_.tame.mode = t.mode; }
    for (const k of ['mut', 'strong', 'pick'] as const) if (k in t) { if (!isBool(t[k])) return fail('E_BAD_SETTING'); next_.tame[k] = t[k]; }
    if ('species' in t) { if (!Array.isArray(t.species) || t.species.some((s: any) => !D.allSpecies().some((x) => x.id === s))) return fail('E_BAD_SETTING'); next_.tame.species = [...new Set<string>(t.species)]; }
    if ('grade' in t) { if (!Number.isInteger(t.grade) || t.grade < 0 || t.grade > 3) return fail('E_BAD_SETTING'); next_.tame.grade = t.grade; }
  }
  st.set = next_;
  return ok('Đã lưu cài đặt.');
}

// ---------- cultivation (Requirement 22, 23)
export function breakthroughP(st: GameState, pill = false) {
  const target = st.player.realm + 2; // Realm number of the target
  return clamp((B.breakBase[target] ?? 0) + B.breakPurityBonus * st.player.purity + (pill ? B.breakPillBonus : 0), B.breakMin, B.breakMax);
}
function advance(st: GameState, rep?: Report) {
  const p = st.player;
  for (;;) {
    const L = levelOf(p), th = cultThreshold(L);
    if (L >= B.playableLevelCap || p.sub >= 3) { p.cp = Math.min(p.cp, th); return; }
    if (p.cp < th) return;
    p.cp -= th; p.sub++;
    if (rep) { rep.levels++; rep.highlights.push({ prio: 10, kind: 'level', text: `Tu vi tăng: ${C.REALMS[p.realm]} ${C.SUBS[p.sub]}` }); }
    feed(st, { kind: 'level', text: `Tu vi tăng: ${C.REALMS[p.realm]} ${C.SUBS[p.sub]}` });
  }
}
export function atBottleneck(st: Pick<GameState, 'player'>) { const p = st.player, L = levelOf(p); return p.sub === 3 && L < B.playableLevelCap && p.cp >= cultThreshold(L); }
export const targetIsTribulation = (st: GameState) => B.tribulationRealms.includes(st.player.realm + 2);
// Purity is paid for: 0 at purity 0.5 (the lowest), 1 at purity 1.0. A purer Linh Căn keeps its demon longer and meets a harder Thiên Kiếp.
export const purityLoad = (purity: number) => Math.min(1, Math.max(0, (purity - 0.5) / 0.5));
export const heartDemonTicks = (purity: number) => Math.round(B.heartDemonDuration * (1 + B.purityDemonExtra * purityLoad(purity)));
export const tribulationPurityMult = (purity: number) => 1 + B.purityTribExtra * purityLoad(purity);
export const tribulationWaves = (st: GameState) => (targetIsTribulation(st) ? B.tribulationWaves[st.player.realm + 2] : 0);
const tribEnemyStats = (st: GameState) => { const tl = (st.player.realm + 1) * 4 + 1; return [0, 1, 2, 3, 4].map((i) => Math.max(1, Math.round(baseStat(tl, i) * B.tribulationWaveStrength))); };

export function previewBreakthrough(st: GameState): Res {
  const L = levelOf(st.player);
  if (L >= B.playableLevelCap) return fail('E_AT_CAP');
  return ok('', { target: st.player.realm + 1, pNoPill: breakthroughP(st, false), pPill: breakthroughP(st, true), tribulation: targetIsTribulation(st), tribMult: tribulationPurityMult(st.player.purity), waves: tribulationWaves(st), enemy: tribEnemyStats(st), pills: st.inv.bt[st.player.realm], trib: st.inv.trib });
}

// One Breakthrough_Attempt. `src` is who asked (the player or Auto_Breakthrough). Draws one value from the `cult` stream, then Tribulation waves from `combat`.
export function attemptBreakthrough(st: GameState, opt: { pill?: boolean; trib?: boolean; src?: 'player' | 'auto' } = {}, rep?: Report): Res {
  const p = st.player, L = levelOf(p), src = opt.src || 'player';
  if (L >= B.playableLevelCap) return fail('E_AT_CAP');
  if (!atBottleneck(st)) return fail('E_NOT_BOTTLENECK');
  if (opt.pill && st.inv.bt[p.realm] <= 0) return fail('E_NO_PILL');
  if (opt.trib && st.inv.trib <= 0) return fail('E_NO_TRIB');
  if (st.decision && st.decision.kind === 'break') st.decision = null;
  const target = p.realm + 1, usePill = !!opt.pill, prob = breakthroughP(st, usePill);
  const prevMode = st.set.mode, wasRecovery = st.recovery;
  if (usePill) { st.inv.bt[p.realm]--; if (rep) rep.used.bt++; }
  const audit: any = { type: 'breakthrough', src, tick: st.tick, target: C.REALMS[target], prob, pill: usePill, trib: 0, waves: 0, passed: 0 };
  let success = next(st.streams, 'cult') < prob, text = '';
  audit.roll = success;
  if (success && targetIsTribulation(st)) {
    const waves = tribulationWaves(st), S = pstats(st), stats = tribEnemyStats(st);
    let reduce = tribulationPurityMult(p.purity);
    if (opt.trib) { st.inv.trib--; reduce *= 1 - B.tribulationReduction; audit.trib = 1; if (rep) rep.used.trib++; }
    audit.waves = waves;
    for (let w = 1; w <= waves && success; w++) {
      const foe = { name: 'Thiên Lôi', stats, el: ['Lôi'] };
      const r = fightCore(st, S, foe, [], reduce);
      if (r.outcome === 'lose') { success = false; text = `Thiên Kiếp đợt ${w}/${waves} quá mạnh, đạo thể tan vỡ.`; p.hp = 1; p.injury = B.injuryTicks; if (prevMode === 'adventure' && !wasRecovery) st.recovery = true; }
      else audit.passed++;
    }
    if (success) text = `Vượt qua ${waves} đợt Thiên Kiếp!`;
  }
  audit.ok = success;
  if (success) {
    p.realm = target; p.sub = 0; p.cp = 0; p.hp = pstats(st).maxHp;
    text = text || 'Đột phá thành công!';
    feed(st, { kind: 'break', text: `Đột phá thành công: ${C.REALMS[p.realm]} ${C.SUBS[0]}. ${text}` });
    if (rep) { rep.bt.ok++; rep.levels++; rep.highlights.push({ prio: 70, kind: 'break', text: `Đột phá lên ${C.REALMS[p.realm]}. ${text}` }); }
  } else {
    const lost = Math.floor(p.cp * B.breakFailureLoss);
    const dTicks = heartDemonTicks(p.purity);
    p.cp -= lost; p.heartDemon = dTicks; audit.lostCp = lost;
    text = text || 'Đột phá thất bại, tâm ma quấy nhiễu.';
    feed(st, { kind: 'break', text: `Đột phá thất bại. ${text} (mất ${lost} Tu Vi, Tâm Ma ${Math.round(dTicks * B.tickSec / 60)} phút)` });
    if (rep) { rep.bt.fail++; rep.bt.lostCp += lost; rep.highlights.push({ prio: 50, kind: 'break', text: `Đột phá thất bại. ${text}` }); }
  }
  st.auditQ.push(audit);
  return { ok: true, msg: text, data: { success } };  // the attempt took place; `data.success` tells how it ended
}

// ---------- môn pháp: techniques, Bí Công and slots (lib/arts.ts)
// A new character knows the Hoàng technique of the môn of its starting weapon and has it slotted; an old save gets the same (service.ts upgrade).
export function initArts(st: Pick<GameState, 'eq' | 'arts'>) {
  if (!st.arts.methods || !st.arts.methods.length) { st.arts.methods = [A.STARTER_METHOD]; st.arts.method = A.STARTER_METHOD; }
  const cls = classOf(st);
  if (!cls || st.arts.learned.length) return;
  const t = A.attackTechs(cls)[0];
  st.arts.learned.push(t.name); st.arts.loadout[cls] = [t.name];
}
// Learn the technique of a Bí Công. A technique already known turns into Linh Thạch. Returns false when the player is too low a Level (the book stays).
function learnTech(st: GameState, name: string, rep?: Report): { known: boolean; stones?: number } | null {
  const t = A.TECHS[name];
  if (levelOf(st.player) < t.minLevel) return null;
  if (st.arts.learned.includes(name)) return { known: true, stones: earn(st, B.dupBookStones[t.tier], 'drop', rep) };
  st.arts.learned.push(name);
  const slots = st.arts.loadout[t.cls] || (st.arts.loadout[t.cls] = []);
  if (slots.length < A.slotsAt(st.player.realm)) slots.push(name);   // a free slot takes it at once
  return { known: false };
}
// A Bí Công dropped after a win. With Auto Learn it is learned at once; otherwise (or when the Level is too low) it waits in the bag.
function rollBook(st: GameState, src: { el?: string; cls?: string; boost: number }, level: number, rep: Report | undefined, chips: string[]) {
  const g = st.streams;
  if (next(g, 'loot') >= B.bookDropP * src.boost) return;
  const cls = src.cls || pick(g, 'loot', A.CLASSES_BY_EL[src.el || 'Kim']);
  const pool = A.techsOf(cls).filter((t) => t.minLevel <= level + 2);
  const t = pool[weighted(g, 'loot', pool.map((x) => B.bookTierWeights[x.tier]))];   // the higher the tier, the rarer
  let line = `Nhặt được Bí Công «${t.name}» (${A.ART(t.cls).name})`;
  const keep = st.arts.learned.includes(t.name) && t.tier >= B.keepDupBookTier;   // a rare duplicate is kept, to trade at Chợ Đêm
  const learned = st.set.autoLearn && !keep ? learnTech(st, t.name, rep) : null;
  if (learned) line += learned.known ? `, đã biết chiêu này nên đổi lấy ${learned.stones} Linh Thạch` : ', đã học ngay';
  else { st.inv.books[t.name] = (st.inv.books[t.name] || 0) + 1; line += keep ? ', đã biết chiêu này nên giữ lại trong túi để đem đi trao đổi' : ', cất vào túi'; }
  chips.push(`Bí Công: ${t.name}`);
  feed(st, { kind: 'book', text: line, chips: [] });
  if (rep) rep.highlights.push({ prio: 55 + t.tier * 10, kind: 'book', text: line, book: { name: t.name } });
}
// The player reads a Bí Công from the bag.
export function learnBook(st: GameState, name: string): Res {
  if (typeof name !== 'string' || !(A.isTech(name) || A.isMethod(name))) return fail('E_BAD_SKILL');
  if (!(st.inv.books[name] > 0)) return fail('E_NO_BOOK');
  if (A.isMethod(name)) {
    const x = A.methodOf(name);
    if (levelOf(st.player) < x.minLevel) return fail('E_LEVEL_TOO_LOW', `${x.name} cần Lv${x.minLevel}, ngươi mới Lv${levelOf(st.player)}.`);
    const r = learnMethod(st, name)!;
    st.inv.books[name]--; if (st.inv.books[name] <= 0) delete st.inv.books[name];
    return ok(r.known ? `Đã biết «${name}» từ trước, đổi cuốn kinh lấy ${r.stones} Linh Thạch.` : `Đã học Công Pháp «${name}». Vào tab Thần Thông để đổi sang dùng.`);
  }
  const t = A.TECHS[name];
  if (levelOf(st.player) < t.minLevel) return fail('E_LEVEL_TOO_LOW', `${t.name} cần Lv${t.minLevel}, ngươi mới Lv${levelOf(st.player)}.`);
  const r = learnTech(st, name)!;
  st.inv.books[name]--; if (st.inv.books[name] <= 0) delete st.inv.books[name];
  return ok(r.known ? `Đã biết «${name}» từ trước, đổi Bí Công lấy ${r.stones} Linh Thạch.` : `Đã học «${name}» (${A.ART(t.cls).name}).`);
}
// ---------- Công Pháp (Requirement 18.5 to 18.15): learned from a scroll, one is in use at a time; a change takes effect from the next tick.
function learnMethod(st: GameState, name: string, rep?: Report): { known: boolean; stones?: number } | null {
  const x = A.methodOf(name);
  if (levelOf(st.player) < x.minLevel) return null;
  if (st.arts.methods.includes(name)) return { known: true, stones: earn(st, B.dupBookStones[x.tier], 'drop', rep) };
  st.arts.methods.push(name);
  return { known: false };
}
function rollMethod(st: GameState, level: number, rep: Report | undefined, chips: string[]) {
  const g = st.streams;
  if (next(g, 'loot') >= B.methodDropP) return;
  const pool = A.METHODS.filter((x) => x.minLevel <= level + 2);
  const x = pool[weighted(g, 'loot', pool.map((y) => B.bookTierWeights[y.tier]))];
  let line = `Nhặt được cuốn kinh Công Pháp «${x.name}» (${A.METHOD_TIER[x.tier]})`;
  const keep = st.arts.methods.includes(x.name) && x.tier >= B.keepDupBookTier;
  const learned = st.set.autoLearn && !keep ? learnMethod(st, x.name, rep) : null;
  if (learned) line += learned.known ? `, đã biết nên đổi lấy ${learned.stones} Linh Thạch` : ', đã học ngay';
  else { st.inv.books[x.name] = (st.inv.books[x.name] || 0) + 1; line += keep ? ', đã biết nên giữ lại trong túi để đem đi trao đổi' : ', cất vào túi'; }
  chips.push(`Công Pháp: ${x.name}`);
  feed(st, { kind: 'book', text: line, chips: [] });
  if (rep) rep.highlights.push({ prio: 60 + x.tier * 10, kind: 'book', text: line, book: { name: x.name, method: true } });
}
export function setMethod(st: GameState, name: any): Res {
  if (typeof name !== 'string' || !st.arts.methods.includes(name)) return fail('E_BAD_SKILL');
  st.arts.method = name;
  return ok(`Đã đổi sang Công Pháp «${name}».`);
}
// Choose the techniques of one môn (Requirement 18.10 and 18.11): only known techniques of that môn, no repeats, no more than the slots of the Realm. Nothing changes on an error.
export function setLoadout(st: GameState, cls: string, names: any): Res {
  if (typeof cls !== 'string' || !A.ARTS.some((a) => a.id === cls) || !Array.isArray(names)) return fail('E_BAD_REQUEST');
  if (new Set(names).size !== names.length) return fail('E_BAD_SKILL');
  for (const n of names) if (typeof n !== 'string' || !A.isTech(n) || A.TECHS[n].cls !== cls || !st.arts.learned.includes(n)) return fail('E_BAD_SKILL');
  if (names.length > A.slotsAt(st.player.realm)) return fail('E_SKILL_SLOTS');
  st.arts.loadout[cls] = names;
  return ok('Đã lưu bộ chiêu.');
}

// ---------- combat (Requirement 8). `foe` has stats [maxHp, maxSpirit, atk, def, spd] and a list of Elements.
interface Foe { name: string; stats: number[]; el: string[]; skills?: string[]; level?: number }
// One combat log line. Lines that start with '~' are a JSON record the client draws as a card (components/Battle.tsx); anything else is plain text from older saves.
// t:'open' opens the fight; otherwise r = round, w = who (p you, b your Linh Thú, m the foe), n = name, k = skill, e = element of the attack,
// to = who was hit, d = damage, c = critical, x = element multiplier, s = same-element bonus, h/hm = the target's HP left and its maximum.
const rec = (o: Record<string, unknown>) => '~' + JSON.stringify(o);
// One fighter's skills, Spirit and cooldowns for the length of a fight (Requirement 18). Spirit starts full and comes back a little every round.
// `fx` holds the status effects that sit on this fighter (a guard it cast, a weakening the foe cast on it) and `skip` the actions it still loses to a stun.
interface Eff { amt: number; until: number; team?: boolean }
interface Side { fx: Partial<Record<'guard' | 'atkUp' | 'critUp' | 'atkDown' | 'defDown', Eff>>; skip: number }
interface Caster { defs: C.SkillDef[]; els: string[]; lv: number; sp: number; max: number; last: Map<string, number>; side: Side }
const caster = (names: string[], els: string[], lv: number, max: number): Caster => ({ defs: [...new Set([...names, C.NEUTRAL_SKILL])].map(A.skillOf), els, lv, sp: max, max, last: new Map(), side: { fx: {}, skip: 0 } });
const live = (e: Eff | undefined, r: number) => (e && r <= e.until ? e : undefined);
// What the picker needs to know about the fight: its own health, and the foe's state.
interface Ctx { hp: number; max: number; foe: Side; foeHp: number }
// The best skill that can be used now (level reached, cooldown over, enough Spirit); the free neutral skill is always there as the fallback.
// An attack scores its power times the element multiplier, so a skill that is weak against this foe loses to a plainer one.
// A support skill scores a fixed value, and only when it is useful: heal when hurt, a buff or a guard when it is not already on, a weakening or a stun on a foe that is not yet affected.
function pickSkill(c: Caster, r: number, foeEls: string[], x: Ctx) {
  let best = A.skillOf(C.NEUTRAL_SKILL), bs = -1;
  const hurt = x.hp / Math.max(1, x.max), endgame = x.foeHp < 0.2;
  for (const d of c.defs) {
    if (d.minLevel > c.lv || c.sp < d.spirit || r <= (c.last.get(d.name) ?? -99) + d.cd) continue;
    let sc: number;
    if (d.fx) {
      const k = d.fx.kind;
      if (k === 'heal') { if (hurt >= 0.5) continue; sc = 1.2 + (0.5 - hurt) * 3; }
      else if (endgame) continue;
      else if (k === 'guard') { if (live(c.side.fx.guard, r) || x.foe.skip > 0) continue; sc = 1.3; }
      else if (k === 'atkUp') { if (live(c.side.fx.atkUp, r)) continue; sc = 1.4; }
      else if (k === 'critUp') { if (live(c.side.fx.critUp, r)) continue; sc = 1.25; }
      else if (k === 'atkDown') { if (live(x.foe.fx.atkDown, r)) continue; sc = 1.2; }
      else if (k === 'defDown') { if (live(x.foe.fx.defDown, r)) continue; sc = 1.3; }
      else { if (x.foe.skip > 0) continue; sc = 1.6; }
    } else sc = d.coef * (d.hits || 1) * (d.el && !c.els.includes(d.el) ? B.offElementPenalty : 1) * (d.el ? elemMult(d.el, foeEls) : B.neutralMult);
    if (sc > bs) { bs = sc; best = d; }
  }
  c.sp -= best.spirit; c.last.set(best.name, r);
  return { def: best, off: best.el && !c.els.includes(best.el) ? B.offElementPenalty : 1 };
}
// The môn of the weapon in hand, and the skills it gives: the môn's free basic attack plus the techniques the player slotted (and knows).
export const classOf = (st: Pick<GameState, 'eq'>) => A.weaponClass(st.eq.Weapon && st.eq.Weapon.base);
export function playerSkills(st: Pick<GameState, 'eq' | 'arts'>): string[] {
  const cls = classOf(st);
  if (!cls) return [C.NEUTRAL_SKILL];
  return [A.ART(cls).basic, ...(st.arts.loadout[cls] || []).filter((n) => st.arts.learned.includes(n))];
}
// The arena of a fight: one of the two of the zone, picked from the tick so the server and the browser agree without storing anything.
export const arenaFor = (zoneId: string, tick: number): C.Arena | null => { const l = C.ARENAS.filter((a) => a.zone === zoneId); return l.length ? l[Math.floor(hash01(`arena|${zoneId}|${tick}`) * l.length)] : null; };
// `pet`: the Linh Sủng that follows, in a journey fight only: after every round that leaves both standing it heals its master (Hộ Chủ). No random draw.
function fightCore(st: GameState, S: ReturnType<typeof pstats>, m: Foe, party: Beast[], reduce = 1, arena: C.Arena | null = null, pet: PetInFight | null = null, rule: TD.TowerRule | null = null) {
  let blockLeft = !!pet?.block;   // Huyền Quy: one whole blow taken for its master, once a fight
  const g = st.streams, p = st.player, log: string[] = [];
  const am = (el?: string) => C.arenaMult(arena, el);
  // a rule of Tháp Thử Luyện (lib/today.ts); without one every factor is 1
  const banned = (el?: string) => (rule?.id === 'ban' && el === rule.el ? 0.25 : 1);
  const mine = rule?.id === 'beast' ? 0.4 : 1, theirs = rule?.id === 'beast' ? 2.5 : 1, armor = rule?.id === 'armor' ? 2 : 1;
  const noHeal = rule?.id === 'noheal';
  const maxRounds = rule?.rounds ?? B.maxCombatRounds;
  const push = (s: string) => { if (log.length < B.combatLogLines) log.push(s); };
  let mhp = m.stats[0];
  const monster = m.skills && m.skills.length ? m.skills : m.el.flatMap((e) => C.SKILLS[e] || []);
  const foe = caster(monster, m.el, m.level ?? 99, m.stats[1] || 0);
  push(rec({ t: 'open', f: m.name, fe: m.el, fh: m.stats[0], ph: p.hp, pm: S.maxHp, ...(arena ? { ar: arena.id } : {}) }));
  const you = caster(playerSkills(st), p.linh, levelOf(p), S.maxSpirit);
  const pals = party.map((b) => ({ b, el: SP(b.sp).el, c: caster(b.skills, SP(b.sp).el, b.level, b.stats[1] || 0) }));
  const V = B.damageVariance;
  // One technique: `hits` strikes (a bow shoots twice), each ignoring `pierce` of the defence; the numbers are added into one log line.
  const hit = (atk: number, def: number, coef: number, mult: number, crit: number, cd: number, hits = 1, pierce = 0) => {
    let d = 0, c = false;
    for (let k = 0; k < hits; k++) {
      const v = 1 - V + next(g, 'combat') * 2 * V, cr = next(g, 'combat') < crit / 100;
      d += Math.max(B.minDamage, Math.round(atk * coef * mult * v * (atk / (atk + def * (1 - pierce))) * (cr ? cd / 100 : 1) * B.combatPace));
      c = c || cr;
    }
    return { d, c };
  };
  const regen = (c: Caster) => { c.sp = Math.min(c.max, c.sp + Math.round(c.max * B.spiritRegenPct)); };
  // Apply a support skill. `me` is the caster's side and `them` the other one; returns what the log line shows.
  const cast = (def: C.SkillDef, r: number, me: Caster, them: Caster, atk: number) => {
    const fx = def.fx!;
    const until = r + fx.turns - 1;
    if (fx.kind === 'heal') return Math.round(atk * def.coef * B.combatPace * B.healScale);
    if (fx.kind === 'guard' || fx.kind === 'atkUp' || fx.kind === 'critUp') me.side.fx[fx.kind] = { amt: fx.amount, until, team: fx.team };
    else if (fx.kind === 'atkDown' || fx.kind === 'defDown') them.side.fx[fx.kind] = { amt: fx.amount, until };
    else them.side.skip += fx.turns;
    return fx.kind === 'stun' ? fx.turns : fx.kind === 'critUp' ? fx.amount : Math.round(fx.amount * 100);
  };
  let rounds = 0;
  for (let r = 1; r <= maxRounds && mhp > 0 && p.hp > 0; r++) {
    rounds = r;
    if (r > 1) { regen(you); regen(foe); for (const x of pals) regen(x.c); }
    for (const who of S.spd >= m.stats[4] ? ['p', 'm'] : ['m', 'p']) {
      if (mhp <= 0 || p.hp <= 0) break;
      if (who === 'p') {
        if (you.side.skip > 0) { you.side.skip--; push(rec({ r, w: 'p', n: 'Ngươi', k: 'Choáng váng', e: '', to: 'Ngươi', d: 0, c: 0, x: 1, s: 0, f: 'skip', ts: 'p', h: p.hp, hm: S.maxHp })); continue; }
        const up = live(you.side.fx.atkUp, r), down = live(you.side.fx.atkDown, r), cu = live(you.side.fx.critUp, r);
        const atk = S.atk * (1 + (up ? up.amt : 0)) * (1 - (down ? down.amt : 0));
        const { def, off } = pickSkill(you, r, m.el, { hp: noHeal ? S.maxHp : p.hp, max: S.maxHp, foe: foe.side, foeHp: mhp / m.stats[0] });
        if (def.fx) {
          const a = cast(def, r, you, foe, atk);
          if (def.fx.kind === 'heal') p.hp = Math.min(S.maxHp, p.hp + a);
          const self = def.fx.kind === 'heal';
          push(rec({ r, w: 'p', n: 'Ngươi', k: def.name, e: '', to: self || def.target !== 'Kẻ Địch' ? 'Ngươi' : m.name, d: 0, c: 0, x: 1, s: 0, f: def.fx.kind, a, ts: self ? 'p' : 'm', h: self ? p.hp : Math.max(0, mhp), hm: self ? S.maxHp : m.stats[0] }));
        } else {
          const dd = m.stats[3] * armor * (1 - (live(foe.side.fx.defDown, r)?.amt || 0));
          const mult = def.el ? elemMult(def.el, m.el) : B.neutralMult, aw = am(def.el), same = def.el && p.linh.includes(def.el) ? B.sameElementBonus : 1;
          const h = hit(atk, dd, def.coef * off * same * B.playerCoefScale * mine * banned(def.el), mult * aw, S.crit + (cu ? cu.amt : 0) + (def.crit || 0), S.critdmg, def.hits || 1, def.pierce || 0);
          mhp -= h.d;
          push(rec({ r, w: 'p', n: 'Ngươi', k: def.name, e: def.el, to: m.name, d: h.d, c: h.c ? 1 : 0, x: +mult.toFixed(2), ...(aw !== 1 ? { am: aw } : {}), s: same > 1 ? 1 : 0, u: def.hits && def.hits > 1 ? def.hits : undefined, h: Math.max(0, mhp), hm: m.stats[0] }));
        }
        for (const x of pals) {
          if (mhp <= 0) break;
          const sk = pickSkill(x.c, r, m.el, { hp: 1, max: 1, foe: foe.side, foeHp: mhp / m.stats[0] }), bm = sk.def.el ? elemMult(sk.def.el, m.el) : B.neutralMult, bw = am(sk.def.el || x.el[0]);
          const tu = live(you.side.fx.atkUp, r), team = tu && tu.team ? 1 + tu.amt : 1;
          const bh = hit(x.b.stats[2] * team, m.stats[3] * armor * (1 - (live(foe.side.fx.defDown, r)?.amt || 0)), sk.def.coef * sk.off * B.beastCoefScale * theirs * banned(sk.def.el || x.el[0]), bm * bw, 5, 150);
          mhp -= bh.d;
          push(rec({ r, w: 'b', n: x.b.name, sp: x.b.sp, ...(x.b.mut ? { mu: 1 } : {}), k: sk.def.name, e: sk.def.el || x.el[0], to: m.name, d: bh.d, c: 0, x: +bm.toFixed(2), ...(bw !== 1 ? { am: bw } : {}), s: 0, h: Math.max(0, mhp), hm: m.stats[0] }));
        }
      } else {
        if (foe.side.skip > 0) { foe.side.skip--; push(rec({ r, w: 'm', n: m.name, k: 'Choáng váng', e: '', to: m.name, d: 0, c: 0, x: 1, s: 0, f: 'skip', ts: 'm', h: Math.max(0, mhp), hm: m.stats[0] })); continue; }
        const up = live(foe.side.fx.atkUp, r), down = live(foe.side.fx.atkDown, r);
        const atk = m.stats[2] * (1 + (up ? up.amt : 0)) * (1 - (down ? down.amt : 0)) * (rule?.id === 'rage' ? 1 + 0.1 * (r - 1) : 1);
        const { def, off } = pickSkill(foe, r, p.linh, { hp: mhp, max: m.stats[0], foe: you.side, foeHp: p.hp / S.maxHp });
        if (def.fx) {
          const a = cast(def, r, foe, you, atk);
          if (def.fx.kind === 'heal') mhp = Math.min(m.stats[0], mhp + a);
          const self = def.fx.kind === 'heal';
          push(rec({ r, w: 'm', n: m.name, k: def.name, e: '', to: self || def.target !== 'Kẻ Địch' ? m.name : 'Ngươi', d: 0, c: 0, x: 1, s: 0, f: def.fx.kind, a, ts: self ? 'm' : 'p', h: self ? Math.max(0, mhp) : p.hp, hm: self ? m.stats[0] : S.maxHp }));
        } else {
          const guard = live(you.side.fx.guard, r), dd = S.def * (1 - (live(you.side.fx.defDown, r)?.amt || 0));
          const em = def.el ? elemMult(def.el, p.linh) : B.neutralMult, fw = am(def.el || m.el[0]), h = hit(atk, dd, def.coef * off * B.foeCoefScale, em * fw, 5 + (def.crit || 0), 150, def.hits || 1, def.pierce || 0);
          if (blockLeft) {
            blockLeft = false;
            push(rec({ r, w: 'q', n: pet!.n, k: pet!.skill || PB.GUARD, d: 0, c: 0, x: 1, s: 0, f: 'block', a: 0, ts: 'p', h: Math.max(0, p.hp), hm: S.maxHp }));
            continue;
          }
          const dmg = Math.max(B.minDamage, Math.round(h.d * reduce * (1 - (guard ? guard.amt : 0)) * (1 - (pet?.cut || 0) / 100)));
          p.hp -= dmg;
          push(rec({ r, w: 'm', n: m.name, k: def.name, e: def.el || m.el[0], to: 'Ngươi', d: dmg, c: h.c ? 1 : 0, x: +em.toFixed(2), ...(fw !== 1 ? { am: fw } : {}), s: 0, u: def.hits && def.hits > 1 ? def.hits : undefined, ...(pet?.cut ? { pc: Math.round(pet.cut) } : {}), h: Math.max(0, p.hp), hm: S.maxHp }));
        }
      }
    }
    // the Linh Sủng (w: q) at the end of the round, while the fight goes on and its master is hurt
    if (pet && mhp > 0 && p.hp > 0 && p.hp < S.maxHp) {
      const a = Math.min(S.maxHp - p.hp, Math.max(1, Math.round(S.maxHp * pet.pct / 100)));
      p.hp += a;
      push(rec({ r, w: 'q', n: pet.n, k: PB.GUARD, d: 0, c: 0, x: 1, s: 0, f: 'heal', a, ts: 'p', h: p.hp, hm: S.maxHp }));
    }
  }
  const outcome: 'win' | 'lose' | 'draw' = mhp <= 0 ? 'win' : p.hp <= 0 ? 'lose' : 'draw';
  if (outcome === 'lose') p.hp = 1;
  log.push(outcome === 'win' ? 'Thắng' : outcome === 'lose' ? 'Bại' : 'Hòa (hết hiệp)');   // the verdict is kept even when the log is full
  return { outcome, log, rounds };
}
// Chiến Lực (Bảng Phong Thần): the player's own fighting stats plus the power of the Party that goes into battle.
export function combatPower(st: GameState): number { const S = pstats(st); return S.atk + S.def + S.spd + Math.round(S.maxHp / 8) + bestParty(st).reduce((a, b) => a + b.power, 0); }
export const bestParty = (st: GameState) => st.beasts.slice().sort((a, b) => b.power - a.power).slice(0, B.maxParty);

// ---------- encounters (Requirement 7)
// Nhập Môn, the taming job: until the first creature is tamed, every step of the journey meets a weak creature and the first Khế Ước Phù cannot fail.
// It ends by itself with the first creature (or the finished job), so it is a one-time help for a new player, never a rate the rest of the game has.
export const tutorTame = (st: GameState) => !!st.starter && st.starter.done.includes('kill') && !st.starter.done.includes('tame') && st.beasts.length === 0;
export const FIRST_SURE = 5;
export const tamedEver = (st: GameState) => Object.values(st.best).reduce((n, e) => n + (e?.tamed || 0), 0);
export const tameProb = (st: GameState, sp: C.Species, m: Beast, grade: number) => {
  if (tutorTame(st)) return 1;
  if (tamedEver(st) < FIRST_SURE) return 1;   // the first five creatures a character ever tames cannot fail, so a new player sees at once that a Khế Ước Phù catches
  const d = levelOf(st.player) - m.level;
  return clamp(B.tameBase * sp.tame * C.PERS[m.pers].tame * B.tameGradeMult[grade] * Math.max(0, 1 + B.tameLevelStep * d) * W.tameMult(st.clock), B.tameMin, B.tameMax);
};
export function matchesFilter(st: GameState, m: Beast, sp: C.Species): boolean {
  const f = st.set.tame;
  if (f.mode === 'all') return true;
  if (f.mut && m.mut) return true;
  if (f.pick && f.species.includes(sp.id)) return true;
  if (f.strong) { const party = bestParty(st); return party.length < B.maxParty || m.power > Math.min(...party.map((b) => b.power)); }
  return false;
}
const notable = (st: GameState, m: Beast) => m.mut || !!m.elite || m.cls === 0 || m.cls === 4 || (st.best[m.sp]?.tamed || 0) === 0;
// What a taming attempt (or a creature that could not be tried) writes into the journey, so the player always sees the result: success, failure or a miss.
export interface TameNote { text: string; won: boolean; beast: Beast }
const tameName = (m: Beast) => `${m.mut ? 'Dị Biến ' : ''}${m.name} (Lv${m.level})`;
const tamePct = (st: GameState, m: Beast, sp: C.Species, grade: number) => Math.round(tameProb(st, sp, m, grade) * 100);   // read BEFORE the roll: a quest reward can raise the Level after it
const tameNote = (m: Beast, grade: number, won: boolean, pct: number): TameNote => {
  return { won, beast: m, text: won ? `Thu phục thành công ${tameName(m)} bằng Khế Ước Phù hạng ${C.GRADES[grade]} (tỷ lệ ${pct}%). Đã vào Chuồng Linh Thú.` : `Thu phục thất bại ${tameName(m)}, mất 1 Khế Ước Phù hạng ${C.GRADES[grade]} (tỷ lệ ${pct}%). Linh Thú đã chạy mất.` };
};
const feedTame = (st: GameState, n: TameNote | null) => { if (n) feed(st, { kind: 'tame', text: n.text, beast: n.beast, outcome: n.won ? 'win' : 'lose', chips: [] }); };
const missed = (m: Beast, why: 'pen' | 'tal', chips: string[], rep?: Report, log?: string[]): TameNote => {
  if (rep) { if (why === 'pen') rep.skipPen++; else rep.skipTalisman++; if (m.mut) rep.highlights.push({ prio: 85, kind: 'mutation', text: `Bỏ lỡ ${m.name} Dị Biến (${why === 'pen' ? 'Chuồng Linh Thú đầy' : 'hết Khế Ước Phù'})`, beast: m, log }); }
  chips.push(why === 'pen' ? 'Chuồng Linh Thú đầy, bỏ qua' : 'Hết Khế Ước Phù, bỏ qua');
  return { won: false, beast: m, text: `Không thu phục được ${tameName(m)}: ${why === 'pen' ? 'Chuồng Linh Thú đã đầy' : 'đã hết Khế Ước Phù'}.` };
};
// The taming roll itself: spends one Khế Ước Phù of `grade`, draws from the `tame` stream, adds the Linh Thú on success.
// The daily quest: today's new creature, tamed `questTame` times. Counts every successful taming (by hand or automatic) on the day the creature is new.
// Times the daily quest was finished. Saves from before the counter existed count at least the days they still remember.
export const questCount = (st: Pick<GameState, 'questDone' | 'questDays'>) => Math.max(st.questDone || 0, (st.questDays || []).length);
// The old creature of the day for this player: one it can meet in a zone it has already opened, picked by a hash of the day and the save (no random numbers are drawn),
// more likely for a creature that is common there. The pick is stored in the quest on the first tick of the day, so it never changes later.
const hash32 = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
function questPick(st: GameState, day: string): string {
  const L = levelOf(st.player), open = C.ZONES.filter((z) => z.minLevel <= L);
  const cand = C.SPECIES.map((s) => ({ id: s.id, w: Math.max(0, ...open.map((z) => z.species[s.id] || 0)) })).filter((x) => x.w > 0);
  if (!cand.length) return C.SPECIES[0].id;
  let x = (hash32(`quest|${day}|${st.seed}`) / 4294967296) * cand.reduce((a, c) => a + c.w, 0);
  for (const c of cand) { if (x < c.w) return c.id; x -= c.w; }
  return cand[cand.length - 1].id;
}
// Today's quest, made on the first tick of the UTC day. When the daily job has not made a new creature (no picture credit, or it has not run yet) the quest uses an old one.
// An old quest nobody has started is swapped for the new creature if that arrives later in the day.
function ensureQuest(st: GameState): DayQuest {
  const day = D.dayKey(st.clock), pack = D.packOn(day), q = st.quest;
  if (q && q.day === day && !(q.old && q.n === 0 && pack && pack.beast)) {
    if (!q.done && q.need !== B.questTame) q.need = B.questTame;   // a change of the target (BALANCE.questTame) reaches today's quest too, unless it is already done
    return q;
  }
  const fresh = pack && pack.beast ? pack.beast.id : null;
  return (st.quest = { day, sp: fresh || questPick(st, day), n: 0, need: B.questTame, done: false, reward: 0, ...(fresh ? {} : { old: true }) });
}
// The day's three extra jobs (lib/tasks.ts): picked from the day and the world seed alone, so no random number is drawn.
function ensureTasks(st: GameState): T.DayTasks {
  const day = D.dayKey(st.clock);
  // the day's new weapon, when the daily job has made one (it may arrive later than the first tick), is one more job, added once
  const addWeaponTask = (dt: T.DayTasks) => { const w = D.packOn(day)?.weapon; if (w && !dt.list.some((t) => t.kind === 'wpn')) dt.list.push(T.weaponTask(w.base)); };
  const els = () => T.openElements(levelOf(st.player));
  if (st.tasks && st.tasks.day === day) {
    // a job saved in the old form ("any item of this rarity", no slot or base) that nobody finished is replaced by today's job of that rank
    if (st.tasks.list.some((t) => T.isLegacy(t) && !t.done)) { const fresh = T.pickTasks(day, st.seed, els()); st.tasks.list = st.tasks.list.map((t, i) => (T.isLegacy(t) && !t.done ? fresh[t.lv] ?? fresh[i] : t)); }
    addWeaponTask(st.tasks);
    return st.tasks;
  }
  const dt = (st.tasks = { day, list: T.pickTasks(day, st.seed, els()) });
  addWeaponTask(dt);
  return dt;
}
// Something the jobs count has just happened. A finished job pays its Tu Vi at once (the Level may rise from it).
function taskHit(st: GameState, h: T.Hit, rep?: Report) {
  for (const t of ensureTasks(st).list) {
    if (t.done || !T.matches(t, h)) continue;
    if (++t.n < t.need) continue;
    t.done = true;
    t.reward = T.rewardOf(t.lv, cultThreshold(levelOf(st.player)));
    st.player.cp += t.reward; if (rep) rep.cp += t.reward;
    feed(st, { kind: 'story', text: `Nhiệm vụ phụ (${T.LEVEL_NAME[t.lv]}) hoàn thành: ${T.title(t).toLowerCase()}. Thưởng ${t.reward.toLocaleString('vi-VN')} Tu Vi.` });
    if (rep) rep.highlights.push({ prio: 40, kind: 'quest', text: `Nhiệm vụ phụ (${T.LEVEL_NAME[t.lv]}): ${T.title(t).toLowerCase()}, +${t.reward} Tu Vi` });
    advance(st, rep);
  }
}
// Khách Cầu Mua (lib/orders.ts): the board is made on the first tick (or when it is of an older kind), and a buyer that is done or sent away is replaced on a later tick. The new buyer comes from the world seed and a
// running number alone (no random number is drawn), so this runs on the server only: the browser has no seed, it just marks the buyer done and waits for the server's next tick.
function ensureOrders(st: GameState): O.Board {
  const opt = { week: W.weekAt(st.clock).el, realm: st.player.realm, level: levelOf(st.player) };
  if (!O.isBoard(st.orders)) return (st.orders = O.newBoard(st.seed, opt));
  const b = st.orders;
  b.list.forEach((o, i) => { if (!O.isOpen(o)) b.list[i] = O.makeOrder(i, b.n++, st.seed, b.list, opt); });
  return b;
}
// Give the goods that come on top of an order's Linh Thạch (never past the stack cap: the part that does not fit is lost, as with a shop purchase that would overflow).
function giveExtra(st: GameState, x: O.Extra) {
  const cap = (cur: number) => Math.max(0, Math.min(x.n, B.stackMax - cur));
  if (x.kind === 'taming') st.inv.taming[x.idx] += cap(st.inv.taming[x.idx]);
  else if (x.kind === 'hp') st.inv.hp[x.idx] += cap(st.inv.hp[x.idx]);
  else if (x.kind === 'bt') st.inv.bt[x.idx] += cap(st.inv.bt[x.idx]);
  else if (x.kind === 'trib') st.inv.trib += cap(st.inv.trib);
  else if (x.kind === 'mat') st.inv.mat[x.id] = (st.inv.mat[x.id] || 0) + cap(st.inv.mat[x.id] || 0);
}
// Hand over some pieces (one or more, from the bag or the stash) to a buyer: "có bao nhiêu đưa bấy nhiêu". Each piece must fit a part that is not yet filled, and must not be worn or locked.
// Every piece is paid at once (a multiple of what dissolving it would give); when the last part is filled the buyer is done, pays the bonus and gives the goods, and a new buyer takes the place on the server's next tick.
// No random number is drawn, so the browser runs the same rule at once (lib/intents.ts) and the server has the last word.
export function fillOrder(st: GameState, id: any, ids: any): Res {
  const o = O.isBoard(st.orders) ? st.orders.list.find((x) => x.id === id) : undefined;
  if (!o || !O.isOpen(o)) return fail('E_ORDER_GONE');
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > o.parts.length || !ids.every((x) => Number.isInteger(x)) || new Set(ids).size !== ids.length) return fail('E_BAD_REQUEST');
  const found = ids.map((x: number) => findIn(st, x));
  for (const f of found) { if (!f) return fail('E_NOT_FOUND'); if (f.where === 'eq') return fail('E_WORN'); if (f.it.locked) return fail('E_LOCKED'); }
  const items = found.map((f) => f!.it), at = O.assign(o, items);
  if (typeof at === 'string') return fail('E_ORDER_ITEMS', at);
  let sum = 0, pay = 0;
  items.forEach((it, k) => {
    const v = dissolveValue(it); sum += v; pay += O.payFor(o.mult, v);
    const list = st.bag.some((x) => x.id === it.id) ? st.bag : st.stash; list.splice(list.findIndex((x) => x.id === it.id), 1); shareRelic(st, it);
    o.parts[at[k]].got = true;
  });
  o.sum += sum;
  const complete = o.parts.every((p) => p.got);
  if (complete) { pay += O.payFor(o.bonus, o.sum); o.done = true; if (o.extra) giveExtra(st, o.extra); }
  const paid = earn(st, pay, 'order');
  o.paid += paid;
  const end = complete ? ` Khách đã đủ đồ${o.bonus ? ', thưởng thêm cho cả bộ' : ''}${o.extra ? ` và ${o.extra.n} ${O.extraName(o.extra)}` : ''}.` : '';
  return ok(`${o.who.name} nhận ${items.length} món, trả ${paid} Linh Thạch.${end}`, { stones: paid, done: complete });
}
// Send a buyer away (the place goes to a new buyer on the server's next tick). What was already handed over stays paid; only the bonus and the goods are lost.
// Công việc that ask for a number of something (lib/jobs.ts): the board is made on the first tick, and a buyer that is done or sent away is replaced on a later tick (server only, no random number is drawn).
function ensureJobs(st: GameState): J.JobBoard {
  if (!J.isBoard(st.jobs)) return (st.jobs = J.newBoard(st.seed, { level: levelOf(st.player) }));
  const b = st.jobs, opt = { level: levelOf(st.player), done: b.done };   // the new buyer's size follows how many of its kind have been finished (bậc)
  b.list.forEach((j, i) => { if (!J.isOpen(j)) b.list[i] = J.makeJob(i, b.n++, st.seed, b.list, opt); });
  return b;
}
// Hand over what the buyer asks for. Beasts: `a.ids`, the creatures chosen one by one. Pills and materials: `a.n`, how many (more than asked or owned is cut down to what fits: "có bao nhiêu đưa bấy nhiêu").
// Every unit is paid at once; the last one also pays the bonus and gives the goods on top, and a new buyer takes the place on the server's next tick. No random number is drawn, so the browser runs this at once too.
export function fillJob(st: GameState, id: any, a: any): Res {
  const j = J.isBoard(st.jobs) ? st.jobs.list.find((x) => x.id === id) : undefined;
  if (!j || !J.isOpen(j)) return fail('E_JOB_GONE');
  const want = J.left(j);
  let n = 0, sum = 0, pay = 0;
  if (j.type === 'beast') {
    const ids = a && a.ids;
    if (!Array.isArray(ids) || ids.length < 1 || ids.length > want || !ids.every((x) => Number.isInteger(x)) || new Set(ids).size !== ids.length) return fail('E_BAD_REQUEST');
    const bs = ids.map((x: number) => st.beasts.find((b) => b.id === x));
    const busy = WK.bookedIds(st.work);
    for (const b of bs) { if (!b) return fail('E_NOT_FOUND'); if (b.mut) return fail('E_MUTANT'); if (busy.has(b.id)) return fail('E_BEAST_BUSY'); }
    // every creature must find a place among the elements still short (a creature of two elements goes where there is room)
    const parts = J.wantsOf(j.ask), places = J.assignBeasts(parts, bs as Beast[]);
    if (!places) return fail('E_JOB_GIVE');
    (bs as Beast[]).forEach((b, i) => {
      st.beasts.splice(st.beasts.findIndex((x) => x.id === b.id), 1);
      if (st.player.showcase && st.player.showcase.kind === 'beast' && st.player.showcase.id === b.id) delete st.player.showcase;
      parts[places[i]].got++;
      const v = releaseValue(b); sum += v; pay += J.payFor(j.mult, v); n++;
    });
  } else {
    const ask = j.ask;
    const have = ask.t === 'pill' ? st.inv.hp[ask.grade] || 0 : ask.t === 'mat' ? st.inv.mat[ask.id] || 0 : 0;
    const q = a && a.n;
    if (!Number.isInteger(q) || q < 1) return fail('E_BAD_REQUEST');
    n = Math.min(q, want, have);
    if (n < 1) return fail('E_NO_STOCK');
    if (ask.t === 'pill') st.inv.hp[ask.grade] -= n; else if (ask.t === 'mat') st.inv.mat[ask.id] -= n;
    sum = n * J.unitValue(ask); pay = n * J.payFor(j.mult, J.unitValue(ask));
  }
  j.got += n; j.sum += sum;
  const complete = j.got >= j.need;
  let rankUp: number | undefined;
  if (complete) {
    pay += J.payFor(j.bonus, j.sum); j.done = true; for (const x of J.giftsOf(j)) giveExtra(st, x);
    const board = st.jobs as J.JobBoard, before = J.doneOf(board, j.type);   // one more finished in this kind: the next buyers of it are bigger once the rank goes up
    board.done = { ...(board.done || {}), [j.type]: before + 1 };
    if (J.RANKED.includes(j.type) && J.rankOf(before + 1) > J.rankOf(before)) rankUp = J.rankOf(before + 1);
  }
  const paid = earn(st, pay, 'job');
  j.paid += paid;
  const gifts = J.giftsText(j);
  const end = complete ? ` Khách đã đủ hàng${j.bonus ? ', thưởng thêm' : ''}${gifts ? ` và tặng ${gifts}` : ''}.${rankUp !== undefined ? ` Lên bậc ${J.RANK_NAME[rankUp]}: việc sau sẽ lớn hơn và thưởng hậu hơn.` : ''}` : ` Còn thiếu ${J.leftText(j)}.`;
  return ok(`${j.who.name} nhận ${n}, trả ${paid} Linh Thạch.${end}`, { stones: paid, done: complete, n, ...(rankUp !== undefined ? { rankUp } : {}) });
}
// Send a buyer away (the place goes to a new buyer on the server's next tick). What was already handed over stays paid; only the bonus and the goods are lost.
// ---------- Triển Lãm (lib/expo.ts): 3 to 6 of the player's own pieces and Linh Thú on stands among the clouds; visitors look, react and give. Nothing is ever taken from the player.
// A piece of equipment on a stand is locked (so no clean-up touches it) and gets back the lock it had when it leaves; a Linh Thú stays in the pen. If a piece is gone later (worn, sold, let go) its stand is simply empty.
export type StandView = { kind: 'item'; item: Item } | { kind: 'beast'; beast: Beast } | null;
/** What each stand holds now (null for an empty stand or one whose piece is gone). Read-only: the screen uses it too. */
export function expoView(st: Pick<GameState, 'expo' | 'bag' | 'stash' | 'eq' | 'beasts'>): StandView[] {
  const e = st.expo;
  return Array.from({ length: XP.STANDS }, (_, i) => {
    const s = XP.isExpo(e) ? e.stands[i] : null;
    if (!s) return null;
    if (s.kind === 'item') { const f = findIn(st, s.id); return f && f.where !== 'eq' ? { kind: 'item', item: f.it } : null; }
    const b = st.beasts.find((x) => x.id === s.id);
    return b ? { kind: 'beast', beast: b } : null;
  });
}
/** A stand as the visitors see it (the same few numbers for a piece and a Linh Thú), and its name. */
function exhibitOf(v: StandView): { ex: XP.Exhibit; name: string } | null {
  if (!v) return null;
  if (v.kind === 'item') return { ex: { kind: 'item', tier: v.item.tier, el: v.item.el, slot: v.item.slot, level: v.item.level, value: dissolveValue(v.item) }, name: v.item.name };
  const b = v.beast;
  return { ex: { kind: 'beast', tier: XP.beastTier(b.cls, b.mut), el: J.speciesEl(b.sp) || 'Kim', mut: b.mut, level: b.level, value: beastWorth(b) }, name: b.name };
}
function expoFree(st: GameState, slot: number) {
  const e = st.expo, s = XP.isExpo(e) ? e.stands[slot] : null;
  if (!e || !s) return;
  if (e.offers) { e.offers = e.offers.filter((o) => o.slot !== slot); if (!e.offers.length) delete e.offers; }   // a deal for what stood there is off
  if (s.kind === 'item' && !s.was) { const f = findIn(st, s.id); if (f) f.it.locked = false; }
  e.stands[slot] = null;
}
export function expoSet(st: GameState, slot: unknown, kind: unknown, id: unknown): Res {
  if (!Number.isInteger(slot) || (slot as number) < 0 || (slot as number) >= XP.STANDS || (kind !== 'item' && kind !== 'beast') || !Number.isInteger(id)) return fail('E_BAD_REQUEST');
  const at = slot as number, e = XP.isExpo(st.expo) ? st.expo : XP.newExpo();
  if (e.stands.some((s, i) => s && i !== at && s.kind === kind && s.id === id)) return fail('E_EXPO_TWICE');
  let it: Item | undefined;
  if (kind === 'item') {
    const f = findIn(st, id as number);
    if (!f) return fail('E_NOT_FOUND');
    if (f.where === 'eq') return fail('E_WORN');
    it = f.it;
  } else if (!st.beasts.some((b) => b.id === id)) return fail('E_NOT_FOUND');
  else if (WK.bookedIds(st.work).has(id as number)) return fail('E_BEAST_BUSY');   // out at work
  st.expo = e;
  expoFree(st, at);   // what stood there leaves first (its lock goes back to what it was)
  const was = it ? !!it.locked : false;
  if (it) it.locked = true;
  // it goes up a little dearer than its base (DEFAULT_MARKUP): the player may change it on the stand. A Dị Biến has no price
  const bst = kind === 'beast' ? st.beasts.find((b) => b.id === id) : undefined;
  const worth = it ? dissolveValue(it) : bst && !bst.mut ? beastWorth(bst) : 0;
  const extra = worth > 0 ? Math.round(XP.basePrice(worth) * XP.DEFAULT_MARKUP) : 0;
  e.stands[at] = { kind, id: id as number, ...(was ? { was: true } : {}), tally: XP.emptyTally(), ...(extra > 0 ? { extra } : {}) };
  return ok('');
}
/** Set what the player adds to the base price of the piece on a stand (Linh Thạch, 0 up to the base again). Buyers who come after pay the new price, or are put off by it (lib/expo.ts buyChance). */
export function expoPrice(st: GameState, slot: unknown, extra: unknown): Res {
  if (!Number.isInteger(slot) || (slot as number) < 0 || (slot as number) >= XP.STANDS || !Number.isInteger(extra) || (extra as number) < 0) return fail('E_BAD_REQUEST');
  const e = XP.isExpo(st.expo) ? st.expo : null, s = e ? e.stands[slot as number] : null, x = s ? exhibitOf(expoView(st)[slot as number]) : null;
  if (!e || !s || !x) return fail('E_NOT_FOUND');
  if (x.ex.kind === 'beast' && x.ex.mut) return fail('E_MUTANT');   // a Dị Biến is never sold: it has no price
  const v = Math.min(extra as number, XP.maxExtra(XP.basePrice(x.ex.value)));
  if (v > 0) s.extra = v; else delete s.extra;
  return ok('');
}
export function expoClear(st: GameState, slot: unknown): Res {
  if (!Number.isInteger(slot) || (slot as number) < 0 || (slot as number) >= XP.STANDS) return fail('E_BAD_REQUEST');
  expoFree(st, slot as number);
  return ok('');
}
/** Take what the visitors left (the box) into the bag and the stocks. What does not fit (a full bag, a full stack of pills) stays in the box for later. */
export function expoCollect(st: GameState): Res {
  const e = XP.isExpo(st.expo) ? st.expo : null;
  if (!e || XP.boxCount(e.box) === 0) return fail('E_EXPO_EMPTY');
  const bx = e.box, got = { stones: 0, pills: 0, books: 0, weapons: 0 };
  if (bx.stones > 0) { got.stones = earn(st, bx.stones, 'expo'); bx.stones = 0; }
  bx.pills.forEach((n, g) => { const add = Math.max(0, Math.min(n, B.stackMax - st.inv.hp[g])); if (add > 0) { st.inv.hp[g] += add; got.pills += add; bx.pills[g] = n - add; } });
  for (const [name, n] of Object.entries(bx.books)) { st.inv.books[name] = (st.inv.books[name] || 0) + n; got.books += n; }
  bx.books = {};
  while (bx.weapons.length && st.bag.length < B.bagCapacity) { st.bag.push(bx.weapons.shift()!); got.weapons++; }
  const left = XP.boxCount(bx), parts = [got.stones ? `${got.stones} Linh Thạch` : '', got.weapons ? `${got.weapons} pháp khí` : '', got.pills ? `${got.pills} đan` : '', got.books ? `${got.books} Bí Công` : ''].filter(Boolean);
  return ok(`Đã thu ${parts.join(', ') || 'quà của khách'}.${left ? ' Còn một phần chưa nhận vì túi hoặc kho đã đầy.' : ''}`, { ...got, left });
}
// A gift piece (or the piece of a swap) is made on its own random streams, so it takes nothing from the streams of the journey (the same save always has the same fights and drops).
function giftItem(st: GameState, tier: number, slot: string, level: number, key: string): Item {
  const tmp = { ...st, streams: newStreams(O.hash32(`xw|${key}`)) } as GameState;
  const it = genItem(tmp, level, tier, slot, 0, true);
  st.uid = tmp.uid;
  return it;
}
const giftWeapon = (st: GameState, tier: number, level: number, key: string): Item => giftItem(st, tier, 'Weapon', level, key);
/** The player says yes to the offer of visitor number `n` (lib/expo.ts offers): the piece on that stand goes, and the player gets the price, a random piece of the same rarity and kind (it takes the stand), or the Bí Công. */
export function expoDeal(st: GameState, n: unknown): Res {
  const e = XP.isExpo(st.expo) ? st.expo : null;
  if (!e || !Number.isInteger(n)) return fail('E_BAD_REQUEST');
  const o = (e.offers || []).find((x) => x.n === n);
  if (!o) return fail('E_OFFER_GONE');
  if (o.beast) return beastDeal(st, e, o);
  const stand = e.stands[o.slot], f = stand && stand.kind === 'item' && stand.id === o.id ? findIn(st, o.id) : null;
  if (st.clock - o.at > XP.OFFER_KEEP_MS || !f || f.where === 'eq') { e.offers = e.offers!.filter((x) => x !== o); if (!e.offers.length) delete e.offers; return fail('E_OFFER_GONE'); }
  const arr = f.where === 'bag' ? st.bag : st.stash, old = f.it, key = `${st.seed}|expo|${o.n}|deal`;
  if (o.kind === 'swap') {
    // a Tiên piece never brings back a Tiên one: a Thiên piece with higher numbers, and the base price of the Tiên piece to the box of gifts
    const tien = old.tier >= XP.TIEN_TIER, paid = tien ? XP.basePrice(dissolveValue(old)) : 0;
    const it = tien ? gearFor(st, levelOf(st.player), key, old.slot) : giftItem(st, old.tier, old.slot, levelOf(st.player), key);
    if (tien) { noteAlbum(st, it); e.box.stones += paid; }
    arr[f.i] = it;   // the new piece takes the place of the old one in the bag (or the stash), so it always fits; the stand is free again
    e.stands[o.slot] = null;
    e.offers = e.offers!.filter((x) => x.slot !== o.slot); if (!e.offers.length) delete e.offers;
    return ok(`${o.who.name} đổi ${old.name} lấy ${it.name}${paid ? `, kèm ${paid} Linh Thạch vào hòm quà` : ''}.`, { kind: 'swap', name: it.name, tier: it.tier, item: it, old: old.name, where: f.where, ...(paid ? { stones: paid } : {}) });
  }
  arr.splice(f.i, 1);
  e.stands[o.slot] = null;
  e.offers = e.offers!.filter((x) => x.slot !== o.slot); if (!e.offers.length) delete e.offers;
  if (o.kind === 'book' && o.book) {
    st.inv.books[o.book] = (st.inv.books[o.book] || 0) + 1;
    return ok(`${o.who.name} đổi Bí Công ${o.book} lấy ${old.name}.`, { kind: 'book', name: o.book, tier: o.tier });
  }
  const paid = Math.max(0, o.price || 0);
  e.box.stones += paid;   // into the box of gifts: collected with the rest
  return ok(`${o.who.name} mua ${old.name}, để ${paid} Linh Thạch vào hòm quà.`, { kind: 'buy', stones: paid });
}
const dropOffers = (e: XP.Expo, slot: number) => { e.offers = (e.offers || []).filter((x) => x.slot !== slot); if (!e.offers.length) delete e.offers; };
/** A deal for a Linh Thú on a stand: sold (the price to the box), swapped for a stronger creature of the same size class, or (a Dị Biến) swapped for a Thiên piece. */
function beastDeal(st: GameState, e: XP.Expo, o: XP.Offer): Res {
  const stand = e.stands[o.slot], i = stand && stand.kind === 'beast' && stand.id === o.id ? st.beasts.findIndex((b) => b.id === o.id) : -1;
  if (st.clock - o.at > XP.OFFER_KEEP_MS || i < 0 || WK.bookedIds(st.work).has(o.id)) { dropOffers(e, o.slot); return fail('E_OFFER_GONE'); }
  const old = st.beasts[i], key = `${st.seed}|expo|${o.n}|deal`;
  if (o.kind === 'gear') {
    if (!old.mut) { dropOffers(e, o.slot); return fail('E_OFFER_GONE'); }
    if (st.bag.length >= B.bagCapacity && st.stash.length >= B.overflowCapacity) return fail('E_BAG_FULL');
    const it = gearFor(st, levelOf(st.player), key);
    st.beasts.splice(i, 1); e.stands[o.slot] = null; dropOffers(e, o.slot); unframe(st, old.id);
    const where = st.bag.length < B.bagCapacity ? 'bag' : 'stash';
    (where === 'bag' ? st.bag : st.stash).push(it); noteAlbum(st, it);
    return ok(`${o.who.name} đổi ${old.name} lấy ${it.name}.`, { kind: 'gear', item: it, old: old.name, where });
  }
  if (old.mut) { dropOffers(e, o.slot); return fail('E_MUTANT'); }   // a Dị Biến is never sold or swapped for a creature
  if (o.kind === 'swap') {
    const nb = swapBeast(st, old, key);
    st.beasts[i] = nb; e.stands[o.slot] = null; dropOffers(e, o.slot); unframe(st, old.id);
    return ok(`${o.who.name} đổi ${old.name} lấy ${nb.name}.`, { kind: 'beast', beast: nb, old: old.name });
  }
  st.beasts.splice(i, 1); e.stands[o.slot] = null; dropOffers(e, o.slot); unframe(st, old.id);
  const paid = Math.max(0, o.price || 0);
  e.box.stones += paid;
  return ok(`${o.who.name} mua ${old.name}, để ${paid} Linh Thạch vào hòm quà.`, { kind: 'buy', stones: paid });
}
const unframe = (st: GameState, id: number) => { if (st.player.showcase && st.player.showcase.kind === 'beast' && st.player.showcase.id === id) delete st.player.showcase; };
/** The creature a visitor gives for one on a stand: a random kind, the same size class, the same Level, and stronger by SWAP_POWER. From the key alone. */
export function swapBeast(st: GameState, old: Beast, key: string): Beast {
  const g = newStreams(O.hash32(`xb|${key}`));
  const sp = pick(g, 'gen', C.SPECIES);
  let size = old.size;
  for (let k = 0; k < 40; k++) { const s = truncNormal(g, 'gen', B.sizeMean, B.sizeSigma, B.sizeMin, B.sizeMax); if (sizeClass(s) === old.cls) { size = s; break; } }
  const apt = [0, 0, 0, 0, 0].map(() => B.aptMin + next(g, 'gen') * (B.aptMax - B.aptMin));
  const pers = int(g, 'gen', 0, C.PERS.length - 1), sf = sizeFactors(size), level = old.level;
  let stats = [0, 1, 2, 3, 4].map((j) => Math.max(1, baseStat(level, j) * (1 + TUNE.z * level) * sp.f[j] * apt[j] * (1 + C.PERS[pers].dev[j]) * sf[j]));
  const pw = (s: number[]) => s[2] + s[3] + s[4] + s[0] / 8;
  const want = old.power * (XP.SWAP_POWER[0] + next(g, 'gen') * (XP.SWAP_POWER[1] - XP.SWAP_POWER[0]));
  const k = want / Math.max(1, pw(stats));
  stats = stats.map((x) => Math.max(1, Math.round(x * k)));
  let power = stats[2] + stats[3] + stats[4] + Math.round(stats[0] / 8);
  if (power <= old.power) { stats[2] += old.power - power + 1; power = stats[2] + stats[3] + stats[4] + Math.round(stats[0] / 8); }   // rounding never leaves it weaker
  const pool = [...C.SKILLS[sp.el[0]], C.NEUTRAL_SKILL];
  const skills = shuffle(g, 'gen', pool).slice(0, int(g, 'gen', B.monsterSkillMin, B.monsterSkillMax));
  const cm = Math.round(sp.cm * size);
  const be = st.best[sp.id] || (st.best[sp.id] = { seen: 0, tamed: 0, maxCm: 0, minCm: 9999, mutSeen: 0, mutTamed: 0 });
  be.seen++; be.tamed++; be.maxCm = Math.max(be.maxCm, cm); be.minCm = Math.min(be.minCm, cm);
  return { id: ++st.uid, sp: sp.id, name: sp.name, level, size, cm, cls: sizeClass(size), mut: false, pers, apt, skills, stats, power };
}
/** The Thiên piece a Dị Biến (a random kind) or a Tiên piece (its kind, `slot`) is swapped for: of the player's Level, every number GEAR_BOOST above the roll. */
export function gearFor(st: GameState, level: number, key: string, slot?: string): Item {
  const tmp = { ...st, streams: newStreams(O.hash32(`xg|${key}`)) } as GameState;
  const it = genItem(tmp, level, 4, slot, 0, true);
  st.uid = tmp.uid;
  const up = (v: number) => Math.max(v + 1, Math.round(v * XP.GEAR_BOOST));
  it.impl = { ...it.impl, value: up(it.impl.value) };
  it.affixes = it.affixes.map((a) => ({ ...a, value: up(a.value) }));
  it.power = Math.round(it.impl.value * C.PW[it.impl.stat] + it.affixes.reduce((s, a) => s + a.value * C.PW[a.stat], 0));
  return it;
}

// ---------- Thú đi làm (lib/work.ts): the board is made and refilled on the server's tick; the three moves of the player are pure, so the browser runs them at once and the server replays them.
function ensureWork(st: GameState): WK.WorkBoard {
  if (!WK.isBoard(st.work)) return (st.work = WK.newBoard(st.seed, { level: levelOf(st.player) }));
  const b = st.work, opt = { level: levelOf(st.player) };
  for (const p of b.list) {
    // a save from before the creatures at work left the pen: move the one at work out of it now
    if (WK.isOpen(p) && p.beast !== undefined && !p.worker) { const i = st.beasts.findIndex((x) => x.id === p.beast); if (i >= 0) p.worker = st.beasts.splice(i, 1)[0]; }
    // never lose a creature: one still held by a posting that is over goes back to the pen before the posting is replaced
    if (!WK.isOpen(p) && p.worker) { if (!st.beasts.some((x) => x.id === p.worker!.id)) st.beasts.push(p.worker); delete p.worker; }
  }
  b.list.forEach((p, i) => { if (!WK.isOpen(p)) b.list[i] = WK.makePost(i, b.n++, st.seed, b.list, opt); });
  return b;
}
/** Every creature the player owns: the pen and the ones away at work. For what counts them all (the rankings, the album of looks, the frame, Linh Thú Viên);
 *  what happens in the pen (fights, the Party, selling, the place it takes) looks at `st.beasts` only. */
export const ownedBeasts = (st: GameState): Beast[] => {
  const away = WK.workersOf(st.work);
  if (!away.length) return st.beasts;
  const inPen = new Set(st.beasts.map((b) => b.id));
  return [...st.beasts, ...away.filter((b) => !inPen.has(b.id))];
};
const workPost = (st: GameState, id: unknown): WK.Post | undefined => (WK.isBoard(st.work) ? st.work.list.find((x) => x.id === id) : undefined);
/** A creature is busy when it is out at work or stands on a stand of Triển Lãm. */
const beastBusy = (st: GameState, id: number): boolean => WK.bookedIds(st.work).has(id) || (XP.isExpo(st.expo) && st.expo.stands.some((s) => !!s && s.kind === 'beast' && s.id === id));
/** Send a creature to a posting that fits it. It works until `secs` have passed on the game clock. It leaves the pen meanwhile (it is kept on the posting, `worker`):
 *  it does not fight, takes no place in the pen and costs no upkeep. A creature of the Party never goes: the ones that fight stay (2026-11-28). */
export function workSend(st: GameState, id: unknown, beastId: unknown): Res {
  const p = workPost(st, id);
  if (!p || !WK.isOpen(p) || p.beast !== undefined) return fail('E_WORK_GONE');
  if (!Number.isInteger(beastId)) return fail('E_BAD_REQUEST');
  const i = st.beasts.findIndex((x) => x.id === beastId), b = st.beasts[i];
  if (!b) return fail('E_NOT_FOUND');
  if (!WK.fits(p.ask, b)) return fail('E_WORK_FIT');
  if (beastBusy(st, b.id)) return fail('E_BEAST_BUSY');
  if (bestParty(st).some((x) => x.id === b.id)) return fail('E_WORK_PARTY');
  st.beasts.splice(i, 1);
  p.beast = b.id; p.worker = b; p.start = st.clock; p.end = st.clock + p.secs * 1000;
  return ok(`${b.name} rời chuồng đi làm cho ${p.who.name}.`);
}
/** The time is up: pay the Linh Thạch and the goods. The creature is free again and the place gets a new posting on the server's next tick. */
export function workCollect(st: GameState, id: unknown): Res {
  const p = workPost(st, id);
  if (!p || !WK.isOpen(p) || p.beast === undefined) return fail('E_WORK_GONE');
  if (st.clock < (p.end ?? Infinity)) return fail('E_WORK_NOT_YET');
  const w = p.worker, name = (w || st.beasts.find((b) => b.id === p.beast))?.name || 'Linh Thú';
  // the creature comes back to the pen, even when the pen is full meanwhile (taming waits until there is room again)
  if (w) { if (!st.beasts.some((x) => x.id === w.id)) st.beasts.push(w); delete p.worker; }
  p.done = true;
  const stones = earn(st, p.stones, 'work');
  for (const x of p.extra || []) giveExtra(st, x);
  return ok(`${name} làm xong việc cho ${p.who.name} và về chuồng, nhận ${stones} Linh Thạch.`, { stones, goods: WK.goodsText(p), tier: p.tier });
}
/** The visitors whose time has come (server tick only: it makes pieces for the box): one about every 5 seconds, so usually one a tick and now and then two or three. A few seconds of work at most, even for 12 offline hours of visitors. */
function runExpo(st: GameState) {
  const e = st.expo;
  if (!XP.isExpo(e)) return;
  if (!XP.isOpen(e)) { e.next = 0; return; }
  if (e.next === 0) { e.next = st.clock + XP.FIRST_VISIT_MS; return; }
  for (let made = 0; made < XP.MAX_PER_TICK && st.clock >= e.next; made++) {
    if (!expoVisit(st, e)) return;
    e.next += XP.intervalMs(XP.filled(e), st.seed, e.n);   // from the planned time, not from the tick, so the pace does not depend on where the ticks fall
  }
  if (st.clock >= e.next) e.next = st.clock + XP.intervalMs(XP.filled(e), st.seed, e.n);   // still behind (a long gap): do not make up for it
}
/** One visitor. False when the stands are no longer enough to open (a piece is gone). */
function expoVisit(st: GameState, e: XP.Expo): boolean {
  const views = expoView(st);
  views.forEach((v, i) => { if (!v && e.stands[i]) e.stands[i] = null; });   // a piece that is gone: its stand is empty now
  if (!XP.isOpen(e)) { e.next = 0; return false; }
  const n = ++e.n, seed = st.seed, key = `${seed}|expo|${n}`, v = XP.visitorOf(seed, n), r = XP.routeOf(e, seed, n), steps: XP.Step[] = [], scale = XP.payScale(XP.filled(e));
  let like: { rank: number; slot: number; ex: XP.Exhibit } | null = null;   // the piece or creature this visitor liked best (an offer may be for it)
  let best: { rank: number; ex: XP.Exhibit } | null = null;
  for (const slot of r.slots) {
    const x = exhibitOf(views[slot]), stand = e.stands[slot];
    if (!x || !stand) continue;
    const rx = XP.reactionOf(XP.scoreOf(v, x.ex, `${key}|${slot}`)), stones = XP.stonesFor(rx, x.ex, v.gen, scale, (O.hash32(`xu|${key}|${slot}`) % 1000) / 1000);
    if (rx) { const ri = XP.REACTIONS.indexOf(rx); stand.tally[ri]++; if (ri < 3 && (!best || ri < best.rank)) best = { rank: ri, ex: x.ex }; if (ri < 3 && (!like || ri < like.rank)) like = { rank: ri, slot, ex: x.ex }; }
    e.box.stones = Math.min(B.stoneMax, e.box.stones + stones);
    steps.push({ slot, r: rx, stones });
  }
  let gift: XP.Gift | undefined;
  const plan = best ? XP.giftOf(v.who.arch, XP.REACTIONS[best.rank], best.ex, key, scale) : null;
  if (plan && best) {
    const level = levelOf(st.player);
    if (plan.kind === 'weapon') {
      const it = giftWeapon(st, plan.tier, level, key);
      if (e.box.weapons.length < XP.BOX_WEAPONS) { e.box.weapons.push(it); gift = { kind: 'weapon', name: it.name, tier: it.tier }; }
      // the box has no room: the visitor keeps the weapon (the stones above were given all the same). Collecting the box makes room again
    } else if (plan.kind === 'pill') {
      const grade = XP.pillGrade(best.ex.tier), cnt = 1 + (O.hash32(`xq|${key}`) % 3);
      e.box.pills[grade] = Math.min(XP.BOX_PILLS, (e.box.pills[grade] || 0) + cnt);
      gift = { kind: 'pill', grade, n: cnt };
    } else {
      const name = XP.bookFor(v.el, plan.tier, level, key);
      if (name && (e.box.books[name] || Object.keys(e.box.books).length < XP.BOX_BOOKS)) { e.box.books[name] = (e.box.books[name] || 0) + 1; gift = { kind: 'book', name }; }
    }
  }
  if (steps.length) { e.log.push({ n, at: st.clock, who: v.who, side: r.side, route: steps, ...(gift ? { gift } : {}) }); if (e.log.length > XP.LOG_KEEP) e.log.shift(); }
  // an offer for that piece, now and then: the last few are kept for a minute and a half, an older one is forgotten
  const fresh = (e.offers || []).filter((o) => st.clock - o.at <= XP.OFFER_KEEP_MS);
  // a rich merchant asks for the first piece it passed that can be sold (any piece: what it thought does not matter), else the one this visitor liked best
  const target = v.rich ? r.slots.map((slot) => ({ slot, x: exhibitOf(views[slot]) })).find((t) => t.x && !(t.x.ex.kind === 'beast' && t.x.ex.mut) && e.stands[t.slot]) : null;
  const pickSlot = target ? target.slot : like ? like.slot : -1, pickEx = target ? target.x!.ex : like ? like.ex : null;
  const stand = pickSlot >= 0 ? e.stands[pickSlot] : null;
  const offer = stand && pickEx ? XP.offerOf(v, n, key, st.clock, { slot: pickSlot, id: stand.id, ex: pickEx, extra: stand.extra }, levelOf(st.player)) : null;
  if (offer && offer.rich) { const i = fresh.findIndex((o) => o.slot === offer.slot); if (i >= 0) fresh.splice(i, 1); fresh.push(offer); }   // the merchant's deal is better: it takes the place of another for that piece
  else if (offer && !fresh.some((o) => o.slot === offer.slot)) fresh.push(offer);   // one deal at a time for a piece
  if (fresh.length) e.offers = fresh.slice(-XP.OFFER_MAX); else delete e.offers;
  return true;
}
// Nhập Môn: a job that is true now and not yet paid pays once (fixed numbers, no random draw). Done jobs are remembered in st.starter.
export function starterCheck(st: GameState, rep?: Report) {
  const s = st.starter;
  if (!s || s.done.length >= ST.STARTER.length) return;
  for (const x of ST.STARTER) {
    if (s.done.includes(x.id) || !x.done(st)) continue;
    s.done.push(x.id);
    const r = x.reward;
    if (r.stones) earn(st, r.stones, 'Nhập Môn', rep);
    if (r.taming) { st.inv.taming[0] += r.taming; if (rep) rep.gain.taming += r.taming; }
    if (r.pill) { st.inv.hp[0] += r.pill; if (rep) rep.gain.hp += r.pill; }
    const last = s.done.length === ST.STARTER.length;
    if (last) {   // Lễ Nhập Môn
      const g = ST.GRADUATE;
      if (g.stones) earn(st, g.stones, 'Lễ Nhập Môn', rep);
      if (g.taming) { st.inv.taming[0] += g.taming; if (rep) rep.gain.taming += g.taming; }
      if (g.pill) { st.inv.hp[0] += g.pill; if (rep) rep.gain.hp += g.pill; }
    }
    feed(st, { kind: 'story', text: `Nhập Môn (${s.done.length}/${ST.STARTER.length}): ${x.title}. Thưởng ${ST.rewardText(r)}.${last ? ` Ngươi đã hoàn thành Nhập Môn, nhận Lễ Nhập Môn: ${ST.rewardText(ST.GRADUATE)}.` : ''}` });
    if (rep) rep.highlights.push({ prio: 65, kind: 'quest', text: `Nhập Môn: ${x.title}, +${ST.rewardText(r)}` });
  }
}
function questTamed(st: GameState, spId: string, chips: string[], rep?: Report) {
  const q = ensureQuest(st);
  if (q.sp !== spId) return;
  q.n++;
  if (q.done || q.n < q.need) return;
  const day = q.day;
  q.done = true;
  st.questDone = questCount(st) + 1;
  st.questDays = [...(st.questDays || []).filter((d) => d !== day), day].slice(-30);
  q.reward = Math.round(cultThreshold(levelOf(st.player)) * B.questCultPct);
  st.player.cp += q.reward; if (rep) rep.cp += q.reward;
  chips.push(`Nhiệm vụ ngày xong: +${q.reward} Tu Vi`);
  feed(st, { kind: 'story', text: `Nhiệm vụ hôm nay hoàn thành: thu phục ${q.need} ${SP(spId).name}. Thưởng ${q.reward.toLocaleString('vi-VN')} Tu Vi${q.old ? ' và một pháp khí hạng Địa' : ''}.` });
  if (rep) rep.highlights.push({ prio: 70, kind: 'quest', text: `Hoàn thành nhiệm vụ ngày: +${q.reward} Tu Vi${q.old ? ', +1 pháp khí Địa' : ''}` });
  advance(st, rep);
  if (q.old) {   // the gift is made after the Level may have risen, so it matches the Level the player has now
    const it = genItem(st, levelOf(st.player), 3, undefined, 0, true);
    q.gift = it.name;
    chips.push(`Nhiệm vụ ngày: +1 pháp khí hạng Địa`);
    giveItem(st, it, rep, 'Thưởng nhiệm vụ: ');
  }
}
function rollTame(st: GameState, m: Beast, sp: C.Species, grade: number, chips: string[], rep?: Report, log?: string[]): boolean {
  st.inv.taming[grade]--;
  const pt = tameProb(st, sp, m, grade);
  if (rep) { rep.used.taming++; rep.tameTry++; }
  if (next(st.streams, 'tame') < pt) {
    const e = st.best[sp.id], first = e.tamed === 0;
    st.beasts.push(m); e.tamed++; if (m.mut) e.mutTamed++;
    if (rep) { rep.tamed++; if (m.mut) rep.mutTamed++; if (first) rep.highlights.push({ prio: 10, kind: 'species', text: `Lần đầu thu phục ${sp.name}`, beast: m }); }
    chips.push(`Thu phục thành công (${Math.round(pt * 100)}%)`);
    questTamed(st, sp.id, chips, rep);
    taskHit(st, { kind: 'tame', el: sp.el }, rep);
    if (rep && m.mut) {
      // one card for one creature: this replaces the "met it" card (and the "first of its species" card) the same Dị Biến already has in this report
      rep.highlights = rep.highlights.filter((h) => !(h.beast && (h.beast === m || h.beast.id === m.id)));
      rep.highlights.push({ prio: 95, kind: 'mutation', text: `Thu phục ${m.name} Dị Biến!${first ? ' Cũng là lần đầu thu phục loài này.' : ''}`, beast: m, log });
    }
    return true;
  }
  chips.push(`Thu phục thất bại (${Math.round(pt * 100)}%)`);
  return false;
}
// After a Victory over a Monster. Auto_Tame on: the filter decides. Auto_Tame off: a notable creature (Dị Biến, Tinh Anh, very small or large, new species) asks the player.
export function tryTame(st: GameState, m: Beast, sp: C.Species, chips: string[], rep?: Report, log?: string[]): TameNote | null {
  if (tutorTame(st)) {   // always asked, whatever the settings; it cannot be skipped and does not time out; a talisman is given if there is none
    if (st.inv.taming.every((n) => n <= 0)) { st.inv.taming[0]++; if (rep) rep.gain.taming++; chips.push('Thiên Đạo tặng một Khế Ước Phù'); }
    st.decision = { id: ++st.uid, kind: 'tame', beast: m, log: log || [], tutor: true };
    chips.push('Thu phục chắc chắn thành công, hãy dùng Khế Ước Phù');
    return null;
  }
  if (st.set.autoTame) {
    if (!matchesFilter(st, m, sp)) return null;
    if (st.beasts.length >= B.penCapacity) return missed(m, 'pen', chips, rep, log);
    const g = autoTalisman(st, m, chips);
    if (g < 0) return missed(m, 'tal', chips, rep, log);
    const pct = tamePct(st, m, sp, g);
    return tameNote(m, g, rollTame(st, m, sp, g, chips, rep, log), pct);
  }
  if (!notable(st, m)) return null;
  if (st.beasts.length >= B.penCapacity) return missed(m, 'pen', chips, rep, log);
  if (st.inv.taming.every((n) => n <= 0)) autoBuyTal(st, st.set.tame.grade, chips);
  if (st.inv.taming.every((n) => n <= 0)) return missed(m, 'tal', chips, rep, log);
  st.tames = [...(st.tames || []), { id: ++st.uid, kind: 'tame' as const, beast: m, log: [] }].slice(-B.tameQueueMax);
  chips.push('Đang chờ ngươi thu phục');
  return null;
}

// One drop roll from the Zone's Drop_Table (Requirement 20.1 to 20.5). Returns a chip for what was given.
function dropOnce(st: GameState, zone: C.Zone, srcLevel: number, luckBonus: number, rep: Report | undefined, from: string, chips: string[]) {
  const g = st.streams, table = zone.drop;
  const e = table[weighted(g, 'loot', table.map((x) => x.w))];
  switch (e.kind) {
    case 'item': { const it = genItem(st, srcLevel, undefined, undefined, luckBonus); giveItem(st, it, rep, from); taskHit(st, { kind: 'item', tier: it.tier, slot: it.slot, base: it.base }, rep); break; }
    case 'stones': { const x = earn(st, int(g, 'loot', e.q[0], e.q[1]) * Math.max(1, Math.floor(srcLevel / 2)), 'drop', rep); chips.push(`+${x} Linh Thạch`); break; }
    case 'taming': { const x = int(g, 'loot', e.q[0], e.q[1]); st.inv.taming[e.grade] += x; if (rep) rep.gain.taming += x; chips.push(`+${x} Khế Ước Phù`); break; }
    case 'pill': { const x = int(g, 'loot', e.q[0], e.q[1]), gr = Math.max(e.grade, zone.pill ?? 0) >= 2 && next(g, 'loot') < B.pillTopDrop ? 2 : Math.min(1, Math.max(e.grade, zone.pill ?? 0)); st.inv.hp[gr] += x; if (rep) rep.gain.hp += x; chips.push(`+${x} Hồi Khí Đan${gr ? ` hạng ${gr + 1}` : ''}`); break; }   // the grade is the zone's (Zone.pill)
    case 'material': { const m = zone.materials[weighted(g, 'loot', zone.materials.map((x) => x.w))]; const x = int(g, 'loot', e.q[0], e.q[1]); st.inv.mat[m.id] = (st.inv.mat[m.id] || 0) + x; if (rep) rep.mats[m.id] = (rep.mats[m.id] || 0) + x; chips.push(`+${x} ${C.MAT(m.id).name}`); break; }
    default: break;
  }
}
const rollDrops = (st: GameState, zone: C.Zone, srcLevel: number, n: number, luckBonus: number, rep: Report | undefined, from: string, chips: string[]) => { for (let k = 0; k < n; k++) dropOnce(st, zone, srcLevel, luckBonus, rep, from, chips); };

function victory(st: GameState, zone: C.Zone, ph: C.Phenomenon | null, level: number, rep: Report | undefined, chips: string[], mult = 1, book?: { el?: string; cls?: string; boost: number }): PB.PetSeen | undefined {
  st.kills++; if (rep) rep.wins++;
  const v = earn(st, Math.round(B.victoryRewardPerLevel * level * mult), 'victory', rep); chips.push(`+${v} Linh Thạch`);
  // what the fight taught: a few ticks of Tu Vi, more from a higher foe (a high Level asks far more Tu Vi to climb, so the reward grows with it)
  const pl = levelOf(st.player), gap = Math.max(-B.victoryCultGapMax, Math.min(B.victoryCultGapMax, (level - pl) * B.victoryCultGap));
  const cp = Math.round(cultRate(pl) * (B.victoryCultTicks + B.victoryCultPerLevel * level) * (1 + gap) * mult);
  if (cp > 0) { st.player.cp += cp; if (rep) rep.cp += cp; chips.push(`+${cp.toLocaleString('vi-VN')} Tu Vi`); advance(st, rep); }
  rollDrops(st, zone, level, B.dropRollCount + (mult > 1 ? 1 : 0), (ph && ph.luck) || 0, rep, '', chips);
  if (book) { rollBook(st, book, level, rep, chips); rollMethod(st, level, rep, chips); }
  return petAfterWin(st, rep, chips, v, cp);
}
function runMonster(st: GameState, zone: C.Zone, ph: C.Phenomenon | null, rep?: Report) {
  const S = pstats(st), L = levelOf(st.player);
  const m = genBeast(st, zone, ph, L, rep), sp = SP(m.sp);
  if (rep) { rep.encounters++; rep.enc.monster++; if (m.mut) rep.highlights.push({ prio: 90, kind: 'mutation', text: `Gặp ${m.name} Dị Biến!`, beast: m }); }
  const r = fightCore(st, S, { name: m.name, stats: m.stats, el: sp.el, skills: m.skills, level: m.level }, bestParty(st), 1, arenaFor(zone.id, st.tick), petGuard(st));
  const chips: string[] = [];
  let tn: TameNote | null = null, pet = petSeen(st);
  if (r.outcome === 'win') { pet = victory(st, zone, ph, m.level, rep, chips, m.elite ? B.eliteRewardMult : 1, { el: sp.el[0], boost: m.elite || m.mut ? B.bookEliteMult : 1 }); taskHit(st, { kind: 'win', el: sp.el, elite: !!m.elite }, rep); tn = tryTame(st, m, sp, chips, rep, r.log); }
  else if (r.outcome === 'lose') { defeated(st); if (rep) rep.losses++; } else if (rep) rep.draws++;
  feedTame(st, tn);   // the taming result is its own row, just under the fight it came from
  feed(st, { kind: 'monster', text: '', beast: m, outcome: r.outcome, chips, log: r.log, ...(pet ? { pet } : {}) });   // always the LAST row of its fight: the client reveals the rows of a fight up to this id
}
// Defeat: Recovery_State and Thương Thế (lower atk, def and spd for a while).
function defeated(st: GameState) { st.recovery = true; st.player.injury = B.injuryTicks; }
const powerOf = (stats: number[]) => stats[2] + stats[3] + stats[4] + Math.round(stats[0] / 8);
export function makeNpc(st: GameState, zone: C.Zone): NpcFoe {
  const g = st.streams, L = levelOf(st.player);
  const elite = next(g, 'gen') < B.eliteChance;
  const level = clamp(L + int(g, 'gen', B.npcLevelBonus[0] - 1, B.npcLevelBonus[1]), zone.lv[0], Math.min(zone.lv[1], B.playableLevelCap));
  const pers = int(g, 'gen', 0, C.PERS.length - 1);
  const el = shuffle(g, 'gen', C.EO).slice(0, weighted(g, 'gen', B.linhCountWeights) + 1);
  const name = `${pick(g, 'gen', C.NPC_TITLES)} ${pick(g, 'gen', C.FAMILY)} ${pick(g, 'gen', C.SYL1)}`;
  const stats = [0, 1, 2, 3, 4].map((i) => Math.max(1, Math.round(baseStat(level, i) * (1 + TUNE.z * level) * (1 + C.PERS[pers].dev[i]) * (0.95 + next(g, 'gen') * 0.1) * (elite ? B.eliteStatMult : 1))));
  return { name, level, el, stats, pers, power: powerOf(stats), elite: elite || undefined };
}
// The fight against a Tu Sĩ, after it was accepted or when Auto Fight is on.
function fightNpc(st: GameState, zone: C.Zone, ph: C.Phenomenon | null, npc: NpcFoe, rep?: Report) {
  const S = pstats(st);
  if (rep) { rep.encounters++; rep.enc.npc++; }
  const r = fightCore(st, S, { name: npc.name, stats: npc.stats, el: npc.el, level: npc.level, skills: A.npcSkills(npc.name, npc.el) }, bestParty(st), 1, arenaFor(zone.id, st.tick), petGuard(st));
  const chips: string[] = [];
  let pet = petSeen(st);
  if (r.outcome === 'win') { pet = victory(st, zone, ph, npc.level, rep, chips, B.npcRewardMult * (npc.elite ? 1.3 : 1), { cls: A.npcClass(npc.name), boost: npc.elite ? B.bookEliteMult : 1 }); taskHit(st, { kind: 'npc' }, rep); }
  else if (r.outcome === 'lose') {
    defeated(st); if (rep) rep.losses++;
    const lost = Math.min(st.stones, Math.floor(st.stones * B.robPctOnNpcDefeat));
    if (lost > 0) { spend(st, lost, 'robbed'); if (rep) rep.robbed += lost; chips.push(`Bị cướp ${lost} Linh Thạch`); }
  } else if (rep) rep.draws++;
  const res = r.outcome === 'win' ? 'Thắng' : r.outcome === 'lose' ? 'Bại' : 'Hòa';
  feed(st, { kind: 'npc', text: `${npc.elite ? 'Tinh Anh ' : ''}${npc.name} (Lv${npc.level}, ${npc.el.join('/')}) ${pick(st.streams, 'gen', C.NPC_LINES)}. ${res}.`, outcome: r.outcome, chips, log: r.log, ...(pet ? { pet } : {}) });
}
function runNpc(st: GameState, zone: C.Zone, ph: C.Phenomenon | null, rep?: Report) {
  const npc = makeNpc(st, zone);
  if (st.set.autoFight) return fightNpc(st, zone, ph, npc, rep);
  st.decision = { id: ++st.uid, kind: 'npc', npc };   // the player chooses: fight or avoid
  feed(st, { kind: 'npc', text: `${npc.name} (Lv${npc.level}) chặn đường. Chờ ngươi quyết định.`, chips: [] });
}
function runResource(st: GameState, zone: C.Zone, rep?: Report) {
  const g = st.streams;
  const m = zone.materials[weighted(g, 'enc', zone.materials.map((x) => x.w))], q = int(g, 'enc', m.q[0], m.q[1]);
  st.inv.mat[m.id] = (st.inv.mat[m.id] || 0) + q;
  if (rep) { rep.encounters++; rep.enc.resource++; rep.mats[m.id] = (rep.mats[m.id] || 0) + q; }
  feed(st, { kind: 'resource', text: `Hái được ${C.MAT(m.id).name}`, chips: [`+${q} ${C.MAT(m.id).name}`] });
  taskHit(st, { kind: 'res' }, rep);
}
function runEvent(st: GameState, zone: C.Zone, ph: C.Phenomenon | null, rep?: Report) {
  const g = st.streams, L = levelOf(st.player), S = pstats(st);
  const keepRecent = Math.max(0, B.eventDistinctWindow - 1);
  let pool = zone.events.map((id) => C.EVENTS.find((e) => e.id === id)!).filter((e) => e && e.lv[0] <= L && L <= e.lv[1]);
  const fresh = pool.filter((e) => !st.recent.includes(e.id));
  if (fresh.length > 0) pool = fresh;
  const ev = pick(g, 'event', pool);
  st.recent.push(ev.id); while (st.recent.length > keepRecent) st.recent.shift();
  const o = ev.out[weighted(g, 'event', ev.out.map((x) => x.w))];
  const chips: string[] = [];
  if (rep) { rep.encounters++; rep.enc.event++; }
  if (o.cpTicks) { const x = cultRate(L) * o.cpTicks; st.player.cp += x; if (rep) rep.cp += x; chips.push(`+${x} Tu Vi`); advance(st, rep); }
  if (o.heal) { st.player.hp = S.maxHp; chips.push('Hồi đầy sinh lực'); }
  if (o.stonesPerLv) { const x = earn(st, int(g, 'event', o.stonesPerLv[0], o.stonesPerLv[1]) * L, 'event', rep); chips.push(`+${x} Linh Thạch`); }
  if (o.taming) { const x = int(g, 'event', o.taming[0], o.taming[1]); st.inv.taming[0] += x; if (rep) rep.gain.taming += x; chips.push(`+${x} Khế Ước Phù`); }
  if (o.hurtPct) { const x = Math.min(st.player.hp - 1, Math.floor(S.maxHp * o.hurtPct)); st.player.hp -= Math.max(0, x); chips.push(`-${Math.max(0, x)} Sinh Lực`); }
  if (o.injure) { st.player.injury = Math.max(st.player.injury || 0, o.injure); chips.push('Thương Thế'); }
  if (o.robPct) { const x = Math.floor(st.stones * o.robPct); if (x > 0) { spend(st, x, 'robbed'); if (rep) rep.robbed += x; chips.push(`-${x} Linh Thạch`); } }
  feed(st, { kind: 'event', text: ev.text, chips });
  if (o.drops) rollDrops(st, zone, L, o.drops, (ph && ph.luck) || 0, rep, 'Kỳ ngộ: ', chips);
  if (rep && ev.rare) rep.highlights.push({ prio: 40, kind: 'event', text: ev.text });
  else if (rep && !ev.bad) rep.highlights.push({ prio: 10, kind: 'event', text: ev.text });
  taskHit(st, { kind: 'ev' }, rep);
}
export function encounterWeights(zone: C.Zone, ph: C.Phenomenon | null, dropEvent = false): number[] {
  const m: C.Phenomenon['enc'] = (ph && ph.enc) || {};
  const boost = dropEvent ? B.dropEventMonsterMult : 1;   // the Thiên/Tiên event runs here: Linh Thú come 50% more often, so the Tu Sĩ and the events are met less often
  return [zone.enc.monster * (m.monster ?? 1) * boost, zone.enc.npc * (m.npc ?? 1), zone.enc.resource * (m.resource ?? 1), zone.enc.event * (m.event ?? 1)];
}

export const upkeepDue = (st: Pick<GameState, 'beasts'>) => st.beasts.reduce((a, b) => a + Math.ceil(b.level / B.upkeepLevelDiv), 0);

// ---------- the tick
export function tick(st: GameState, rep?: Report) {
  const startMs = st.clock;
  st.clock += B.tickSec * 1000; st.tick++;
  if (rep) rep.ticks++;
  if (!st.album) X.backfill(st);
  const p = st.player, zone = C.ZONE(st.zone), ph = phenomenonAt(zone.id, startMs);
  const S0 = pstats(st), L0 = levelOf(p), mode0 = st.set.mode, demon = p.heartDemon > 0;
  if (rep && ph && !ph.id.startsWith('week:')) rep.phen[ph.name] = (rep.phen[ph.name] || 0) + 1;
  if (rep && st.recovery) rep.recoveryTicks++;
  // Dốn Ngộ is decided at the start of the tick, in Retreat_Mode only
  const epi = mode0 === 'retreat' && next(st.streams, 'cult') < B.epiphanyP;
  // a taming question saved before the waiting line existed (it held the journey and lapsed on its own) joins the line
  const dq = st.decision;
  if (dq && dq.kind === 'tame' && !dq.tutor) { st.tames = [...(st.tames || []), { id: dq.id, kind: 'tame' as const, beast: dq.beast, log: [] }].slice(-B.tameQueueMax); st.decision = null; }
  if (st.decision) { if (rep) rep.blockedTicks++; }   // the journey waits for the player's answer
  else if (mode0 === 'adventure' && !st.recovery && (tutorTame(st) || next(st.streams, 'enc') < B.encounterChance)) {
    const k = tutorTame(st) ? 0 : weighted(st.streams, 'enc', encounterWeights(zone, ph, dropEventAt(zone.id, startMs)));   // the taming job: a creature every time
    if (k === 0) runMonster(st, zone, ph, rep); else if (k === 1) runNpc(st, zone, ph, rep); else if (k === 2) runResource(st, zone, rep); else runEvent(st, zone, ph, rep);
  }
  hatchEggs(st, rep);   // Linh Sủng: the eggs whose time has come (no random numbers are drawn from the journey's streams)
  ensureTasks(st);
  ensureJobs(st);   // the buyers of Tìm thú, Đặt đan and Nguyên liệu (lib/jobs.ts): same rule as the line below
  ensureWork(st);   // the postings of Thú đi làm (lib/work.ts): a new board, or a new posting for each place that is finished
  runExpo(st);   // Triển Lãm (lib/expo.ts): a visitor when it is time (no random numbers are drawn from the journey's streams)
  ensureOrders(st);   // the buyers of Phường Thị (lib/orders.ts): a new board, or a new buyer for each place that is finished (no random numbers are drawn)
  ensureToday(st);   // Hôm Nay: the day's Kỳ Ngộ, the tower's lives and the week (no random numbers are drawn)
  ensureQuest(st);   // today's daily quest exists from the first tick of the day (no random numbers are drawn)
  // daily content: the day's chronicle headline once, and a journey beat every few minutes of adventure (no random numbers, no game numbers change)
  if (!st.decision) {
    const news = D.newsAt(st.clock);
    if (news && st.dailySeen !== news.day) { st.dailySeen = news.day; feed(st, { kind: 'story', text: news.text }); }
    else if (mode0 === 'adventure' && !st.recovery) { const t = D.taleAt(zone.id, st.clock, st.tick); if (t) feed(st, { kind: 'event', text: t }); }
    if (mode0 === 'adventure' && !st.recovery) destinyAt(st, rep);
  }
  // recovery of HP, Auto_Pill, then the Recovery_State check
  const S = pstats(st);
  const regen = mode0 === 'retreat' || st.recovery ? B.recoveryRegen : B.adventureRegen;
  p.hp = Math.min(S.maxHp, p.hp + Math.ceil(S.maxHp * regen));
  if (st.set.autoPill) autoHeal(st, rep);
  if (st.set.mode === 'adventure') {
    const retreat = Math.max(B.minRetreatPct, st.set.retreatPct);   // below this share of health the character never goes out to fight
    if (st.recovery && p.hp >= (S.maxHp * Math.max(retreat + 1, st.set.resumePct)) / 100) st.recovery = false;
    else if (!st.recovery && p.hp < (S.maxHp * retreat) / 100) st.recovery = true;
  } else st.recovery = false;
  // Tu Vi at the end of the tick, from the state at its start
  let g = cultRate(L0) * B.linhSpeedByCount[p.linh.length - 1] * p.purity * (1 + S0.cult / 100) * A.methodSpeed(st.arts.method, p.linh) * zone.density * ((ph && ph.cult) || 1)
    * (mode0 === 'retreat' ? B.retreatCultFactor : B.adventureCultFactor) * (epi ? B.epiphanyMult : 1) * (demon ? B.heartDemonFactor : 1);
  g = Math.round(g);
  if (epi) { feed(st, { kind: 'event', text: 'Đốn Ngộ! Tu vi tăng vọt trong khoảnh khắc.' }); if (rep) { rep.epiphanies++; rep.highlights.push({ prio: 10, kind: 'epiphany', text: 'Đốn Ngộ trong lúc bế quan.' }); } }
  p.cp += g; if (rep) rep.cp += g;
  advance(st, rep);
  starterCheck(st, rep);
  if (p.heartDemon > 0) p.heartDemon--;
  if ((p.injury || 0) > 0) p.injury!--;
  if (st.beasts.length > 0 && st.tick % B.upkeepEveryTicks === 0) {
    const due = upkeepDue(st), paid = Math.min(due, st.stones);
    if (paid > 0) { spend(st, paid, 'upkeep'); if (rep) rep.upkeep += paid; }
  }
  if (!st.set.autoBreak && !st.decision && st.tick >= st.breakSnooze && atBottleneck(st)) st.decision = { id: ++st.uid, kind: 'break' };
  if (st.set.autoBreak && atBottleneck(st) && p.heartDemon <= 0 && p.hp >= B.autoBreakMinHp * S.maxHp && breakthroughP(st, false) >= B.autoBreakMinProb && (!targetIsTribulation(st) || st.inv.trib > 0)) {
    attemptBreakthrough(st, { pill: false, trib: targetIsTribulation(st), src: 'auto' }, rep);
  }
}

// ---------- Linh Sủng (lib/pets.ts)
// The first egg: every character gets one (a new one in newGame, an older one in the server's upgrade()). It opens after PET.hatchTicks of game time.
export function giftEgg(st: GameState) {
  if (st.pets) return;
  st.pets = PB.newBox();
  st.pets.eggs.push({ id: ++st.uid, hatch: st.tick + PB.PET.hatchTicks });
}
// After a won fight: the support skill of the one that follows (it never adds to the master's stats), its experience, and now and then a new egg
// while the nest is empty. Whether the skill acts and whether an egg is found come from the seed and the number of wins, not from the journey's streams.
function petAfterWin(st: GameState, rep: Report | undefined, chips: string[], stones: number, cp: number): PB.PetSeen | undefined {
  const box = st.pets;
  if (!box) return undefined;
  const p = PB.following(box);
  const seen: PB.PetSeen | undefined = p ? { sp: p.sp, st: PB.stageOf(p.lv) } : undefined;
  if (p && seen) {
    const s = PB.PSP(p.sp), { luc, man } = PB.petStats(p);
    if (s.kind !== 'shield' && hash01(`${st.seed}|petskill|${st.kills}`) * 100 < man) {   // Huyền Quy acts in the fight itself
      let n = 0;
      if (s.kind === 'heal') {
        const max = pstats(st).maxHp;
        n = Math.min(max - st.player.hp, Math.round(max * luc / 100));
        if (n > 0) { st.player.hp += n; chips.push(`${s.name} hồi ${n.toLocaleString('vi-VN')} Sinh Lực`); }
      } else if (s.kind === 'cult') {
        n = Math.round(cp * luc / 100);
        if (n > 0) { st.player.cp += n; if (rep) rep.cp += n; chips.push(`${s.name} ngộ đạo +${n.toLocaleString('vi-VN')} Tu Vi`); advance(st, rep); }
      } else if (s.kind === 'herb') {
        const have = st.inv.mat.linhthao || 0;
        n = Math.min(luc, B.stackMax - have);
        if (n > 0) { st.inv.mat.linhthao = have + n; if (rep) rep.mats.linhthao = (rep.mats.linhthao || 0) + n; chips.push(`${s.name} hái được +${n.toLocaleString('vi-VN')} Linh Thảo`); }
      } else {
        n = earn(st, Math.round(stones * luc / 100), 'pet', rep);
        if (n > 0) chips.push(`${s.name} chiêu tài +${n.toLocaleString('vi-VN')} Linh Thạch`);
      }
      if (n > 0) { seen.k = s.kind; seen.n = n; }
    }
    const g = PB.gainXp(box, PB.PET.xpPerWin, levelOf(st.player));
    if (g.stage) {
      const t = `${PB.PSP(p.sp).name} hóa thành ${PB.STAGES[PB.stageOf(p.lv)].name}!`;
      feed(st, { kind: 'event', text: t });
      if (rep) rep.highlights.push({ prio: 70, kind: 'pet', text: t });
    }
  }
  if (box.eggs.length < PB.PET.eggMax && hash01(`${st.seed}|petegg|${st.kills}`) < PB.PET.eggDropP) {   // one egg at a time
    box.eggs.push({ id: ++st.uid, hatch: st.tick + PB.PET.hatchTicks });
    chips.push('Nhặt được Linh Noãn');
    if (rep) rep.highlights.push({ prio: 60, kind: 'pet', text: 'Nhặt được một Linh Noãn, cầm lên thấy ấm như hơi thở. Ấp xong nó sẽ nhập vào tâm ngươi.' });
  }
  return seen;
}
// What the Linh Sủng that follows brings into a journey fight (Hộ Chủ): its name and the share of Sinh Lực it heals after each round.
// Huyền Quy (kind shield) adds its defence: cut = Linh Lực % less damage on every hit, block = whether it takes one whole blow in this fight (Linh Mẫn %).
interface PetInFight { n: string; pct: number; cut?: number; block?: boolean; skill?: string }
function petGuard(st: GameState): PetInFight | null {
  const p = PB.following(st.pets);
  if (!p) return null;
  const s = PB.PSP(p.sp), g: PetInFight = { n: s.name, pct: PB.guardPct(p.lv) };
  if (s.kind === 'shield') {
    const { luc, man } = PB.petStats(p);
    g.cut = luc; g.skill = s.skill;
    g.block = hash01(`${st.seed}|petblock|${st.tick}|${st.kills}|${st.feed[0]?.id ?? 0}`) * 100 < man;   // not from the journey's streams
  }
  return g;
}
// The Linh Sủng that follows, for a fight row that was not won (it was there, its skill did not act).
function petSeen(st: GameState): PB.PetSeen | undefined {
  const p = PB.following(st.pets);
  return p ? { sp: p.sp, st: PB.stageOf(p.lv) } : undefined;
}
// The Level 1 Linh Lực and Linh Mẫn of what an egg opens into: from the seed and the egg's id, like the species.
const petRoll = (st: GameState, sp: string, egg: number) => PB.rollBase(sp, hash01(`${st.seed}|petroll|${egg}|luc`), hash01(`${st.seed}|petroll|${egg}|man`));
// A save from before the rolls (2026-11-29): each Linh Sủng it holds gets its own, once.
export function rollOldPets(st: GameState) {
  for (const p of st.pets?.list || []) {
    const s = PB.PSP(p.sp), out = (v: number | undefined, r: [number, number, number]) => v === undefined || v < r[0] || v > r[1];
    if (out(p.luc, s.luc) || out(p.man, s.man)) Object.assign(p, petRoll(st, p.sp, p.id));   // never rolled, or rolled for an older range (Huyền Quy, 2026-12-02)
  }
}
// Only the first egg of the list is in the nest. When it opens, the next one (a save from before the one-egg rule may hold a few) goes in and starts its time.
function hatchEggs(st: GameState, rep?: Report) {
  const box = st.pets;
  while (box && box.eggs.length && box.eggs[0].hatch <= st.tick) {
    const e = box.eggs.shift()!;
    if (box.eggs.length) box.eggs[0].hatch = Math.max(box.eggs[0].hatch, st.tick + PB.PET.hatchTicks);
    const sp = PB.hatchSpecies(hash01(`${st.seed}|pethatch|${e.id}`));
    const roll = petRoll(st, sp, e.id);
    const same = box.list.find((p) => p.sp === sp);
    let t: string;
    if (same || box.list.length >= PB.PET.listMax) {
      // a species already owned (or a full home): the egg's spirit goes into the one of that species instead of a second copy.
      // That one keeps the better of each roll, so a second egg is never wasted.
      const into = same || box.list[0];
      PB.addXp(into, PB.PET.dupXp, levelOf(st.player));
      const better: string[] = [];
      if (same) {
        const a = PB.petStats(into);
        into.luc = Math.max(into.luc ?? 0, roll.luc); into.man = Math.max(into.man ?? 0, roll.man);
        const b = PB.petStats(into);
        if (b.luc > a.luc) better.push(`Linh Lực ${a.luc} → ${b.luc}`);
        if (b.man > a.man) better.push(`Linh Mẫn ${a.man}% → ${b.man}%`);
      }
      t = PB.hatchSayAgain(sp, PB.PSP(into.sp).name, better.join(', '));
      box.log = [{ at: st.clock, sp, into: into.sp, better: better.join(', ') || undefined }, ...(box.log || [])].slice(0, PB.PET.logMax);
    } else {
      const p: PB.Pet = { id: ++st.uid, sp, lv: 1, xp: 0, ...roll };
      box.list.push(p);
      if (box.on === null) box.on = p.id;   // the first one follows at once
      box.news = [...(box.news || []), p.id].slice(-3);   // the player watches it come in (the hatching scene)
      t = PB.hatchSay(sp, box.on === p.id);
      box.log = [{ at: st.clock, sp }, ...(box.log || [])].slice(0, PB.PET.logMax);
    }
    feed(st, { kind: 'event', text: t });
    if (rep) rep.highlights.push({ prio: 80, kind: 'pet', text: t });
  }
}
// The hatching scene of a new Linh Sủng has been watched (or skipped): it is not shown again, on any device.
export function petMet(st: GameState, id: number): Res {
  const box = st.pets;
  if (!box || !box.news || !box.news.includes(id)) return fail('E_NOT_FOUND', 'Không có Linh Sủng mới này.');
  box.news = box.news.filter((x) => x !== id);
  if (!box.news.length) delete box.news;
  return ok('');
}
// Which Linh Sủng follows. Changing it shows at once and says nothing (the slot is the confirmation). It never touches the master's stats.
export function petOn(st: GameState, id: number): Res {
  const box = st.pets;
  if (!box || !box.list.some((p) => p.id === id)) return fail('E_NOT_FOUND', 'Không có Linh Sủng này.');
  box.on = id;
  return ok('');
}
export function petOff(st: GameState): Res {
  if (!st.pets || st.pets.on === null) return fail('E_BAD_REQUEST', 'Không có Linh Sủng nào đang đi theo.');
  st.pets.on = null;
  return ok('');
}

// ---------- Hôm Nay (lib/today.ts): Tháp Thử Luyện, Kỳ Ngộ with a choice, the stance for Phó Bản and the weekly goal. All of them wait for the server.
function ensureToday(st: GameState) {
  const day = D.dayKey(st.clock), w = W.weekIndex(st.clock);
  st.tower = TD.towerOn(st.tower, day, levelOf(st.player));   // the same object when nothing changes
  st.fates = TD.fatesOn(st.fates, day, st.seed);   // returns the same object when the day has had its share
  if (!st.weekGoal || st.weekGoal.w !== w) st.weekGoal = TD.weekOn(st.weekGoal, w);
}
/** The player did something today: the day counts towards the week's goal. */
export function markDay(st: GameState) {
  ensureToday(st);
  const day = D.dayKey(st.clock), g = st.weekGoal!;
  if (!g.days.includes(day)) g.days = [...g.days, day];
}
const grantGoods = (st: GameState, goods: { key: string; qty: number }[], out: string[]) => {
  for (const x of goods) { const info = stackInfo(x.key); if (info && giveStack(st, x.key, x.qty)) out.push(`+${x.qty} ${info.name}`); }
};
/** The Linh Thú that go up the tower: the ones picked (those still in the pen), the free places filled with the strongest. */
export function towerParty(st: Pick<GameState, 'beasts' | 'tower'>): Beast[] {
  const picked = (st.tower?.team || []).map((id) => st.beasts.find((b) => b.id === id)).filter((b): b is Beast => !!b).slice(0, B.maxParty);
  const rest = st.beasts.filter((b) => !picked.includes(b)).sort((a, b) => b.power - a.power);
  return [...picked, ...rest].slice(0, B.maxParty);
}
/** Pick the tower's Linh Thú (at most Party size; an empty list goes back to the strongest). */
export function setTowerTeam(st: GameState, ids: unknown): Res {
  if (!Array.isArray(ids) || ids.length > B.maxParty || new Set(ids).size !== ids.length || ids.some((id) => !st.beasts.some((b) => b.id === id))) return fail('E_BAD_REQUEST');
  const t = TD.towerOn(st.tower, D.dayKey(st.clock), levelOf(st.player)), { team: _old, ...rest } = t;
  st.tower = ids.length ? { ...rest, team: ids as number[] } : rest;
  return ok('');
}
/** One try at the next floor. The fight is on a die of its own (the journey's streams are not touched) and costs nothing but a life when it is lost. */
export function towerFight(st: GameState): Res {
  ensureToday(st);
  const t = st.tower!, day = t.day;
  if (t.best >= TD.TOWER.floors) return fail('E_TOWER_TOP');
  if (t.lives <= 0) return fail('E_TOWER_LIVES');
  if (t.climbed >= TD.TOWER.perDay) return fail('E_TOWER_DAY');
  const floor = t.best + 1, foe = TD.towerFoe(floor), rule = TD.ruleOfDay(day), S = pstats(st);
  t.tries++;
  const arena = { streams: newStreams(O.hash32(`tower|${worldSeed()}|${st.seed}|${day}|${floor}|${t.tries}`)), player: { ...st.player, hp: S.maxHp }, eq: st.eq, arts: st.arts } as unknown as GameState;
  const alone = rule.id === 'solo';
  const r = fightCore(arena, S, { name: foe.name, stats: foe.stats, el: foe.el, level: foe.level }, alone ? [] : towerParty(st), 1, null, alone || rule.id === 'noheal' ? null : petGuard(st), rule);
  const got: string[] = [];
  if (r.outcome === 'win') {
    t.best = floor; t.climbed++;
    const rw = TD.towerReward(floor);
    got.push(`+${earn(st, rw.stones, 'tower').toLocaleString('vi-VN')} Linh Thạch`);
    grantGoods(st, rw.goods, got);
    if (rw.item !== undefined) { const it = giftItem(st, rw.item, C.SLOTS[O.hash32(`tower|slot|${st.seed}|${floor}`) % C.SLOTS.length], levelOf(st.player), `tower|${st.seed}|${floor}`); giveItem(st, it, undefined, 'Tháp Thử Luyện: '); got.push(it.name); }
    if (floor % 10 === 0) feed(st, { kind: 'story', text: `Vượt tầng ${floor} Tháp Thử Luyện.` });
  } else t.lives--;
  markDay(st);
  return ok(r.outcome === 'win' ? `Vượt tầng ${floor}.` : `Chưa qua được tầng ${floor}.`, { floor, outcome: r.outcome, log: r.log, foe: foe.name, got });
}
/** Answer one of the waiting Kỳ Ngộ: the safe way, or the risky one (its odds are shown to the player beforehand). */
export function fateChoose(st: GameState, id: unknown, risk: unknown): Res {
  ensureToday(st);
  const box = st.fates!, open = box.list.find((x) => x.id === id), f = open && TD.FATE(open.k);
  if (!open || !f) return fail('E_NOT_FOUND', 'Kỳ ngộ này đã qua.');
  if (typeof risk !== 'boolean') return fail('E_BAD_REQUEST');
  const L = levelOf(st.player), S = pstats(st), got: string[] = [];
  const win = !risk || hash01(`fate|${worldSeed()}|${st.seed}|${open.id}`) < TD.fateOdds(f, st.player.linh);
  box.list = box.list.filter((x) => x !== open);
  const gain = !risk ? f.safe.gain : win ? f.risk.gain : null;
  if (gain) {
    if (gain.stones) got.push(`+${earn(st, gain.stones * L, 'fate').toLocaleString('vi-VN')} Linh Thạch`);
    const goods: { key: string; qty: number }[] = [];
    if (gain.taming) goods.push({ key: 'shop:taming0', qty: gain.taming });
    if (gain.tamingHigh) goods.push({ key: 'shop:taming1', qty: gain.tamingHigh });
    if (gain.pill) goods.push({ key: 'shop:hp0', qty: gain.pill });
    if (gain.pillHigh) goods.push({ key: 'shop:hp1', qty: gain.pillHigh });
    if (gain.mats) { const z = C.ZONE(st.zone), m = z.materials[O.hash32(`fate|mat|${st.seed}|${open.id}`) % z.materials.length]; goods.push({ key: `mat:${m.id}`, qty: gain.mats }); }
    grantGoods(st, goods, got);
    if (gain.item !== undefined) { const it = giftItem(st, gain.item, C.SLOTS[O.hash32(`fate|slot|${st.seed}|${open.id}`) % C.SLOTS.length], L, `fate|${st.seed}|${open.id}`); giveItem(st, it, undefined, 'Kỳ ngộ: '); got.push(it.name); }
    if (gain.cp) { const x = cultRate(L) * gain.cp; st.player.cp += x; got.push(`+${x.toLocaleString('vi-VN')} Tu Vi`); advance(st); }
  } else {
    const loss = f.risk.loss;
    if (loss.hp) { const x = Math.max(0, Math.min(st.player.hp - 1, Math.floor(S.maxHp * loss.hp))); st.player.hp -= x; got.push(`-${x} Sinh Lực`); }
    if (loss.injury) { st.player.injury = Math.max(st.player.injury || 0, B.injuryTicks); got.push('Thương Thế'); }
    if (loss.stones) { const x = Math.floor(st.stones * loss.stones); if (x > 0) { spend(st, x, 'robbed'); got.push(`-${x.toLocaleString('vi-VN')} Linh Thạch`); } }
    if (loss.cp) { const x = Math.min(Math.floor(st.player.cp), cultRate(L) * loss.cp); st.player.cp -= x; if (x > 0) got.push(`-${x.toLocaleString('vi-VN')} Tu Vi`); }
  }
  box.done = [...box.done, { k: f.id, risk, win, got }];
  markDay(st);
  return ok(!risk ? f.safe.text : win ? f.risk.win : f.risk.lose, { k: f.id, risk, win, got });
}
export function setStance(st: GameState, day: string, s: unknown): Res {
  if (!TD.STANCES.some((x) => x.id === s)) return fail('E_BAD_REQUEST');
  st.raidPlan = { day, s: s as TD.Stance };
  markDay(st);
  return ok(`Thế trận hôm nay: ${TD.stanceName(s as TD.Stance)}.`);
}
/** Open one weekly chest: a Địa artifact, Linh Thạch, Khế Ước Phù and a Linh Noãn (Linh Thạch instead when the nest is full). */
export function weekChest(st: GameState): Res {
  ensureToday(st);
  const g = st.weekGoal!;
  if (TD.chestsReady(g) <= 0) return fail('E_WEEK_NOT_READY');
  if (g.owed > 0) g.owed--; else g.got = true;
  const L = levelOf(st.player), W_ = TD.WEEK_CHEST, got: string[] = [];
  const key = `week|${st.seed}|${g.w}|${g.owed}|${st.uid}`;
  const it = giftItem(st, W_.item, C.SLOTS[O.hash32(`${key}|slot`) % C.SLOTS.length], L, key);
  giveItem(st, it, undefined, 'Rương tuần: '); got.push(it.name);
  let stones = W_.stonesPerLv * L;
  if (st.pets && st.pets.eggs.length < PB.PET.eggMax) { st.pets.eggs.push({ id: ++st.uid, hatch: st.tick + PB.PET.hatchTicks }); got.push('Linh Noãn'); } else stones *= 2;
  got.push(`+${earn(st, stones, 'week_chest').toLocaleString('vi-VN')} Linh Thạch`);
  grantGoods(st, [{ key: 'shop:taming1', qty: W_.taming }], got);
  feed(st, { kind: 'story', text: 'Mở Rương Tuần.' });
  return ok('Đã mở Rương Tuần.', { got });
}

// ---------- state
export function defaultSettings(): Settings {
  const d = B.defaults;
  return { mode: 'adventure', autoTame: d.autoTame, autoEquip: d.autoEquip, autoBreak: d.autoBreak, autoPill: d.autoPill, autoFight: d.autoFight, autoLearn: d.autoLearn, autoBuyPill: d.autoBuyPill, autoBuyTal: d.autoBuyTal, retreatPct: d.retreatPct, resumePct: d.resumePct, dissolveMax: d.dissolveMax, tame: { mode: 'all', mut: true, strong: false, pick: false, species: [], grade: 0 } };
}
export function newGame(seed = Math.floor(Math.random() * 2 ** 31), gender?: 'f' | 'm', now = Date.now(), email?: string, guest = false): GameState {
  const streams = newStreams(seed);
  const n = weighted(streams, 'gen', B.linhCountWeights) + 1;
  const linh = shuffle(streams, 'gen', C.EO).slice(0, n);
  const player: Player = {
    look: makeLook(streams, gender),
    origin: int(streams, 'gen', 0, C.ORIGINS.length - 1),
    name: `${pick(streams, 'gen', C.FAMILY)} ${pick(streams, 'gen', C.SYL1)} ${pick(streams, 'gen', C.SYL2)}`,
    dao: next(streams, 'gen') < 0.3 ? pick(streams, 'gen', C.DAO) : '', linh, purity: Math.round((0.5 + next(streams, 'gen') * 0.5) * 100) / 100,
    pers: int(streams, 'gen', 0, C.PERS.length - 1), realm: 0, sub: 0, cp: 0, hp: 1, heartDemon: 0,
  };
  // a guest has the same three for everybody (the rolls above are still drawn, so the other streams stay as they were); its own come when an e-mail is linked
  if (guest) { const f = C.GUEST_FATE; player.origin = f.origin; player.linh = [...f.linh]; player.purity = f.purity; player.pers = f.pers; player.guestFate = true; }
  const st: GameState = {
    v: 2, seed, streams, tick: 0, clock: now, uid: 0, settleSeq: 0, player, bag: [], stash: [], eq: Object.fromEntries(C.SLOTS.map((s) => [s, null])), beasts: [], best: {},
    stones: 0, inv: { taming: [0, 0, 0, 0], hp: [0, 0, 0], bt: B.shop.breakthrough.map(() => 0), trib: 0, mat: {}, books: {} }, arts: { learned: [], loadout: {}, methods: [A.STARTER_METHOD], method: A.STARTER_METHOD }, pity: { mut: 0, item: 0 }, set: defaultSettings(), recovery: false, zone: C.START_ZONE,
    feed: [], recent: [], kills: 0, pend: {}, ledger: [], ledgerBase: 0, ledgerDaily: [], reqs: {}, reports: [], auditQ: [], decision: null, breakSnooze: 0, starter: { done: [] },
  };
  const origin = C.ORIGINS[player.origin];
  earn(st, B.startingStones + origin.stones, 'starting_grant');
  st.inv.taming[0] = B.startingTaming + origin.talis; st.inv.hp[0] = B.startingHpPills;
  st.eq.Weapon = genItem(st, 1, 0, 'Weapon', 0, true); st.eq.Robe = genItem(st, 1, 0, 'Robe', 0, true);
  // the đạo hiệu belongs to the e-mail address (making the character again gives the same one) and brings its starting privileges
  if (email) { player.dao = daoOfEmail(email); player.daoFix = true; }
  grantDaoPerks(st);
  if (hash01(`${seed}|title0`) < B.startTitleP) player.title = C.TITLES[Math.floor(hash01(`${seed}|title0|which`) * C.TITLES.length)].id;
  initArts(st);
  giftEgg(st);
  player.hp = pstats(st).maxHp;
  feed(st, { kind: 'system', text: `${player.name} bắt đầu hành trình tu tiên.` });
  flushLedger(st, 'create', now);
  return st;
}
// The e-mail has just been linked to a guest: roll origin, linh căn, purity and personality for good (same e-mail, same fate). Progress stays.
// A better origin pays the difference in stones and talismans once; a worse one takes nothing back. The portrait and the biography were made for the old traits, so they go.
export function rollFate(st: GameState, email: string): boolean {
  const p = st.player;
  if (!p.guestFate) return false;
  const streams = newStreams(1 + Math.floor(hash01(`fate|${String(email).trim().toLowerCase()}`) * (2 ** 31 - 2)));
  const n = weighted(streams, 'gen', B.linhCountWeights) + 1;
  const old = C.ORIGINS[p.origin];
  p.linh = shuffle(streams, 'gen', C.EO).slice(0, n);
  p.purity = Math.round((0.5 + next(streams, 'gen') * 0.5) * 100) / 100;
  p.origin = int(streams, 'gen', 0, C.ORIGINS.length - 1);
  p.pers = int(streams, 'gen', 0, C.PERS.length - 1);
  const o = C.ORIGINS[p.origin];
  earn(st, Math.max(0, o.stones - old.stones), 'starting_grant');
  st.inv.taming[0] += Math.max(0, o.talis - old.talis);
  delete p.guestFate; delete p.avatar; delete p.bio; p.fresh = true;
  feed(st, { kind: 'system', text: `Thiên Đạo định đoạt số mệnh của ${p.name}: ${o.n}, Linh Căn ${p.linh.join(' ')}, tính ${C.PERS[p.pers].n}.` });
  return true;
}

// ---------- Đạo hiệu (belongs to the e-mail) and chức vụ (comes and goes with fate)
export function daoOfEmail(email: string): string {
  const key = String(email).trim().toLowerCase();
  if (hash01(`dao|${key}`) >= B.daoShare) return '';   // B.daoShare of the addresses have one; which one is a second, independent roll
  return C.DAO[Math.min(C.DAO.length - 1, Math.floor(hash01(`dao-pick|${key}`) * C.DAO.length))];
}
// The starting privileges of the đạo hiệu. `retro`: a character made before đạo hiệu had privileges gets them now, once; the weapon goes to the bag.
export function grantDaoPerks(st: GameState, retro = false) {
  const info = C.daoInfo(st.player.dao); if (!info) return;
  const k = info.perks, cap = (x: number) => Math.min(B.stackMax, x);
  if (k.stones) earn(st, k.stones, 'dao_grant');
  (k.taming || []).forEach((n, i) => { st.inv.taming[i] = cap(st.inv.taming[i] + n); });
  (k.hp || []).forEach((n, i) => { st.inv.hp[i] = cap(st.inv.hp[i] + n); });
  (k.bt || []).forEach((n, i) => { st.inv.bt[i] = cap(st.inv.bt[i] + n); });
  if (k.trib) st.inv.trib = cap(st.inv.trib + k.trib);
  if (k.weaponTier !== undefined) {
    const w = genItem(st, retro ? levelOf(st.player) : 1, k.weaponTier, 'Weapon', 0, !retro);
    if (!retro) st.eq.Weapon = w; else if (st.bag.length < B.bagCapacity) st.bag.push(w);
    X.noteItem(st, w);
  }
}
// An account made before the đạo hiệu followed the e-mail: it takes the one of its address, and the privileges, once.
// An account that followed the address but had none (when the share was lower) gets one now. One that already has a đạo hiệu keeps it, whatever the share is later.
export function adoptDao(st: GameState, email: string) {
  const p = st.player, d = daoOfEmail(email);
  if (p.daoFix && (p.dao || !d)) return;
  p.daoFix = true; p.dao = d || p.dao;
  grantDaoPerks(st, true);
}
// Fate: a person on the road gives a chức vụ, swaps it for another, or takes it away. It is decided by a hash of the save and the tick, so it does not touch the
// game's random streams (nothing else in the journey changes), and it comes out the same however the ticks are split.
export function destinyAt(st: GameState, rep?: Report) {
  const h = hash01(`${st.seed}|destiny|${st.tick}`);
  if (h >= B.destinyP) return;
  const u = h / B.destinyP, p = st.player, cur = C.titleOf(p.title);
  const at = <T,>(arr: T[], k: string): T => arr[Math.floor(hash01(`${st.seed}|destiny|${st.tick}|${k}`) * arr.length)];
  const who = at(C.DESTINY_WHO, 'who');
  const set = (id: string | undefined) => { if (cur) p.titleHist = [...(p.titleHist || []), cur.id].slice(-8); p.title = id; };
  let text: string;
  if (!cur) {
    if (u >= 0.8) return;
    const t = at(C.TITLES, 'new'); set(t.id);
    text = `Giữa đường, ${who} ${at(C.DESTINY_GIVE, 'give')}. Từ nay ngươi mang chức «${t.name}».`;
  } else if (u < 0.45) {
    const t = at(C.TITLES.filter((x) => x.id !== cur.id), 'new'); set(t.id);
    text = `${who[0].toUpperCase()}${who.slice(1)} chặn đường ngươi, ${at(C.DESTINY_GIVE, 'give')}. Chức «${cur.name}» của ngươi đổi thành «${t.name}».`;
  } else if (u < 0.7) {
    set(undefined);
    text = `${who[0].toUpperCase()}${who.slice(1)} ${at(C.DESTINY_LOSE, 'lose')}. Chức «${cur.name}» của ngươi không còn nữa.`;
  } else return;
  feed(st, { kind: 'destiny', text });
  if (rep) rep.highlights.push({ prio: 45, kind: 'destiny', text });
}
function newReport(st: GameState, elapsedSec: number): Report {
  return {
    id: '', at: 0, seen: false, ticks: 0, elapsedSec, mode: st.set.mode, zone: st.zone, recoveryTicks: 0, enc: { monster: 0, npc: 0, resource: 0, event: 0 },
    encounters: 0, wins: 0, losses: 0, draws: 0, cp: 0, levels: 0, epiphanies: 0, stones: 0, stonesBy: {}, lostStones: 0, items: [0, 0, 0, 0, 0, 0], stashed: 0, dissolved: 0, dissolvedFull: 0, equipped: 0,
    mats: {}, gain: { taming: 0, hp: 0, trib: 0 }, used: { taming: 0, hp: 0, trib: 0, bt: 0 }, tameTry: 0, tamed: 0, mutTamed: 0, newSpecies: [], skipPen: 0, skipTalisman: 0,
    bt: { ok: 0, fail: 0, lostCp: 0 }, phen: {}, highlights: [], blockedTicks: 0, robbed: 0, upkeep: 0, fromLevel: levelOf(st.player), toLevel: levelOf(st.player), beforeTier: outfitTier(st), afterTier: outfitTier(st),
  };
}
// Simulate `ticks` whole ticks from the Settlement clock. Highlights are ordered by Highlight_Priority; a later event wins a tie (Requirement 4.15).
export function settle(st: GameState, ticks: number, elapsedSec = ticks * B.tickSec): Report {
  const rep = newReport(st, elapsedSec), from = st.tick;
  for (let i = 0; i < ticks; i++) tick(st, rep);
  st.settleSeq++;
  rep.id = `${st.settleSeq}:${from + 1}-${st.tick}`;
  rep.at = st.clock;
  rep.toLevel = levelOf(st.player); rep.afterTier = outfitTier(st);
  rep.highlights = rep.highlights.map((h, i) => ({ h, i })).sort((a, b) => b.h.prio - a.h.prio || b.i - a.i).slice(0, B.highlightLimit).map((x) => x.h);
  return rep;
}
export interface SettleOut { ticks: number; offline: boolean; report: Report | null }
// Settlement up to the server clock `nowMs` (Requirement 3.2, 3.3, 4.2 to 4.7). A clock that reads earlier than the last Settlement changes nothing.
export function settleTo(st: GameState, nowMs: number): SettleOut {
  const e = (nowMs - st.clock) / 1000;
  if (!(e >= B.tickSec)) return { ticks: 0, offline: false, report: null };
  const offline = e >= B.minOfflineSec, cap = B.offlineCapH * 3600;
  const n = Math.floor(Math.min(e, cap) / B.tickSec);
  const rep = settle(st, n, Math.min(e, cap));
  if (e > cap) st.clock = nowMs;
  flushLedger(st, `S${rep.id}`, nowMs);
  if (offline) { st.reports.unshift(rep); const keep = B.reportHistory; if (st.reports.length > keep) st.reports.length = keep; }
  return { ticks: n, offline, report: offline ? rep : null };
}
export const ticksForAbsence = (sec: number) => (sec < B.minOfflineSec ? 0 : Math.floor(Math.min(sec, B.offlineCapH * 3600) / B.tickSec));

// ---------- what the server tells the client that depends on current state (Requirement 6.13, 10.16, 20.14, 31.8)
export function oddsOf(st: GameState, nowMs: number) {
  const R = rates(), zone = C.ZONE(st.zone), ph = phenomenonAt(zone.id, nowMs), luck = effLuck(st, (ph && ph.luck) || 0);
  const ew = encounterWeights(zone, ph, dropEventAt(zone.id, nowMs)), et = ew.reduce((a, b) => a + b, 0);
  const sw = [...C.SPECIES.map((s) => (zone.species[s.id] || 0) * ((ph && ph.species && ph.species[s.id]) || 1)), ...D.dailyWeights(zone.id, nowMs)], stot = sw.reduce((a, b) => a + b, 0);
  const dt = zone.drop.reduce((a, d) => a + d.w, 0);
  const p = st.player, canBreak = levelOf(p) < B.playableLevelCap;
  return {
    luck, tiers: tierProbs(luck), mutP: R.mutP,
    pity: { mut: { c: st.pity.mut, soft: R.mutS, hard: R.mutH }, item: { c: st.pity.item, soft: R.itemS, hard: R.itemH } },
    encounter: ['Yêu Thú', 'Tu Sĩ', 'Tài Nguyên', 'Kỳ Ngộ'].map((n, i) => ({ n, p: ew[i] / et })),
    species: D.allSpecies().map((s, i) => ({ id: s.id, n: s.name, p: stot ? sw[i] / stot : 0 })),
    drops: zone.drop.map((d) => ({ kind: d.kind, p: d.w / dt })),
    dropRolls: B.dropRollCount,
    size: sizeClassProbs(),
    taming: { base: B.tameBase, grades: B.tameGradeMult, min: B.tameMin, max: B.tameMax },
    breakthrough: canBreak ? { noPill: breakthroughP(st, false), pill: breakthroughP(st, true) } : null,
    heartDemon: { factor: B.heartDemonFactor, ticks: heartDemonTicks(st.player.purity) }, epiphany: { p: B.epiphanyP, mult: B.epiphanyMult },
    demoRates: R.boost !== 1,
  };
}
// Probability of each Size_Class under the truncated normal Size_Scale distribution (numeric integral).
export function sizeClassProbs(): number[] {
  const { sizeMean: mu, sizeSigma: s, sizeMin: lo, sizeMax: hi } = B, th = B.sizeClassThresholds, N = 4000;
  const out = [0, 0, 0, 0, 0]; let tot = 0;
  for (let i = 0; i < N; i++) { const x = lo + ((i + 0.5) * (hi - lo)) / N, d = Math.exp(-((x - mu) ** 2) / (2 * s * s)); out[th.filter((t) => x >= t).length] += d; tot += d; }
  return out.map((x) => x / tot);
}
export function zonesView(st: GameState, nowMs: number) {
  const L = levelOf(st.player), slotMs = B.phenomenonSlotSec * 1000;
  return C.ZONES.map((z) => {
    const slot = phenSlot(nowMs), ph = phenomenonInSlot(z.id, slot);
    return { id: z.id, name: z.name, blurb: z.blurb, lv: z.lv, minLevel: z.minLevel, density: z.density, open: z.minLevel <= L, phen: ph ? { name: ph.name, text: ph.text, effects: phenEffects(ph), endsAt: (slot + 1) * slotMs } : null, next: (() => { const n = phenomenonInSlot(z.id, slot + 1); return n ? { name: n.name, effects: phenEffects(n), startsAt: (slot + 1) * slotMs } : null; })(), dropEvent: dropEventAt(z.id, nowMs) };
  });
}
export const versions = () => ({ balance: BALANCE_VERSION, catalog: CATALOG_VERSION, generator: GENERATOR_VERSION });
