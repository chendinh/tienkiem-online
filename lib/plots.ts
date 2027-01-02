// Bát Cảnh Viên, the formal garden south of the home island: an avenue of blossom, eight courtyards of one and the same plan on either side of it, a round square at its end.
// A courtyard is a mirror: the great thing in the middle at the back, a wing on each side, lamps, flags and pots in pairs, a table on the axis. Every piece has its one place.
// Where a piece is still missing something green stands in, so the garden is whole from the first day on. lib/world.ts makes the land from the measures here.
import { decorOf, FENCES, FLOORS, tilesOf } from './decor';
import { draw, give, hash, key, type Farm } from './farm';

export const FW = 13, FH = 9, AXIS = 8, ROWS = [47, 58, 69, 80], SIDES = [-8, 12], SQUARE = { x: AXIS, y: 97 };   // a courtyard with its fence; the avenue is three tiles wide, its middle on AXIS
type Slot = [k: string, x: number, y: number];
// x 0..12, y 0..8, the fence being the outermost ring. Of a pair the second follows the first
const PAIRS: Slot[] = [['co', 1, 6], ['co', 11, 6], ['chau', 2, 7], ['chau', 10, 7]], TABLE: Slot[] = [['ban', 6, 6], ['ghe', 4, 6], ['ghe', 8, 6]], SIDE: Slot[] = [['ban', 2, 2], ['ghe', 1, 3], ['ghe', 3, 3]];
const plan = (mid: string, left: string, wide = false): Slot[] => [[mid, 6, 2], [left, 2, 2], ['binh', 10, 2], ['den', 4, wide ? 3 : 2], ['den', 8, wide ? 3 : 2], ...TABLE, ...PAIRS];
type Court = { slots: Slot[]; floors: string[]; fences: string[] };
export const COURTS: Record<string, Court> = {
  tra: { slots: plan('lon2', 'lon1'), floors: ['van', 'soi'], fences: ['go', 'truc'] },
  truc: { slots: [['lon2', 6, 2], ...SIDE, ['binh', 10, 2], ['den', 4, 2], ['den', 8, 2], ['lon1', 6, 6], ...PAIRS], floors: ['reu', 'soi'], fences: ['truc', 'go'] },
  sen: { slots: plan('lon2', 'lon1', true), floors: ['hoa', 'ngoc', 'soi'], fences: ['son', 'truc'] },
  nguyet: { slots: [['lon1', 6, 2], ...SIDE, ['binh', 10, 2], ['den', 4, 3], ['den', 8, 3], ['lon2', 6, 6], ...PAIRS], floors: ['gach', 'ngoc', 'soi'], fences: ['ngoc', 'da', 'truc'] },
  kiem: { slots: plan('lon2', 'lon1'), floors: ['gach', 'soi'], fences: ['da', 'go', 'truc'] },
  hoa: { slots: plan('lon1', 'lon2'), floors: ['vang', 'van', 'soi'], fences: ['son', 'go', 'truc'] },
  tuyet: { slots: plan('lon2', 'lon1'), floors: ['bang', 'gach', 'soi'], fences: ['da', 'ngoc', 'truc'] },
  cung: { slots: plan('lon2', 'lon1'), floors: ['ngoc', 'vang', 'soi'], fences: ['ngoc', 'son', 'truc'] },
};
export const IDS = Object.keys(COURTS);
/** The older garden things: an arch at the head of the avenue, the rest around the square, always two and two. */
const SQ = (k: string, dx: number, dy: number): Slot[] => [[k, AXIS - dx, SQUARE.y + dy], [k, AXIS + dx, SQUARE.y + dy]];
export const GROUNDS: Slot[] = [['arch', AXIS, 45], ['crystal', AXIS, SQUARE.y - 1], ['tea', AXIS, SQUARE.y + 3], ['urn', AXIS, SQUARE.y - 4], ...SQ('pillar', 4, -5), ...SQ('koi', 6, 0), ...SQ('toad', 3, -2), ...SQ('bonsai', 5, 4), ...SQ('chime', 3, 5), ['lantern', 6, 45], ['lantern', 10, 45], ['lantern', 6, 91], ['lantern', 10, 91]];
/** Beds along the avenue, and the rows of trees at the outer edge and behind the square. */
export const BEDS: [number, number][] = ROWS.flatMap((y) => [0, 1, 7, 8].flatMap((j): [number, number][] => [[AXIS - 2, y + j], [AXIS + 2, y + j]]));
export const GROVE: [number, number][] = [...ROWS.flatMap((y): [number, number][] => [[AXIS - 18, y + 4], [AXIS + 18, y + 4]]), ...[[13, -2], [12, 3], [9, 7], [5, 9]].flatMap(([a, b]): [number, number][] => [[AXIS - a, SQUARE.y + b], [AXIS + a, SQUARE.y + b]])];
const BED = new Set(['flowers', 'flowers2', 'fern']), TREE = new Set(['tree', 'tree2', 'pine', 'bamboo', 'bush', 'rock']);
const styleOf = (s: Farm) => Math.max(0, s.style);

export type Spot = { k: string; x: number; y: number; f?: 1; t?: 1 };
/** The courtyard of a series in the style the garden has now, in tiles of the world. */
export function courtOf(s: Farm, set: string): { x: number; y: number; spots: Spot[]; floor: [number, number][]; fence: [number, number][] } {
  const i = IDS.indexOf(set), n = styleOf(s), side = (i + n) % 2, row = ((i >> 1) + n) % 4, X = SIDES[side], Y = ROWS[row], turn = (side + n) % 2 > 0, mx = (x: number) => X + (turn ? FW - 1 - x : x), door = side ? 0 : FW - 1, floor: [number, number][] = [], fence: [number, number][] = [];
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const rim = !x || !y || x === FW - 1 || y === FH - 1, way = y > 2 && y < 6; if (rim) (x === door && way ? floor : fence).push([X + x, Y + y]); else if (way || (y > 5 && x > 3 && x < 9)) floor.push([X + x, Y + y]); }
  const seen = new Set<string>(); return { x: X, y: Y, floor, fence, spots: COURTS[set].slots.map(([k, x, y]) => { const two = seen.has(k); seen.add(k); return { k: `${set}_${k}`, x: mx(x), y: Y + y, ...(x > 6 !== turn && x !== 6 ? { f: 1 as const } : {}), ...(two ? { t: 1 as const } : {}) }; }) };
}
const spotsOf = (s: Farm): Spot[] => { const seen = new Set<string>(); return [...IDS.flatMap((id) => courtOf(s, id).spots), ...GROUNDS.map(([k, x, y]): Spot => { const two = seen.has(k); if (k === 'lantern' && two) seen.delete(k); else seen.add(k); return { k, x, y, ...(x > AXIS ? { f: 1 as const } : {}), ...(two ? { t: 1 as const } : {}) }; })]; };
/** The courtyards where something stands already. */
export const alive = (s: Farm): string[] => IDS.filter((id) => s.decor.some((d) => decorOf(d.k).set === id));
/** Which courtyard a tile is in. */
export const courtAt = (s: Farm, x: number, y: number): string | undefined => IDS.find((id) => { const c = courtOf(s, id); return x >= c.x && x < c.x + FW && y >= c.y && y < c.y + FH; });

const filled = (s: Farm) => { const full = new Set<string>(); for (const d of s.decor) for (const [x, y] of tilesOf(d)) full.add(key(x, y)); return full; };
/** What grows where a piece is still to come: a tree for the great one, bushes for the wings, flowers for the pots and the beds. */
export function stand(s: Farm): Spot[] {
  const full = filled(s), out: Spot[] = [], add = (k: string, x: number, y: number, r = 0) => { for (let i = -r; i <= r; i++) if (full.has(key(x + i, y))) return; out.push({ k, x, y }); };
  for (const id of IDS) { const c = courtOf(s, id); for (const q of c.spots) { const X = q.x - c.x, Y = q.y - c.y; if (X === 6 && Y === 2) add('tree', q.x, q.y, 1); else if (Y === 2 && (X === 2 || X === 10)) add('bush', q.x, q.y, 1); else if (Y === 7 && (X === 2 || X === 10)) add('flowers', q.x, q.y); } }
  BEDS.forEach(([x, y], i) => add(i >> 1 & 1 ? 'flowers2' : 'flowers', x, y)); GROVE.forEach(([x, y]) => add('pine', x, y)); return out;
}
/** Sends everything in the store to where it belongs, except what one has put away on purpose. */
export function settle(s: Farm): { put: Spot[]; changed: boolean } {
  const put: Spot[] = [], full = filled(s), mine = (k: string) => (s.store[k] || 0) > 0 && !s.rest.includes(k);
  const set = (q: Spot, free = false) => { if (!free && !mine(q.k)) return; const l = tilesOf(q).map(([x, y]) => key(x, y)); if (l.some((k) => full.has(k) || (s.fence[k] && s.hand.includes(k)))) return; if (!free) give(s.store, q.k, -1); s.decor.push({ k: q.k, x: q.x, y: q.y, ...(q.f ? { f: 1 } : {}), ...(free ? { t: 1 } : {}) }); for (const k of l) full.add(k); put.push(q); };
  const at = (q: Spot) => s.decor.some((d) => d.k === q.k && d.x === q.x && d.y === q.y), spots = spotsOf(s); for (const [i, q] of spots.entries()) { if (!q.t) set(q); else { const first = spots.slice(0, i).reverse().find((a) => a.k === q.k)!; if (mine(q.k)) set(q); else if (at(first)) set(q, true); } }   // one of a kind brings its twin along
  for (const k of Object.keys(s.store)) { const l = BED.has(k) ? BEDS : TREE.has(k) ? GROVE : []; for (const [x, y] of l) if (mine(k)) set({ k, x, y }); } const dressed = dress(s); return { put, changed: dressed || put.length > 0 };
}
/** Floors and fences of the courtyards, in the finest pattern one has; plain ones where nothing stands yet. Tiles one drew or wiped by hand are left alone. */
export function dress(s: Farm): boolean {
  let changed = false; const n = styleOf(s), live = alive(s), full = filled(s), pick = (kind: 'nen' | 'rao', l: string[], i: number) => { const ok = l.filter((id) => (kind === 'nen' ? FLOORS : FENCES).find((p) => p.id === id)!.free || s.own.includes(`${kind}:${id}`)); return ok[(n ? Math.floor(hash(n, i, 63) * 1.6) : 0) % ok.length]; };
  IDS.forEach((id, i) => { const c = courtOf(s, id), C = COURTS[id], on = live.includes(id), p = on ? pick('nen', C.floors, i) : 'soi', r = on ? pick('rao', C.fences, i) : 'truc'; for (const [x, y] of c.floor) if (!s.hand.includes(key(x, y)) && draw(s, 'floor', p, x, y)) changed = true; for (const [x, y] of c.fence) if (!s.hand.includes(key(x, y)) && !full.has(key(x, y)) && draw(s, 'fence', r, x, y)) changed = true; }); return changed;
}
/** Everything that was not placed by hand comes up again. */
export function lift(s: Farm) { for (const d of s.decor) if (!d.h && !d.t) give(s.store, d.k); s.decor = s.decor.filter((d) => d.h); for (const m of [s.floor, s.fence]) for (const k in m) if (!s.hand.includes(k)) delete m[k]; s.rest = []; }
