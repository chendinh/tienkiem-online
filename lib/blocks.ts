// Xếp Linh Ngọc (/tro-choi/xep-ngoc): the rules of the block puzzle, with no screen in them. An 8x8 board, three pieces at a time; a full row or column breaks.
// Gems carry one of the five elements; a broken line that holds all five pays double (Ngũ Hành Tương Sinh). Breaking lines fills Linh Lực, which pays for the
// three treasures (turn a piece, new pieces, break a row). Every new realm of score calls a tribulation: stones struck onto the board, to be broken in lines.
// The game is over when none of the pieces left fits anywhere and no treasure can help.
export const N = 8;
export const COLORS = 5;         // 1..5: the elements
export const ELS = ['', 'Kim', 'Mộc', 'Thủy', 'Hỏa', 'Thổ'] as const;
export const STONE = 6;          // Kiếp Thạch, left by a tribulation; breaks with the line it is in
export const COMBO_GRACE = 3;   // a chain of breaks is kept through this many placements in a row; the third one without a break ends it
export const WIPE_BONUS = 300;  // the board left completely empty

export const ENERGY_MAX = 10;
// every treasure costs a full bar of Linh Lực, so each one is a real choice and cannot be used turn after turn
export const COST = { turn: ENERGY_MAX, redeal: ENERGY_MAX, sword: ENERGY_MAX } as const;
// Two ways to play. 'free': no clock, the game in progress is kept in the browser. 'time': every turn (one piece put down) has a clock and the game is lost when it runs out;
// the higher the realm, the shorter the turn, but never shorter than TURN_MIN so there is always time to look and think as fast as one can.
export type Mode = 'free' | 'time';
export const TURN_BASE = 20, TURN_STEP = 2, TURN_MIN = 7;   // seconds
export const turnSeconds = (realm: number): number => Math.max(TURN_MIN, TURN_BASE - TURN_STEP * realm);
export const REALMS: { name: string; at: number }[] = [
  { name: 'Luyện Khí', at: 0 }, { name: 'Trúc Cơ', at: 300 }, { name: 'Kim Đan', at: 800 }, { name: 'Nguyên Anh', at: 1600 }, { name: 'Hóa Thần', at: 2800 },
  { name: 'Luyện Hư', at: 4500 }, { name: 'Hợp Thể', at: 7000 }, { name: 'Đại Thừa', at: 10000 }, { name: 'Độ Kiếp', at: 14000 },
];
export const KIEP_BONUS = 100;   // times the realm, for breaking the last stone
export const KIEP_ENERGY = 3;
export const realmOf = (score: number): number => REALMS.reduce((r, x, i) => (score >= x.at ? i : r), 0);
export const stonesFor = (realm: number): number => Math.min(4, 2 + Math.floor((realm - 1) / 3));

export type Cell = readonly [x: number, y: number];
export interface Shape { cells: Cell[]; w: number; h: number; weight: number }
export interface Piece { s: number; c: number; r?: 1 }          // shape index, element 1..COLORS; r: a charm is on it, it may be turned freely
export interface State { board: number[]; tray: (Piece | null)[]; score: number; combo: number; idle: number; lines: number; energy: number; realm: number; kiep: boolean }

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

export const newGame = (rnd: () => number = Math.random): State => ({ board: emptyBoard(), tray: deal(emptyBoard(), rnd), score: 0, combo: 0, idle: 0, lines: 0, energy: 0, realm: 0, kiep: false });

// the shape after a quarter turn to the right (the list of shapes holds every turn of each of them)
const sig = (cells: Cell[]) => cells.map(([x, y]) => `${x}.${y}`).sort().join(' ');
const SIGS = SHAPES.map((s) => sig(s.cells));
export const TURNED: number[] = SHAPES.map((s) => SIGS.indexOf(sig(s.cells.map(([x, y]) => [s.h - 1 - y, x] as const))));
const fitsTurned = (board: number[], s: number): boolean => { for (let t = TURNED[s]; t !== s; t = TURNED[t]) if (fitsAnywhere(board, t)) return true; return false; };

export const canPlaceAny = (st: State): boolean => st.tray.some((p) => p && fitsAnywhere(st.board, p.s));
export const isOver = (st: State): boolean => !canPlaceAny(st)
  && st.energy < COST.redeal                                                                    // new pieces, or the sword
  && !st.tray.some((p) => p && (p.r || st.energy >= COST.turn) && fitsTurned(st.board, p.s));   // a turn that would fit

// one broken line, for the screen: where it is, the element that casts the technique (the most common in it) and whether all five were there
export interface Cast { row: boolean; i: number; el: number; sinh: boolean }
export function castOf(full: number[], row: boolean, i: number): Cast {
  const count = Array(COLORS + 1).fill(0);
  for (let j = 0; j < N; j++) { const v = full[row ? i * N + j : j * N + i]; if (v >= 1 && v <= COLORS) count[v]++; }
  let el = 1;
  for (let c = 2; c <= COLORS; c++) if (count[c] > count[el]) el = c;
  return { row, i, el, sinh: count.slice(1).every((n) => n > 0) };
}

export interface Trib { passed: number; realmUp: number | null; strikes: number[] }
// empty cells for the lightning: never one that would fill a line, and if possible not so that no piece can be put down any more
function strike(board: number[], tray: (Piece | null)[], count: number, rnd: () => number): number[] {
  let found: number[] = [];
  for (let t = 0; t < 12; t++) {
    const b = board.slice(), hit: number[] = [];
    while (hit.length < count) {
      const free: number[] = [];
      for (let i = 0; i < b.length; i++) {
        if (b[i]) continue;
        const x = i % N, y = Math.floor(i / N);
        let row = 0, col = 0;
        for (let j = 0; j < N; j++) { if (b[y * N + j]) row++; if (b[j * N + x]) col++; }
        if (row < N - 1 && col < N - 1) free.push(i);
      }
      if (!free.length) break;
      const i = free[Math.floor(rnd() * free.length)];
      b[i] = STONE; hit.push(i);
    }
    found = hit;
    if (tray.some((p) => p && fitsAnywhere(b, p.s))) break;
  }
  return found;
}
// after anything that scores or clears: is the tribulation passed, and has a new realm been reached (which strikes new stones)
function settle(st: State, rnd: () => number): { state: State; trib: Trib } {
  let { score, energy, kiep, realm, board } = st, passed = 0, realmUp: number | null = null, strikes: number[] = [];
  if (kiep && !board.includes(STONE)) { kiep = false; passed = KIEP_BONUS * realm; score += passed; energy = Math.min(ENERGY_MAX, energy + KIEP_ENERGY); }
  const now = realmOf(score);
  if (now > realm) {
    realm = realmUp = now;
    strikes = strike(board, st.tray, stonesFor(now), rnd);
    if (strikes.length) { board = board.slice(); for (const i of strikes) board[i] = STONE; kiep = true; }
  }
  return { state: { ...st, board, score, energy, kiep, realm }, trib: { passed, realmUp, strikes } };
}

export interface Move { state: State; placed: Placed; casts: Cast[]; gain: number; wiped: boolean; trib: Trib }
// one placement, or null when the piece cannot go there
export function play(st: State, slot: number, x: number, y: number, rnd: () => number = Math.random): Move | null {
  const p = st.tray[slot];
  if (!p || !canPlace(st.board, p.s, x, y)) return null;
  const full = st.board.slice();
  for (const [dx, dy] of SHAPES[p.s].cells) full[(y + dy) * N + x + dx] = p.c;
  const placed = put(st.board, p, x, y), n = placed.rows.length + placed.cols.length;
  const casts = [...placed.rows.map((i) => castOf(full, true, i)), ...placed.cols.map((i) => castOf(full, false, i))];
  const sinh = casts.filter((c) => c.sinh).length;
  let { combo, idle } = st, gain = SHAPES[p.s].cells.length;
  if (n) { combo++; idle = 0; gain += 5 * n * (n + 1) * combo * (sinh ? 2 : 1); }
  else if (++idle >= COMBO_GRACE) { combo = 0; idle = 0; }
  const wiped = n > 0 && placed.board.every((v) => !v);
  if (wiped) gain += WIPE_BONUS;
  let tray: (Piece | null)[] = st.tray.map((q, i) => (i === slot ? null : q));
  if (tray.every((q) => !q)) tray = deal(placed.board, rnd);
  const energy = Math.min(ENERGY_MAX, st.energy + n + sinh);
  const done = settle({ ...st, board: placed.board, tray, score: st.score + gain, combo, idle, lines: st.lines + n, energy }, rnd);
  return { state: done.state, placed, casts, gain, wiped, trib: done.trib };
}

// Định Thân Phù: put on a piece (it turns at once); after that the same piece is turned for free
export function turn(st: State, slot: number): State | null {
  const p = st.tray[slot];
  if (!p || TURNED[p.s] === p.s || (!p.r && st.energy < COST.turn)) return null;
  return { ...st, energy: p.r ? st.energy : st.energy - COST.turn, tray: st.tray.map((q, i) => (i === slot ? { s: TURNED[p.s], c: p.c, r: 1 as const } : q)) };
}
// Càn Khôn Đỉnh: the pieces left are traded for three new ones
export function redeal(st: State, rnd: () => number = Math.random): State | null {
  if (st.energy < COST.redeal) return null;
  return { ...st, energy: st.energy - COST.redeal, tray: deal(st.board, rnd) };
}
// Phi Kiếm: one row is cut away, full or not
export function sword(st: State, row: number, rnd: () => number = Math.random): { state: State; cleared: number[]; cast: Cast; gain: number; trib: Trib } | null {
  if (st.energy < COST.sword || row < 0 || row >= N) return null;
  const cleared = Array.from({ length: N }, (_, j) => row * N + j).filter((i) => st.board[i]);
  if (!cleared.length) return null;
  const board = st.board.slice();
  for (const i of cleared) board[i] = 0;
  const gain = cleared.length * 2;
  const done = settle({ ...st, board, energy: st.energy - COST.sword, score: st.score + gain }, rnd);
  return { state: done.state, cleared, cast: { row: true, i: row, el: 1, sinh: false }, gain, trib: done.trib };
}

// a game read back from the browser: anything that does not look right is thrown away
export function restore(raw: unknown): State | null {
  const s = raw as State | null;
  const int = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
  if (!s || !Array.isArray(s.board) || s.board.length !== N * N || !s.board.every((v) => int(v, 0, STONE))) return null;
  if (!Array.isArray(s.tray) || s.tray.length !== 3 || !s.tray.every((p) => p === null || (!!p && int(p.s, 0, SHAPES.length - 1) && int(p.c, 1, COLORS))) || s.tray.every((p) => !p)) return null;
  if (![s.score, s.combo, s.idle, s.lines].every((v) => int(v, 0, Number.MAX_SAFE_INTEGER))) return null;
  if (!int(s.energy, 0, ENERGY_MAX) || !int(s.realm, 0, REALMS.length - 1) || typeof s.kiep !== 'boolean') return null;
  return s;
}
