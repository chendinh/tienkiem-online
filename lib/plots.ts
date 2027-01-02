// The nine corners of the home island. Each series has a composition of its own, drawn by hand: one thing to look at, the tall ones behind, tables in front, a path that leads in.
// Every piece has its one right place, so a corner fills by itself as one collects; nobody has to arrange anything.
import { arrange, type Plan, type Site } from './arrange';
import { decorOf, FENCES, FLOORS, SETS, tilesOf } from './decor';
import { draw, give, hash, key, place, type Farm } from './farm';

export const PW = 9, PH = 7;
type Slot = [k: string, x: number, y: number];
type Corner = { slots: Slot[]; floor: [y: number, x0: number, x1: number][]; floors: string[]; fences: string[] };
// x 0..8, y 0..6; row 0 is the fence behind. A piece is placed by the middle of its foot.
export const CORNERS: Record<string, Corner> = {
  truc: { slots: [['lon1', 2, 3], ['lon2', 7, 2], ['ban', 5, 5], ['ghe', 3, 5], ['ghe', 7, 5], ['den', 5, 3], ['den', 0, 5], ['co', 8, 4], ['chau', 1, 5], ['binh', 3, 1]], floor: [[4, 2, 7], [5, 2, 8], [6, 3, 7]], floors: ['reu', 'soi'], fences: ['truc', 'go'] },
  tra: { slots: [['lon1', 4, 2], ['lon2', 1, 3], ['binh', 7, 2], ['ban', 5, 5], ['ghe', 3, 5], ['ghe', 7, 5], ['den', 8, 4], ['den', 0, 5], ['co', 6, 3], ['chau', 1, 6]], floor: [[3, 3, 5], [4, 3, 7], [5, 2, 8], [6, 3, 7]], floors: ['van', 'soi'], fences: ['go', 'truc'] },
  sen: { slots: [['lon2', 4, 2], ['lon1', 1, 6], ['ban', 6, 5], ['ghe', 8, 5], ['ghe', 4, 5], ['den', 3, 3], ['den', 5, 3], ['chau', 7, 2], ['co', 8, 3], ['binh', 1, 3]], floor: [[3, 3, 5], [4, 2, 7], [5, 3, 8], [6, 3, 5]], floors: ['hoa', 'ngoc', 'soi'], fences: ['son', 'truc'] },
  nguyet: { slots: [['lon1', 4, 2], ['lon2', 4, 6], ['den', 1, 2], ['den', 7, 2], ['binh', 1, 4], ['ban', 7, 4], ['ghe', 7, 5], ['ghe', 0, 5], ['co', 0, 2], ['chau', 8, 2]], floor: [[1, 3, 5], [2, 3, 5], [3, 3, 5], [4, 3, 5]], floors: ['gach', 'ngoc', 'soi'], fences: ['ngoc', 'da', 'truc'] },
  tuyet: { slots: [['lon2', 4, 4], ['lon1', 7, 2], ['binh', 1, 2], ['den', 2, 4], ['den', 6, 4], ['ban', 2, 6], ['ghe', 0, 6], ['ghe', 4, 6], ['chau', 7, 6], ['co', 8, 4]], floor: [[2, 3, 5], [3, 2, 6], [4, 2, 6], [5, 2, 6], [6, 3, 5]], floors: ['bang', 'gach', 'soi'], fences: ['da', 'ngoc', 'truc'] },
  hoa: { slots: [['lon1', 4, 3], ['lon2', 7, 2], ['binh', 1, 2], ['den', 2, 4], ['den', 6, 4], ['ban', 6, 6], ['ghe', 4, 6], ['ghe', 8, 6], ['chau', 1, 6], ['co', 0, 4]], floor: [[3, 3, 5], [4, 2, 6], [5, 2, 7], [6, 3, 7]], floors: ['vang', 'van', 'soi'], fences: ['son', 'go', 'truc'] },
  kiem: { slots: [['lon2', 4, 2], ['lon1', 7, 3], ['binh', 1, 2], ['den', 2, 3], ['den', 6, 4], ['ban', 2, 5], ['ghe', 0, 5], ['ghe', 4, 5], ['chau', 6, 6], ['co', 8, 5]], floor: [[2, 3, 5], [3, 2, 5], [4, 2, 6], [5, 1, 5], [6, 3, 5]], floors: ['gach', 'soi'], fences: ['da', 'go', 'truc'] },
  cung: { slots: [['lon2', 4, 2], ['lon1', 1, 2], ['binh', 7, 2], ['den', 2, 3], ['den', 6, 3], ['ban', 7, 5], ['ghe', 6, 6], ['ghe', 8, 6], ['co', 0, 4], ['chau', 2, 6]], floor: [[3, 3, 5], [4, 2, 6], [5, 3, 5], [6, 3, 5]], floors: ['ngoc', 'vang', 'soi'], fences: ['ngoc', 'son', 'truc'] },
  '': { slots: [['lantern', 2, 2], ['lantern', 6, 2], ['tea', 4, 4], ['koi', 1, 4], ['bonsai', 7, 4], ['arch', 4, 1], ['chime', 8, 2], ['toad', 0, 2], ['urn', 2, 6], ['crystal', 6, 6], ['pillar', 0, 6], ['pillar', 8, 6]], floor: [[1, 4, 4], [2, 3, 5], [3, 3, 5], [4, 2, 6], [5, 3, 5], [6, 3, 5]], floors: ['soi', 'van'], fences: ['truc', 'go'] },
};
/** Where the corners are, in the order of SETS, the garden last: tea beside the field, jade up on the northern height. */
export const PLACES: [number, number][] = [[-1, 29], [-7, 14], [12, 34], [22, 32], [2, -6], [-5, 37], [-11, 29], [12, -8], [-8, 1]];
const IDS = [...SETS.map((s) => s.id), ''], GREEN = new Set(['flowers', 'flowers2', 'fern', 'bush', 'rock']);
const styleOf = (s: Farm) => Math.max(0, s.style);

export type Spot = { k: string; x: number; y: number; f?: 1 };
/** The corner of a series in the style the island has now: everything in tiles of the world. */
export function cornerOf(s: Farm, set: string): { x: number; y: number; spots: Spot[]; floor: [number, number][]; fence: [number, number][] } {
  const i = IDS.indexOf(set), n = styleOf(s), [X, Y] = PLACES[i === 8 ? 8 : (i + n * 3) % 8], turn = n > 0 && hash(n, i, 61) < .5, c = CORNERS[set], mx = (x: number) => X + (turn ? PW - 1 - x : x);
  return { x: X, y: Y, spots: c.slots.map(([k, x, y]) => ({ k: set ? `${set}_${k}` : k, x: mx(x), y: Y + y, ...(turn ? { f: 1 as const } : {}) })), floor: c.floor.flatMap(([y, a, b]) => Array.from({ length: b - a + 1 }, (_, j): [number, number] => [mx(a + j), Y + y])), fence: Array.from({ length: PW }, (_, j): [number, number] => [X + j, Y]) };
}
const groupOf = (k: string) => decorOf(k).set || '';
/** What of a series stands in its corner. */
const standing = (s: Farm, set: string) => { const at = new Set(cornerOf(s, set).spots.map((q) => `${q.k}|${q.x},${q.y}`)); return s.decor.filter((d) => at.has(`${d.k}|${d.x},${d.y}`)); };
export const alive = (s: Farm): string[] => IDS.filter((id) => standing(s, id).length);
/** The places still empty in the corners one has begun. */
export const missing = (s: Farm): Spot[] => alive(s).filter((id) => id).flatMap((id) => { const have = new Set(standing(s, id).map((d) => `${d.x},${d.y}`)), names = new Set<string>(); return cornerOf(s, id).spots.filter((q) => { if (have.has(`${q.x},${q.y}`) || names.has(q.k) || s.decor.some((d) => d.k === q.k)) return false; names.add(q.k); return true; }); });

/** Sends everything in the store to where it belongs, except what one has put away on purpose. `ground` tells what a tile is, without looking at floors. */
export function settle(s: Farm, ground: Site): { put: Spot[]; cut: string[]; changed: boolean } {
  const put: Spot[] = [], cut: string[] = [], full = new Set<string>(); let changed = false; for (const d of s.decor) for (const [x, y] of tilesOf(d)) full.add(key(x, y));
  const free = (q: Spot) => tilesOf(q).every(([x, y]) => !full.has(key(x, y)) && !s.fence[key(x, y)] && !!ground(x, y)), fell = (x: number, y: number) => { const k = key(x, y); if (ground(x, y) === 2 && !s.cut.includes(k)) { s.cut.push(k); cut.push(k); } };
  const set = (q: Spot) => { if (!place(s, q.k, q.x, q.y, q.f)) return false; for (const [x, y] of tilesOf(q)) { full.add(key(x, y)); fell(x, y); } put.push(q); return true; }, mine = (k: string) => (s.store[k] || 0) > 0 && !s.rest.includes(k);
  for (const id of IDS) { const c = cornerOf(s, id); for (const q of c.spots) if (mine(q.k) && free(q)) set(q); if (!standing(s, id).length) continue; for (let y = c.y; y < c.y + PH + 3; y++) for (let x = c.x; x < c.x + PW; x++) fell(x, y); }
  changed = dress(s) || put.length > 0;
  // flowers and bushes into the gaps of the corners, a few to each
  const live = alive(s), plots = live.map((id) => { const c = cornerOf(s, id), no = new Set([...c.floor, ...c.spots.flatMap((q) => tilesOf(q))].map(([x, y]) => key(x, y))), l: [number, number][] = []; for (let y = c.y + 1; y < c.y + PH; y++) for (let x = c.x; x < c.x + PW; x++) if (!no.has(key(x, y))) l.push([x, y]); return l.sort((a, b) => hash(...a, 62) - hash(...b, 62)).slice(0, 6); });
  for (const k of Object.keys(s.store).filter((k) => GREEN.has(k))) for (let i = 0; mine(k) && i < 6 * plots.length; i++) { const at = plots[i % plots.length][Math.floor(i / plots.length)]; if (at && free({ k, x: at[0], y: at[1] })) set({ k, x: at[0], y: at[1] }); }
  // whatever has no place of its own: trees, and a third lantern
  const all = IDS.map((id) => cornerOf(s, id)), rest = Object.keys(s.store).filter((k) => mine(k) && !decorOf(k).set).flatMap((k) => Array<string>(s.store[k]).fill(k));
  if (rest.length) { const p: Plan = arrange(s, rest, (x, y) => all.some((c) => x >= c.x - 1 && x <= c.x + PW && y >= c.y - 1 && y <= c.y + PH + 2) || s.floor[key(x, y)] ? 0 : ground(x, y), 40 + styleOf(s)); for (const [x, y] of p.cut) fell(x, y); for (const q of p.put) if (set(q)) changed = true; }
  return { put, cut, changed };
}
/** Floors and fences of the corners, in the finest pattern one has. Tiles one drew or wiped by hand are left alone. */
export function dress(s: Farm): boolean {
  let changed = false; const n = styleOf(s), pick = (kind: 'nen' | 'rao', l: string[], i: number) => { const ok = l.filter((id) => (kind === 'nen' ? FLOORS : FENCES).find((p) => p.id === id)!.free || s.own.includes(`${kind}:${id}`)); return ok[(n ? Math.floor(hash(n, i, 63) * 1.6) : 0) % ok.length]; }, full = new Set(s.decor.flatMap((d) => tilesOf(d)).map(([x, y]) => key(x, y)));
  IDS.forEach((id, i) => { const have = standing(s, id).length, c = cornerOf(s, id), C = CORNERS[id]; if (have > 1) { const p = pick('nen', C.floors, i); for (const [x, y] of c.floor) if (!s.hand.includes(key(x, y)) && draw(s, 'floor', p, x, y)) changed = true; } if (have > 3) { const p = pick('rao', C.fences, i); for (const [x, y] of c.fence) if (!s.hand.includes(key(x, y)) && !full.has(key(x, y)) && draw(s, 'fence', p, x, y)) changed = true; } });
  return changed;
}
/** Everything that was not placed by hand comes up, for the next style to lay it out again. */
export function lift(s: Farm) { for (const d of s.decor) if (!d.h) give(s.store, d.k); s.decor = s.decor.filter((d) => d.h); for (const m of [s.floor, s.fence]) for (const k in m) if (!s.hand.includes(k)) delete m[k]; s.rest = []; s.style++; }
