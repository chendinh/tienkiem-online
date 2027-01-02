// The bazaar of Nông Trại Tu Tiên: what lies on which shelf today, what it costs at this hour, the strange boxes, and how beautiful the island is.
// Prices are in the farm's own gold, kept in this browser; nothing here touches Linh Thạch.
import { decorOf, FENCES, FLOORS, patternOf, PIECES, SETS, ware } from './decor';
import { DAY_START, give, hash, mark, today, type Farm } from './farm';

// ---------- the price of the hour: four parts to a day, and every series goes up and down in its own slow wave
export const HOURS = ['Sáng', 'Trưa', 'Chiều', 'Tối'] as const;
const PART = 270;   // minutes of the farm's clock
export const partOf = (s: Pick<Farm, 'day' | 'min'>) => s.day * 4 + Math.max(0, Math.min(3, Math.floor((s.min - DAY_START) / PART)));
export const hourName = (s: Farm) => HOURS[partOf(s) % 4];
/** Minutes of play until the prices move. */
export const untilMove = (s: Farm) => Math.max(1, Math.ceil((PART - (s.min - DAY_START) % PART) / 120));
const seed = (id: string) => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7);
/** Times the usual price, 0.55 to 1.7, in the part of the day `part`. */
export function rate(id: string, part: number): number {
  const set = seed(id.split(/[_:]/)[0]), a = hash(set, 1) * 6.28, v = .32 + hash(set, 2) * .3, wave = Math.sin(part * v + a) * .27 + Math.sin(part * v * 2.3 + a * 2) * .1, own = (hash(seed(id), part) - .5) * .28, r = hash(seed(id), part, 5);
  return Math.round(Math.max(.55, Math.min(1.7, (1 + wave + own) * (r < .07 ? .62 : r > .96 ? 1.3 : 1))) * 100) / 100;
}
export const priceNow = (s: Farm, id: string, cut = 1) => Math.max(10, Math.round(ware(id).price * rate(id, partOf(s)) * cut / 10) * 10);
/** What one gets back for a piece: three fifths of the price of the hour. */
export const offerFor = (s: Farm, id: string) => priceNow(s, id, .6);
export const history = (s: Farm, id: string, n = 8) => Array.from({ length: n }, (_, i) => rate(id, partOf(s) - n + 1 + i));

// ---------- the shelves. Each shop lays out new things every morning; what is bought is gone until then
export type Shop = 'nha' | 'tran' | 'may' | 'thuyen';
export const SHOPS: Record<Shop, { name: string; n: number; cut: number }> = { nha: { name: 'Tiệm nhà', n: 6, cut: 1 }, tran: { name: 'Kỳ Trân Các', n: 9, cut: .95 }, may: { name: 'Sạp trên mây', n: 4, cut: .7 }, thuyen: { name: 'Thương thuyền', n: 3, cut: .8 } };
export function shelf(s: Farm, at: Shop): { id: string; gone: boolean }[] {
  const k = Object.keys(SHOPS).indexOf(at) + 1, day = s.day, pats = [...FLOORS.filter((f) => !f.free).map((f) => `nen:${f.id}`), ...FENCES.filter((f) => !f.free).map((f) => `rao:${f.id}`)], sort = (l: string[], z: number) => [...l].sort((a, b) => hash(seed(a), day, k, z) - hash(seed(b), day, k, z));
  const great = sort(PIECES.filter((p) => p.form!.startsWith('lon')).map((p) => p.id), 1), small = sort(PIECES.filter((p) => !p.form!.startsWith('lon')).map((p) => p.id), 2), pat = sort(pats, 3);
  const ids = at === 'thuyen' ? great.slice(0, 3) : at === 'may' ? [great[0], pat[0], ...small.slice(0, 2)] : at === 'tran' ? [...great.slice(0, 2), ...pat.slice(0, 2), ...small.slice(0, 5)] : [...(day % 2 ? [great[0]] : []), pat[0], ...small].slice(0, SHOPS.nha.n);
  return ids.map((id) => ({ id, gone: today(s).got.includes(`m:${at}:${id}`) || (!!patternOf(id) && s.own.includes(id)) }));
}
/** Something new in hand: kept in the store, and written into the book. */
export function gain(s: Farm, id: string): boolean { const first = !s.own.includes(id); if (first) s.own.push(id); if (!patternOf(id)) { give(s.store, id); s.rest = s.rest.filter((q) => q !== id); } return first; }
export function purchase(s: Farm, at: Shop, id: string): boolean {
  const q = shelf(s, at).find((x) => x.id === id); if (!q || q.gone) return false; const c = priceNow(s, id, SHOPS[at].cut); if (s.gold < c) return false; s.gold -= c; today(s).got.push(`m:${at}:${id}`); gain(s, id); mark(s, 'buy'); return true;
}
export function sellPiece(s: Farm, id: string): number { if (!s.store[id]) return 0; const g = offerFor(s, id); give(s.store, id, -1); s.gold += g; mark(s, 'earn', g); return g; }

// ---------- a strange box: always something one has never had, as long as there is such a thing
export const BOX = 900, BOXES = 3;
export const boxesLeft = (s: Farm) => BOXES - today(s).got.filter((k) => k.startsWith('hop')).length;
export const boxPrice = (s: Farm) => Math.round(BOX * (1 + (BOXES - boxesLeft(s)) * .25) / 10) * 10;
export function mystery(s: Farm, rnd: () => number = Math.random): string {
  const great = rnd() < .12, all = [...PIECES.map((p) => p.id), ...FLOORS.filter((f) => !f.free).map((f) => `nen:${f.id}`), ...FENCES.filter((f) => !f.free).map((f) => `rao:${f.id}`)], big = (id: string) => !!decorOf(id)?.form?.startsWith('lon'), fresh = all.filter((id) => !s.own.includes(id)), want = fresh.filter((id) => big(id) === great), pool = want.length ? want : fresh.length ? fresh : PIECES.map((p) => p.id);
  const id = pool[Math.floor(rnd() * pool.length)]; gain(s, id); return id;
}
export function openMystery(s: Farm, rnd: () => number = Math.random): string | null { const c = boxPrice(s), n = boxesLeft(s); if (n <= 0 || s.gold < c) return null; s.gold -= c; today(s).got.push(`hop${n}`); return mystery(s, rnd); }

// ---------- the book of series, and the charm they bring when they stand together
export const ownedOf = (s: Farm, set: string) => PIECES.filter((p) => p.set === set && s.own.includes(p.id)).length;
export const shownOf = (s: Farm, set: string) => new Set(s.decor.filter((d) => decorOf(d.k).set === set).map((d) => d.k)).size;
export const CHARM = 4;

// ---------- how beautiful the island is: one to five stars
export const STARS = [18, 50, 100, 180, 300];
export const STAR_GIFT = ['nen:hoa', 'rao:go', 'sen_lon1', 'nen:vang', 'cung_lon2'];
export type View = { score: number; star: number; next: number; tip: string };
export function scenery(s: Farm): View {
  const n = new Map<string, number>(); let score = 0; for (const d of s.decor) { const k = n.get(d.k) || 0; n.set(d.k, k + 1); score += decorOf(d.k).aura * [1, .7, .4][Math.min(k, 2)] * (k > 7 ? 0 : 1); }   // the same thing again and again says less
  let near: { name: string; n: number } | null = null; for (const q of SETS) { const k = shownOf(s, q.id); if (k >= 8) score += 40; else if (k >= CHARM) score += 14; if (k < CHARM && k > (near?.n || 0)) near = { name: q.name, n: k }; }
  const floor = Object.keys(s.floor).length, fence = Object.keys(s.fence).length; score = Math.round(score + Math.min(18, floor / 5) + Math.min(10, fence / 4)); const star = STARS.filter((v) => score >= v).length;
  const tip = star >= 5 ? 'Tiên cảnh trong truyền thuyết' : floor < 12 ? 'Lát vài lối đi cho khách dạo' : near ? `Thêm ${CHARM - near.n} món bộ ${near.name} để có linh cảnh` : n.size < 10 ? 'Bày thêm nhiều món khác nhau' : fence < 10 ? 'Rào quanh một góc vườn' : 'Ghép trọn một bộ tám món';
  return { score, star, next: STARS[star] || STARS[4], tip };
}
/** Stars one has not been thanked for yet: each brings a present, once. */
export function newStar(s: Farm): { star: number; gift: string } | null { const v = scenery(s); if (v.star <= s.star) return null; s.star++; const gift = STAR_GIFT[s.star - 1]; gain(s, gift); s.gold += 300 * s.star; return { star: s.star, gift }; }
/** Guests who walk about the island today leave something when one greets them, once each. */
export const PRAISE = ['Chỗ này đẹp quá', 'Ta muốn dọn tới ở', 'Ngồi đây uống trà thì nhất', 'Khéo tay thật', 'Về kể cho cả trấn nghe mới được'];
export function greet(s: Farm, i: number): { gold: number; text: string } | null {
  const k = `g:${i}`; if (today(s).got.includes(k)) return null; today(s).got.push(k); const g = 30 + Math.floor(hash(s.day, i, 41) * 40) + scenery(s).star * 25; s.gold += g; const d = s.decor.filter((x) => decorOf(x.k).set), one = d[Math.floor(hash(s.day, i, 42) * d.length)]; return { gold: g, text: one && hash(s.day, i, 43) < .6 ? `${decorOf(one.k).name} này đẹp quá` : PRAISE[Math.floor(hash(s.day, i, 44) * PRAISE.length)] };
}
// ---------- presents that drift in the sky
export function skyGift(s: Farm, rnd: () => number = Math.random): { gold: number; id: string } {
  const gold = 60 + Math.floor(rnd() * 120) + s.lv * 8, r = rnd(); s.gold += gold; if (r < .4) { const all = PIECES.filter((p) => !p.form!.startsWith('lon')), fresh = all.filter((p) => !s.own.includes(p.id)), pool = fresh.length ? fresh : all, id = pool[Math.floor(rnd() * pool.length)].id; gain(s, id); return { gold, id: `d:${id}` }; }
  const id = r < .6 ? 'phu1' : r < .8 ? 'dan' : `e:${['kim', 'moc', 'thuy', 'hoa', 'tho', 'loi', 'am', 'duong'][Math.floor(rnd() * 8)]}`; give(s.bag, id, 2); return { gold, id };
}
