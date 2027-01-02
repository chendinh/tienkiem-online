// Nông Trại Tu Tiên (/tro-choi/nong-trai): the rules, with no screen in them. The screen is components/minigames/farm.
// Everything is kept in this browser only; gold here is the farm's own coin and never becomes Linh Thạch.
import { SPECIES, type Species } from './content';
import { buildWorld, FINDS, findsToday, HEARTS, ISLES, MOUNTS, NPCS, type Npc } from './world';

export const SEASONS = ['Xuân', 'Hạ', 'Thu', 'Đông'] as const;
export const SEASON_KEY = ['xuan', 'ha', 'thu', 'dong'] as const;
export const SEASON_DAYS = 7, DAY_START = 360, DAY_END = 1440;
/** A herb's `days` are steps of growth; one step is this much time on the farm's clock: two minutes of play, or an instant of meditation. */
export const STEP = 240;
export const seasonOf = (day: number) => Math.floor((day - 1) / SEASON_DAYS) % 4;
export const dayOf = (day: number) => (day - 1) % SEASON_DAYS + 1;

// A number in 0..1 from a seed: the weather of a day or the layout of a floor is the same each time it is asked for.
export function hash(...n: number[]): number {
  let h = 2166136261;
  for (const v of n) { h ^= v | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; }
  return (h >>> 0) / 4294967296;
}
export const rainy = (day: number) => day > 2 && seasonOf(day) !== 3 && hash(day, 77) < 0.22;

// What two herbs may bring forth when they stand around the same bare tile. id, name, the two, steps of growth, price, trait, light at night
const MIXES: [string, string, string, string, number, number, Trait?, string?][] = [
  ['nguyetquang', 'Nguyệt Quang Thảo', 'thanhlinh', 'camlo', 3, 110, 'glow', '#b8e8ff'], ['hoalan', 'Hỏa Lan', 'thanhlinh', 'xichviem', 3, 150, 'spark'], ['nhatquy', 'Nhật Quỳ', 'thanhlinh', 'kimlien', 4, 260, 'turn'],
  ['mieuthao', 'Miêu Vĩ Thảo', 'thanhlinh', 'linhchi', 3, 200, 'turn'], ['ngocnhan', 'Tiểu Ngọc Nhân', 'thanhlinh', 'nhansam', 5, 420, 'run'], ['bangdiep', 'Băng Điệp Hoa', 'thanhlinh', 'tuyetlien', 4, 240, 'butterfly'],
  ['suongti', 'Sương Ti Thảo', 'thanhlinh', 'bangtam', 3, 170, 'snow'], ['hodiep', 'Hồ Điệp Lan', 'camlo', 'tuvan', 4, 360, 'butterfly'], ['bingan', 'Bỉ Ngạn Hoa', 'camlo', 'uminh', 4, 520, 'glow', '#ff7a6a'],
  ['vanmien', 'Vân Miên', 'camlo', 'phonglinh', 3, 140, 'cloud'], ['baoviem', 'Bạo Viêm Quả', 'xichviem', 'tuvan', 4, 380, 'boom'], ['longnhan', 'Long Nhãn Hỏa', 'xichviem', 'kimlien', 5, 400, 'glow', '#ffb04a'],
  ['kimchung', 'Kim Chung Hoa', 'kimlien', 'phonglinh', 4, 320, 'coin'], ['danglung', 'Đăng Lung Quả', 'xichviem', 'phonglinh', 3, 220, 'glow', '#ff9a4a'], ['tinhdau', 'Tinh Đẩu Thảo', 'tuvan', 'uminh', 5, 640, 'star', '#c8b8ff'],
  ['huyetchi', 'Huyết Ngọc Chi', 'linhchi', 'nhansam', 5, 560, 'walk'], ['daquang', 'Dạ Quang Chi', 'linhchi', 'uminh', 4, 500, 'walk', '#8affd0'], ['longtu', 'Long Tu Thảo', 'nhansam', 'tuvan', 5, 620, 'spark'],
  ['bangtinh', 'Băng Tinh Lan', 'tuyetlien', 'bangtam', 4, 330, 'snow', '#a8e8ff'], ['tuyetho', 'Tuyết Hồ Vĩ', 'bangtam', 'tuvan', 4, 360, 'turn'], ['amduong', 'Âm Dương Liên', 'kimlien', 'uminh', 5, 660, 'glow', '#e8e0ff'],
  ['thatsac', 'Thất Sắc Hoa', 'thanhlinh', 'tuvan', 4, 300, 'rainbow'], ['nhatnguyet', 'Nhật Nguyệt Liên', 'kimlien', 'bangtam', 5, 700, 'glow', '#fff0b0'], ['bangviem', 'Băng Viêm Liên', 'xichviem', 'bangtam', 5, 580, 'spark', '#ffb8d8'],
  ['xuanthu', 'Xuân Thu Quả', 'camlo', 'linhchi', 4, 420, 'butterfly'], ['tiensam', 'Tiên Sâm Vương', 'nhansam', 'tuyetlien', 6, 980, 'run'],
  ['phuongvu', 'Phượng Vũ Hoa', 'hoalan', 'hodiep', 5, 900, 'spark', '#ffa060'], ['nganha', 'Ngân Hà Thảo', 'tinhdau', 'nguyetquang', 6, 1200, 'star', '#b0c0ff'], ['longhon', 'Long Hồn Quả', 'longtu', 'longnhan', 6, 1400, 'boom', '#8affb0'], ['honnguyen', 'Hỗn Nguyên Liên', 'amduong', 'nhatnguyet', 7, 2400, 'rainbow', '#ffffff'],
];
// ---------- spirit herbs. season -1: any season; the order is that of public/art/pixel/herbs.png
// trait: what the plant is like when it is ripe (or how it leaves when it is picked). mix: the two that must stand side by side for it to appear.
export type Trait = 'ring' | 'run' | 'walk' | 'glow' | 'turn' | 'butterfly' | 'star' | 'cloud' | 'boom' | 'snow' | 'spark' | 'coin' | 'rainbow';
export type Herb = { id: string; name: string; season: number; days: number; seed: number; sell: number; lv: number; again?: number; found?: boolean; trait?: Trait; glow?: string; mix?: [string, string] };
export const HERBS: Herb[] = [
  { id: 'thanhlinh', name: 'Thanh Linh Thảo', season: -1, days: 2, seed: 10, sell: 26, lv: 1 },
  { id: 'camlo', name: 'Cam Lộ Hoa', season: 0, days: 3, seed: 24, sell: 66, lv: 1 },
  { id: 'xichviem', name: 'Xích Viêm Quả', season: 1, days: 4, seed: 48, sell: 52, lv: 2, again: 2 },
  { id: 'kimlien', name: 'Kim Liên', season: 1, days: 5, seed: 70, sell: 210, lv: 4 },
  { id: 'linhchi', name: 'Linh Chi', season: 2, days: 4, seed: 56, sell: 150, lv: 3, trait: 'walk' },
  { id: 'nhansam', name: 'Nhân Sâm Ngàn Năm', season: 2, days: 6, seed: 110, sell: 340, lv: 6, trait: 'run' },
  { id: 'tuyetlien', name: 'Thiên Sơn Tuyết Liên', season: 3, days: 4, seed: 64, sell: 176, lv: 4 },
  { id: 'bangtam', name: 'Băng Tâm Thảo', season: 3, days: 3, seed: 36, sell: 100, lv: 2 },
  { id: 'tuvan', name: 'Tử Vân Hoa', season: -1, days: 4, seed: 0, sell: 230, lv: 1, found: true },
  { id: 'uminh', name: 'U Minh Liên', season: -1, days: 5, seed: 0, sell: 420, lv: 1, found: true, glow: '#7ae8ff' },
  { id: 'phonglinh', name: 'Phong Linh Hoa', season: -1, days: 2, seed: 20, sell: 30, lv: 1, trait: 'ring' },
  ...MIXES.map(([id, name, a, b, days, sell, trait, glow]): Herb => ({ id, name, season: -1, days, seed: Math.round(sell * .36), sell, lv: 1, mix: [a, b], ...(trait ? { trait } : {}), ...(glow ? { glow } : {}) })),
];
export const herbOf = (id: string) => HERBS.find((h) => h.id === id)!;
export const grows = (h: Herb, season: number) => h.season < 0 || h.season === season;
/** The same, where the World Tree already holds all four seasons. */
export const canGrow = (s: Farm, h: Herb) => grows(h, seasonOf(s.day)) || s.tree.lv >= 2;
/** A crossed herb is known once it has been picked; its seed can be bought from then on. */
export const known = (s: Farm, h: Herb) => !h.mix || (s.herbs[h.id] || 0) > 0;
export const mixOf = (a?: string, b?: string) => a && b ? HERBS.find((h) => h.mix && ((h.mix[0] === a && h.mix[1] === b) || (h.mix[0] === b && h.mix[1] === a))) : undefined;
export const rings = (p?: Plot) => !!p?.h && herbOf(p.h).trait === 'ring';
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
  if (k === 'k') return FINDS[v].name;
  return id === 'dan' ? DAN.name : id === 'go' ? 'Gỗ' : id === 'da' ? 'Đá' : PHU.find((p) => p.id === id)?.name || id;
}
export function sellPrice(id: string): number {
  const [k, v] = id.split(':');
  return k === 'h' ? herbOf(v).sell : k === 'H' ? herbOf(v).sell * RARE_MUL : k === 'e' ? 45 : k === 'k' ? FINDS[v].sell : id === 'go' || id === 'da' ? 4 : 0;
}

// ---------- the save
export type Plot = { h?: string; g?: number; rare?: 1; own?: 1 };   // own: it came up by itself
export type Junk = 'rock' | 'stump' | 'weed';
export type Beast = { id: number; sp: string; mut?: 1; lv: number; xp: number; love: number; pet?: 1 };
export type Tool = 'cuoc' | 'binh' | 'kiem' | 'chuong';
export type Farm = {
  v: 1; sex: 'm' | 'f'; day: number; min: number; gold: number; en: number; hp: number; lv: number; xp: number;
  plots: Record<string, Plot>; junk: Record<string, Junk>; bag: Record<string, number>; chest: Record<string, number>; seed: string;
  beasts: Beast[]; mate: number; nextId: number; tools: Record<Tool, number>; deep: number;
  fit: number; sky: 1; map: 3; at: number; decor: Decor[]; store: Record<string, number>; herbs: Record<string, number>; seen: Record<string, 1 | 2>; quest: number; done: Record<string, number>;
  plan: Record<string, string>; arrays: string[]; tree: { lv: number; fed: Record<string, number> }; past: number; garden: 1;   // what is to grow where ('' = nothing), formations known, the World Tree, errands already paid before new ones came in
  world: 1; been: string[]; lore: string[]; friend: Record<string, number>; mounts: string[]; mount: string; today: { d: number; got: string[]; box: number[]; fav: string[] };   // the cloud sea: lands seen, stones read, hearts, what one rides, and what is used up until tomorrow
};
// the land that can be tilled, in tiles of the farm map
export const FIELD = { x: 3, y: 12, w: 11, h: 7 };
export const inField = (x: number, y: number) => x >= FIELD.x && y >= FIELD.y && x < FIELD.x + FIELD.w && y < FIELD.y + FIELD.h;
export const key = (x: number, y: number) => `${x},${y}`;

export function newFarm(sex: 'm' | 'f'): Farm {
  const st: Farm = {
    v: 1, sex, day: 1, min: DAY_START + 60, gold: 120, en: 0, hp: 0, lv: 1, xp: 0, plots: {}, junk: {}, bag: { 's:thanhlinh': 6, 's:camlo': 3, phu0: 5, dan: 2 }, chest: {}, seed: 's:thanhlinh',
    beasts: [], mate: 0, nextId: 1, tools: { cuoc: 1, binh: 1, kiem: 1, chuong: 1 }, deep: 0, fit: 0, sky: 1, map: 3, at: 0, decor: [], store: { flowers: 2, lantern: 1 }, herbs: {}, seen: {}, quest: 0, done: {},
    plan: {}, arrays: [], tree: { lv: 0, fed: {} }, past: 0, garden: 1,
    world: 1, been: ['nha'], lore: [], friend: {}, mounts: ['kiem'], mount: 'kiem', today: { d: 1, got: [], box: [], fav: [] },
  };
  // a corner the last owner left: three ripe herbs, and some almost there
  for (const x of [5, 6, 7, 8]) { st.plots[key(x, 13)] = { h: 'thanhlinh', g: 2 }; st.plots[key(x, 14)] = { h: x % 2 ? 'camlo' : 'thanhlinh', g: x % 2 ? 2.4 : 1.5 }; }
  const kinds: Junk[] = ['weed', 'weed', 'rock', 'weed', 'stump'];
  for (let y = FIELD.y; y < FIELD.y + FIELD.h; y++) for (let x = FIELD.x; x < FIELD.x + FIELD.w; x++) if (y > 15 && hash(x, y, 5) < 0.16) st.junk[key(x, y)] = kinds[Math.floor(hash(x, y, 9) * kinds.length)];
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
  const okItem = (id: string) => { const [k, s] = id.split(':'); return ['h', 'H', 's'].includes(k) ? HERBS.some((h) => h.id === s) : k === 'e' ? s in ESSENCE : k === 'k' ? s in FINDS : ['go', 'da', 'dan', 'phu0', 'phu1', 'phu2'].includes(id); };
  const count = (m: unknown) => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {}).filter(([k, n]) => okItem(k) && Number.isInteger(n) && (n as number) > 0)) as Record<string, number>;
  st.bag = count(o.bag); st.chest = count(o.chest); st.seed = o.seed === '' ? '' : typeof o.seed === 'string' && okItem(o.seed) && o.seed[0] === 's' ? o.seed : 's:thanhlinh';
  const at = (k: string) => { const [x, y] = k.split(',').map(Number); return inField(x, y); };
  const plot = (p: Plot): Plot => HERBS.some((h) => h.id === p.h) ? { h: p.h, g: num(p.g, 0, 99, 0), ...(p.rare ? { rare: 1 as const } : {}), ...(p.own ? { own: 1 as const } : {}) } : {};
  if (o.map !== 3) {   // the land was larger once: what grew there moves in row by row, and what has no room comes back as seed
    const all = Object.values(o.plots || {}).filter((p) => p && HERBS.some((h) => h.id === p.h)); all.forEach((p, i) => { const x = FIELD.x + i % FIELD.w, y = FIELD.y + Math.floor(i / FIELD.w); if (inField(x, y)) st.plots[key(x, y)] = plot(p); else give(st.bag, `s:${p.h}`); });
  } else {
    for (const [k, p] of Object.entries(o.plots || {})) if (at(k) && p) st.plots[k] = plot(p);
    for (const [k, j] of Object.entries(o.junk || {})) if (at(k) && !st.plots[k] && ['rock', 'stump', 'weed'].includes(j)) st.junk[k] = j;
    st.decor = (Array.isArray(o.decor) ? o.decor : []).filter((d) => d && DECOR.some((x) => x.id === d.k) && Number.isInteger(d.x) && Number.isInteger(d.y)).slice(0, DECOR_MAX).map((d) => ({ k: d.k, x: d.x, y: d.y }));
    st.store = Object.fromEntries(Object.entries(o.store || {}).filter(([k, n]) => DECOR.some((x) => x.id === k) && Number.isInteger(n) && n > 0));
  }
  st.at = num(o.at, 0, 1e14, 0);
  const ids = new Set(SPECIES.map((s) => s.id));
  st.beasts = (Array.isArray(o.beasts) ? o.beasts : []).filter((b) => b && ids.has(b.sp)).map((b, i) => ({ id: i + 1, sp: b.sp, ...(b.mut ? { mut: 1 as const } : {}), lv: Math.floor(num(b.lv, 1, 99, 1)), xp: num(b.xp, 0, 1e9, 0), love: num(b.love, 0, 100, 0), ...(b.pet ? { pet: 1 as const } : {}) }));
  const was = (o.beasts || []).findIndex?.((b) => b?.id === o.mate); st.nextId = st.beasts.length + 1; st.mate = was >= 0 && st.beasts[was] ? st.beasts[was].id : 0;
  st.deep = Math.floor(num(o.deep, 0, 9999, 0)); if (!o.sky) st.deep = Math.floor(st.deep / 5) * ROOMS;   // the first version had five floors to a region
  st.fit = Math.floor(num(o.fit, 0, 3, 0)); st.quest = Math.floor(num(o.quest, 0, QUESTS.length, 0)); if (!o.world && st.quest > NEW_AT) st.quest = Math.min(QUESTS.length, st.quest + NEW_N);   // three errands came in before the fifth when the sky opened
  if (!o.garden && st.quest > GARDEN_AT) { st.past = Math.min(QUESTS.length, st.quest + GARDEN_N); st.quest = GARDEN_AT; } else st.past = Math.floor(num(o.past, 0, QUESTS.length, 0));   // new errands in the middle: an older farm does those, then goes on from where it was
  for (const [k, h] of Object.entries(o.plan && typeof o.plan === 'object' ? o.plan : {})) if (at(k) && (h === '' || HERBS.some((x) => x.id === h))) st.plan[k] = h;
  st.tree = { lv: Math.floor(num(o.tree?.lv, 0, TREE.length, 0)), fed: {} }; for (const q of TREE[st.tree.lv]?.need || []) { const n = Math.floor(num(o.tree?.fed?.[q.id], 0, q.n, 0)); if (n) st.tree.fed[q.id] = n; }
  const strs = (v: unknown, ok: (s: string) => boolean) => [...new Set((Array.isArray(v) ? v : []).filter((s): s is string => typeof s === 'string' && ok(s)))];
  st.been = strs(['nha', ...(Array.isArray(o.been) ? o.been : [])], (s) => ISLES.some((i) => i.id === s)); st.lore = strs(o.lore, (s) => s.length < 60).slice(0, 60); st.mounts = strs(['kiem', ...(Array.isArray(o.mounts) ? o.mounts : [])], (s) => MOUNTS.some((m) => m.id === s)); st.mount = st.mounts.includes(o.mount) ? o.mount : 'kiem';
  st.arrays = strs(o.arrays, (s) => ARRAYS.some((a) => a.id === s));
  for (const q of NPCS) { const n = Math.floor(num(o.friend?.[q.id], 0, HEARTS, 0)); if (n) st.friend[q.id] = n; }
  const td = o.today; st.today = td && td.d === st.day ? { d: st.day, got: strs(td.got, () => true).slice(0, 200), box: (Array.isArray(td.box) ? td.box : []).filter(Number.isInteger).slice(0, 60), fav: strs(td.fav, (s) => NPCS.some((q) => q.id === s)) } : { d: st.day, got: [], box: [], fav: [] };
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

// ---------- work on the land. Walking over it is all it takes: ripe herbs come along, bare ground is sown and watered in one go
export function clear(s: Farm, x: number, y: number): { junk: Junk; got?: string } | null {
  const k = key(x, y), j = s.junk[k]; if (!j) return null;
  delete s.junk[k]; const got = j === 'rock' ? 'da' : j === 'stump' ? 'go' : undefined;
  if (got) give(s.bag, got, 2); mark(s, 'clear'); return { junk: j, got };
}
const payable = (s: Farm, h: Herb) => !!s.bag[`s:${h.id}`] || (h.seed > 0 && known(s, h) && s.lv >= h.lv && s.gold >= h.seed);
/** A strange seed waiting in the bag: something never grown here before. */
export const strange = (s: Farm): Herb | undefined => HERBS.find((h) => h.mix && s.bag[`s:${h.id}`] && !known(s, h));
/** The seed that would be sown now, on this tile: what the plan says; else a strange seed first; else the chosen one, from the bag or straight from the shop. Nothing fitting, out of season or out of gold: null. */
export function readySeed(s: Farm, x?: number, y?: number): Herb | null {
  const want = x === undefined ? undefined : s.plan[key(x, y!)]; if (want === '') return null;
  const h = want ? herbOf(want) : strange(s) || (s.seed ? herbOf(s.seed.slice(2)) : undefined); return h && canGrow(s, h) && payable(s, h) ? h : null;
}
export function sow(s: Farm, x: number, y: number): Herb | null {
  const k = key(x, y), h = readySeed(s, x, y); if (!h || !inField(x, y) || s.junk[k] || s.plots[k]?.h) return null;
  if (s.bag[`s:${h.id}`]) give(s.bag, `s:${h.id}`, -1); else s.gold -= h.seed;
  s.plots[k] = { h: h.id, g: 0 }; shapes.delete(s); mark(s, 'sow'); return h;
}
export const ripe = (p?: Plot) => !!p?.h && (p.g || 0) >= herbOf(p.h).days;
/** Ripe and meant to be taken: bells stay where they are and ring. */
export const ready = (p?: Plot) => ripe(p) && !rings(p);
const SIDE: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]], ROUND: [number, number][] = [...SIDE, [1, 1], [-1, 1], [1, -1], [-1, -1]];
export type Picked = { id: string; herb: Herb; first: boolean; seed?: Herb };
export function pick(s: Farm, x: number, y: number, rnd: () => number = Math.random): Picked | null {
  const k = key(x, y), p = s.plots[k]; if (!p || !ready(p)) return null;
  const h = herbOf(p.h!), id = `${p.rare ? 'H' : 'h'}:${h.id}`, first = !!h.mix && !known(s, h); let seed: Herb | undefined;
  // two kinds that suit each other leave a strange seed now and then; the first one ever does not keep anybody waiting
  for (const [a, b] of ROUND) { const m = mixOf(h.id, s.plots[key(x + a, y + b)]?.h); if (m && !known(s, m) && !s.bag[`s:${m.id}`] && !growing(s, m.id) && rnd() < (s.done.mix || s.done.odd ? .05 * luck(s) : .4)) { seed = m; give(s.bag, `s:${m.id}`); mark(s, 'odd'); break; } }
  give(s.bag, id); if (h.found && rnd() < .7) give(s.bag, `s:${h.id}`);   // no shop has these, so they often leave a seed
  if (first) { give(s.bag, `s:${h.id}`, 3); mark(s, 'mix'); } s.herbs[h.id] = (s.herbs[h.id] || 0) + 1; mark(s, 'pick'); addXp(s, Math.ceil(h.days / 3) * (active(s, 'long') ? 2 : 1));
  if (h.again && canGrow(s, h)) { p.g = h.days - h.again; delete p.rare; } else s.plots[k] = {}; shapes.delete(s);
  return { id, herb: h, first, seed };
}
const growing = (s: Farm, id: string) => Object.values(s.plots).some((p) => p.h === id);
export const luck = (s: Farm) => (active(s, 'diep') ? 2 : 1) * (active(s, 'batquai') ? 1.5 : 1);
/** A bare tile between two ripe herbs that suit each other may bring forth their child. Says where, or null. */
export function breed(s: Farm, x: number, y: number, odds: number, rnd: () => number = Math.random): Herb | null {
  const k = key(x, y); if (!inField(x, y) || s.plots[k]?.h || s.junk[k]) return null; const by = SIDE.map(([a, b]) => s.plots[key(x + a, y + b)]).filter(ripe), out: Herb[] = [];
  for (let i = 0; i < by.length; i++) for (let j = 0; j < i; j++) { const m = mixOf(by[i]!.h, by[j]!.h); if (m) out.push(m); } if (!out.length) return null;
  const m = out.find((h) => !known(s, h)) || out[0]; if (rnd() >= odds * luck(s)) return null; s.plots[k] = { h: m.id, g: 0, own: 1 }; shapes.delete(s); mark(s, 'born'); return m;
}

// ---------- the plan: what shall grow on which tile. Drawn once, it is sown again after every harvest
export const planned = (s: Farm) => Object.keys(s.plan).length;
/** Makes one tile what the plan says: ripe herbs go to the bag, a young plant of another kind gives its seed back. */
export function plant(s: Farm, x: number, y: number): { sown?: Herb; got?: Picked; poor?: boolean } | null {
  const k = key(x, y), want = s.plan[k]; if (want === undefined || !inField(x, y)) return null; const p = s.plots[k], out: { sown?: Herb; got?: Picked; poor?: boolean } = {}; if (s.junk[k]) clear(s, x, y);
  if (p?.h && p.h !== want) { if (ready(p)) out.got = pick(s, x, y) || undefined; if (s.plots[k]?.h) { give(s.bag, `s:${p.h}`); s.plots[k] = {}; } shapes.delete(s); }
  if (want && !s.plots[k]?.h) { out.sown = sow(s, x, y) || undefined; if (!out.sown) out.poor = true; } return out;
}

// ---------- formations: herbs planted in a shape wake a power for as long as the shape stands. A same letter is a same herb, other letters other herbs,
// '.' anything but the herb A, and a blank may be whatever it likes
export type Shape = { id: string; name: string; el: string; rows: string[]; power: string; from: string };   // from: the stone of the cloud sea that shows it
export const ARRAYS: Shape[] = [
  { id: 'vu', name: 'Tụ Vũ Trận', el: 'Thủy', rows: ['AAA', 'A.A', 'AAA'], power: 'Mây nhỏ tưới ruộng, cây lớn nhanh hơn 25%', from: 'Bia dựng ruộng' },
  { id: 'nguhanh', name: 'Ngũ Hành Trận', el: 'Mộc', rows: [' A ', 'BCD', ' E '], power: 'Năm loại khác nhau, cây lớn nhanh hơn 35%', from: 'Chợ phiên đầu tiên' },
  { id: 'amduong', name: 'Âm Dương Trận', el: 'Âm', rows: ['ABA', 'BAB', 'ABA'], power: 'Linh thảo bán giá cao hơn 20%', from: 'Vầng trăng thứ hai' },
  { id: 'diep', name: 'Hồ Điệp Trận', el: 'Lôi', rows: ['A...A', '.A.A.', '..A..', '.A.A.', 'A...A'], power: 'Bướm tiên kéo về, dễ lai giống gấp đôi', from: 'Cây trúc đầu tiên' },
  { id: 'tam', name: 'Đồng Tâm Trận', el: 'Máu', rows: ['.A.A.', 'A.A.A', 'A...A', '.A.A.', '..A..'], power: 'Linh thú yêu bạn hơn, sáng ra tặng gấp đôi', from: 'Hội Bàn Đào' },
  { id: 'tinh', name: 'Bắc Đẩu Trận', el: 'Kiếm', rows: ['A......', '.AA....', '...A..A', '....AA.'], power: 'Sao rơi trên ruộng, cây Dị Biến nhiều gấp ba', from: 'Gương Trời' },
  { id: 'long', name: 'Thanh Long Trận', el: 'Mộc', rows: ['AA......', '..AA..AA', '....AA..'], power: 'Rồng nhỏ bay quanh, hái cây được gấp đôi kinh nghiệm', from: 'Thanh Loan' },
  { id: 'batquai', name: 'Bát Quái Trận', el: 'Dương', rows: ['..AAA..', '.A...A.', 'A.....A', 'A..B..A', 'A.....A', '.A...A.', '..AAA..'], power: 'Cây lớn nhanh hơn 50%, dễ lai giống, bán giá cao hơn 20%', from: 'Trận cuối' },
];
export const arrayOf = (id: string) => ARRAYS.find((a) => a.id === id)!;
/** Its picture is in the book: found by planting it, or read on a stone. */
export const arrayKnown = (s: Farm, a: Shape) => s.arrays.includes(a.id) || s.lore.includes(a.from);
export type Stand = { a: Shape; x: number; y: number };
const shapes = new WeakMap<Farm, Stand[]>();
/** The formations that stand on the field now, one of each at most. */
export function standing(s: Farm): Stand[] {
  const had = shapes.get(s); if (had) return had; const out: Stand[] = [], at = (x: number, y: number) => s.plots[key(x, y)]?.h || '';
  for (const a of ARRAYS) { const w = a.rows[0].length, h = a.rows.length; search: for (let y = FIELD.y; y + h <= FIELD.y + FIELD.h; y++) for (let x = FIELD.x; x + w <= FIELD.x + FIELD.w; x++) {
    const mean = new Map<string, string>(); let ok = true; for (let j = 0; j < h && ok; j++) for (let i = 0; i < w; i++) { const c = a.rows[j][i]; if (c === '.' || c === ' ') continue; const v = at(x + i, y + j), m = mean.get(c); if (!v || (m !== undefined && m !== v) || (m === undefined && [...mean.values()].includes(v))) { ok = false; break; } mean.set(c, v); }
    if (ok) for (let j = 0; j < h && ok; j++) for (let i = 0; i < w; i++) if (a.rows[j][i] === '.' && at(x + i, y + j) === mean.get('A')) { ok = false; break; }
    if (ok) { out.push({ a, x, y }); break search; }
  } }
  shapes.set(s, out); return out;
}
export const active = (s: Farm, id: string) => standing(s).some((q) => q.a.id === id);
/** Puts a shape on the plan with its middle on a tile. The first herb fills the shape, the others take the places of the other letters. */
export function stamp(s: Farm, a: Shape, x: number, y: number, herbs: string[]): boolean {
  const w = a.rows[0].length, h = a.rows.length, x0 = Math.max(FIELD.x, Math.min(FIELD.x + FIELD.w - w, x - (w >> 1))), y0 = Math.max(FIELD.y, Math.min(FIELD.y + FIELD.h - h, y - (h >> 1))), set = [...new Set(a.rows.join('').replace(/[. ]/g, ''))].sort(); if (herbs.length < set.length) return false;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = a.rows[j][i], k = key(x0 + i, y0 + j); if (c === '.') s.plan[k] = ''; else if (c !== ' ') s.plan[k] = herbs[set.indexOf(c)]; } return true;
}

// ---------- the World Tree: a seedling in the meadow that lives on what the far lands give. Each age changes the farm
export type Age = { name: string; need: { id: string; n: number }[]; gift: string };   // id 'mix': any crossed herb; gift: what the next age brings
export const TREE: Age[] = [
  { name: 'Mầm Thế Giới', need: [{ id: 'k:laphong', n: 3 }, { id: 'h:thanhlinh', n: 10 }], gift: 'Linh khí của nông trại tăng 5' },
  { name: 'Cây non', need: [{ id: 'k:tra', n: 4 }, { id: 'k:mang', n: 4 }, { id: 'mix', n: 2 }], gift: 'Bốn mùa cùng nở: mọi loại cây trồng được quanh năm' },
  { name: 'Cây Bốn Mùa', need: [{ id: 'k:tiendao', n: 5 }, { id: 'k:daobang', n: 5 }, { id: 'mix', n: 8 }], gift: 'Mỗi sáng cây thả xuống ba món quà' },
  { name: 'Cây Trăm Năm', need: [{ id: 'k:hoangoc', n: 6 }, { id: 'k:nguyetchau', n: 6 }, { id: 'mix', n: 15 }], gift: 'Nhà trên cây: mỗi ngày một vị khách Vân Hải ghé chơi' },
  { name: 'Cây Nghìn Năm', need: [{ id: 'k:kiemtuy', n: 8 }, { id: 'k:tienngoc', n: 8 }, { id: 'mix', n: 30 }], gift: 'Cây chạm trời: cực quang đêm đêm, và Kim Diệp Thuyền để cưỡi' },
];
export const TREE_NAME = (lv: number) => TREE[lv]?.name || 'Thế Giới Thụ';
const TREE_AURA = [0, 5, 10, 16, 24, 40];
const mixed = (s: Farm) => Object.keys(s.bag).filter((id) => id[0] === 'h' && id[1] === ':' && herbOf(id.slice(2)).mix).sort((a, b) => sellPrice(a) - sellPrice(b));
export const treeHas = (s: Farm, id: string) => id === 'mix' ? mixed(s).reduce((a, k) => a + s.bag[k], 0) : s.bag[id] || 0;
export const treeLeft = (s: Farm, q: { id: string; n: number }) => q.n - (s.tree.fed[q.id] || 0);
export const treeHungry = (s: Farm) => (TREE[s.tree.lv]?.need || []).some((q) => treeLeft(s, q) > 0 && treeHas(s, q.id) > 0);
/** Gives the tree whatever it still wants and the bag holds. Says what went, and whether it grew. */
export function feed(s: Farm): { gave: string[]; grew: boolean } {
  const age = TREE[s.tree.lv], gave: string[] = []; if (!age) return { gave, grew: false };
  for (const q of age.need) for (let n = treeLeft(s, q); n > 0; n--) { const id = q.id === 'mix' ? mixed(s)[0] : q.id; if (!id || !s.bag[id]) break; give(s.bag, id, -1); give(s.tree.fed, q.id); gave.push(id); }
  if (gave.length) mark(s, 'tree', gave.length); const grew = age.need.every((q) => treeLeft(s, q) <= 0); if (grew) { s.tree = { lv: s.tree.lv + 1, fed: {} }; if (s.tree.lv === TREE.length) ride(s, 'kimdiep'); } return { gave, grew };
}
/** Who sits under the tree today. */
export const guest = (s: Farm): Npc | null => s.tree.lv < 4 ? null : NPCS[Math.floor(hash(s.day, 55) * NPCS.length)];

/** How fast the land grows: the spring under it, the beauty around it, formations, and rain. */
export const aura = (s: Farm) => s.decor.reduce((a, d) => a + (DECOR.find((x) => x.id === d.k)?.aura || 0), 0) + TREE_AURA[s.tree.lv] + Math.floor(Object.values(s.plots).filter((p) => rings(p) && ripe(p)).length / 2);
export const vigor = (s: Farm) => 1 + 0.25 * (s.tools.binh - 1) + Math.min(0.5, aura(s) * 0.01) + (rainy(s.day) ? 0.25 : 0) + (active(s, 'vu') ? .25 : 0) + (active(s, 'nguhanh') ? .35 : 0) + (active(s, 'batquai') ? .5 : 0);
/** Time passes over the field. Says which plots came ripe, and which tiles brought forth something of their own. */
export function grow(s: Farm, min: number, rnd: () => number = Math.random, born: string[] = []): string[] {
  const out: string[] = [], d = min / STEP * vigor(s);
  for (const [k, p] of Object.entries(s.plots)) if (p.h && !ripe(p)) { p.g = Math.min(herbOf(p.h).days, (p.g || 0) + d); if (ripe(p)) { if (rnd() < RARE_HERB * (active(s, 'tinh') ? 3 : 1)) p.rare = 1; out.push(k); } }
  for (const k of out) { const [x, y] = k.split(',').map(Number); for (const [a, b] of SIDE) if (breed(s, x + a, y + b, .4, rnd)) born.push(key(x + a, y + b)); }
  return out;
}
/** The farm goes on while nobody looks: one step of growth for each half hour away. */
export function away(s: Farm, now: number): number { const ms = s.at ? Math.max(0, now - s.at) : 0; s.at = now; return ms < 60_000 ? 0 : grow(s, Math.min(ms / 60_000, 24 * 60) * 8).length; }

// ---------- selling, and the night
export const isHerb = (id: string) => id[1] === ':' && (id[0] === 'h' || id[0] === 'H');
export function sell(s: Farm, id: string, n: number): number { const k = Math.min(n, s.bag[id] || 0), g = Math.round(sellPrice(id) * (isHerb(id) && (active(s, 'amduong') || active(s, 'batquai')) ? 1.2 : 1)) * k; if (g <= 0) return 0; give(s.bag, id, -k); s.gold += g; mark(s, 'ship', k); mark(s, 'earn', g); return g; }
/** How many of a herb the chest leaves in the bag when it buys in passing: what the World Tree still wants, and what somebody one has met asks for today. */
export function spare(s: Farm, id: string): number {
  let n = 0; const need = TREE[s.tree.lv]?.need || [], own = need.find((q) => q.id === id), mix = need.find((q) => q.id === 'mix'); if (own) n = treeLeft(s, own);
  if (mix && id[0] === 'h' && herbOf(id.slice(2)).mix) { let left = treeLeft(s, mix); for (const k of mixed(s)) { if (k === id) { n = Math.max(n, Math.min(left, s.bag[k])); break; } left = Math.max(0, left - s.bag[k]); } }
  for (const q of NPCS) if (s.friend[q.id] || s.been.includes(q.isle)) { const f = favor(s, q); if (!f.done && f.id === id) n = Math.max(n, f.n); } return n;
}
/** The herbs in the bag the chest would buy now. */
export const forSale = (s: Farm) => Object.keys(s.bag).filter((id) => isHerb(id) && s.bag[id] > spare(s, id));
export type Morning = { gold: number; ripe: number; gifts: string[]; rain: boolean; season: boolean; born: string[]; fruit: string[] };
export function sleep(s: Farm): Morning {
  let gold = 0; for (const [id, n] of Object.entries(s.chest)) gold += sellPrice(id) * n; s.gold += gold; s.chest = {};   // what an older save had left in the chest
  const born: string[] = [], fruit: string[] = []; grow(s, DAY_END - s.min, Math.random, born); const before = seasonOf(s.day); s.day++; s.min = DAY_START; mark(s, 'sleep'); const gifts: string[] = [];
  for (const b of s.beasts) { if (b.pet) { const e = `e:${essenceOf(SPECIES.find((x) => x.id === b.sp)!.el[0])}`; gifts.push(e); give(s.bag, e, (b.mut || b.love >= 60 ? 2 : 1) * (active(s, 'tam') ? 2 : 1)); } delete b.pet; }
  for (let y = FIELD.y; y < FIELD.y + FIELD.h; y++) for (let x = FIELD.x; x < FIELD.x + FIELD.w; x++) if (breed(s, x, y, .5)) born.push(key(x, y));   // dew is when new kinds like to come up
  if (s.tree.lv >= 3) for (let i = 0; i < 3; i++) { const own = HERBS.filter((h) => h.mix && known(s, h)), f = Object.keys(FINDS), r = hash(s.day, i, 56), id = r < .55 ? `k:${f[Math.floor(hash(s.day, i, 57) * f.length)]}` : r < .8 || !own.length ? `e:${Object.keys(ESSENCE)[Math.floor(hash(s.day, i, 58) * 8)]}` : `s:${own[Math.floor(hash(s.day, i, 59) * own.length)].id}`; fruit.push(id); give(s.bag, id); }
  for (let i = 0; i < 2; i++) { const x = FIELD.x + Math.floor(hash(s.day, i, 1) * FIELD.w), y = FIELD.y + Math.floor(hash(s.day, i, 2) * FIELD.h), k = key(x, y); if (!s.plots[k]?.h && s.plan[k] === undefined && Object.keys(s.junk).length < 8) { delete s.plots[k]; s.junk[k] = (['weed', 'rock', 'stump'] as const)[Math.floor(hash(s.day, i, 3) * 3)]; } }   // a little wood and stone to find each day
  return { gold, ripe: Object.values(s.plots).filter(ready).length, gifts, born: born.filter((k) => s.plots[k]?.own), fruit, rain: rainy(s.day), season: seasonOf(s.day) !== before };
}

// ---------- making the place beautiful. Each piece adds to the air of the land (linh khí), and herbs grow faster in good air
export type Decor = { k: string; x: number; y: number };
export type DecorKind = { id: string; name: string; price: number; aura: number; solid?: 1; build?: 1; after?: number };   // after: regions of Vân Đài passed
export const DECOR: DecorKind[] = [
  { id: 'flowers', name: 'Khóm hoa dại', price: 60, aura: 1 }, { id: 'flowers2', name: 'Khóm hoa lam', price: 60, aura: 1 }, { id: 'fern', name: 'Dương xỉ', price: 40, aura: 1 }, { id: 'bush', name: 'Bụi hoa', price: 120, aura: 1, solid: 1 },
  { id: 'rock', name: 'Đá cảnh', price: 90, aura: 1, solid: 1 }, { id: 'tree2', name: 'Cây non', price: 320, aura: 2, solid: 1 }, { id: 'tree', name: 'Đại thụ', price: 560, aura: 3, solid: 1 }, { id: 'pine', name: 'Tùng xanh', price: 560, aura: 3, solid: 1 }, { id: 'bamboo', name: 'Khóm trúc', price: 480, aura: 3, solid: 1 },
  { id: 'lantern', name: 'Đèn đá', price: 400, aura: 2, solid: 1, build: 1 }, { id: 'bonsai', name: 'Bồn cảnh', price: 700, aura: 3, solid: 1, build: 1 }, { id: 'chime', name: 'Giá phong linh', price: 1000, aura: 4, solid: 1, build: 1 }, { id: 'tea', name: 'Bàn trà', price: 1300, aura: 4, solid: 1, build: 1 },
  { id: 'koi', name: 'Chum cá vàng', price: 1600, aura: 5, solid: 1, build: 1 }, { id: 'arch', name: 'Cổng hoa', price: 1900, aura: 5, build: 1 }, { id: 'toad', name: 'Thiềm thừ đá', price: 2400, aura: 6, solid: 1, build: 1 },
  { id: 'urn', name: 'Lư hương', price: 1800, aura: 5, solid: 1, build: 1, after: 1 }, { id: 'crystal', name: 'Linh tinh trụ', price: 3000, aura: 7, solid: 1, build: 1, after: 2 }, { id: 'pillar', name: 'Cột rồng', price: 4200, aura: 8, solid: 1, after: 3 },
];
export const DECOR_MAX = 60;
export const decorOf = (id: string) => DECOR.find((d) => d.id === id)!;
export const decorOpen = (s: Farm, id: string) => s.deep >= (decorOf(id).after || 0) * ROOMS;
/** Puts a piece down: from the store if there is one, else bought now. */
export function place(s: Farm, k: string, x: number, y: number): boolean {
  const d = decorOf(k); if (!d || s.decor.length >= DECOR_MAX || s.decor.some((q) => q.x === x && q.y === y)) return false;
  if (s.store[k]) give(s.store, k, -1); else { if (!decorOpen(s, k) || s.gold < d.price) return false; s.gold -= d.price; }
  s.decor.push({ k, x, y }); mark(s, 'decor'); return true;
}
export function lift(s: Farm, x: number, y: number): string | null { const i = s.decor.findIndex((d) => d.x === x && d.y === y); if (i < 0) return null; const [d] = s.decor.splice(i, 1); give(s.store, d.k); return d.k; }

// ---------- the shop
export type Up = { name: string; max: number; note: string[]; cost: { gold: number; go?: number; da?: number; e?: number }[] };
export const UPGRADES: Record<Tool, Up> = {
  cuoc: { name: 'Tay vườn', max: 3, note: ['Hái và gieo quanh chân', 'Với rộng hơn một ô', 'Với rộng hơn hai ô'], cost: [{ gold: 400, go: 10 }, { gold: 2400, go: 24, e: 4 }] },
  binh: { name: 'Linh tuyền', max: 3, note: ['Cây lớn bình thường', 'Cây lớn nhanh hơn 25%', 'Cây lớn nhanh hơn 50%'], cost: [{ gold: 500, da: 10 }, { gold: 2800, da: 24, e: 4 }] },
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
export const foeStats = (sp: Species, f: number, lord = false) => ({ hp: Math.round((24 + f * 6.5 + f * f * 0.17) * sp.f[0] * (lord ? 26 : 1)), atk: Math.round((9 + f * 1.25) * sp.f[2] * (lord ? 1.3 : 1)), spd: 26 + 12 * sp.f[4] + Math.min(14, f * 0.3) });
export const foeXp = (f: number, lord = false) => Math.round((2 + f * 0.34) * (lord ? 14 : 1));
export const foeGold = (f: number, lord = false) => Math.round((2.4 + f * 0.45) * (lord ? 18 : 1));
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
export const runNeed = (lv: number) => 8 + lv * 3;   // creatures to the next lesson of a run; a lord counts for several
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
const NEW_AT = 4, NEW_N = 3, GARDEN_AT = 11, GARDEN_N = 4;
export const QUESTS: Quest[] = [
  { text: 'Hái linh thảo đã chín', k: 'pick', n: 3, gold: 20 },
  { text: 'Đi trên ruộng để gieo hạt', k: 'sow', n: 8, gold: 30 },
  { text: 'Tọa thiền ngắm vườn lớn lên', k: 'sit', n: 1, gold: 40 },
  { text: 'Ghé Hòm Giao cạnh nhà để bán', k: 'ship', n: 3, gold: 30, item: ['phu0', 2] },
  { text: 'Đi ra rìa đảo, bước lên mây để ngự kiếm bay', k: 'fly', n: 1, gold: 40 },
  { text: 'Bay về phía đông, ghé Vân Tập Trấn', k: 'isle', n: 1, gold: 80, item: ['dan', 1] },
  { text: 'Trò chuyện với một người trong thiên hạ', k: 'talk', n: 1, gold: 40 },
  { text: 'Qua cổng phía nam lên Vân Đài, hạ yêu thú', k: 'kill', n: 3, gold: 50 },
  { text: 'Lại gần yêu thú quy phục để thu phục nó', k: 'tame', n: 1, gold: 60, item: ['phu0', 3] },
  { text: 'Qua một đêm ở nông trại', k: 'sleep', n: 1, gold: 40 },
  { text: 'Ghé chuồng vuốt ve linh thú', k: 'pet', n: 1, gold: 40, item: ['dan', 2] },
  { text: 'Ra ruộng mở Bàn vẽ, tô vài ô rồi gieo', k: 'plan', n: 1, gold: 60, item: ['s:phonglinh', 6] },
  { text: 'Lai ra một giống linh thảo mới', k: 'mix', n: 1, gold: 120, item: ['k:laphong', 1] },
  { text: 'Dâng báu vật cho mầm Cây Thế Giới ở phía đông', k: 'tree', n: 1, gold: 100, item: ['k:mang', 2] },
  { text: 'Trồng cây theo hình để bày một trận pháp', k: 'array', n: 1, gold: 200, item: ['s:tuvan', 3] },
  { text: 'Trang trí nông trại một món', k: 'decor', n: 1, gold: 80, item: ['s:tuvan', 2] },
  { text: 'Hạ chúa tể Thanh Vân Đài', k: 'lord', n: 1, gold: 300, item: ['s:tuvan', 3] },
  { text: 'Nâng cấp một món ở Tiệm', k: 'up', n: 1, gold: 200, item: ['phu1', 2] },
  { text: 'Thu hoạch 40 linh thảo', k: 'pick', n: 40, gold: 500, item: ['s:uminh', 3] },
  { text: 'Thu phục 10 linh thú', k: 'tame', n: 10, gold: 1000, item: ['phu2', 2] },
  { text: 'Hạ 5 chúa tể Vân Đài', k: 'lord', n: 5, gold: 3000, item: ['phu2', 3] },
  { text: 'Đặt chân lên đủ chín vùng đất quanh Linh Điền', k: 'isle', n: 9, gold: 2000, item: ['k:tienngoc', 1] },
  { text: 'Đọc 12 tiên tích', k: 'lore', n: 12, gold: 2000, item: ['k:tiendao', 3] },
  { text: 'Giúp cư dân Vân Hải 15 lần', k: 'favor', n: 15, gold: 4000, item: ['k:tienngoc', 2] },
  { text: 'Ghi 10 giống lai vào Linh Thảo Phổ', k: 'mix', n: 10, gold: 4000, item: ['k:nguyetchau', 3] },
  { text: 'Ghi đủ 30 giống lai vào Linh Thảo Phổ', k: 'mix', n: 30, gold: 30000, item: ['k:tienngoc', 8] },
];
export function questDone(s: Farm): Quest | null {
  while (s.quest >= GARDEN_AT + GARDEN_N && s.quest < s.past) s.quest++; const q = QUESTS[s.quest]; if (!q || (s.done[q.k] || 0) < q.n) return null;
  s.quest++; s.gold += q.gold; if (q.item) give(s.bag, q.item[0], q.item[1]); return q;
}

// ---------- out on the cloud sea (the lands and their people are in lib/world.ts)
/** What has been used up today; empty again every morning. */
export function today(s: Farm) { if (s.today.d !== s.day) s.today = { d: s.day, got: [], box: [], fav: [] }; return s.today; }
/** The treasures of a land still lying there today. */
export const lying = (s: Farm, z: number): [number, number][] => ISLES[z]?.find ? findsToday(buildWorld(), z, s.day).filter(([x, y]) => !today(s).got.includes(key(x, y))) : [];
export function gather(s: Farm, z: number, x: number, y: number): string | null { const f = ISLES[z]?.find; if (!f || !lying(s, z).some((q) => q[0] === x && q[1] === y)) return null; today(s).got.push(key(x, y)); give(s.bag, `k:${f}`); mark(s, 'find'); return `k:${f}`; }
/** The first steps on a land. */
export function arrive(s: Farm, id: string): boolean { if (s.been.includes(id)) return false; s.been.push(id); mark(s, 'isle'); return true; }
export type Favor = { id: string; n: number; gold: number; done: boolean; ready: boolean };
/** What a person would like today. */
export function favor(s: Farm, q: Npc): Favor {
  const id = q.want[Math.floor(hash(s.day, NPCS.indexOf(q), 88) * q.want.length)], n = id[0] === 'k' ? 2 : id[0] === 'h' ? 6 : id[0] === 'H' ? 1 : id[0] === 'e' ? 3 : 6;
  return { id, n, gold: Math.round(sellPrice(id) * n * 1.5) + 90, done: today(s).fav.includes(q.id), ready: (s.bag[id] || 0) >= n };
}
export type Thanks = { gold: number; hearts: number; mount?: string; decor?: [string, number] };
export function help(s: Farm, q: Npc): Thanks | null {
  const f = favor(s, q); if (f.done || !f.ready) return null; give(s.bag, f.id, -f.n); today(s).fav.push(q.id); mark(s, 'favor'); const was = s.friend[q.id] || 0, hearts = Math.min(HEARTS, was + 1), r: Thanks = { gold: f.gold, hearts }; s.friend[q.id] = hearts;
  if (was < 3 && hearts >= 3 && q.gift) { if (q.gift.gold) r.gold += q.gift.gold; if (q.gift.mount && ride(s, q.gift.mount)) r.mount = q.gift.mount; if (q.gift.decor) { give(s.store, q.gift.decor[0], q.gift.decor[1]); r.decor = q.gift.decor; } }
  s.gold += r.gold; return r;
}
/** Gets something new to fly on. */
export function ride(s: Farm, id: string): boolean { if (s.mounts.includes(id) || !MOUNTS.some((m) => m.id === id)) return false; s.mounts.push(id); s.mount = id; return true; }
export function buyMount(s: Farm, id: string): boolean { const m = MOUNTS.find((x) => x.id === id); if (!m?.price || s.gold < m.price || !ride(s, id)) return false; s.gold -= m.price; return true; }
/** An old stone. Whoever has read them all is given the dragon. */
export function learnStone(s: Farm, title: string): { first: boolean; dragon: boolean } { const first = !s.lore.includes(title); if (first) { s.lore.push(title); mark(s, 'lore'); } return { first, dragon: buildWorld().steles.every((q) => s.lore.includes(q.title)) && ride(s, 'rong') }; }
/** A chest: full again each morning. i: its place in World.boxes. */
export function openBox(s: Farm, i: number): { gold: number; item: [string, number]; decor?: string } | null {
  const b = buildWorld().boxes[i]; if (!b || today(s).box.includes(i)) return null; today(s).box.push(i); mark(s, 'box'); const r = hash(s.day, i, 91), find = ISLES[b.z]?.find, gold = 70 + Math.floor(hash(s.day, i, 92) * 90) + s.lv * 12; s.gold += gold;
  if (r < .16) { const open = DECOR.filter((d) => decorOpen(s, d.id)), d = open[Math.floor(hash(s.day, i, 93) * open.length)]; give(s.store, d.id); return { gold, item: ['', 0], decor: d.id }; }
  const own = HERBS.filter((h) => s.lv + 2 >= h.lv), item: [string, number] = r < .5 && find ? [`k:${find}`, 1] : r < .7 ? [`e:${Object.keys(ESSENCE)[Math.floor(hash(s.day, i, 94) * Object.keys(ESSENCE).length)]}`, 2] : r < .85 ? ['dan', 1] : [`s:${own[Math.floor(hash(s.day, i, 95) * own.length)].id}`, 5]; give(s.bag, item[0], item[1]); return { gold, item };
}
