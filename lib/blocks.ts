// Xếp Linh Ngọc (/tro-choi/xep-ngoc): the rules of the block puzzle, with no screen in them. An 8x8 board, three pieces at a time, pieces are not turned;
// a full row or column breaks. The game is over when none of the pieces left fits anywhere.
export const N = 8;
export const COLORS = 7;
export const COMBO_GRACE = 3;   // a chain of breaks is kept through this many placements in a row; the third one without a break ends it
export const WIPE_BONUS = 300;  // the board left completely empty

export type Cell = readonly [x: number, y: number];
export interface Shape { cells: Cell[]; w: number; h: number; weight: number }
export interface Piece { s: number; c: number }                  // shape index, colour 1..COLORS
export interface State { board: number[]; tray: (Piece | null)[]; score: number; combo: number; idle: number; lines: number }

const shape = (weight: number, ...rows: string[]): Shape => {
  const cells: Cell[] = [];
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '#') cells.push([x, y]); }));
  return { cells, w: Math.max(...rows.map((r) => r.length)), h: rows.length, weight };
};
export const SHAPES: Shape[] = [
  shape(2, '#'),
  shape(3, '##'), shape(3, '#', '#'),
  shape(4, '###'), shape(4, '#', '#', '#'),
  shape(3, '####'), shape(3, '#', '#', '#', '#'),
  shape(2, '#####'), shape(2, '#', '#', '#', '#', '#'),
  shape(6, '##', '##'),
  shape(3, '###', '###'), shape(3, '##', '##', '##'),
  shape(2, '###', '###', '###'),
  // small corners
  shape(2, '##', '#.'), shape(2, '##', '.#'), shape(2, '#.', '##'), shape(2, '.#', '##'),
  // L and J, four turns each
  shape(1, '#.', '#.', '##'), shape(1, '###', '#..'), shape(1, '##', '.#', '.#'), shape(1, '..#', '###'),
  shape(1, '.#', '.#', '##'), shape(1, '#..', '###'), shape(1, '##', '#.', '#.'), shape(1, '###', '..#'),
  // T
  shape(1, '###', '.#.'), shape(1, '.#', '##', '.#'), shape(1, '.#.', '###'), shape(1, '#.', '##', '#.'),
  // S and Z
  shape(1, '.##', '##.'), shape(1, '#.', '##', '.#'), shape(1, '##.', '.##'), shape(1, '.#', '##', '#.'),
  // big corners
  shape(1, '###', '#..', '#..'), shape(1, '###', '..#', '..#'), shape(1, '#..', '#..', '###'), shape(1, '..#', '..#', '###'),
];
const TOTAL = SHAPES.reduce((a, s) => a + s.weight, 0);

export const emptyBoard = (): number[] => Array(N * N).fill(0);

export function canPlace(board: number[], s: number, x: number, y: number): boolean {
  const sh = SHAPES[s];
  if (x < 0 || y < 0 || x + sh.w > N || y + sh.h > N) return false;
  return sh.cells.every(([dx, dy]) => !board[(y + dy) * N + x + dx]);
}
export function fitsAnywhere(board: number[], s: number): boolean {
  for (let y = 0; y <= N - SHAPES[s].h; y++) for (let x = 0; x <= N - SHAPES[s].w; x++) if (canPlace(board, s, x, y)) return true;
  return false;
}

export interface Placed { board: number[]; rows: number[]; cols: number[]; cleared: number[] }
// the board after a piece is put at x,y: the full rows and columns are found first and then emptied together
export function put(board: number[], p: Piece, x: number, y: number): Placed {
  const next = board.slice();
  for (const [dx, dy] of SHAPES[p.s].cells) next[(y + dy) * N + x + dx] = p.c;
  const rows: number[] = [], cols: number[] = [];
  for (let i = 0; i < N; i++) {
    let r = true, c = true;
    for (let j = 0; j < N; j++) { if (!next[i * N + j]) r = false; if (!next[j * N + i]) c = false; }
    if (r) rows.push(i);
    if (c) cols.push(i);
  }
  const gone = new Set<number>();
  for (const r of rows) for (let j = 0; j < N; j++) gone.add(r * N + j);
  for (const c of cols) for (let j = 0; j < N; j++) gone.add(j * N + c);
  const cleared = [...gone];
  for (const i of cleared) next[i] = 0;
  return { board: next, rows, cols, cleared };
}

// can all of these pieces be put down, in some order? The search gives up (says no) after `budget` placements tried.
export function solvable(board: number[], shapes: number[], budget = 3000): boolean {
  let left = budget;
  const go = (b: number[], rest: number[]): boolean => {
    if (!rest.length) return true;
    for (let k = 0; k < rest.length; k++) {
      if (rest.indexOf(rest[k]) !== k) continue;
      const s = rest[k], others = rest.filter((_, i) => i !== k);
      for (let y = 0; y <= N - SHAPES[s].h; y++) for (let x = 0; x <= N - SHAPES[s].w; x++) {
        if (!canPlace(b, s, x, y)) continue;
        if (--left < 0) return false;
        if (go(put(b, { s, c: 1 }, x, y).board, others)) return true;
      }
    }
    return false;
  };
  return go(board, shapes);
}

const pickShape = (rnd: () => number): number => {
  let r = rnd() * TOTAL;
  for (let i = 0; i < SHAPES.length; i++) { r -= SHAPES[i].weight; if (r < 0) return i; }
  return 0;
};
// three new pieces. A set that can all be put down is looked for; when the board is so full that none turns up, the last set drawn is given as it is.
export function deal(board: number[], rnd: () => number = Math.random): Piece[] {
  let set: number[] = [];
  for (let t = 0; t < 24; t++) {
    set = [pickShape(rnd), pickShape(rnd), pickShape(rnd)];
    if (solvable(board, set)) break;
  }
  return set.map((s) => ({ s, c: 1 + Math.floor(rnd() * COLORS) }));
}

export const newGame = (rnd: () => number = Math.random): State => ({ board: emptyBoard(), tray: deal(emptyBoard(), rnd), score: 0, combo: 0, idle: 0, lines: 0 });
export const isOver = (st: State): boolean => !st.tray.some((p) => p && fitsAnywhere(st.board, p.s));

export interface Move { state: State; placed: Placed; gain: number; wiped: boolean }
// one placement, or null when the piece cannot go there
export function play(st: State, slot: number, x: number, y: number, rnd: () => number = Math.random): Move | null {
  const p = st.tray[slot];
  if (!p || !canPlace(st.board, p.s, x, y)) return null;
  const placed = put(st.board, p, x, y), n = placed.rows.length + placed.cols.length;
  let { combo, idle } = st, gain = SHAPES[p.s].cells.length;
  if (n) { combo++; idle = 0; gain += 5 * n * (n + 1) * combo; }
  else if (++idle >= COMBO_GRACE) { combo = 0; idle = 0; }
  const wiped = n > 0 && placed.board.every((v) => !v);
  if (wiped) gain += WIPE_BONUS;
  let tray: (Piece | null)[] = st.tray.map((q, i) => (i === slot ? null : q));
  if (tray.every((q) => !q)) tray = deal(placed.board, rnd);
  return { state: { board: placed.board, tray, score: st.score + gain, combo, idle, lines: st.lines + n }, placed, gain, wiped };
}

// a game read back from the browser: anything that does not look right is thrown away
export function restore(raw: unknown): State | null {
  const s = raw as State | null;
  const int = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
  if (!s || !Array.isArray(s.board) || s.board.length !== N * N || !s.board.every((v) => int(v, 0, COLORS))) return null;
  if (!Array.isArray(s.tray) || s.tray.length !== 3 || !s.tray.every((p) => p === null || (!!p && int(p.s, 0, SHAPES.length - 1) && int(p.c, 1, COLORS))) || s.tray.every((p) => !p)) return null;
  if (![s.score, s.combo, s.idle, s.lines].every((v) => int(v, 0, Number.MAX_SAFE_INTEGER))) return null;
  return s;
}
