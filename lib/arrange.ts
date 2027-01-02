// Arranging by itself: takes whatever lies in the store and makes corners of it, one for each series, with a path to walk on and a fence behind, the small green things sown around.
// Nothing that already stands is touched. Another seed gives another garden.
import { decorOf, FENCES, FLOORS, SETS, tilesOf } from './decor';
import { hash, key, type Farm } from './farm';

/** What a tile is: 0 nothing may stand there, 1 open ground, 2 a wild tree or stone that would have to go. */
export type Site = (x: number, y: number) => 0 | 1 | 2;
export type Put = { k: string; x: number; y: number; f?: 1 };
export type Plan = { put: Put[]; corners: { x: number; y: number; from: number; to: number }[]; floor: [number, number, string][]; fence: [number, number, string][]; cut: [number, number][]; left: number };
const LIKES: Record<string, { floor: string[]; fence: string[] }> = {
  truc: { floor: ['reu', 'soi'], fence: ['truc', 'go'] }, tra: { floor: ['van', 'soi'], fence: ['go', 'truc'] }, sen: { floor: ['hoa', 'ngoc', 'soi'], fence: ['son', 'truc'] }, nguyet: { floor: ['gach', 'ngoc', 'soi'], fence: ['ngoc', 'da', 'truc'] },
  tuyet: { floor: ['bang', 'gach', 'soi'], fence: ['da', 'ngoc', 'truc'] }, hoa: { floor: ['vang', 'van', 'soi'], fence: ['son', 'go', 'truc'] }, kiem: { floor: ['gach', 'soi'], fence: ['da', 'go', 'truc'] }, cung: { floor: ['ngoc', 'vang', 'soi'], fence: ['ngoc', 'son', 'truc'] }, '': { floor: ['soi', 'van'], fence: ['truc', 'go'] },
};
const GREEN = new Set(['flowers', 'flowers2', 'fern', 'bush', 'rock']), TREES = new Set(['tree', 'tree2', 'pine', 'bamboo']), WIDE = 13;
/** Low enough to stand in front without hiding what is behind. */
const LOW = new Set(['ban', 'ghe', 'chau']), LOW_ID = new Set(['truc_lon1', 'sen_lon1', 'nguyet_lon2', 'kiem_lon1', 'tea', 'koi', 'toad', 'bonsai']);
const wide = (k: string) => decorOf(k).w || 1, deep = (k: string) => decorOf(k).h || 1, len = (r: string[]) => r.reduce((a, k) => a + wide(k), 0) + Math.max(0, r.length - 1);

type Corner = { set: string; put: Put[]; w: number; h: number; floor: [number, number][]; fence: [number, number][] };
/** Two rows that face each other over a path: the tall things behind, tables and pots in front, lamps and flags at the ends. */
function corner(set: string, items: string[], turn: boolean): { c: Corner; rest: string[] } {
  const form = (k: string) => decorOf(k).form || '', low = (k: string) => LOW.has(form(k)) || LOW_ID.has(k), rest: string[] = [], back: string[] = [], front: string[] = []; let side = 0;
  const add = (r: string[], k: string) => { if (len(r) + 1 + wide(k) > WIDE) return false; if (side++ % 2) r.unshift(k); else r.push(k); return true; };
  const big = items.filter((k) => wide(k) > 1).sort((a, b) => wide(b) * deep(b) - wide(a) * deep(a)), small = items.filter((k) => wide(k) === 1).sort((a, b) => a < b ? -1 : 1), stools = small.filter((k) => form(k) === 'ghe'), others = small.filter((k) => form(k) !== 'ghe');
  for (const k of big) { const r = low(k) ? front : back; if (!add(r, k) && (low(k) || !add(front, k))) rest.push(k); }
  const at = front.findIndex((k) => form(k) === 'ban'); if (at >= 0) { const t = front[at], a = stools.splice(0, 2); if (len(front) + a.length * 2 <= WIDE) front.splice(at, 1, ...(a[1] ? [a[1]] : []), t, ...(a[0] ? [a[0]] : [])); else stools.push(...a); }
  // one of a pair at each end
  [...others, ...stools].forEach((k, i) => { const first = low(k) ? [front, back] : [back, front], r = len(first[0]) <= Math.max(len(first[1]), 4) ? first : [first[1], first[0]]; side = i % 2; if (!add(r[0], k) && !add(r[1], k)) rest.push(k); });
  if (!back.length) back.push(...front.splice(0)); if (turn) { back.reverse(); front.reverse(); }
  const wB = len(back), wF = len(front), w = Math.max(wB, wF), hB = Math.max(1, ...back.map(deep)), hF = Math.max(0, ...front.map(deep)), put: Put[] = [], lay = (r: string[], y: number, width: number) => { let x = Math.floor((w - width) / 2); for (const k of r) { const n = wide(k); put.push({ k, x: x + (n >> 1), y, ...(x + n / 2 > w / 2 && n === 1 ? { f: 1 as const } : {}) }); x += n + 1; } };
  lay(back, hB, wB); lay(front, hB + 2 + hF, wF); const n = put.length, floor: [number, number][] = [], fence: [number, number][] = [];   // row 0 is the fence; the path is the two rows after the back row
  if (n > 2) for (const y of [hB + 1, hB + 2]) for (let x = 0; x < w; x++) floor.push([x, y]); if (n > 3) { for (let x = -1; x <= w; x++) fence.push([x, 0]); for (let y = 1; y <= Math.min(2, hB); y++) fence.push([-1, y], [w, y]); }
  return { c: { set, put, w, h: hB + 2 + hF, floor, fence }, rest };
}

export function arrange(s: Farm, items: string[], site: Site, seed: number, home = { x: 21, y: 31 }): Plan {
  const out: Plan = { put: [], corners: [], floor: [], fence: [], cut: [], left: 0 }, full = new Set<string>(), air = new Set<string>(), seen = new Map<string, number>(), taken = (x: number, y: number) => full.has(key(x, y)); for (const d of s.decor) for (const [x, y] of tilesOf(d)) full.add(key(x, y)); for (const k in s.fence) full.add(k);
  const what = (x: number, y: number) => { const k = key(x, y); if (full.has(k)) return 0; let v = seen.get(k); if (v === undefined) { v = site(x, y); seen.set(k, v); } return v; }, have = (kind: 'nen' | 'rao', l: string[], i: number) => { const ok = l.filter((id) => (kind === 'nen' ? FLOORS : FENCES).find((p) => p.id === id)!.free || s.own.includes(`${kind}:${id}`)); return ok[i % ok.length]; };
  const use = (x: number, y: number) => { if (what(x, y) === 2) out.cut.push([x, y]); full.add(key(x, y)); };
  /** Room to breathe: nothing else close by, and no wild tree in front to hide it. */
  const FRONT = 4, clear = (x0: number, x1: number, y0: number, y1: number) => { for (let y = y0 - 2; y <= y1 + FRONT; y++) for (let x = x0 - 1; x <= x1 + 1; x++) { air.add(key(x, y)); if (y > y1 && what(x, y) === 2) use(x, y); } };
  const middle = (set: string) => { const l = s.decor.filter((d) => (decorOf(d.k).set || '') === set && !GREEN.has(d.k) && !TREES.has(d.k)); return l.length && set ? { x: l.reduce((a, d) => a + d.x, 0) / l.length, y: l.reduce((a, d) => a + d.y, 0) / l.length } : null; };
  const order = [...SETS.map((q) => q.id), ''].map((id, i) => ({ id, i, l: items.filter((k) => !GREEN.has(k) && !TREES.has(k) && (decorOf(k).set || '') === id) })).filter((q) => q.l.length).sort((a, b) => b.l.length - a.l.length || hash(seed, a.i) - hash(seed, b.i));
  for (const q of order) for (let l = q.l, n = 0; l.length && n < 20; n++) {
    const { c, rest } = corner(q.id, l, hash(seed, q.i, n) < .5), near = middle(q.id), a = near || { x: home.x + (hash(seed, q.i, 1) - .5) * 12, y: home.y + (hash(seed, q.i, 2) - .5) * 8 }; l = rest; let best: { x: number; y: number; v: number } | null = null; const few = c.put.length < 3, edge = few ? 0 : 1, top = few ? 1 : 0;
    for (const loose of [false, true]) if (!best) for (let y = -11; y < 48 - c.h; y++) for (let x = -15; x < 42 - c.w; x++) {
      let v = Math.hypot(x + c.w / 2 - a.x, (y + c.h / 2 - a.y) * 1.25) + hash(seed, x, y) * 1.5; if (best && v >= best.v) continue;
      for (let j = top; j <= c.h && v < 1e6; j++) for (let i = -edge; i < c.w + edge; i++) { const t = what(x + i, y + j); if (!t || (!loose && air.has(key(x + i, y + j)))) { v = 1e9; break; } if (t === 2) v += 1.2; } if (v < 1e6) for (let j = c.h + 1; j <= c.h + FRONT; j++) for (let i = -1; i <= c.w; i++) if (what(x + i, y + j) === 2) v += 1.5; if (v < (best?.v ?? 1e6)) best = { x, y, v };
    }
    if (!best) { if (c.put.length > 1) { const half = c.put.map((p) => p.k); for (const k of half) { const one = place(k, a, seed); if (!one) out.left++; } } else out.left++; continue; }
    const from = out.put.length, { x, y } = best; for (const p of c.put) { out.put.push({ ...p, x: p.x + x, y: p.y + y }); for (const [i, j] of tilesOf({ ...p, x: p.x + x, y: p.y + y })) use(i, j); }
    const f = have('nen', LIKES[q.id].floor, hash(seed, q.i, 3) < .65 ? 0 : 1), r = have('rao', LIKES[q.id].fence, hash(seed, q.i, 4) < .65 ? 0 : 1); for (const [i, j] of c.floor) { use(x + i, y + j); out.floor.push([x + i, y + j, f]); } if (hash(seed, q.i, 5) < .75) for (const [i, j] of c.fence) { use(x + i, y + j); out.fence.push([x + i, y + j, r]); }
    for (let j = top; j <= c.h; j++) for (let i = -edge; i < c.w + edge; i++) if (!taken(x + i, y + j) && what(x + i, y + j) === 2) use(x + i, y + j);   // no tree grows through a corner
    clear(x - edge, x + c.w - 1 + edge, y + top, y + c.h); out.corners.push({ x: x + c.w / 2, y: y + c.h / 2, from, to: out.put.length });
  }
  /** One thing alone, as near to a place as it gets. */
  function place(k: string, a: { x: number; y: number }, z: number): boolean { let b: Put | null = null, v = 1e9; for (let y = -11; y < 48; y++) for (let x = -15; x < 42; x++) { const e = Math.hypot(x - a.x, y - a.y) + hash(z, x, y) * 3; if (e < v && tilesOf({ k, x, y }).every(([i, j]) => what(i, j) === 1)) { v = e; b = { k, x, y }; } } if (!b) return false; out.corners.push({ x: b.x, y: b.y, from: out.put.length, to: out.put.length + 1 }); out.put.push(b); for (const [i, j] of tilesOf(b)) use(i, j); return true; }
  // flowers and bushes gather at the feet of the corners, trees keep their distance
  const green = items.filter((k) => GREEN.has(k) || TREES.has(k)), heart = out.corners.length ? [...out.corners] : s.decor.length ? s.decor.slice(-12).map((d) => ({ x: d.x, y: d.y })) : [home], from = out.put.length;
  green.forEach((k, i) => { const h = heart[i % heart.length], tree = TREES.has(k), r = tree ? 8 : 5; let b: Put | null = null, v = 1e9; for (let y = Math.floor(h.y - 14); y < h.y + 14; y++) for (let x = Math.floor(h.x - 14); x < h.x + 14; x++) { const e = Math.abs(Math.hypot(x - h.x, y - h.y) - r) + hash(seed, x, y, i) * (tree ? 6 : 3); if (e >= v || what(x, y) !== 1) continue; if (tree && air.has(key(x, y))) continue; if (tree && [-1, 0, 1].some((q) => taken(x + q, y) || taken(x + q, y - 1) || taken(x + q, y - 2))) continue; v = e; b = { k, x, y }; } if (!b) { out.left++; return; } out.put.push(b); use(b.x, b.y); });
  if (out.put.length > from) { const l = out.put.slice(from); out.corners.push({ x: l.reduce((a, p) => a + p.x, 0) / l.length, y: l.reduce((a, p) => a + p.y, 0) / l.length, from, to: out.put.length }); }
  return out;
}
