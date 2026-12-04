// Triển Lãm: the third place of Công việc (components/Expo.tsx). The player puts 3 to 6 things of their own (a piece of equipment or a Linh Thú) on stands among the clouds;
// cultivators fly past on swords, look at them one by one and react: some love what they see and give something, some are not impressed. Nothing is ever taken from the player.
//
// Pure rules, no random numbers drawn: a visitor is made from the save's seed and its running number (hash), so the server can settle hours of visits in a loop and the same
// save always gets the same visitors. The server makes the visits on its tick (lib/game.ts runExpo); the browser only shows them and collects the box (the pieces below).
//
//   Who comes        visitorOf(seed, n): a kind of cultivator (C.NPC_TITLES), a name, a favourite element and how demanding they are (`bar`: the rarity they are used to).
//   What they think  scoreOf(): the rarity of the piece against `bar`, a favourite element, what that kind of cultivator likes, a little luck, and one visitor in four is harsh. reactionOf(): love, wow, like, nothing, sad, angry.
//   What they give   a share of what the piece is worth in Linh Thạch (love, wow, like only), and sometimes a gift that fits the kind of cultivator: a weapon, pills or a Bí Công.
//   How often        one visitor about every 5 seconds while 3 or more stands are filled (a little quicker with more stands), up to what 12 offline hours bring. Pay is scaled to the pace (payScale).
import * as C from './content';
import * as A from './arts';
import { BALANCE as B } from './balance';
import { hash32, pick, buyerNamed } from './orders';
import type { Item } from './game';

export const STANDS = 6, MIN_OPEN = 3, LOG_KEEP = 6, BOX_WEAPONS = 3, BOX_BOOKS = 8, BOX_PILLS = 20, FIRST_VISIT_MS = 5_000, MAX_PER_TICK = 4;
export const ROWS = [[0, 1], [2, 3], [4, 5]] as const;   // three tiers of cloud, two stands on each

export type Reaction = 'love' | 'wow' | 'like' | 'sad' | 'angry';
export const REACTIONS: Reaction[] = ['love', 'wow', 'like', 'sad', 'angry'];
export const REACTION_NAME: Record<Reaction, string> = { love: 'Mê', wow: 'Ngạc nhiên', like: 'Thích', sad: 'Thất vọng', angry: 'Chê' };
export type Tally = [number, number, number, number, number];   // how many times each reaction of REACTIONS happened in front of this stand

export interface Stand { kind: 'item' | 'beast'; id: number; was?: boolean /* the piece was locked before it was put here: it stays locked when taken away */; tally: Tally; extra?: number /* Linh Thạch the player adds to the base price (askPrice) */ }
export type Gift = { kind: 'weapon'; name: string; tier: number } | { kind: 'pill'; grade: number; n: number } | { kind: 'book'; name: string };
export interface Step { slot: number; r: Reaction | null; stones: number }
export interface Visit { n: number; at: number; who: { name: string; g: 'f' | 'm'; arch: string }; side: 0 | 1; route: Step[]; gift?: Gift }
export interface Box { stones: number; weapons: Item[]; pills: number[]; books: Record<string, number> }
export interface Expo { v: 1; stands: (Stand | null)[]; n: number; next: number; log: Visit[]; box: Box; offers?: Offer[] }

export const emptyTally = (): Tally => [0, 0, 0, 0, 0];
export const emptyBox = (): Box => ({ stones: 0, weapons: [], pills: [0, 0, 0], books: {} });
export const newExpo = (): Expo => ({ v: 1, stands: Array.from({ length: STANDS }, () => null), n: 0, next: 0, log: [], box: emptyBox() });
export const isExpo = (x: unknown): x is Expo => !!x && typeof x === 'object' && (x as Expo).v === 1 && Array.isArray((x as Expo).stands) && (x as Expo).stands.length === STANDS && !!(x as Expo).box;
export const filled = (e: Expo): number => e.stands.reduce((a, s) => a + (s ? 1 : 0), 0);
export const isOpen = (e: Expo): boolean => filled(e) >= MIN_OPEN;
/** Is there anything in the box to collect? */
export const boxCount = (b: Box): number => (b.stones > 0 ? 1 : 0) + b.weapons.length + b.pills.reduce((a, n) => a + (n > 0 ? 1 : 0), 0) + Object.keys(b.books).length;
/** Seconds between two visitors, by how many stands are filled: about one every 5 seconds, a little quicker with more stands. Each gap is 0.6 to 1.4 times this, so now and then two come together. */
export const INTERVAL_SEC = [0, 0, 0, 5.5, 5, 4.5, 4];
/** The pace the pay was tuned at when a visitor came every 90 to 56 seconds. A visitor now pays this share of what one of those paid, so a busier stage changes the show and not what an hour is worth. */
const TUNED_SEC = [0, 0, 0, 90, 78, 66, 56];
/** The Linh Thạch of the looks were halved on 2026-11-28 (too much money came in). Sales and gifts are not touched. */
export const PAY_CUT = 0.5;
export const payScale = (open: number): number => { const k = Math.max(MIN_OPEN, Math.min(STANDS, open)); return INTERVAL_SEC[k] / TUNED_SEC[k]; };

// ---- what a stand holds, seen by the visitors: the same numbers for a piece of equipment and a Linh Thú
export interface Exhibit { kind: 'item' | 'beast'; tier: number; el: string; slot?: string; mut?: boolean; level: number; value: number }

// ---- who comes
export interface Visitor { who: { name: string; g: 'f' | 'm'; arch: string }; el: string; bar: number; gen: number; harsh?: boolean; rich?: boolean }
/** Out of 1,000 visitors, how many are a rich merchant (Phú Thương): they always ask to buy a piece they pass, whatever they thought of it, for 2 to 3 times its base (RICH_X).
 *  About one an hour or two while the screen is open. Never a Dị Biến (it is never sold). */
export const RICH_PER_MILLE = 2, RICH_X = [2, 3] as const;
/** Out of 100 visitors, how many are hard to please (a critic, a jealous rival): whatever the piece, they mostly shrug, sigh or sneer. Without them a row of rare pieces only ever got love. */
export const HARSH_PCT = 25, HARSH_COST = 6;
const BARS = [1, 1, 2, 2, 2, 3];
export function visitorOf(seed: number, n: number): Visitor {
  const key = `${seed}|expo|${n}`, arch = pick(C.NPC_TITLES, `xa|${key}`);
  const bar = Math.max(0, BARS[hash32(`xb|${key}`) % BARS.length] - (arch === 'Tán Tu' ? 1 : 0));   // a wandering rogue is easy to please
  return { who: buyerNamed(key, arch), el: pick(C.EO, `xe|${key}`), bar, gen: 0.8 + (hash32(`xg|${key}`) % 5) * 0.1, harsh: hash32(`xh|${key}`) % 100 < HARSH_PCT, ...(hash32(`xR|${key}`) % 1000 < RICH_PER_MILLE ? { rich: true } : {}) };
}

// ---- what they think
const ARMOUR = ['Robe', 'Headwear', 'Footwear', 'Back'], CHARM = ['Talisman', 'Ring', 'Accessory'];
/** What each kind of cultivator likes on top of the rarity: more for the piece they would reach for. */
export function liking(arch: string, x: Exhibit): number {
  switch (arch) {
    case 'Kiếm Tu': return x.slot === 'Weapon' ? 1 : 0;
    case 'Thể Tu': return x.slot && ARMOUR.includes(x.slot) ? 1 : 0;
    case 'Phù Sư': return x.slot && CHARM.includes(x.slot) ? 1 : 0;
    case 'Đan Sư': return x.kind === 'beast' ? 1 : 0;
    case 'Ma Tu': return x.mut ? 2 : 0;
    default: return 0;
  }
}
/** 5 or more: love, 4: wow, 3: like, 2: nothing to say, 1: sad, 0 or less: angry. A piece of the rarity the visitor is used to scores 3. */
export function scoreOf(v: Visitor, x: Exhibit, key: string): number {
  let s = x.tier - v.bar + 3;
  if (x.el === v.el) s += 1;
  s += liking(v.who.arch, x);
  if (v.harsh) s -= HARSH_COST;
  const luck = hash32(`xn|${key}`) % 4;
  return s + (luck === 0 ? -1 : luck === 3 ? 1 : 0);
}
export const reactionOf = (s: number): Reaction | null => (s >= 5 ? 'love' : s === 4 ? 'wow' : s === 3 ? 'like' : s === 2 ? null : s === 1 ? 'sad' : 'angry');

// ---- what they give
/** Share of the piece's worth, in hundredths of a percent. Ten times what it was at first (20, 12, 5), then a third more to make up for the harsh visitors (HARSH_PCT), who give nothing:
 *  a full row of Thiên pieces earns about a third of their worth per hour. */
export const STONE_BP: Partial<Record<Reaction, number>> = { love: 270, wow: 160, like: 65 };
const STONE_MIN: Partial<Record<Reaction, number>> = { love: 20, wow: 10, like: 0 };
/** What a reaction is worth before it is turned into whole Linh Thạch. */
export const stoneShare = (r: Reaction | null, x: Exhibit, gen: number): number => {
  const bp = r && STONE_BP[r];
  return bp ? Math.max(STONE_MIN[r!]!, (x.value * bp * gen) / 10000) : 0;
};
/** Whole Linh Thạch for one look. `scale` (payScale) shrinks it for a busy stage; `u` (0 to 1, drawn from the visit's key) rounds up or down so the average stays exactly right even when a look is worth less than one. Alone, `u` 0.5 is plain rounding. */
export const stonesFor = (r: Reaction | null, x: Exhibit, gen: number, scale = 1, u = 0.5): number => {
  const s = stoneShare(r, x, gen);
  return s > 0 ? Math.floor(s * scale * PAY_CUT + u) : 0;
};
/** What each kind of cultivator gives when it is moved: weapons, pills or a Bí Công. */
export const GIFT_OF: Record<string, 'weapon' | 'pill' | 'book'> = { 'Kiếm Tu': 'weapon', 'Thể Tu': 'weapon', 'Đan Sư': 'pill', 'Tán Tu': 'pill', 'Phù Sư': 'book', 'Ma Tu': 'book' };
const GIFT_P: Partial<Record<Reaction, number>> = { love: 47, wow: 13 };   // per thousand (a third more for the harsh visitors, as for the stones): about two gifts an hour for a full row of Thiên pieces, and a gift is worth about what a few Linh Thạch gifts are
export interface GiftPlan { kind: 'weapon' | 'pill' | 'book'; tier: number }
/** Does this reaction bring a gift (one per visit at most, decided by the best reaction), and of what tier? */
export function giftOf(arch: string, r: Reaction | null, x: Exhibit, key: string, scale = 1): GiftPlan | null {
  const p = r && GIFT_P[r];
  if (!p || hash32(`xp|${key}`) % 100000 >= p * 100 * scale) return null;   // `scale`: payScale, as for the stones
  return { kind: GIFT_OF[arch] || 'pill', tier: Math.max(0, Math.min(3, x.tier - 1)) };
}
export const pillGrade = (tier: number): number => (tier <= 2 ? 0 : 1);   // grade 1 or 2, never 3 (2026-11-28: grade 3 was too common)
/** The Bí Công a visitor brings: of the visitor's favourite element, of a rarity the piece deserves, and one the player could use soon. Worked out from the key alone. */
export function bookFor(el: string, tier: number, level: number, key: string): string | null {
  const classes = A.CLASSES_BY_EL[el] || A.CLASSES_BY_EL.Kim;
  const pool = A.techsOf(pick(classes, `xc|${key}`)).filter((t) => t.minLevel <= level + 2 && t.tier <= tier);
  if (!pool.length) return null;
  const w = pool.map((t) => B.bookTierWeights[t.tier] || 1), total = w.reduce((a, b) => a + b, 0);
  let r = (hash32(`xk|${key}`) % 10000) / 10000 * total;
  for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r < 0) return pool[i].name; }
  return pool[pool.length - 1].name;
}

// ---- offers: now and then a visitor who loved a piece asks for it
// About one visit in twenty, the visitor offers the player a deal for the piece they liked best (a piece of equipment or a Linh Thú):
//   buy   around the asking price: the base (what the piece dissolves for, the number the bag shows; for a Linh Thú lib/game.ts beastWorth) plus what the player added on the stand
//         (`extra`, DEFAULT_MARKUP when it goes up, up to twice the base: x3). The buyer pays the asking price give or take HAGGLE (30%), so a price is never quite known.
//         The more is added, the fewer buyers take it (buyChance): up to x2 most still do at a small markup, from x2 to x3 hardly anyone (2% and less).
//         Now and then a rich merchant comes (Visitor.rich): always a buy, for any piece it passes, at 2 to 3 times the base.
//   swap  one for one with a random piece of the same rarity and the same kind (made when the player says yes; it goes to the bag, the stand is free again).
//         A Tiên piece is never swapped for a Tiên one (that multiplied them): it gets a Thiên piece of the same kind with higher numbers than usual, plus its base price in Linh Thạch,
//   book  a Bí Công of the rarity Địa or Thiên (only for a Địa piece and better), of the visitor's favourite element.
// A Linh Thú: buy (the base is what the pen pays for it) or swap for another creature of the same size class and always stronger (made when the player says yes).
// A Dị Biến is never sold: the only deal is `gear`, a Thiên piece of the player's Level whose numbers are a little higher than a Thiên piece usually has.
// The Linh Thạch of a sale go to the box of gifts (collected with the rest), not straight to the purse.
// The server makes the offer with the visit (lib/game.ts runExpo, from the seed and the visit number alone) and keeps the last few for OFFER_KEEP_MS; the player answers with expoDeal.
// The screen shows only the offers of visitors that came while it was open (liveOffer), so with the window closed Triển Lãm has no deals to answer, and nothing waits for the player.
export const OFFER_BP = 500;               // out of 10,000 visits
export const OFFER_KEEP_MS = 90_000;       // how long a yes is still taken
export const OFFER_SHOW_MS = 25_000;       // how long the screen shows an offer
export const OFFER_MAX = 3;
export type OfferKind = 'buy' | 'swap' | 'book' | 'gear';
export interface Offer { n: number; at: number; slot: number; id: number; kind: OfferKind; who: Visit['who']; tier: number; price?: number; base?: number; ask?: number; book?: string; beast?: true; rich?: true }
/** What a piece is put up for when it goes on a stand: the base and this much more (the player changes it on the stand). */
export const DEFAULT_MARKUP = 0.3;
/** A buyer pays around the asking price, up to this share lower or higher (drawn per offer). */
export const HAGGLE = 0.3;
const OFFER_W: Record<'buy' | 'swap' | 'book', number> = { buy: 50, swap: 40, book: 10 };
const BEAST_W: Record<'buy' | 'swap', number> = { buy: 50, swap: 50 };
/** How much stronger the creature of a swap is, at the least and at the most (its power over the one given). */
export const SWAP_POWER = [1.08, 1.3] as const;
/** The numbers of the Thiên piece a Dị Biến is swapped for: this much above what the roll gave. */
export const GEAR_BOOST = 1.15;
/** From this rarity (Tiên) a piece is never swapped for one of its own: the visitor gives a Thiên piece (GEAR_BOOST) and the base price. */
export const TIEN_TIER = 5;
/** The base price of a piece worth `value`: exactly what it dissolves for (the "Phân giải" number the bag shows). */
export const basePrice = (value: number): number => Math.max(1, Math.round(value));
/** The most a player may add on top of the base: twice the base, so the price is at most x3. */
export const maxExtra = (base: number): number => base * 2;
const nice = (x: number): number => { if (x < 1) return 1; const p = 10 ** Math.floor(Math.log10(x)), m = x / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };
/** The three buttons that add Linh Thạch to the price: about 10%, 25% and 50% of the base, as round numbers, so they fit the rarity (a rarer piece has a far higher base). */
export const priceSteps = (base: number): number[] => [...new Set([nice(base * 0.1), nice(base * 0.25), nice(base * 0.5)])];
/** Out of 10,000, how likely a buyer still asks at this price. Up to x2 (`extra` = base): 1 - 0.98 (extra / base)^2, so +10%: 99%, +33%: 89% (the best income), +50%: 76%, x2: 2%.
 *  From x2 to x3 it keeps falling from 2% to 0.2%: always 2% or less. */
export const buyChance = (base: number, extra: number): number => {
  const x = Math.max(0, Math.min(2, extra / Math.max(1, base)));
  return Math.round(x <= 1 ? 10_000 * (1 - 0.98 * x * x) : 200 * (1 - 0.9 * (x - 1)));
};
/** What a buyer pays for a piece worth `value` with `extra` added. */
export const askPrice = (value: number, extra = 0): number => { const b = basePrice(value); return b + Math.max(0, Math.min(maxExtra(b), Math.floor(extra))); };
/** A Bí Công of the technique rarity `techTier` (0 Hoàng, 1 Huyền, 2 Địa, 3 Thiên) of the favourite element, one the player will be able to learn soon. From the key alone. */
export function bookOfTier(el: string, techTier: number, level: number, key: string): string | null {
  const pool = (A.CLASSES_BY_EL[el] || A.CLASSES_BY_EL.Kim).flatMap((c) => A.techsOf(c)).filter((t) => t.tier === techTier && t.minLevel <= level + 5);
  return pool.length ? pool[hash32(`xk|${key}`) % pool.length].name : null;
}
/** The offer of this visit for the piece it liked best, or null (most visits). Worked out from the key alone, so the same save has the same offers. */
export function offerOf(v: Visitor, n: number, key: string, at: number, target: { slot: number; id: number; ex: Exhibit; extra?: number }, level: number): Offer | null {
  const x = target.ex;
  const base: Offer = { n, at, slot: target.slot, id: target.id, kind: 'buy', who: v.who, tier: x.tier, ...(x.kind === 'beast' ? { beast: true as const } : {}) };
  if (v.rich) {   // a rich merchant always buys, at 2 to 3 times the base, whatever the asking price
    if (x.kind === 'beast' && x.mut) return null;
    const b = basePrice(x.value), k = RICH_X[0] + ((hash32(`xM|${key}`) % 1001) / 1000) * (RICH_X[1] - RICH_X[0]);
    return { ...base, price: Math.max(1, Math.round(b * k)), base: b, ask: askPrice(x.value, target.extra), rich: true };
  }
  if (hash32(`xo|${key}`) % 10_000 >= OFFER_BP) return null;
  if (x.kind === 'beast' && x.mut) return { ...base, kind: 'gear', tier: 4 };
  const bookTier = x.kind === 'item' ? (x.tier >= 4 ? 3 : x.tier === 3 ? 2 : -1) : -1;
  const book = bookTier >= 0 ? bookOfTier(v.el, bookTier, level, key) : null;
  const W: Partial<Record<OfferKind, number>> = x.kind === 'beast' ? BEAST_W : OFFER_W;
  const kinds = (Object.keys(W) as OfferKind[]).filter((k) => k !== 'book' || book);
  let r = hash32(`xj|${key}`) % kinds.reduce((a, k) => a + W[k]!, 0), kind = kinds[0];
  for (const k of kinds) { if (r < W[k]!) { kind = k; break; } r -= W[k]!; }
  base.kind = kind;
  if (kind === 'buy') {
    const b = basePrice(x.value), ask = askPrice(x.value, target.extra), extra = ask - b;
    if (extra > 0 && hash32(`xm|${key}`) % 10_000 >= buyChance(b, extra)) return null;   // too dear for this buyer: no deal this time
    const k = 1 - HAGGLE + ((hash32(`xy|${key}`) % 1001) / 1000) * 2 * HAGGLE;   // around the asking price: up to 30% lower or higher
    return { ...base, price: Math.max(1, Math.round(ask * k)), base: b, ask };
  }
  if (kind === 'book') return { ...base, book: book! };
  if (kind === 'swap' && x.kind === 'item' && x.tier >= TIEN_TIER) return { ...base, price: basePrice(x.value), base: basePrice(x.value) };
  return base;
}
/** The offers the screen should show: only those of visitors that came after it opened (`openedAt` is the visit number it opened on), not already answered or sent away. */
export const liveOffer = (e: Expo | null, openedAt: number, gone: readonly number[]): Offer | null => {
  const l = e && e.offers ? e.offers.filter((o) => o.n > openedAt && !gone.includes(o.n)) : [];
  return l.length ? l[l.length - 1] : null;
};

// ---- when and where
export const intervalMs = (open: number, seed: number, n: number): number => Math.round(INTERVAL_SEC[Math.max(MIN_OPEN, Math.min(STANDS, open))] * 1000 * (0.6 + (hash32(`xi|${seed}|${n}`) % 81) / 100));
/** The stands a visitor looks at, in the order they fly past: 1 to 3 of the filled ones, from the top tier down, and along the tier from the side they came in. */
export function routeOf(e: Expo, seed: number, n: number): { slots: number[]; side: 0 | 1 } {
  const key = `${seed}|expo|${n}`, side = (hash32(`xs|${key}`) % 2) as 0 | 1;
  const open = e.stands.map((s, i) => (s ? i : -1)).filter((i) => i >= 0);
  const want = Math.min(open.length, 1 + (hash32(`xr|${key}`) % 3));
  const chosen = open.map((i) => ({ i, h: hash32(`xv|${key}|${i}`) })).sort((a, b) => a.h - b.h).slice(0, want).map((x) => x.i);
  const rowOf = (i: number) => (i >> 1), col = (i: number) => (i & 1);
  chosen.sort((a, b) => rowOf(a) - rowOf(b) || (side === 0 ? col(a) - col(b) : col(b) - col(a)));
  return { slots: chosen, side };
}

/** The look most visitors gave (the better one when two are level), or null when nobody has looked yet. */
export const topReaction = (t: Tally): { r: Reaction; n: number } | null => REACTIONS.reduce<{ r: Reaction; n: number } | null>((m, r, i) => (t[i] > 0 && (!m || t[i] > m.n) ? { r, n: t[i] } : m), null);
/** The total each reaction was seen, over every stand (the strip under the scene). */
export const talliesOf = (e: Expo): Tally => e.stands.reduce<Tally>((t, s) => (s ? (t.map((x, i) => x + s.tally[i]) as Tally) : t), emptyTally());
/** The rarity of a Linh Thú as a visitor sees it: its size, one step more for a Dị Biến. */
export const beastTier = (cls: number, mut: boolean): number => Math.max(0, Math.min(5, cls + (mut ? 1 : 0)));
