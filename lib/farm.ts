// Nông Trại Tu Tiên (/tro-choi/nong-trai): the rules, with no screen in them. The screen is components/minigames/farm.
// Everything is kept in this browser only; gold here is the farm's own coin and never becomes Linh Thạch.
import { SPECIES, type Species } from './content';
import { DECOR, decorOf, FENCES, FLOORS, patternOf, tilesOf } from './decor';
import { buildWorld, FINDS, findsToday, STONES, HEARTS, ISLES, MOUNTS, NPCS, type Npc } from './world';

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

// The five elements are colours. K Kim gold, M Mộc green, T Thủy blue, H Hỏa red, O Thổ ochre. Two herbs of different colours side by side can bring forth one
// that holds both, and so on up to all five: one kind for every set of two, three and four, and for the five together one for each season and one for the night.
export type El = 'K' | 'M' | 'T' | 'H' | 'O';
export const EL_NAME: Record<El, string> = { K: 'Kim', M: 'Mộc', T: 'Thủy', H: 'Hỏa', O: 'Thổ' };
export const EL_RGB: Record<El, string> = { K: '#f4cc50', M: '#54c46c', T: '#4a98f0', H: '#f04c34', O: '#c8843c' };
export const SET_RGB: Record<string, string> = { ...EL_RGB, KM: '#b4e050', KT: '#90e4ec', KH: '#ff9a38', KO: '#f0c47c', MT: '#2cc4a4', MH: '#f47c94', MO: '#a4ac40', TH: '#a064f4', TO: '#98a0e0', HO: '#c03c5c' };
const SEASON_EL: El[] = ['M', 'H', 'K', 'T'];
// id, name, colours, steps of growth, price, trait, light at night
const MIXES: [string, string, string, number, number, Trait?, string?][] = [
  ['nguyetquang', 'Nguyệt Quang Thảo', 'KT', 1.5, 110, 'glow', '#b8f0ff'], ['hoalan', 'Hỏa Lan', 'MH', 1.5, 100, 'spark'], ['nhatquy', 'Nhật Quỳ', 'KM', 1.5, 110, 'turn'], ['mieuthao', 'Miêu Vĩ Thảo', 'MO', 1.5, 100, 'turn'],
  ['ngocnhan', 'Tiểu Ngọc Nhân', 'KMHO', 2.5, 760, 'run'], ['bangdiep', 'Băng Điệp Hoa', 'KMT', 2, 280, 'butterfly'], ['suongti', 'Sương Ti Thảo', 'MT', 1.5, 100, 'snow'], ['hodiep', 'Hồ Điệp Lan', 'TH', 1.5, 110, 'butterfly'],
  ['bingan', 'Bỉ Ngạn Hoa', 'MTH', 2, 280, 'glow', '#ff7a6a'], ['vanmien', 'Vân Miên', 'TO', 1.5, 100, 'cloud'], ['baoviem', 'Bạo Viêm Quả', 'MHO', 2, 280, 'boom'], ['longnhan', 'Long Nhãn Hỏa', 'KHO', 2, 300, 'glow', '#ffb04a'],
  ['kimchung', 'Kim Chung Hoa', 'KO', 1.5, 120, 'coin'], ['danglung', 'Đăng Lung Quả', 'KH', 1.5, 120, 'glow', '#ff9a4a'], ['tinhdau', 'Tinh Đẩu Thảo', 'KTHO', 2.5, 780, 'star', '#c8b8ff'], ['huyetchi', 'Huyết Ngọc Chi', 'HO', 1.5, 110, 'walk'],
  ['daquang', 'Dạ Quang Chi', 'MTO', 2, 280, 'walk', '#8affd0'], ['longtu', 'Long Tu Thảo', 'KMO', 2, 300, 'spark'], ['bangtinh', 'Băng Tinh Lan', 'KMTO', 2.5, 760, 'snow', '#a8e8ff'], ['tuyetho', 'Tuyết Hồ Vĩ', 'KTO', 2, 280, 'turn'],
  ['amduong', 'Âm Dương Liên', 'MTHO', 2.5, 780, 'glow', '#e8e0ff'], ['thatsac', 'Thất Sắc Hoa', 'KMTH', 2.5, 800, 'rainbow'], ['nhatnguyet', 'Nhật Nguyệt Liên', 'KTH', 2, 320, 'glow', '#fff0b0'], ['bangviem', 'Băng Viêm Liên', 'THO', 2, 300, 'spark', '#ffb8d8'],
  ['xuanthu', 'Xuân Thu Quả', 'KMH', 2, 300, 'butterfly'], ['tiensam', 'Tiên Sâm Vương', 'KMTHO', 3, 2200, 'run'], ['phuongvu', 'Phượng Vũ Hoa', 'KMTHO', 3, 2200, 'spark', '#ffa060'], ['nganha', 'Ngân Hà Thảo', 'KMTHO', 3, 2200, 'star', '#b0c0ff'],
  ['longhon', 'Long Hồn Quả', 'KMTHO', 3, 2200, 'boom', '#8affb0'], ['honnguyen', 'Hỗn Nguyên Liên', 'KMTHO', 3.5, 4000, 'rainbow', '#ffffff'],
];
const FIVE = ['phuongvu', 'longhon', 'tiensam', 'nganha'];   // spring, summer, autumn, winter; honnguyen at night
// ---------- spirit herbs. season -1: any season; the order is that of public/art/pixel/herbs.png
// trait: what the plant is like when it is ripe (or how it leaves when it is picked). el: its colours. free: a seed of the five that never runs out. mix: born of others.
export type Trait = 'ring' | 'run' | 'walk' | 'glow' | 'turn' | 'butterfly' | 'star' | 'cloud' | 'boom' | 'snow' | 'spark' | 'coin' | 'rainbow';
export type Herb = { id: string; name: string; season: number; days: number; seed: number; sell: number; lv: number; el: string; free?: true; found?: boolean; trait?: Trait; glow?: string; mix?: true };
export const HERBS: Herb[] = [
  { id: 'thanhlinh', name: 'Thanh Linh Thảo', el: 'M', free: true, season: -1, days: 1, seed: 0, sell: 26, lv: 1 },
  { id: 'camlo', name: 'Cam Lộ Hoa', el: 'H', free: true, season: -1, days: 1, seed: 0, sell: 28, lv: 1 },
  { id: 'xichviem', name: 'Xích Viêm Quả', el: 'H', season: 1, days: 1.5, seed: 30, sell: 90, lv: 3 },
  { id: 'kimlien', name: 'Kim Liên', el: 'K', season: 1, days: 2, seed: 60, sell: 170, lv: 5 },
  { id: 'linhchi', name: 'Linh Chi', el: 'O', free: true, season: -1, days: 1, seed: 0, sell: 32, lv: 2, trait: 'walk' },
  { id: 'nhansam', name: 'Nhân Sâm Ngàn Năm', el: 'O', season: 2, days: 2.5, seed: 100, sell: 320, lv: 6, trait: 'run' },
  { id: 'tuyetlien', name: 'Thiên Sơn Tuyết Liên', el: 'K', free: true, season: -1, days: 1, seed: 0, sell: 34, lv: 3 },
  { id: 'bangtam', name: 'Băng Tâm Thảo', el: 'T', free: true, season: -1, days: 1, seed: 0, sell: 28, lv: 1 },
  { id: 'tuvan', name: 'Tử Vân Hoa', el: 'TH', season: -1, days: 2, seed: 0, sell: 230, lv: 1, found: true },
  { id: 'uminh', name: 'U Minh Liên', el: 'TO', season: -1, days: 2.5, seed: 0, sell: 420, lv: 1, found: true, glow: '#7ae8ff' },
  { id: 'phonglinh', name: 'Phong Linh Hoa', el: 'T', season: -1, days: 1, seed: 20, sell: 30, lv: 1, trait: 'ring' },
  ...MIXES.map(([id, name, el, days, sell, trait, glow]): Herb => ({ id, name, el, season: -1, days, seed: Math.round(sell * .3), sell, lv: 1, mix: true, ...(trait ? { trait } : {}), ...(glow ? { glow } : {}) })),
];
export const herbOf = (id: string) => HERBS.find((h) => h.id === id)!;
export const grows = (h: Herb, season: number) => h.season < 0 || h.season === season;
export const canGrow = (s: Farm, h: Herb) => grows(h, seasonOf(s.day));
/** A blended herb is known once it has been picked; its seed can be bought from then on. */
export const known = (s: Farm, h: Herb) => !h.mix || (s.herbs[h.id] || 0) > 0;
/** What two herbs make together: the one that holds the colours of both. Nothing when that adds no colour. */
export function blend(s: Farm, a?: string, b?: string): Herb | undefined {
  if (!a || !b) return; const p = herbOf(a), q = herbOf(b); if (p.trait === 'ring' || q.trait === 'ring') return; const el = [...'KMTHO'].filter((c) => p.el.includes(c) || q.el.includes(c)).join(''); if (el === p.el || el === q.el) return;
  return el.length === 5 ? herbOf(s.min > 1110 ? 'honnguyen' : FIVE[seasonOf(s.day)]) : HERBS.find((h) => h.mix && h.el === el);
}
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
  if (k === 'k') return FINDS[v].name; if (k === 'd') return decorOf(v).name;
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
  plots: Record<string, Plot>; junk: Record<string, Junk>; bag: Record<string, number>; chest: Record<string, number>;
  beasts: Beast[]; mate: number; nextId: number; tools: Record<Tool, number>; deep: number;
  fit: number; sky: 1; map: 3; at: number; decor: Decor[]; store: Record<string, number>; herbs: Record<string, number>; seen: Record<string, 1 | 2>; quest: number; done: Record<string, number>;
  plan: Record<string, string>; arrays: string[]; tree: { lv: number; fed: number }; past: number; garden: 2; own: string[]; floor: Record<string, string>; fence: Record<string, string>; cut: string[]; rest: string[]; hand: string[]; style: number; yard: number; star: number;   // what is to grow where (all else sows itself), formations known, the World Tree, errands already paid before new ones came in
  world: 1; been: string[]; lore: string[]; friend: Record<string, number>; mounts: string[]; mount: string; today: { d: number; got: string[]; box: number[]; fav: string[] };   // the cloud sea: lands seen, stones read, hearts, what one rides, and what is used up until tomorrow
};
// the land that can be tilled, in tiles of the farm map: all of it, and what has been opened with the hoe so far
export const FIELD = { x: 2, y: 12, w: 13, h: 12 };
const LANDS = [{ x: 2, y: 12, w: 12, h: 8 }, { x: 2, y: 12, w: 13, h: 10 }, FIELD];
export const landOf = (s: Farm) => LANDS[s.tools.cuoc - 1];
const inside = (q: typeof FIELD, x: number, y: number) => x >= q.x && y >= q.y && x < q.x + q.w && y < q.y + q.h;
export const inField = (x: number, y: number) => inside(FIELD, x, y), inLand = (s: Farm, x: number, y: number) => inside(landOf(s), x, y);
export const key = (x: number, y: number) => `${x},${y}`;

export function newFarm(sex: 'm' | 'f'): Farm {
  const st: Farm = {
    v: 1, sex, day: 1, min: DAY_START + 60, gold: 120, en: 0, hp: 0, lv: 1, xp: 0, plots: {}, junk: {}, bag: { phu0: 5, dan: 2 }, chest: {},
    beasts: [], mate: 0, nextId: 1, tools: { cuoc: 1, binh: 1, kiem: 1, chuong: 1 }, deep: 0, fit: 0, sky: 1, map: 3, at: 0, decor: [], store: { flowers: 2, lantern: 1, tra_ban: 1, tra_ghe: 2, truc_den: 1 }, herbs: {}, seen: {}, quest: 0, done: {},
    plan: {}, arrays: [], tree: { lv: 0, fed: 0 }, past: 0, garden: 2, own: ['flowers', 'lantern', 'tra_ghe', 'tra_ban', 'truc_den'], floor: {}, fence: {}, cut: [], rest: [], hand: [], style: 0, yard: 1, star: 0,
    world: 1, been: ['nha'], lore: [], friend: {}, mounts: ['kiem'], mount: 'kiem', today: { d: 1, got: [], box: [], fav: [] },
  };
  // a corner the last owner left: two ripe rows in three colours
  for (let x = 5; x < 11; x++) for (const y of [13, 14]) { const h = (['thanhlinh', 'camlo', 'bangtam'] as const)[(x + 2 * y) % 3]; st.plots[key(x, y)] = { h, g: 2 }; }
  const kinds: Junk[] = ['weed', 'weed', 'rock', 'weed', 'stump'];
  for (let y = 16; y < 20; y++) for (let x = FIELD.x; x < 14; x++) if (hash(x, y, 5) < 0.14) st.junk[key(x, y)] = kinds[Math.floor(hash(x, y, 9) * kinds.length)];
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
  st.bag = count(o.bag); st.chest = count(o.chest); for (const k of Object.keys(st.bag)) if (k[0] === 's' && herbOf(k.slice(2)).free) delete st.bag[k];   // these never run out now
  const at = (k: string) => { const [x, y] = k.split(',').map(Number); return inField(x, y); };
  const plot = (p: Plot): Plot => HERBS.some((h) => h.id === p.h) ? { h: p.h, g: num(p.g, 0, 99, 0), ...(p.rare ? { rare: 1 as const } : {}), ...(p.own ? { own: 1 as const } : {}) } : {};
  if (o.map !== 3) {   // the land was larger once: what grew there moves in row by row, and what has no room comes back as seed
    const all = Object.values(o.plots || {}).filter((p) => p && HERBS.some((h) => h.id === p.h)); all.forEach((p, i) => { const x = FIELD.x + i % FIELD.w, y = FIELD.y + Math.floor(i / FIELD.w); if (inField(x, y)) st.plots[key(x, y)] = plot(p); });
  } else {
    for (const [k, p] of Object.entries(o.plots || {})) if (at(k) && p) st.plots[k] = plot(p);
    for (const [k, j] of Object.entries(o.junk || {})) if (at(k) && !st.plots[k] && ['rock', 'stump', 'weed'].includes(j)) st.junk[k] = j;
    st.decor = (Array.isArray(o.decor) ? o.decor : []).filter((d) => d && DECOR.some((x) => x.id === d.k) && Number.isInteger(d.x) && Number.isInteger(d.y)).slice(0, DECOR_MAX).map((d) => ({ k: d.k, x: d.x, y: d.y, ...(d.f ? { f: 1 as const } : {}), ...(d.h ? { h: 1 as const } : {}), ...(d.t ? { t: 1 as const } : {}) }));
    st.store = Object.fromEntries(Object.entries(o.store || {}).filter(([k, n]) => DECOR.some((x) => x.id === k) && Number.isInteger(n) && n > 0)); const wet = (d: Decor) => tilesOf(d).some(([x, y]) => inField(x, y)); for (const d of st.decor.filter(wet)) if (!d.t) give(st.store, d.k); st.decor = st.decor.filter((d) => !wet(d));   // the field has grown over their place
  }
  if (Array.isArray(o.own)) st.own = [...new Set(o.own.filter((k) => typeof k === 'string' && (!!decorOf(k) || !!patternOf(k))))]; else for (const k of ['tra_ban', 'tra_ghe', 'tra_ghe', 'truc_den']) give(st.store, k);   // a first present for a farm from before the bazaar
  for (const k of [...Object.keys(st.store), ...st.decor.map((d) => d.k)]) if (!st.own.includes(k)) st.own.push(k); const pats = (m: unknown, ok: { id: string }[]) => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {}).filter(([k, v]) => /^-?\d+,-?\d+$/.test(k) && !at(k) && ok.some((p) => p.id === v)).slice(0, TILES_MAX)) as Record<string, string>; st.floor = pats(o.floor, FLOORS); st.fence = pats(o.fence, FENCES); st.rest = (Array.isArray(o.rest) ? o.rest : []).filter((k) => typeof k === 'string' && !!decorOf(k)); st.hand = (Array.isArray(o.hand) ? o.hand : []).filter((k) => typeof k === 'string' && /^-?\d+,-?\d+$/.test(k)).slice(0, 900); st.style = Math.floor(num(o.style, -1, 999, -1)); st.cut = [...new Set((Array.isArray(o.cut) ? o.cut : []).filter((k) => typeof k === 'string' && /^-?\d+,-?\d+$/.test(k)))].slice(0, 900); st.star = Math.floor(num(o.star, 0, 5, 0));
  // before the garden was laid out things stood all over the island: they come up, and the wild trees grow back
  st.yard = o.yard ? 1 : 0; if (!st.yard) { for (const d of st.decor) if (!d.h) give(st.store, d.k); st.decor = st.decor.filter((d) => d.h); for (const m of [st.floor, st.fence]) for (const k in m) if (!st.hand.includes(k)) delete m[k]; st.rest = []; st.style = 0; if (!st.decor.length && !st.hand.length) st.cut = []; }
  st.at = num(o.at, 0, 1e14, 0);
  const ids = new Set(SPECIES.map((s) => s.id));
  st.beasts = (Array.isArray(o.beasts) ? o.beasts : []).filter((b) => b && ids.has(b.sp)).map((b, i) => ({ id: i + 1, sp: b.sp, ...(b.mut ? { mut: 1 as const } : {}), lv: Math.floor(num(b.lv, 1, 99, 1)), xp: num(b.xp, 0, 1e9, 0), love: num(b.love, 0, 100, 0), ...(b.pet ? { pet: 1 as const } : {}) }));
  const was = (o.beasts || []).findIndex?.((b) => b?.id === o.mate); st.nextId = st.beasts.length + 1; st.mate = was >= 0 && st.beasts[was] ? st.beasts[was].id : 0;
  st.deep = Math.floor(num(o.deep, 0, 9999, 0)); if (!o.sky) st.deep = Math.floor(st.deep / 5) * ROOMS;   // the first version had five floors to a region
  st.fit = Math.floor(num(o.fit, 0, 3, 0)); st.quest = Math.floor(num(o.quest, 0, QUESTS.length, 0)); if (!o.world && st.quest > NEW_AT) st.quest = Math.min(QUESTS.length, st.quest + NEW_N);   // three errands came in before the fifth when the sky opened
  if (!o.garden && st.quest > GARDEN_AT) { st.past = Math.min(QUESTS.length, st.quest + GARDEN_N); st.quest = GARDEN_AT; } else st.past = Math.floor(num(o.past, 0, QUESTS.length, 0));   // new errands in the middle: an older farm does those, then goes on from where it was
  for (const [k, h] of Object.entries(o.plan && typeof o.plan === 'object' ? o.plan : {})) if (at(k) && HERBS.some((x) => x.id === h)) st.plan[k] = h;
  st.tree = { lv: Math.floor(num(o.tree?.lv, 0, TREE.length, 0)), fed: 0 }; if (TREE[st.tree.lv]) st.tree.fed = Math.floor(num(typeof o.tree?.fed === 'object' ? 0 : o.tree?.fed, 0, TREE[st.tree.lv].gems, 0));
  const strs = (v: unknown, ok: (s: string) => boolean) => [...new Set((Array.isArray(v) ? v : []).filter((s): s is string => typeof s === 'string' && ok(s)))];
  st.been = strs(['nha', ...(Array.isArray(o.been) ? o.been : [])], (s) => ISLES.some((i) => i.id === s)); st.lore = strs(o.lore, (s) => s.length < 60).slice(0, 60); st.mounts = strs(['kiem', ...(Array.isArray(o.mounts) ? o.mounts : [])], (s) => MOUNTS.some((m) => m.id === s)); st.mount = st.mounts.includes(o.mount) ? o.mount : 'kiem';
  st.arrays = strs(o.arrays, (s) => ARRAYS.some((a) => a.id === s));
  for (const q of NPCS) { const n = Math.floor(num(o.friend?.[q.id], 0, HEARTS, 0)); if (n) st.friend[q.id] = n; }
  const td = o.today; st.today = td && td.d === st.day ? { d: st.day, got: strs(td.got, () => true).slice(0, 600), box: (Array.isArray(td.box) ? td.box : []).filter(Number.isInteger).slice(0, 60), fav: strs(td.fav, (s) => NPCS.some((q) => q.id === s)) } : { d: st.day, got: [], box: [], fav: [] };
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
/** Why a herb cannot be sown now, in a few words; nothing if it can. */
export function lacks(s: Farm, h: Herb): string {
  if (s.bag[`s:${h.id}`]) return canGrow(s, h) ? '' : `Mùa ${SEASONS[h.season]}`; if (!known(s, h)) return 'Chưa gặp'; if (s.lv < h.lv) return `Cấp ${h.lv}`; if (!canGrow(s, h)) return `Mùa ${SEASONS[h.season]}`; if (h.free) return ''; if (h.found) return 'Hết hạt'; return s.gold < h.seed ? `Thiếu ${h.seed - s.gold} vàng` : '';
}
/** Left to itself the field sows all the colours there are, laid so that no two neighbours are alike. Seeds from the bag go in first. */
function natural(s: Farm, x: number, y: number): Herb {
  for (const id in s.bag) if (id.startsWith('s:')) { const h = herbOf(id.slice(2)); if (h.trait !== 'ring' && canGrow(s, h)) return h; }
  const five = HERBS.filter((h) => h.free && s.lv >= h.lv), base = five[(x + 2 * y) % five.length], rich = HERBS.find((h) => !h.free && !h.mix && !h.found && h.el === base.el && h.trait !== 'ring' && h.season === seasonOf(s.day) && s.lv >= h.lv && s.gold > h.seed * 20);
  return rich && hash(x, y, s.day, 5) < .4 ? rich : base;
}
/** What would be sown on a tile now: what was drawn there, else the field decides. Null if the drawn one cannot be. */
export function readySeed(s: Farm, x: number, y: number): Herb | null { const want = s.plan[key(x, y)]; if (!want) return natural(s, x, y); const h = herbOf(want); return lacks(s, h) ? null : h; }
export function sow(s: Farm, x: number, y: number): Herb | null {
  const k = key(x, y); if (!inLand(s, x, y) || s.junk[k] || s.plots[k]?.h) return null; const h = readySeed(s, x, y); if (!h) return null;
  if (s.bag[`s:${h.id}`]) give(s.bag, `s:${h.id}`, -1); else if (!h.free) s.gold -= h.seed;
  s.plots[k] = { h: h.id, g: 0 }; shapes.delete(s); mark(s, 'sow'); return h;
}
export const ripe = (p?: Plot) => !!p?.h && (p.g || 0) >= herbOf(p.h).days;
/** Ripe and meant to be taken: bells stay where they are and ring. */
export const ready = (p?: Plot) => ripe(p) && !rings(p);
const SIDE: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export type Picked = { id: string; herb: Herb; first: boolean; child?: Herb; with?: string };   // child: what came up here at once, out of this herb and the one on tile `with`
const ODDS = [0, 0, .3, .2, .14, .1];
export function pick(s: Farm, x: number, y: number, rnd: () => number = Math.random): Picked | null {
  const k = key(x, y), p = s.plots[k]; if (!p || !ready(p)) return null;
  const h = herbOf(p.h!), id = `${p.rare ? 'H' : 'h'}:${h.id}`, first = !!h.mix && !known(s, h), out: Picked = { id, herb: h, first };
  give(s.bag, id); if (h.found && rnd() < .7) give(s.bag, `s:${h.id}`);   // no shop has these, so they often leave a seed
  if (first) mark(s, 'mix'); s.herbs[h.id] = (s.herbs[h.id] || 0) + 1; mark(s, 'pick'); addXp(s, Math.ceil(h.days / 3) * (active(s, 'long') ? 2 : 1)); s.plots[k] = {}; shapes.delete(s);
  // colours run together: where a neighbour of another colour stands, the next sprout may hold both. What was drawn stays as drawn
  if (!s.plan[k]) {
    const near = SIDE.map(([a, b]) => key(x + a, y + b)).flatMap((q) => { const n = s.plots[q], c = n?.h && (n.g || 0) * 2 >= herbOf(n.h).days ? blend(s, h.id, n.h) : undefined; return c ? [{ q, c, fresh: !known(s, c) && !Object.values(s.plots).some((z) => z.h === c.id) }] : []; });
    const best = near.find((n) => n.fresh) || near[Math.floor(rnd() * near.length)]; if (best) { const size = best.c.el.length, dry = s.done.dry || 0, sure = best.fresh && dry >= (s.done.born ? size * 4 : 0); if (sure || rnd() < ODDS[size] * luck(s) * (best.fresh ? 1 : .4)) { s.plots[k] = { h: best.c.id, g: 0, own: 1 }; out.child = best.c; out.with = best.q; mark(s, 'born'); if (best.fresh) s.done.dry = 0; } else if (best.fresh) mark(s, 'dry'); }
  }
  return out;
}
export const luck = (s: Farm) => (active(s, 'diep') ? 2 : 1) * (active(s, 'batquai') ? 1.5 : 1);
export const kinds = (s: Farm) => HERBS.filter((h) => h.mix && known(s, h)).length;

// ---------- the plan: what shall grow on which tile. Drawn once, it is sown again after every harvest
/** Makes one tile what the plan says: ripe herbs go to the bag, a young plant of another kind gives way. */
export function plant(s: Farm, x: number, y: number): { sown?: Herb; got?: Picked; poor?: boolean } | null {
  const k = key(x, y), want = s.plan[k]; if (!want || !inLand(s, x, y)) return null; const p = s.plots[k], out: { sown?: Herb; got?: Picked; poor?: boolean } = {}; if (s.junk[k]) clear(s, x, y);
  if (p?.h && p.h !== want) { if (ready(p)) out.got = pick(s, x, y) || undefined; s.plots[k] = {}; shapes.delete(s); }
  if (!s.plots[k]?.h) { out.sown = sow(s, x, y) || undefined; if (!out.sown) out.poor = true; } return out;
}

// ---------- formations: herbs planted in a shape wake a power for as long as the shape stands. A same letter is a same herb, other letters other herbs,
// '.' anything but the herb A, and a blank may be whatever it likes
export type Shape = { id: string; name: string; el: string; rows: string[]; power: string; from: string };   // from: the stone of the cloud sea that shows it
export const ARRAYS: Shape[] = [
  { id: 'vu', name: 'Tụ Vũ Trận', el: 'Thủy', rows: ['AAA', 'A.A', 'AAA'], power: 'Mây nhỏ tưới ruộng, cây lớn nhanh hơn 25%', from: 'Bia dựng ruộng' },
  { id: 'nguhanh', name: 'Ngũ Hành Trận', el: 'Mộc', rows: [' A ', 'BCD', ' E '], power: 'Năm loại khác nhau, cây lớn nhanh hơn 35%', from: 'Chợ phiên đầu tiên' },
  { id: 'amduong', name: 'Âm Dương Trận', el: 'Âm', rows: ['ABA', 'BAB', 'ABA'], power: 'Linh thảo bán giá cao hơn 20%', from: 'Vầng trăng thứ hai' },
  { id: 'diep', name: 'Hồ Điệp Trận', el: 'Lôi', rows: ['A...A', '.A.A.', '..A..', '.A.A.', 'A...A'], power: 'Bướm tiên kéo về, dễ pha màu gấp đôi', from: 'Cây trúc đầu tiên' },
  { id: 'tam', name: 'Đồng Tâm Trận', el: 'Máu', rows: ['.A.A.', 'A.A.A', 'A...A', '.A.A.', '..A..'], power: 'Linh thú yêu bạn hơn, sáng ra tặng gấp đôi', from: 'Hội Bàn Đào' },
  { id: 'tinh', name: 'Bắc Đẩu Trận', el: 'Kiếm', rows: ['A......', '.AA....', '...A..A', '....AA.'], power: 'Sao rơi trên ruộng, cây Dị Biến nhiều gấp ba', from: 'Gương Trời' },
  { id: 'long', name: 'Thanh Long Trận', el: 'Mộc', rows: ['AA......', '..AA..AA', '....AA..'], power: 'Rồng nhỏ bay quanh, hái cây được gấp đôi kinh nghiệm', from: 'Thanh Loan' },
  { id: 'batquai', name: 'Bát Quái Trận', el: 'Dương', rows: ['..AAA..', '.A...A.', 'A.....A', 'A..B..A', 'A.....A', '.A...A.', '..AAA..'], power: 'Cây lớn nhanh hơn 50%, dễ pha màu, bán giá cao hơn 20%', from: 'Trận cuối' },
];
export const arrayOf = (id: string) => ARRAYS.find((a) => a.id === id)!;
/** Its picture is in the book: found by planting it, or read on a stone. */
export const arrayKnown = (s: Farm, a: Shape) => s.arrays.includes(a.id) || s.lore.includes(a.from);
export type Stand = { a: Shape; x: number; y: number };
const shapes = new WeakMap<Farm, Stand[]>();
/** The formations that stand on the field now, one of each at most. */
export function standing(s: Farm): Stand[] {
  const had = shapes.get(s); if (had) return had; const out: Stand[] = [], at = (x: number, y: number) => { const k = key(x, y), h = s.plots[k]?.h; return h && s.plan[k] === h ? h : ''; };   // only what was drawn counts: the field makes no formation by chance
  for (const a of ARRAYS) { const w = a.rows[0].length, h = a.rows.length; search: for (let y = FIELD.y; y + h <= FIELD.y + FIELD.h; y++) for (let x = FIELD.x; x + w <= FIELD.x + FIELD.w; x++) {
    const mean = new Map<string, string>(); let ok = true; for (let j = 0; j < h && ok; j++) for (let i = 0; i < w; i++) { const c = a.rows[j][i]; if (c === '.' || c === ' ') continue; const v = at(x + i, y + j), m = mean.get(c); if (!v || (m !== undefined && m !== v) || (m === undefined && [...mean.values()].includes(v))) { ok = false; break; } mean.set(c, v); }
    if (ok) for (let j = 0; j < h && ok; j++) for (let i = 0; i < w; i++) if (a.rows[j][i] === '.' && at(x + i, y + j) === mean.get('A')) { ok = false; break; }
    if (ok) { out.push({ a, x, y }); break search; }
  } }
  shapes.set(s, out); return out;
}
export const active = (s: Farm, id: string) => standing(s).some((q) => q.a.id === id);
/** Puts a shape on the plan, in the middle of the land unless said otherwise. The herbs take the places of the letters in turn; one that is not the first fills the rest. */
export function stamp(s: Farm, a: Shape, herbs: string[], x?: number, y?: number): boolean {
  const L = landOf(s), w = a.rows[0].length, h = a.rows.length, X = x ?? L.x + (L.w >> 1), Y = y ?? L.y + (L.h >> 1), x0 = Math.max(L.x, Math.min(L.x + L.w - w, X - (w >> 1))), y0 = Math.max(L.y, Math.min(L.y + L.h - h, Y - (h >> 1))), set = [...new Set(a.rows.join('').replace(/[. ]/g, ''))].sort(); if (herbs.length < Math.max(2, set.length)) return false;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = a.rows[j][i], k = key(x0 + i, y0 + j); if (c === '.') s.plan[k] = herbs[set.length] || herbs[1]; else if (c !== ' ') s.plan[k] = herbs[set.indexOf(c)]; } return true;
}

// ---------- the World Tree: a seedling in the meadow. It wants two things and takes them by itself: colours found on the field, and treasures of any kind from the far lands
export type Age = { name: string; kinds: number; gems: number; gift: string };   // gift: what the next age brings
export const TREE: Age[] = [
  { name: 'Mầm Thế Giới', kinds: 1, gems: 3, gift: 'Linh khí của nông trại tăng 5' },
  { name: 'Cây non', kinds: 5, gems: 8, gift: 'Giữ bốn mùa: sang mùa mới, cây non trên ruộng không rụng nữa' },
  { name: 'Cây Bốn Mùa', kinds: 10, gems: 16, gift: 'Mỗi sáng cây thả xuống ba món quà' },
  { name: 'Cây Trăm Năm', kinds: 18, gems: 28, gift: 'Nhà trên cây: mỗi ngày một vị khách Vân Hải ghé chơi' },
  { name: 'Cây Nghìn Năm', kinds: 26, gems: 45, gift: 'Cây chạm trời: cực quang đêm đêm, và Kim Diệp Thuyền để cưỡi' },
];
export const TREE_NAME = (lv: number) => TREE[lv]?.name || 'Thế Giới Thụ';
const TREE_AURA = [0, 5, 10, 16, 24, 40];
const gem = (s: Farm) => Object.keys(s.bag).filter((id) => id.startsWith('k:') && s.bag[id] > spare(s, id)).sort((a, b) => sellPrice(a) - sellPrice(b))[0];
/** Is there anything for the tree right now? */
export const treeHungry = (s: Farm) => { const a = TREE[s.tree.lv]; return !!a && ((s.tree.fed < a.gems && !!gem(s)) || (s.tree.fed >= a.gems && kinds(s) >= a.kinds)); };
/** One treasure goes to the tree, or it grows if it has all it wants. */
export function feed(s: Farm): { gave?: string; grew: boolean } {
  const a = TREE[s.tree.lv]; if (!a) return { grew: false }; let gave: string | undefined; if (s.tree.fed < a.gems) { gave = gem(s); if (!gave) return { grew: false }; give(s.bag, gave, -1); s.tree.fed++; mark(s, 'tree'); }
  const grew = s.tree.fed >= a.gems && kinds(s) >= a.kinds; if (grew) { s.tree = { lv: s.tree.lv + 1, fed: 0 }; if (s.tree.lv === TREE.length) ride(s, 'kimdiep'); } return { gave, grew };
}
/** Who sits under the tree today. */
export const guest = (s: Farm): Npc | null => s.tree.lv < 4 ? null : NPCS[Math.floor(hash(s.day, 55) * NPCS.length)];

/** How fast the land grows: the spring under it, the beauty around it, formations, and rain. */
export const aura = (s: Farm) => s.decor.reduce((a, d) => a + (decorOf(d.k)?.aura || 0), 0) + TREE_AURA[s.tree.lv] + Math.floor(Object.values(s.plots).filter((p) => rings(p) && ripe(p)).length / 2);
export const vigor = (s: Farm) => 1 + 0.25 * (s.tools.binh - 1) + Math.min(0.5, aura(s) * 0.01) + (rainy(s.day) ? 0.25 : 0) + (active(s, 'vu') ? .25 : 0) + (active(s, 'nguhanh') ? .35 : 0) + (active(s, 'batquai') ? .5 : 0);
/** Time passes over the field; the colour of the season grows faster, and so does what one has never seen. Says which plots came ripe. */
export function grow(s: Farm, min: number, rnd: () => number = Math.random): string[] {
  const out: string[] = [], d = min / STEP * vigor(s), el = SEASON_EL[seasonOf(s.day)];
  for (const [k, p] of Object.entries(s.plots)) if (p.h && !ripe(p)) { const h = herbOf(p.h); p.g = Math.min(h.days, (p.g || 0) + d * (h.el.includes(el) ? 1.3 : 1) * (h.mix && !known(s, h) ? 2 : 1)); if (ripe(p)) { if (rnd() < RARE_HERB * (active(s, 'tinh') ? 3 : 1)) p.rare = 1; out.push(k); } }
  return out;
}
/** The farm goes on while nobody looks: one step of growth for each half hour away. */
export function away(s: Farm, now: number): number { const ms = s.at ? Math.max(0, now - s.at) : 0; s.at = now; return ms < 60_000 ? 0 : grow(s, Math.min(ms / 60_000, 24 * 60) * 8).length; }

// ---------- selling, and the night
export const isHerb = (id: string) => id[1] === ':' && (id[0] === 'h' || id[0] === 'H');
export function sell(s: Farm, id: string, n: number): number { const k = Math.min(n, s.bag[id] || 0), g = Math.round(sellPrice(id) * (isHerb(id) && (active(s, 'amduong') || active(s, 'batquai')) ? 1.2 : 1)) * k; if (g <= 0) return 0; give(s.bag, id, -k); s.gold += g; mark(s, 'ship', k); mark(s, 'earn', g); return g; }
/** How many of a thing stay in the bag when the chest or the tree takes what it likes: what somebody one has met asks for today. */
export function spare(s: Farm, id: string): number { let n = 0; for (const q of NPCS) if (s.friend[q.id] || s.been.includes(q.isle)) { const f = favor(s, q); if (!f.done && f.id === id) n = Math.max(n, f.n); } return n; }
/** The herbs in the bag the chest would buy now. */
export const forSale = (s: Farm) => Object.keys(s.bag).filter((id) => isHerb(id) && s.bag[id] > spare(s, id));
export type Morning = { gold: number; ripe: number; gifts: string[]; rain: boolean; season: boolean; lost: number; fruit: string[] };
export function sleep(s: Farm): Morning {
  let gold = 0; for (const [id, n] of Object.entries(s.chest)) gold += sellPrice(id) * n; s.gold += gold; s.chest = {};   // what an older save had left in the chest
  const fruit: string[] = []; let lost = 0; grow(s, DAY_END - s.min); const before = seasonOf(s.day); s.day++; s.min = DAY_START; mark(s, 'sleep'); const gifts: string[] = [];
  for (const b of s.beasts) { if (b.pet) { const e = `e:${essenceOf(SPECIES.find((x) => x.id === b.sp)!.el[0])}`; gifts.push(e); give(s.bag, e, (b.mut || b.love >= 60 ? 2 : 1) * (active(s, 'tam') ? 2 : 1)); } delete b.pet; }
  if (seasonOf(s.day) !== before && s.tree.lv < 2) { for (const k in s.plots) if (s.plots[k].h && !ripe(s.plots[k])) { s.plots[k] = {}; lost++; } shapes.delete(s); }   // a new season: only what is ready to pick stays
  if (s.tree.lv >= 3) for (let i = 0; i < 3; i++) { const own = HERBS.filter((h) => h.mix && known(s, h)), f = Object.keys(FINDS), r = hash(s.day, i, 56), id = r < .55 ? `k:${f[Math.floor(hash(s.day, i, 57) * f.length)]}` : r < .8 || !own.length ? `e:${Object.keys(ESSENCE)[Math.floor(hash(s.day, i, 58) * 8)]}` : `s:${own[Math.floor(hash(s.day, i, 59) * own.length)].id}`; fruit.push(id); give(s.bag, id); }
  for (let i = 0; i < 2; i++) { const L = landOf(s), x = L.x + Math.floor(hash(s.day, i, 1) * L.w), y = L.y + Math.floor(hash(s.day, i, 2) * L.h), k = key(x, y); if (!s.plots[k]?.h && s.plan[k] === undefined && Object.keys(s.junk).length < 8) { delete s.plots[k]; s.junk[k] = (['weed', 'rock', 'stump'] as const)[Math.floor(hash(s.day, i, 3) * 3)]; } }   // a little wood and stone to find each day
  return { gold, ripe: Object.values(s.plots).filter(ready).length, gifts, lost, fruit, rain: rainy(s.day), season: seasonOf(s.day) !== before };
}

// ---------- making the place beautiful. Each piece adds to the air of the land (linh khí), and herbs grow faster in good air
export type Decor = { k: string; x: number; y: number; f?: 1; h?: 1; t?: 1 };   // f: turned the other way; h: put there by hand; t: the twin of another, not counted
export { DECOR, decorOf, type DecorKind } from './decor';
export const DECOR_MAX = 240, TILES_MAX = 900;
export const decorOpen = (s: Farm, id: string) => s.deep >= (decorOf(id).after || 0) * ROOMS;
/** Puts a piece down: from the store if there is one, else bought now. */
export function place(s: Farm, k: string, x: number, y: number, f?: 1, h?: 1): boolean {
  const d = decorOf(k); if (!d || s.decor.length >= DECOR_MAX || s.decor.some((q) => q.x === x && q.y === y)) return false;
  if (s.store[k]) give(s.store, k, -1); else { if (d.set || !decorOpen(s, k) || s.gold < d.price) return false; s.gold -= d.price; }
  s.decor.push({ k, x, y, ...(f ? { f } : {}), ...(h ? { h } : {}) }); if (h) s.rest = s.rest.filter((q) => q !== k); if (!s.own.includes(k)) s.own.push(k); mark(s, 'decor'); return true;
}
export function lift(s: Farm, x: number, y: number): string | null { const i = s.decor.findIndex((d) => d.x === x && d.y === y); if (i < 0) return null; const [d] = s.decor.splice(i, 1); if (!d.t) { give(s.store, d.k); s.decor = s.decor.filter((q) => q.k !== d.k || !q.t); } return d.k; }

/** Draws a floor or a fence on a tile, or wipes it ('' ). Patterns one has are free to use. */
export function draw(s: Farm, what: 'floor' | 'fence', id: string, x: number, y: number): boolean {
  const m = s[what], k = key(x, y); if (!id) { if (!m[k]) return false; delete m[k]; return true; } const p = (what === 'floor' ? FLOORS : FENCES).find((q) => q.id === id); if (!p || (!p.free && !s.own.includes(`${what === 'floor' ? 'nen' : 'rao'}:${id}`)) || m[k] === id || Object.keys(m).length >= TILES_MAX || inField(x, y)) return false; m[k] = id; mark(s, 'decor'); return true;
}

/** A wild tree or stone of the home island makes room, and leaves its wood. */
export function fell(s: Farm, x: number, y: number, stone = false): string | null { const k = key(x, y); if (s.cut.includes(k)) return null; s.cut.push(k); const id = stone ? 'da' : 'go'; give(s.bag, id); mark(s, 'fell'); return id; }

// ---------- the shop
export type Up = { name: string; max: number; note: string[]; cost: { gold: number; go?: number; da?: number; e?: number }[] };
export const UPGRADES: Record<Tool, Up> = {
  cuoc: { name: 'Cuốc mở đất', max: 3, note: ['Ruộng 12 × 8 ô', 'Ruộng rộng 13 × 10 ô, tay với xa hơn', 'Ruộng rộng 13 × 12 ô, tay với xa nhất'], cost: [{ gold: 400, go: 10 }, { gold: 2400, go: 24, e: 4 }] },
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
  s.gold -= c; give(s.bag, id, n); mark(s, 'buy'); return true;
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
  { text: 'Hái cây, màu cạnh nhau sẽ pha ra giống mới', k: 'mix', n: 1, gold: 60, item: ['k:laphong', 1] },
  { text: 'Pha ra bốn giống màu', k: 'mix', n: 4, gold: 120, item: ['k:mang', 1] },
  { text: 'Ghé mầm Cây Thế Giới ở đồng cỏ phía đông', k: 'tree', n: 1, gold: 100, item: ['k:mang', 2] },
  { text: 'Vào Ruộng, chọn một trận pháp để bày', k: 'array', n: 1, gold: 200, item: ['s:tuvan', 3] },
  { text: 'Trang trí nông trại một món', k: 'decor', n: 1, gold: 80, item: ['s:tuvan', 2] },
  { text: 'Hạ chúa tể Thanh Vân Đài', k: 'lord', n: 1, gold: 300, item: ['s:tuvan', 3] },
  { text: 'Nâng cấp một món ở Tiệm', k: 'up', n: 1, gold: 200, item: ['phu1', 2] },
  { text: 'Thu hoạch 40 linh thảo', k: 'pick', n: 40, gold: 500, item: ['s:uminh', 3] },
  { text: 'Thu phục 10 linh thú', k: 'tame', n: 10, gold: 1000, item: ['phu2', 2] },
  { text: 'Hạ 5 chúa tể Vân Đài', k: 'lord', n: 5, gold: 3000, item: ['phu2', 3] },
  { text: 'Đặt chân lên đủ chín vùng đất quanh Linh Điền', k: 'isle', n: 9, gold: 2000, item: ['k:tienngoc', 1] },
  { text: 'Đọc 12 tiên tích', k: 'lore', n: 12, gold: 2000, item: ['k:tiendao', 3] },
  { text: 'Giúp cư dân Vân Hải 15 lần', k: 'favor', n: 15, gold: 4000, item: ['k:tienngoc', 2] },
  { text: 'Ghi 10 giống màu vào Phổ', k: 'mix', n: 10, gold: 4000, item: ['k:nguyetchau', 3] },
  { text: 'Ghi đủ 30 giống màu vào Phổ', k: 'mix', n: 30, gold: 30000, item: ['k:tienngoc', 8] },
];
export function questDone(s: Farm): Quest | null {
  while (s.quest >= GARDEN_AT + GARDEN_N && s.quest < s.past) s.quest++; const q = QUESTS[s.quest]; if (!q || (s.done[q.k] || 0) < q.n) return null;
  s.quest++; s.gold += q.gold; if (q.item) give(s.bag, q.item[0], q.item[1]); return q;
}

// ---------- out on the cloud sea (the lands and their people are in lib/world.ts)
/** What has been used up today; empty again every morning. */
export function today(s: Farm) { if (s.today.d !== s.day) s.today = { d: s.day, got: [], box: [], fav: [] }; return s.today; }
/** What lies on a land and has not been picked up today: its own treasure, or on a small island whatever the day brought. */
export type Lying = [x: number, y: number, id: string];
export function lying(s: Farm, z: number): Lying[] { const w = buildWorld(s.day), got = today(s).got, all: Lying[] = z >= 10 ? w.loot.filter((q) => q.z === z).map((q) => [q.x, q.y, q.id]) : ISLES[z]?.find ? findsToday(w, z, s.day).map(([x, y]) => [x, y, `k:${ISLES[z].find}`]) : []; return all.filter(([x, y]) => !got.includes(key(x, y))); }
export function gather(s: Farm, z: number, x: number, y: number): string | null { const q = lying(s, z).find((q) => q[0] === x && q[1] === y); if (!q) return null; today(s).got.push(key(x, y)); const id = q[2]; if (id[0] === 'd') { const k = id.slice(2); give(s.store, k); s.rest = s.rest.filter((q) => q !== k); if (!s.own.includes(k)) s.own.push(k); } else give(s.bag, id); mark(s, 'find'); return id; }
/** Sets foot on one of the day's small islands; true the first time today. */
export function strand(s: Farm, z: number): boolean { const k = `i:${z}`; if (today(s).got.includes(k)) return false; today(s).got.push(k); mark(s, 'islet'); return true; }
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
  if (was < 3 && hearts >= 3 && q.gift) { if (q.gift.gold) r.gold += q.gift.gold; if (q.gift.mount && ride(s, q.gift.mount)) r.mount = q.gift.mount; if (q.gift.decor) { give(s.store, q.gift.decor[0], q.gift.decor[1]); if (!s.own.includes(q.gift.decor[0])) s.own.push(q.gift.decor[0]); r.decor = q.gift.decor; } }
  s.gold += r.gold; return r;
}
/** Gets something new to fly on. */
export function ride(s: Farm, id: string): boolean { if (s.mounts.includes(id) || !MOUNTS.some((m) => m.id === id)) return false; s.mounts.push(id); s.mount = id; return true; }
export function buyMount(s: Farm, id: string): boolean { const m = MOUNTS.find((x) => x.id === id); if (!m?.price || s.gold < m.price || !ride(s, id)) return false; s.gold -= m.price; return true; }
/** An old stone. Whoever has read them all is given the dragon. */
export function learnStone(s: Farm, title: string): { first: boolean; dragon: boolean } { const first = !s.lore.includes(title); if (first) { s.lore.push(title); mark(s, 'lore'); } return { first, dragon: STONES.every((q) => s.lore.includes(q)) && ride(s, 'rong') }; }
/** A chest: full again each morning. i: its place in World.boxes. */
export function openBox(s: Farm, i: number): { gold: number; item: [string, number]; decor?: string } | null {
  const b = buildWorld(s.day).boxes[i]; if (!b || today(s).box.includes(i)) return null; today(s).box.push(i); mark(s, 'box'); const r = hash(s.day, i, 91), find = ISLES[b.z]?.find, gold = 70 + Math.floor(hash(s.day, i, 92) * 90) + s.lv * 12; s.gold += gold;
  if (r < .22) { const open = DECOR.filter((d) => decorOpen(s, d.id) && !d.form?.startsWith('lon')), d = open[Math.floor(hash(s.day, i, 93) * open.length)]; give(s.store, d.id); s.rest = s.rest.filter((q) => q !== d.id); if (!s.own.includes(d.id)) s.own.push(d.id); return { gold, item: ['', 0], decor: d.id }; }
  const own = HERBS.filter((h) => s.lv + 2 >= h.lv), item: [string, number] = r < .5 && find ? [`k:${find}`, 1] : r < .7 ? [`e:${Object.keys(ESSENCE)[Math.floor(hash(s.day, i, 94) * Object.keys(ESSENCE).length)]}`, 2] : r < .85 ? ['dan', 1] : [`s:${own[Math.floor(hash(s.day, i, 95) * own.length)].id}`, 5]; give(s.bag, item[0], item[1]); return { gold, item };
}
