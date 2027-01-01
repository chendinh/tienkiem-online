import * as C from './content';
import { GALAXIES, gxPic } from './galaxy';

// Nối Linh Thú: the classic "connect two that are alike" game. Two equal tiles go when a line of at most three straight parts (two turns) joins them over free cells;
// the line may run around the outside of the board. Rules only, no screen: components/minigames/LinkGame.tsx draws it. docs/noi-thu.md explains it.
export interface Tile { id: number; sp: string; gold?: boolean; ice?: boolean }   // gold: its pair calls a helper; ice: cannot be picked until a tile next to it goes
export type Pt = [x: number, y: number];
export interface Tools { hint: number; mix: number; cut: number }
export interface State { lv: number; w: number; h: number; cells: (Tile | null)[]; n: number; tools: Tools }
export type Rng = () => number;

// the creatures on one sheet (scripts/gen-link-tiles.py), in the order of SPECIES
export const SHEET = { src: '/art/link/beasts.webp', cols: 9, rows: 8 };
const ORDER = new Map(C.SPECIES.map((s, i) => [s.id, i]));
export const sheetAt = (sp: string): Pt => { const i = ORDER.get(sp) ?? 0; return [i % SHEET.cols, Math.floor(i / SHEET.cols)]; };

// ---------- the twelve boards: a picture, a colour for the tiles, and the way the tiles move when a pair goes
export type Flow = 'still' | 'down' | 'left' | 'up' | 'right' | 'gatherV' | 'splitH' | 'gatherH' | 'splitV' | 'rows' | 'cols' | 'wheel';
export const FLOWS: Record<Flow, { name: string; icon: string; say: string }> = {
  still: { name: 'Tĩnh', icon: '·', say: 'Các ô đứng yên' },
  down: { name: 'Rơi', icon: '↓', say: 'Các ô rơi xuống' },
  left: { name: 'Tả', icon: '←', say: 'Các ô dồn sang trái' },
  up: { name: 'Thăng', icon: '↑', say: 'Các ô bay lên' },
  right: { name: 'Hữu', icon: '→', say: 'Các ô dồn sang phải' },
  gatherV: { name: 'Tụ', icon: '⇵', say: 'Trên dưới tụ vào giữa' },
  splitH: { name: 'Phân', icon: '↔', say: 'Hai bên tách ra hai phía' },
  gatherH: { name: 'Hợp', icon: '⇄', say: 'Hai bên khép vào giữa' },
  splitV: { name: 'Ly', icon: '↕', say: 'Trên dưới tách ra xa' },
  rows: { name: 'Lượn', icon: '⇆', say: 'Hàng chẵn hàng lẻ trôi ngược nhau' },
  cols: { name: 'Xoắn', icon: '⇅', say: 'Cột chẵn cột lẻ trôi ngược nhau' },
  wheel: { name: 'Luân', icon: '↻', say: 'Mỗi lần nối lại đổi một hướng' },
};
export type Air = 'leaf' | 'petal' | 'firefly' | 'ember' | 'dust' | 'rain' | 'star';
export interface Scene { name: string; pic: string; thumb: string; flow: Flow; w: number; h: number; air: Air; face: [light: string, deep: string]; edge: string; halo: string; dark?: boolean }
const zone = (id: string, name?: string) => ({ name: name || C.ZONE(id).name, pic: C.zoneArt(`${id}_v`), thumb: `/art/sm/zones/${id}_v.webp` });
const gx = (id: string) => ({ name: GALAXIES.find((g) => g.id === id)!.name, pic: gxPic(id, '1k'), thumb: gxPic(id, 't') });
export const SCENES: Scene[] = [
  { ...zone('thanhvan'), flow: 'still', w: 6, h: 8, air: 'leaf', face: ['#fffdf2', '#dfe8c8'], edge: '#5f8f5a', halo: '#a5e08a' },
  { ...zone('onboard_1', 'Vân Hải Khai Thiên'), flow: 'down', w: 7, h: 8, air: 'petal', face: ['#fffaf3', '#f2d6cc'], edge: '#b3707c', halo: '#ffb7c5' },
  { ...zone('hannguyet'), flow: 'left', w: 8, h: 8, air: 'firefly', face: ['#f4fbff', '#c3dbe8'], edge: '#3f7690', halo: '#8fe3f2' },
  { ...zone('xichviem'), flow: 'up', w: 8, h: 9, air: 'ember', face: ['#fff6e6', '#f3c9a0'], edge: '#a5461f', halo: '#ff9a55' },
  { ...gx('thanhde'), flow: 'right', w: 8, h: 9, air: 'firefly', face: ['#f6fff6', '#bfe6cd'], edge: '#2b7f5f', halo: '#7df0a0' },
  { ...zone('thankhu'), flow: 'gatherV', w: 8, h: 10, air: 'dust', face: ['#fffbe8', '#eed9a0'], edge: '#a27a24', halo: '#ffe08a' },
  { ...zone('loivan'), flow: 'splitH', w: 8, h: 10, air: 'rain', face: ['#fbf8ff', '#d3c6ee'], edge: '#6750a8', halo: '#c9b0ff' },
  { ...gx('huyenminh'), flow: 'gatherH', w: 8, h: 10, air: 'star', face: ['#f5f6ff', '#b9c1ea'], edge: '#4a55a8', halo: '#aebcff' },
  { ...gx('xichdiem'), flow: 'splitV', w: 8, h: 10, air: 'ember', face: ['#5a2b22', '#2a0f0d'], edge: '#e0602e', halo: '#ff8a5c', dark: true },
  { ...zone('tinhha', 'Tinh Hà Cổ Kiều'), flow: 'rows', w: 8, h: 11, air: 'star', face: ['#2c4170', '#111c3c'], edge: '#6fa0ea', halo: '#9cc8ff', dark: true },
  { ...gx('tutieu'), flow: 'cols', w: 8, h: 11, air: 'rain', face: ['#46307a', '#1c1040'], edge: '#a888ff', halo: '#c9b8ff', dark: true },
  { ...gx('hondon'), flow: 'wheel', w: 8, h: 12, air: 'dust', face: ['#3a3226', '#13100b'], edge: '#d8b45a', halo: '#f6e2a8', dark: true },
];
export const LOOP = SCENES.length;
export const LV_MAX = LOOP * 9;
export const sceneOf = (lv: number) => SCENES[(lv - 1) % LOOP];
export const roundOf = (lv: number) => Math.floor((lv - 1) / LOOP) + 1;   // the twelve boards come back, harder, as a new round
export const pairsOf = (lv: number) => (sceneOf(lv).w * sceneOf(lv).h) / 2;
export const secondsOf = (lv: number) => Math.round(pairsOf(lv) * Math.max(4, 7.6 - lv * 0.15));
// how many kinds of creature: few kinds at first (four of each), so a pair is easy to see; then more and more kinds
export const kindsOf = (lv: number) => Math.min(pairsOf(lv), 40, Math.round(pairsOf(lv) * Math.min(0.95, 0.5 + (lv - 1) * 0.022)));
export const iceOf = (lv: number) => (lv < 5 ? 0 : Math.min(16, 4 + Math.floor((lv - 5) * 0.7)));
export const goldOf = (lv: number) => (lv < 2 ? 0 : lv < 7 ? 1 : 2);   // pairs
export const starsOf = (lv: number, sec: number) => { const k = sec / secondsOf(lv); return k <= 0.6 ? 3 : k <= 0.85 ? 2 : 1; };

// creatures that are hard to tell apart at the size of a tile: never together in the first round
const TWINS = ['giao xa loiman', 'thietbao loibao hacbao', 'bang gaduong kimo', 'kimchu chuam', 'mocnguu hung', 'te voi', 'trucxa dangmang', 'thuyduong dedai', 'quy baha', 'ung doi', 'tichdich tenle', 'kimlong haima', 'su tyhuu bachtrach bachho', 'diep chuon', 'hoaque phuong', 'kinh sa kiemngu', 'loinguu thaothiet'].map((t) => t.split(' '));

const mix = <T,>(a: T[], rng: Rng) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// one of each element in turn, so a board always has every colour
function cast(lv: number, rng: Rng): string[] {
  const want = kindsOf(lv), easy = lv <= LOOP, out: string[] = [], spare: string[] = [];
  const by = new Map<string, string[]>();
  for (const s of mix([...C.SPECIES], rng)) by.set(s.el[0], [...(by.get(s.el[0]) || []), s.id]);
  const lanes = mix([...by.values()], rng);
  for (let k = 0; lanes.some((l) => k < l.length); k++) for (const l of lanes) {
    const id = l[k]; if (!id) continue;
    if (easy && TWINS.some((t) => t.includes(id) && t.some((o) => o !== id && out.includes(o)))) spare.push(id); else out.push(id);
  }
  return [...out, ...spare].slice(0, want);
}

export function deal(lv: number, rng: Rng = Math.random): State {
  const s = sceneOf(lv), pairs = pairsOf(lv), kinds = cast(lv, rng), g = goldOf(lv), bag: Omit<Tile, 'id'>[] = [];
  for (let i = 0; i < g; i++) bag.push({ sp: kinds[i], gold: true }, { sp: kinds[i], gold: true });   // a golden creature is there once
  const rest = kinds.slice(g);
  for (let i = 0; bag.length < pairs * 2; i++) { const sp = rest[i % rest.length]; bag.push({ sp }, { sp }); }
  const tiles: Tile[] = mix(bag, rng).map((t, id) => ({ id, ...t }));
  for (const t of mix(tiles.filter((x) => !x.gold), rng).slice(0, iceOf(lv))) t.ice = true;
  return rescue({ lv, w: s.w, h: s.h, cells: tiles, n: 0, tools: { hint: 3, mix: 2, cut: 1 } }, rng, true).state;
}

// ---------- the line between two cells. Free: empty, or outside the board
export function link(st: State, a: number, b: number): Pt[] | null {
  const { w, h, cells } = st, A = cells[a], B = cells[b];
  if (a === b || !A || !B || A.sp !== B.sp || A.ice || B.ice) return null;
  const ax = a % w, ay = Math.floor(a / w), bx = b % w, by = Math.floor(b / w);
  const free = (x: number, y: number) => { if (x < 0 || y < 0 || x >= w || y >= h) return true; const i = y * w + x; return i === a || i === b || !cells[i]; };
  const row = (y: number, x0: number, x1: number) => { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) if (!free(x, y)) return false; return true; };
  const col = (x: number, y0: number, y1: number) => { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) if (!free(x, y)) return false; return true; };
  let best: Pt[] | null = null, cost = Infinity;
  const take = (p: Pt[]) => {
    const q = p.filter((v, i) => !i || v[0] !== p[i - 1][0] || v[1] !== p[i - 1][1]);
    const c = q.reduce((s, v, i) => (i ? s + Math.abs(v[0] - q[i - 1][0]) + Math.abs(v[1] - q[i - 1][1]) : 0), 0) + q.length * 0.01;
    if (c < cost) { cost = c; best = q; }
  };
  for (let y = -1; y <= h; y++) if (col(ax, ay, y) && row(y, ax, bx) && col(bx, y, by)) take([[ax, ay], [ax, y], [bx, y], [bx, by]]);
  for (let x = -1; x <= w; x++) if (row(ay, ax, x) && col(x, ay, by) && row(by, x, bx)) take([[ax, ay], [x, ay], [x, by], [bx, by]]);
  return best;
}
export function findMove(st: State): [number, number] | null {
  const by = new Map<string, number[]>();
  st.cells.forEach((t, i) => { if (t && !t.ice) by.set(t.sp, [...(by.get(t.sp) || []), i]); });
  for (const at of by.values()) for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) if (link(st, at[i], at[j])) return [at[i], at[j]];
  return null;
}
export const left = (st: State) => st.cells.reduce((n, t) => n + (t ? 1 : 0), 0);

// ---------- what moves after a pair is gone: lines of cells, each from the end the tiles gather at
export function lanes(flow: Flow, w: number, h: number, n: number): number[][] {
  const R = (y: number, x0: number, x1: number) => { const o: number[] = []; for (let x = x0; x !== x1; x += Math.sign(x1 - x0)) o.push(y * w + x); return o; };
  const K = (x: number, y0: number, y1: number) => { const o: number[] = []; for (let y = y0; y !== y1; y += Math.sign(y1 - y0)) o.push(y * w + x); return o; };
  const ys = Array.from({ length: h }, (_, y) => y), xs = Array.from({ length: w }, (_, x) => x), mx = w >> 1, my = h >> 1;
  switch (flow) {
    case 'still': return [];
    case 'left': return ys.map((y) => R(y, 0, w));
    case 'right': return ys.map((y) => R(y, w - 1, -1));
    case 'up': return xs.map((x) => K(x, 0, h));
    case 'down': return xs.map((x) => K(x, h - 1, -1));
    case 'splitH': return ys.flatMap((y) => [R(y, 0, mx), R(y, w - 1, mx - 1)]);
    case 'gatherH': return ys.flatMap((y) => [R(y, mx - 1, -1), R(y, mx, w)]);
    case 'splitV': return xs.flatMap((x) => [K(x, 0, my), K(x, h - 1, my - 1)]);
    case 'gatherV': return xs.flatMap((x) => [K(x, my - 1, -1), K(x, my, h)]);
    case 'rows': return ys.map((y) => (y % 2 ? R(y, w - 1, -1) : R(y, 0, w)));
    case 'cols': return xs.map((x) => (x % 2 ? K(x, 0, h) : K(x, h - 1, -1)));
    case 'wheel': return lanes((['down', 'left', 'up', 'right'] as const)[n % 4], w, h, n);
  }
}

export interface Move { state: State; path: Pt[]; at: [number, number]; sp: string; gold: boolean; melted: number[] }
// Takes a pair away. cut: the flying sword, which needs no line between them (and breaks the ice on them).
export function play(st: State, a: number, b: number, cut = false): Move | null {
  const A = st.cells[a], B = st.cells[b], { w, h } = st;
  if (!A || !B || a === b || A.sp !== B.sp) return null;
  const path = link(st, a, b) || (cut ? [[a % w, Math.floor(a / w)], [b % w, Math.floor(b / w)]] as Pt[] : null);
  if (!path) return null;
  const cells = st.cells.slice(), melted: number[] = [];
  cells[a] = cells[b] = null;
  for (const i of [a, b]) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = (i % w) + dx, y = Math.floor(i / w) + dy, k = y * w + x, t = x < 0 || y < 0 || x >= w || y >= h ? null : cells[k];
    if (t?.ice) { cells[k] = { ...t, ice: false }; melted.push(t.id); }
  }
  for (const l of lanes(sceneOf(st.lv).flow, w, h, st.n)) {
    const kept = l.map((i) => cells[i]).filter(Boolean);
    l.forEach((i, k) => { cells[i] = kept[k] || null; });
  }
  return { state: { ...st, cells, n: st.n + 1 }, path, at: [a, b], sp: A.sp, gold: !!(A.gold && B.gold), melted };
}

// Puts the tiles in other places until a pair can be joined. force: also when one can be already (the shuffle the player asks for).
export function rescue(st: State, rng: Rng = Math.random, keep = false): { state: State; changed: boolean } {
  if (!left(st) || (keep && findMove(st))) return { state: st, changed: false };
  const at = st.cells.flatMap((t, i) => (t ? [i] : []));
  const put = (ts: Tile[]) => { const cells: (Tile | null)[] = st.cells.map(() => null); at.forEach((i, k) => { cells[i] = ts[k]; }); return { ...st, cells }; };
  let tiles = at.map((i) => st.cells[i]!);
  // ice that leaves no pair to pick: it melts
  const open = new Map<string, number>(); for (const t of tiles) if (!t.ice) open.set(t.sp, (open.get(t.sp) || 0) + 1);
  if (![...open.values()].some((n) => n > 1)) tiles = tiles.map((t) => (t.ice ? { ...t, ice: false } : t));
  for (let k = 0; k < 60; k++) { const s = put(mix(tiles.slice(), rng)); if (findMove(s)) return { state: s, changed: true }; }
  // never met in practice: lay one pair on two cells that can be joined (the first tiles of two columns always can)
  const pick = tiles.find((t) => !t.ice && tiles.some((o) => o !== t && !o.ice && o.sp === t.sp))!, mate = tiles.find((t) => t !== pick && !t.ice && t.sp === pick.sp)!;
  const rest = tiles.filter((t) => t !== pick && t !== mate);
  for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
    const ts = rest.slice(); ts.splice(i, 0, pick); ts.splice(j, 0, mate);
    const s = put(ts); if (link(s, at[i], at[j])) return { state: s, changed: true };
  }
  return { state: put(tiles), changed: true };
}

// ---------- what is kept in the browser
export interface Saved { st: State; sec: number; calm: boolean }
export function readSaved(o: unknown): Saved | null {
  const g = o as Saved | null, s = g?.st;
  if (!s || !Number.isInteger(s.lv) || s.lv < 1 || s.lv > LV_MAX || !Array.isArray(s.cells) || !(g!.sec >= 0)) return null;
  const sc = sceneOf(s.lv);
  if (s.w !== sc.w || s.h !== sc.h || s.cells.length !== s.w * s.h || s.cells.some((t) => t && !ORDER.has(t.sp)) || !left(s)) return null;
  const n = new Map<string, number>(); for (const t of s.cells) if (t) n.set(t.sp, (n.get(t.sp) || 0) + 1);
  if ([...n.values()].some((k) => k % 2)) return null;
  const T = (v: unknown, hi: number) => Math.max(0, Math.min(hi, Math.floor(Number(v)) || 0));
  return { st: { ...s, n: T(s.n, 999), tools: { hint: T(s.tools?.hint, 3), mix: T(s.tools?.mix, 2), cut: T(s.tools?.cut, 1) } }, sec: g!.sec, calm: !!g!.calm };
}
// Thú Phổ: how often a creature was paired gives its frame
export const RANKS = [3, 12, 40] as const;
export const rankOf = (n: number) => (n >= RANKS[2] ? 3 : n >= RANKS[1] ? 2 : n >= RANKS[0] ? 1 : 0);
