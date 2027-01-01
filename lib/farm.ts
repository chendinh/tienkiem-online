// Nông Trại Tu Tiên (/tro-choi/nong-trai): the rules, with no screen in them. The screen is components/minigames/farm.
// Everything is kept in this browser only; gold here is the farm's own coin and never becomes Linh Thạch.
import { SPECIES, type Species } from './content';

export const SEASONS = ['Xuân', 'Hạ', 'Thu', 'Đông'] as const;
export const SEASON_KEY = ['xuan', 'ha', 'thu', 'dong'] as const;
export const SEASON_DAYS = 7, DAY_START = 360, DAY_END = 1440, WET_MAX = 1;
export const seasonOf = (day: number) => Math.floor((day - 1) / SEASON_DAYS) % 4;
export const dayOf = (day: number) => (day - 1) % SEASON_DAYS + 1;

// A number in 0..1 from a seed: the weather of a day or the layout of a floor is the same each time it is asked for.
export function hash(...n: number[]): number {
  let h = 2166136261;
  for (const v of n) { h ^= v | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; }
  return (h >>> 0) / 4294967296;
}
// A quiet sit by the water or under the old tree brings strength back.
export const calm = (s: Farm, sec: number, spot: boolean) => { s.en = Math.min(maxEn(s), s.en + sec * (spot ? 6 : 2.5)); };
export const rainy = (day: number) => day > 2 && seasonOf(day) !== 3 && hash(day, 77) < 0.22;

// ---------- spirit herbs. season -1: any season; the order is that of public/art/pixel/herbs.png
export type Herb = { id: string; name: string; season: number; days: number; seed: number; sell: number; lv: number; again?: number; found?: boolean };
export const HERBS: Herb[] = [
  { id: 'thanhlinh', name: 'Thanh Linh Thảo', season: -1, days: 2, seed: 10, sell: 26, lv: 1 },
  { id: 'camlo', name: 'Cam Lộ Hoa', season: 0, days: 3, seed: 24, sell: 66, lv: 1 },
  { id: 'xichviem', name: 'Xích Viêm Quả', season: 1, days: 4, seed: 48, sell: 52, lv: 2, again: 2 },
  { id: 'kimlien', name: 'Kim Liên', season: 1, days: 5, seed: 70, sell: 210, lv: 4 },
  { id: 'linhchi', name: 'Linh Chi', season: 2, days: 4, seed: 56, sell: 150, lv: 3 },
  { id: 'nhansam', name: 'Nhân Sâm Ngàn Năm', season: 2, days: 6, seed: 110, sell: 340, lv: 6 },
  { id: 'tuyetlien', name: 'Thiên Sơn Tuyết Liên', season: 3, days: 4, seed: 64, sell: 176, lv: 4 },
  { id: 'bangtam', name: 'Băng Tâm Thảo', season: 3, days: 3, seed: 36, sell: 100, lv: 2 },
  { id: 'tuvan', name: 'Tử Vân Hoa', season: -1, days: 4, seed: 0, sell: 230, lv: 1, found: true },
  { id: 'uminh', name: 'U Minh Liên', season: -1, days: 5, seed: 0, sell: 420, lv: 1, found: true },
];
export const herbOf = (id: string) => HERBS.find((h) => h.id === id)!;
export const grows = (h: Herb, season: number) => h.season < 0 || h.season === season;
export const RARE_HERB = 0.07, RARE_MUL = 5;
export const stageOf = (h: Herb, g: number) => g >= h.days ? 3 : g <= 0 ? 0 : g / h.days < 0.5 ? 1 : 2;

// ---------- things in the bag: h:<herb>, H:<herb> (the rare shining one), s:<seed>, e:<element>, and the plain ones
export const ESSENCE: Record<string, { name: string; el: string }> = {
  kim: { name: 'Kim Tinh', el: 'Kim' }, moc: { name: 'Mộc Tinh', el: 'Mộc' }, thuy: { name: 'Thủy Tinh', el: 'Thủy' }, hoa: { name: 'Hỏa Tinh', el: 'Hỏa' },
  tho: { name: 'Thổ Tinh', el: 'Thổ' }, loi: { name: 'Lôi Tinh', el: 'Lôi' }, am: { name: 'Âm Tinh', el: 'Âm' }, duong: { name: 'Dương Tinh', el: 'Dương' },
};
export const essenceOf = (el: string) => Object.keys(ESSENCE).find((k) => ESSENCE[k].el === el)!;
export const PHU = [{ id: 'phu0', name: 'Khế Ước Phù', mul: 1, price: 30, lv: 1 }, { id: 'phu1', name: 'Linh Khế Phù', mul: 1.7, price: 110, lv: 4 }, { id: 'phu2', name: 'Thiên Khế Phù', mul: 2.8, price: 360, lv: 9 }] as const;
export const DAN = { id: 'dan', name: 'Hồi Nguyên Đan', price: 40, heal: 0.5 };
export function itemName(id: string): string {
  const [k, v] = id.split(':');
  if (k === 'h') return herbOf(v).name; if (k === 'H') return `${herbOf(v).name} Dị Biến`; if (k === 's') return `Hạt ${herbOf(v).name}`; if (k === 'e') return ESSENCE[v].name;
  return id === 'dan' ? DAN.name : id === 'go' ? 'Gỗ' : id === 'da' ? 'Đá' : PHU.find((p) => p.id === id)?.name || id;
}
export function sellPrice(id: string): number {
  const [k, v] = id.split(':');
  return k === 'h' ? herbOf(v).sell : k === 'H' ? herbOf(v).sell * RARE_MUL : k === 'e' ? 45 : id === 'go' || id === 'da' ? 4 : 0;
}

// ---------- the save
export type Plot = { w?: 1; h?: string; g?: number; rare?: 1 };
export type Junk = 'rock' | 'stump' | 'weed';
export type Beast = { id: number; sp: string; mut?: 1; lv: number; xp: number; love: number; pet?: 1 };
export type Tool = 'cuoc' | 'binh' | 'kiem' | 'chuong';
export type Farm = {
  v: 1; sex: 'm' | 'f'; day: number; min: number; gold: number; en: number; hp: number; lv: number; xp: number;
  plots: Record<string, Plot>; junk: Record<string, Junk>; bag: Record<string, number>; chest: Record<string, number>; seed: string;
  beasts: Beast[]; mate: number; nextId: number; tools: Record<Tool, number>; deep: number;
  fit: number; sky: 1; herbs: Record<string, number>; seen: Record<string, 1 | 2>; quest: number; done: Record<string, number>;
};
// the land that can be tilled, in tiles of the farm map
export const FIELD = { x: 4, y: 12, w: 12, h: 9 };
export const inField = (x: number, y: number) => x >= FIELD.x && y >= FIELD.y && x < FIELD.x + FIELD.w && y < FIELD.y + FIELD.h;
export const key = (x: number, y: number) => `${x},${y}`;

export function newFarm(sex: 'm' | 'f'): Farm {
  const st: Farm = {
    v: 1, sex, day: 1, min: DAY_START + 60, gold: 120, en: 0, hp: 0, lv: 1, xp: 0, plots: {}, junk: {}, bag: { 's:thanhlinh': 6, 's:camlo': 3, phu0: 5, dan: 2 }, chest: {}, seed: 's:thanhlinh',
    beasts: [], mate: 0, nextId: 1, tools: { cuoc: 1, binh: 1, kiem: 1, chuong: 1 }, deep: 0, fit: 0, sky: 1, herbs: {}, seen: {}, quest: 0, done: {},
  };
  // a corner the last owner left: three ripe herbs, and some almost there
  for (const x of [6, 7, 8]) { st.plots[key(x, 13)] = { h: 'thanhlinh', g: 2 }; st.plots[key(x, 14)] = { h: x === 7 ? 'camlo' : 'thanhlinh', g: 1 }; st.plots[key(x, 15)] = {}; }
  const kinds: Junk[] = ['weed', 'weed', 'rock', 'weed', 'stump', 'rock'];
  for (let y = FIELD.y; y < FIELD.y + FIELD.h; y++) for (let x = FIELD.x; x < FIELD.x + FIELD.w; x++) {
    const near = x >= 5 && x <= 10 && y <= 16;
    if (!near && hash(x, y, 5) < 0.3) st.junk[key(x, y)] = kinds[Math.floor(hash(x, y, 9) * kinds.length)];
  }
  st.en = maxEn(st); st.hp = maxHp(st);
  return st;
}
const num = (v: unknown, lo: number, hi: number, d: number) => typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;
// A save may be old or damaged: what does not fit is dropped, the rest is kept.
export function readFarm(v: unknown): Farm | null {
  const o = v as Farm;
  if (!o || typeof o !== 'object' || o.v !== 1 || (o.sex !== 'm' && o.sex !== 'f')) return null;
  const st: Farm = { ...newFarm(o.sex), plots: {}, junk: {} };
  st.day = Math.floor(num(o.day, 1, 1e6, 1)); st.min = num(o.min, DAY_START, DAY_END, DAY_START); st.gold = Math.floor(num(o.gold, 0, 1e12, 0)); st.lv = Math.floor(num(o.lv, 1, 99, 1)); st.xp = num(o.xp, 0, 1e9, 0);
  for (const t of Object.keys(st.tools) as Tool[]) st.tools[t] = Math.floor(num(o.tools?.[t], 1, UPGRADES[t].max, 1));
  const okItem = (id: string) => { const [k, s] = id.split(':'); return ['h', 'H', 's'].includes(k) ? HERBS.some((h) => h.id === s) : k === 'e' ? s in ESSENCE : ['go', 'da', 'dan', 'phu0', 'phu1', 'phu2'].includes(id); };
  const count = (m: unknown) => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {}).filter(([k, n]) => okItem(k) && Number.isInteger(n) && (n as number) > 0)) as Record<string, number>;
  st.bag = count(o.bag); st.chest = count(o.chest); st.seed = typeof o.seed === 'string' && okItem(o.seed) && o.seed[0] === 's' ? o.seed : 's:thanhlinh';
  const at = (k: string) => { const [x, y] = k.split(',').map(Number); return inField(x, y); };
  for (const [k, p] of Object.entries(o.plots || {})) if (at(k) && p) st.plots[k] = { ...(p.w ? { w: 1 as const } : {}), ...(HERBS.some((h) => h.id === p.h) ? { h: p.h, g: num(p.g, 0, 99, 0), ...(p.rare ? { rare: 1 as const } : {}) } : {}) };
  for (const [k, j] of Object.entries(o.junk || {})) if (at(k) && !st.plots[k] && ['rock', 'stump', 'weed'].includes(j)) st.junk[k] = j;
  const ids = new Set(SPECIES.map((s) => s.id));
  st.beasts = (Array.isArray(o.beasts) ? o.beasts : []).filter((b) => b && ids.has(b.sp)).map((b, i) => ({ id: i + 1, sp: b.sp, ...(b.mut ? { mut: 1 as const } : {}), lv: Math.floor(num(b.lv, 1, 99, 1)), xp: num(b.xp, 0, 1e9, 0), love: num(b.love, 0, 100, 0), ...(b.pet ? { pet: 1 as const } : {}) }));
  const was = (o.beasts || []).findIndex?.((b) => b?.id === o.mate); st.nextId = st.beasts.length + 1; st.mate = was >= 0 && st.beasts[was] ? st.beasts[was].id : 0;
  st.deep = Math.floor(num(o.deep, 0, 9999, 0)); if (!o.sky) st.deep = Math.floor(st.deep / 5) * ROOMS;   // the first version had five floors to a region
  st.fit = Math.floor(num(o.fit, 0, 3, 0)); st.quest = Math.floor(num(o.quest, 0, QUESTS.length, 0));
  for (const [k, n] of Object.entries(o.herbs || {})) if (HERBS.some((h) => h.id === k)) st.herbs[k] = Math.floor(num(n, 0, 1e9, 0));
  for (const [k, n] of Object.entries(o.seen || {})) if (ids.has(k.replace('_mut', ''))) st.seen[k] = n === 2 ? 2 : 1;
  for (const [k, n] of Object.entries(o.done || {})) st.done[k] = num(n, 0, 1e9, 0);
  st.en = num(o.en, 0, maxEn(st), maxEn(st)); st.hp = num(o.hp, 1, maxHp(st), maxHp(st));
  return st;
}

// ---------- the player
export const maxHp = (s: Pick<Farm, 'lv'>) => 60 + 12 * (s.lv - 1);
export const maxEn = (s: Pick<Farm, 'lv'>) => 60 + 3 * (s.lv - 1);
export const attack = (s: Farm) => 9 + 2 * (s.lv - 1) + 7 * (s.tools.kiem - 1);
export const xpNeed = (lv: number) => 24 + 16 * (lv - 1) + 2 * (lv - 1) ** 2;
export function addXp(s: Farm, n: number): number {
  let up = 0; s.xp += n;
  while (s.lv < 99 && s.xp >= xpNeed(s.lv)) { s.xp -= xpNeed(s.lv); s.lv++; up++; }
  if (up) { s.hp = maxHp(s); s.en = Math.min(maxEn(s), s.en + 20); }
  return up;
}
export const give = (m: Record<string, number>, id: string, n = 1) => { m[id] = (m[id] || 0) + n; if (m[id] <= 0) delete m[id]; };
export const mark = (s: Farm, k: string, n = 1) => { s.done[k] = (s.done[k] || 0) + n; };

// ---------- work on the land. Every function says what it did, so the screen knows what to show
export const COST = { till: 2, water: 1, rock: 3, stump: 3, weed: 1 } as const;
export function till(s: Farm, x: number, y: number): boolean {
  const k = key(x, y); if (!inField(x, y) || s.plots[k] || s.junk[k] || s.en < COST.till) return false;
  s.plots[k] = rainy(s.day) ? { w: 1 } : {}; s.en -= COST.till; mark(s, 'till'); return true;
}
export function clear(s: Farm, x: number, y: number): { junk: Junk; got?: string } | null {
  const k = key(x, y), j = s.junk[k]; if (!j || s.en < COST[j]) return null;
  delete s.junk[k]; s.en -= COST[j]; const got = j === 'rock' ? 'da' : j === 'stump' ? 'go' : undefined;
  if (got) give(s.bag, got, 2); mark(s, 'clear'); return { junk: j, got };
}
export function sow(s: Farm, x: number, y: number): boolean {
  const p = s.plots[key(x, y)], h = herbOf(s.seed.slice(2)); if (!p || p.h || !s.bag[s.seed] || !grows(h, seasonOf(s.day))) return false;
  p.h = h.id; p.g = 0; give(s.bag, s.seed, -1); mark(s, 'sow'); return true;
}
export function water(s: Farm, x: number, y: number): boolean {
  const p = s.plots[key(x, y)]; if (!p || p.w || s.en < COST.water) return false;
  p.w = 1; s.en -= COST.water; mark(s, 'water'); return true;
}
export const ripe = (p?: Plot) => !!p?.h && (p.g || 0) >= herbOf(p.h).days;
export function pick(s: Farm, x: number, y: number): { id: string; herb: Herb } | null {
  const k = key(x, y), p = s.plots[k]; if (!p || !ripe(p)) return null;
  const h = herbOf(p.h!), id = `${p.rare ? 'H' : 'h'}:${h.id}`;
  give(s.bag, id); s.herbs[h.id] = (s.herbs[h.id] || 0) + 1; mark(s, 'pick'); addXp(s, 2 + h.days);
  delete p.rare;
  if (h.again && grows(h, seasonOf(s.day))) p.g = h.days - h.again; else { delete p.h; delete p.g; }
  return { id, herb: h };
}
/** The seed to sow here: the one chosen, or any other that grows now when it ran out. */
export function readySeed(s: Farm): string | null {
  const ok = (id: string) => id[0] === 's' && s.bag[id] > 0 && grows(herbOf(id.slice(2)), seasonOf(s.day));
  return ok(s.seed) ? s.seed : Object.keys(s.bag).find(ok) || null;
}

// ---------- the chest and the night
export const toChest = (s: Farm, id: string, n: number) => { const k = Math.min(n, s.bag[id] || 0); if (k > 0 && sellPrice(id)) { give(s.bag, id, -k); give(s.chest, id, k); mark(s, 'ship', k); } };
export const chestValue = (s: Farm) => Object.entries(s.chest).reduce((a, [id, n]) => a + sellPrice(id) * n, 0);
export type Morning = { gold: number; grown: number; ripe: number; died: number; gifts: string[]; rain: boolean; season: boolean; faint: boolean };
export function sleep(s: Farm, faint = false): Morning {
  const gold = chestValue(s), before = seasonOf(s.day); s.gold += gold; s.chest = {}; mark(s, 'earn', gold); mark(s, 'sleep');
  let grown = 0, ready = 0, died = 0; s.day++; const now = seasonOf(s.day), rain = rainy(s.day);
  for (const [k, p] of Object.entries(s.plots)) {
    if (p.h) {
      const h = herbOf(p.h), was = ripe(p);
      if (!grows(h, now)) { died++; delete p.h; delete p.g; delete p.rare; }
      else if (p.w && !was) { p.g = (p.g || 0) + 1; grown++; if (ripe(p) && Math.random() < RARE_HERB) p.rare = 1; }
      if (ripe(p)) ready++;
    } else if (!p.w && hash(s.day, k.length, k.charCodeAt(0), k.charCodeAt(k.length - 1)) < 0.12) { delete s.plots[k]; continue; }   // empty dry soil goes back to grass now and then
    if (rain) p.w = 1; else delete p.w;
  }
  const gifts: string[] = [];
  for (const b of s.beasts) { if (b.pet) { const e = `e:${essenceOf(SPECIES.find((x) => x.id === b.sp)!.el[0])}`; gifts.push(e); give(s.bag, e, b.mut || b.love >= 60 ? 2 : 1); } delete b.pet; }
  s.min = DAY_START; s.hp = maxHp(s); s.en = faint ? Math.round(maxEn(s) * 0.5) : maxEn(s);
  return { gold, grown, ripe: ready, died, gifts, rain, season: now !== before, faint };
}

// ---------- the shop
export type Up = { name: string; max: number; note: string[]; cost: { gold: number; go?: number; da?: number; e?: number }[] };
export const UPGRADES: Record<Tool, Up> = {
  cuoc: { name: 'Cuốc', max: 3, note: ['Cuốc 1 ô', 'Cuốc 3 ô một hàng', 'Cuốc 9 ô'], cost: [{ gold: 400, go: 10 }, { gold: 2400, go: 24, e: 4 }] },
  binh: { name: 'Bình tưới', max: 3, note: ['Tưới 1 ô', 'Tưới 3 ô một hàng', 'Tưới 9 ô'], cost: [{ gold: 500, da: 10 }, { gold: 2800, da: 24, e: 4 }] },
  kiem: { name: 'Linh kiếm', max: 6, note: ['Công +0', 'Công +7', 'Công +14', 'Công +21', 'Công +28', 'Công +35'], cost: [{ gold: 350, da: 6 }, { gold: 1100, da: 14, e: 3 }, { gold: 3200, da: 24, e: 8 }, { gold: 8000, da: 40, e: 16 }, { gold: 20000, da: 60, e: 30 }] },
  chuong: { name: 'Chuồng linh thú', max: 5, note: ['Nuôi 6 con', 'Nuôi 10 con', 'Nuôi 14 con', 'Nuôi 20 con', 'Nuôi 30 con'], cost: [{ gold: 600, go: 14 }, { gold: 2200, go: 30, e: 4 }, { gold: 6500, go: 50, e: 10 }, { gold: 16000, go: 80, e: 20 }] },
};
export const penRoom = (s: Farm) => [6, 10, 14, 20, 30][s.tools.chuong - 1];
export const essences = (s: Farm) => Object.keys(ESSENCE).reduce((a, k) => a + (s.bag[`e:${k}`] || 0), 0);
export const nextCost = (s: Farm, t: Tool) => UPGRADES[t].cost[s.tools[t] - 1];
export const canUp = (s: Farm, t: Tool) => { const c = nextCost(s, t); return !!c && s.gold >= c.gold && (s.bag.go || 0) >= (c.go || 0) && (s.bag.da || 0) >= (c.da || 0) && essences(s) >= (c.e || 0); };
export function upgrade(s: Farm, t: Tool): boolean {
  const c = nextCost(s, t); if (!c || !canUp(s, t)) return false;
  s.gold -= c.gold; if (c.go) give(s.bag, 'go', -c.go); if (c.da) give(s.bag, 'da', -c.da);
  for (let left = c.e || 0; left > 0;) { const k = Object.keys(ESSENCE).map((e) => `e:${e}`).sort((a, b) => (s.bag[b] || 0) - (s.bag[a] || 0))[0]; give(s.bag, k, -1); left--; }   // the kind there is most of goes first
  s.tools[t]++; mark(s, 'up'); return true;
}
export const shopPrice = (id: string): number => id[0] === 's' ? herbOf(id.slice(2)).seed : id === 'dan' ? DAN.price : PHU.find((p) => p.id === id)?.price || 0;
export function buy(s: Farm, id: string, n = 1): boolean {
  const c = shopPrice(id) * n; if (c <= 0 || n < 1 || s.gold < c) return false;
  s.gold -= c; give(s.bag, id, n); mark(s, 'buy'); if (id[0] === 's') s.seed = id; return true;
}

// ---------- Vân Đài: terraces of stone over the clouds. Ten rooms to a region: the fifth is a place to rest, the tenth holds its lord.
// A run is one way up: what is learned on the way is forgotten at the end, what was picked up is kept. After the last region it starts over, stronger.
export const ROOMS = 10, REST = 5;
export type Region = { key: string; name: string; els: string[]; lords: string[]; dark: number };
export const REGIONS: Region[] = [
  { key: 'thanhvan', name: 'Thanh Vân Đài', els: ['Mộc', 'Thổ'], lords: ['hung', 'thiencay', 'baha'], dark: 0 },
  { key: 'hannguyet', name: 'Hàn Nguyệt Đài', els: ['Thủy', 'Âm'], lords: ['hacbao', 'sa', 'thaothiet'], dark: 0.34 },
  { key: 'xichviem', name: 'Xích Viêm Đài', els: ['Hỏa', 'Kim'], lords: ['bachho', 'chuclong', 'kimlong'], dark: 0.1 },
  { key: 'loivan', name: 'Lôi Vân Đài', els: ['Lôi', 'Dương'], lords: ['loi', 'thienloi', 'bachtrach'], dark: 0.26 },
  { key: 'thankhu', name: 'Thần Khư Đài', els: ['Kim', 'Mộc', 'Thủy', 'Hỏa', 'Thổ', 'Lôi', 'Âm', 'Dương'], lords: ['tyhuu', 'tatphuong', 'kimlong'], dark: 0.06 },
];
export const regionOf = (f: number) => REGIONS[Math.floor((f - 1) / ROOMS) % REGIONS.length];
export const isLord = (f: number) => f % ROOMS === 0;
export const isRest = (f: number) => f % ROOMS === REST;
export const spOf = (id: string): Species => SPECIES.find((s) => s.id === id)!;
/** Who lives on a floor: the tamer kinds first, wilder ones deeper in the region and on later rounds. */
export function dwellers(f: number): Species[] {
  const r = regionOf(f), round = Math.floor((f - 1) / (ROOMS * REGIONS.length)), all = SPECIES.filter((s) => r.els.includes(s.el[0]) && !r.lords.includes(s.id)).sort((a, b) => b.tame - a.tame);
  const step = ((f - 1) % ROOMS) / 2, from = Math.min(all.length - 4, Math.floor(all.length * step * 0.14)), to = Math.min(all.length, Math.ceil(all.length * (0.38 + step * 0.16 + round * 0.3)));
  return all.slice(Math.max(0, from), Math.max(from + 4, to));
}
export const lordOf = (f: number) => { const r = regionOf(f); return r.lords[Math.floor((f - 1) / (ROOMS * REGIONS.length)) % r.lords.length]; };
export const foeStats = (sp: Species, f: number, lord = false) => ({ hp: Math.round((26 + f * 6 + f * f * 0.13) * sp.f[0] * (lord ? 12 : 1)), atk: Math.round((5 + f * 0.62) * sp.f[2] * (lord ? 1.25 : 1)), spd: 26 + 12 * sp.f[4] + Math.min(14, f * 0.3) });
export const foeXp = (f: number, lord = false) => Math.round((3 + f * 0.6) * (lord ? 8 : 1));
export const foeGold = (f: number, lord = false) => Math.round((4 + f * 0.8) * (lord ? 10 : 1));
// ---------- what is learned on the way up: one of three at each step
export type Skill = { id: string; name: string; text: string; max: number };
export const SKILLS: Skill[] = [
  { id: 'song', name: 'Song Kiếm', text: 'Mỗi lượt bắn thêm một kiếm nối sau', max: 2 }, { id: 'phan', name: 'Phân Quang Kiếm', text: 'Thêm một kiếm bay song song', max: 2 },
  { id: 'tan', name: 'Tán Hoa Kiếm', text: 'Thêm hai kiếm bay chéo', max: 2 }, { id: 'hau', name: 'Hồi Mã Kiếm', text: 'Thêm một kiếm bay ra sau', max: 1 },
  { id: 'xuyen', name: 'Xuyên Vân', text: 'Kiếm xuyên qua yêu thú', max: 1 }, { id: 'doi', name: 'Đạn Chỉ', text: 'Kiếm bật lại khi chạm mép đài', max: 2 },
  { id: 'lien', name: 'Truy Hồn', text: 'Kiếm nảy sang yêu thú gần đó', max: 2 }, { id: 'hoa', name: 'Hỏa Linh', text: 'Kiếm thiêu đốt yêu thú trong 3 giây', max: 2 },
  { id: 'bang', name: 'Băng Linh', text: 'Kiếm làm yêu thú chậm lại', max: 1 }, { id: 'loi', name: 'Lôi Linh', text: 'Sét lan sang hai yêu thú gần đó', max: 2 },
  { id: 'vong', name: 'Hộ Thân Kiếm', text: 'Kiếm bay vòng quanh người', max: 3 }, { id: 'tran', name: 'Vạn Kiếm Trận', text: 'Vài giây một lần, kiếm rơi từ trời xuống', max: 2 },
  { id: 'cong', name: 'Kiếm Ý', text: 'Công tăng 25%', max: 5 }, { id: 'toc', name: 'Tật Phong', text: 'Xuất kiếm nhanh hơn 20%', max: 4 },
  { id: 'bao', name: 'Phá Quân', text: 'Thêm 15% cơ hội bạo kích', max: 3 }, { id: 'mau', name: 'Kim Cương Thể', text: 'Sinh lực tối đa tăng 25%, hồi ngay phần tăng', max: 4 },
  { id: 'hut', name: 'Hồi Xuân Quyết', text: 'Hạ một yêu thú hồi 3% sinh lực', max: 2 }, { id: 'than', name: 'Đạp Vân Bộ', text: 'Đi nhanh hơn, có 12% né đòn', max: 2 },
  { id: 'giap', name: 'Kim Chung Tráo', text: 'Đầu mỗi đài có khiên đỡ một đòn', max: 2 }, { id: 'thu', name: 'Linh Thú Tâm Ấn', text: 'Linh thú đánh mạnh hơn 60%', max: 3 },
];
export const SKILL = (id: string) => SKILLS.find((x) => x.id === id)!;
export type Learned = Record<string, number>;
export function offer(have: Learned, mate: boolean, n = 3, rnd: () => number = Math.random): string[] {
  const pool = SKILLS.filter((x) => (have[x.id] || 0) < x.max && (mate || x.id !== 'thu')).map((x) => x.id), out: string[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return out;
}
export const runNeed = (lv: number) => 3 + lv;   // creatures to the next lesson of a run; a lord counts for several
export const MUT_ODDS = 0.05;
/** Chance that a talisman holds: the weaker the creature and the better the paper, the surer. The first one ever always holds. */
export function tameOdds(s: Farm, sp: Species, left: number, mul: number, mut = false, lord = false): number {
  if (!s.beasts.length && !s.done.tame) return 1;
  return Math.max(0.03, Math.min(0.95, sp.tame * (0.72 - left) * mul * (mut ? 0.6 : 1) * (lord ? 0.45 : 1)));
}
export function keep(s: Farm, sp: string, mut: boolean): 'new' | 'same' | 'full' {
  const had = s.beasts.find((b) => b.sp === sp && !!b.mut === mut); mark(s, 'tame'); s.seen[sp + (mut ? '_mut' : '')] = 2;
  if (had) { beastXp(had, 30 + had.lv * 6, s.lv); had.love = Math.min(100, had.love + 8); return 'same'; }
  if (s.beasts.length >= penRoom(s)) return 'full';
  s.beasts.push({ id: s.nextId, sp, ...(mut ? { mut: 1 as const } : {}), lv: 1, xp: 0, love: 0 }); if (!s.mate) s.mate = s.nextId; s.nextId++; return 'new';
}
export const beastNeed = (lv: number) => 18 + lv * 12;
export function beastXp(b: Beast, n: number, cap: number): number { let up = 0; b.xp += n; while (b.lv < cap + 2 && b.xp >= beastNeed(b.lv)) { b.xp -= beastNeed(b.lv); b.lv++; up++; } if (b.lv >= cap + 2) b.xp = Math.min(b.xp, beastNeed(b.lv) - 1); return up; }
export const beastAtk = (b: Beast) => { const sp = spOf(b.sp); return Math.round((5 + b.lv * 2.6) * sp.f[2] * (1 + b.love / 250) * (b.mut ? 1.35 : 1)); };
export function release(s: Farm, id: number) { s.beasts = s.beasts.filter((b) => b.id !== id); if (s.mate === id) s.mate = 0; }

// ---------- what to do next: a short line on the screen, each with a small reward
export type Quest = { text: string; k: string; n: number; gold: number; item?: [string, number] };
export const QUESTS: Quest[] = [
  { text: 'Hái linh thảo đã chín', k: 'pick', n: 3, gold: 20 },
  { text: 'Gieo hạt vào ô đất trống', k: 'sow', n: 3, gold: 20 },
  { text: 'Tưới nước cho linh thảo', k: 'water', n: 6, gold: 30 },
  { text: 'Bỏ linh thảo vào Hòm Giao cạnh nhà', k: 'ship', n: 3, gold: 30, item: ['phu0', 2] },
  { text: 'Qua cổng phía nam lên Vân Đài, hạ yêu thú', k: 'kill', n: 3, gold: 50 },
  { text: 'Lại gần yêu thú quy phục để thu phục nó', k: 'tame', n: 1, gold: 60, item: ['phu0', 3] },
  { text: 'Về nhà ngủ tới sáng', k: 'sleep', n: 1, gold: 40 },
  { text: 'Vuốt ve linh thú trong chuồng', k: 'pet', n: 1, gold: 40, item: ['dan', 2] },
  { text: 'Mua hạt giống ở Tiệm', k: 'buy', n: 1, gold: 30, item: ['s:camlo', 3] },
  { text: 'Hạ chúa tể Thanh Vân Đài', k: 'lord', n: 1, gold: 300, item: ['s:tuvan', 3] },
  { text: 'Nâng cấp một món ở Tiệm', k: 'up', n: 1, gold: 200, item: ['phu1', 2] },
  { text: 'Thu hoạch 40 linh thảo', k: 'pick', n: 40, gold: 500, item: ['s:uminh', 3] },
  { text: 'Thu phục 10 linh thú', k: 'tame', n: 10, gold: 1000, item: ['phu2', 2] },
  { text: 'Hạ 5 chúa tể Vân Đài', k: 'lord', n: 5, gold: 3000, item: ['phu2', 3] },
];
export function questDone(s: Farm): Quest | null {
  const q = QUESTS[s.quest]; if (!q || (s.done[q.k] || 0) < q.n) return null;
  s.quest++; s.gold += q.gold; if (q.item) give(s.bag, q.item[0], q.item[1]); return q;
}
