// Xếp Linh Ngọc (/tro-choi/xep-ngoc): the rules of the block puzzle, with no screen in them. An 8x8 board, three pieces at a time; a full row or column breaks.
// Gems carry one of the five elements; a broken line that holds all five pays double (Ngũ Hành Tương Sinh). Breaking lines fills Linh Lực, which pays for the
// three treasures (turn a piece, new pieces, break a row). Every new realm of score calls a tribulation: stones struck onto the board, to be broken in lines.
// Phá Giới: when the score reaches `gateAt` the gate of the world opens, and from then on a board left completely empty breaks through to the next one; `gates` counts them. How each world looks is in lib/blockworlds.ts.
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
// the score that opens the gate after a break at `score`: that of a realm still to come, and never close by, so two worlds cannot be broken one after the other
export const GATE_GAP = 600, GATE_STEP = 4000;   // GATE_STEP: past the last realm
export const nextGate = (score: number): number => REALMS.find((r) => r.at > score + GATE_GAP)?.at ?? score + GATE_STEP;
export const gateOpen = (st: { score: number; gateAt: number }): boolean => st.score >= st.gateAt;
export const realmOf = (score: number): number => REALMS.reduce((r, x, i) => (score >= x.at ? i : r), 0);
export const stonesFor = (realm: number): number => Math.min(4, 2 + Math.floor((realm - 1) / 3));

export type Cell = readonly [x: number, y: number];
export interface Shape { cells: Cell[]; w: number; h: number; weight: number }
export interface Piece { s: number; c: number; r?: 1 }          // shape index, element 1..COLORS; r: a charm is on it, it may be turned freely
export interface State { board: number[]; tray: (Piece | null)[]; score: number; combo: number; idle: number; lines: number; energy: number; realm: number; kiep: boolean; gates: number; gateAt: number }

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

// Linh cơ: can the board be left completely empty with these pieces (or some of them), in some order? Fewest pieces first, and a budget as above.
// The last piece can only do it when the cells then on the board are exactly those of some full rows and columns, and when every cell is in a line
// that one piece can still fill: these two rule out most of the tries at once.
const FULL_SIZES = new Set<number>();
for (let r = 0; r <= N; r++) for (let c = 0; c <= N; c++) if (r + c) FULL_SIZES.add(N * r + N * c - r * c);
const LUCK_LINES = 5;        // the most lines a lucky set may break
export const WIPE_MAX = 22;   // a board with more cells than this is not looked at
export const filled = (board: number[]): number => board.reduce((n, v) => n + (v ? 1 : 0), 0);
const oneLeft = (b: number[]): boolean => {
  const row = Array(N).fill(N), col = Array(N).fill(N);   // gaps in each line
  for (let i = 0; i < b.length; i++) if (b[i]) { row[Math.floor(i / N)]--; col[i % N]--; }
  return b.every((v, i) => !v || row[Math.floor(i / N)] <= 5 || col[i % N] <= 5);   // 5: the longest piece
};
export function wipeable(board: number[], shapes: number[], budget = 4000): boolean {
  const on = filled(board);
  if (!on || on > WIPE_MAX) return false;
  let left = budget;
  const go = (b: number[], rest: number[], depth: number): boolean => {
    const n = filled(b);
    if (depth === 1 && !oneLeft(b)) return false;
    for (let k = 0; k < rest.length; k++) {
      if (rest.indexOf(rest[k]) !== k) continue;
      const s = rest[k], others = rest.filter((_, i) => i !== k);
      if (depth === 1 && !FULL_SIZES.has(n + SHAPES[s].cells.length)) continue;
      for (let y = 0; y <= N - SHAPES[s].h; y++) for (let x = 0; x <= N - SHAPES[s].w; x++) {
        if (!canPlace(b, s, x, y)) continue;
        if (--left < 0) return false;
        const after = put(b, { s, c: 1 }, x, y).board;
        if (depth === 1 ? after.every((v) => !v) : go(after, others, depth - 1)) return true;
      }
    }
    return false;
  };
  for (let depth = 1; depth <= shapes.length; depth++) if (go(board, shapes, depth)) return true;
  return false;
}

const pickShape = (rnd: () => number): number => {
  let r = rnd() * TOTAL;
  for (let i = 0; i < SHAPES.length; i++) { r -= SHAPES[i].weight; if (r < 0) return i; }
  return 0;
};
// Linh cơ, made on purpose: choose a few rows and columns that hold every cell of the board, and cut the gaps in them into at most three pieces. By luck alone such a set
// almost never comes (a careful player: one emptied board in about 1800 pieces; with this, one in about 100). Returns the shapes (three, the spare ones random), or null when no set turns up.
export function luckySet(board: number[], rnd: () => number = Math.random): number[] | null {
  const on = filled(board);
  if (!on || on > WIPE_MAX) return null;
  const covers: number[][] = [];   // lines: 0..7 rows, 8..15 columns
  const pick = (from: number, lines: number[]) => {
    const open = board.findIndex((v, i) => v && !lines.includes(Math.floor(i / N)) && !lines.includes(N + (i % N)));
    if (open < 0) { covers.push(lines); return; }
    if (from >= LUCK_LINES) return;
    pick(from + 1, [...lines, Math.floor(open / N)]);   // the first cell not held yet needs its row or its column
    pick(from + 1, [...lines, N + (open % N)]);
  };
  pick(0, []);
  let left = 5000, checks = 3;
  const cut = (gap: Set<number>, used: number[]): number[] | null => {
    if (!gap.size) return used;
    if (used.length === 3 || gap.size > (3 - used.length) * 9) return null;
    const first = Math.min(...gap), fx = first % N, fy = Math.floor(first / N), off = Math.floor(rnd() * SHAPES.length);
    for (let k = 0; k < SHAPES.length; k++) {
      const s = (k + off) % SHAPES.length, cells = SHAPES[s].cells, x = fx - cells[0][0], y = fy;   // the first gap is the first cell of its piece
      if (--left < 0) return null;
      if (x < 0 || x + SHAPES[s].w > N || !cells.every(([dx, dy]) => gap.has((y + dy) * N + x + dx))) continue;
      const rest = new Set(gap);
      for (const [dx, dy] of cells) rest.delete((y + dy) * N + x + dx);
      const got = cut(rest, [...used, s]);
      if (got) return got;
    }
    return null;
  };
  for (let n = covers.length; n > 0 && left > 0 && checks > 0; n--) {
    const [lines] = covers.splice(Math.floor(rnd() * n), 1), gap = new Set<number>();
    for (let i = 0; i < N * N; i++) if (!board[i] && (lines.includes(Math.floor(i / N)) || lines.includes(N + (i % N)))) gap.add(i);
    const set = cut(gap, []);
    if (!set) continue;
    while (set.length < 3) set.push(pickShape(rnd));
    if (!wipeable(board, set)) { checks--; continue; }   // a line that breaks early can spoil the plan, and the hint on the screen asks the same question
    for (let i = 2; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [set[i], set[j]] = [set[j], set[i]]; }
    return set;
  }
  return null;
}
// how many cells are left when these pieces go down one after the other, each where it leaves the board emptiest and tidiest (999: one of them does not fit)
function leaves(board: number[], shapes: number[]): number {
  let b = board;
  for (const s of shapes) {
    let best: number[] | null = null, low = Infinity;
    for (let y = 0; y <= N - SHAPES[s].h; y++) for (let x = 0; x <= N - SHAPES[s].w; x++) {
      if (!canPlace(b, s, x, y)) continue;
      const after = put(b, { s, c: 1 }, x, y).board;
      let v = filled(after) * 2;
      for (let i = 0; i < after.length; i++) { if (i % N < N - 1 && !after[i] !== !after[i + 1]) v++; if (i < N * (N - 1) && !after[i] !== !after[i + N]) v++; }
      if (v < low) { low = v; best = after; }
    }
    if (!best) return 999;
    b = best;
  }
  return filled(b);
}
// three new pieces. A set that can all be put down is looked for; when the board is so full that none turns up, the last set drawn is given as it is.
// While the gate is open (`open`), a set that can empty the board (linh cơ) is looked for on a nearly empty one; on a fuller one, the best of a few sets for clearing it.
const TIDY_TRIES = 12;
export function deal(board: number[], rnd: () => number = Math.random, open = false): Piece[] {
  let set: number[] = [];
  const lucky = open ? luckySet(board, rnd) : null;
  if (lucky) return lucky.map((s) => ({ s, c: 1 + Math.floor(rnd() * COLORS) }));
  if (open && filled(board)) {
    let low = 999;
    for (let t = 0; t < TIDY_TRIES; t++) {
      const one = [pickShape(rnd), pickShape(rnd), pickShape(rnd)], n = leaves(board, one);
      if (n < low) { low = n; set = one; }
    }
    if (low < 999) return set.map((s) => ({ s, c: 1 + Math.floor(rnd() * COLORS) }));
  }
  for (let t = 0; t < 24; t++) {
    set = [pickShape(rnd), pickShape(rnd), pickShape(rnd)];
    if (solvable(board, set)) break;
  }
  return set.map((s) => ({ s, c: 1 + Math.floor(rnd() * COLORS) }));
}

export const newGame = (rnd: () => number = Math.random): State => ({ board: emptyBoard(), tray: deal(emptyBoard(), rnd), score: 0, combo: 0, idle: 0, lines: 0, energy: 0, realm: 0, kiep: false, gates: 0, gateAt: REALMS[1].at });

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

export interface Move { state: State; placed: Placed; casts: Cast[]; gain: number; wiped: boolean; broke: boolean; trib: Trib }   // broke: the emptied board broke through to the next world
// what an emptied board does to the count of worlds
const breakGate = (st: State, score: number, wiped: boolean) => (wiped && score >= st.gateAt ? { gates: st.gates + 1, gateAt: nextGate(score) } : { gates: st.gates, gateAt: st.gateAt });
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
  if (tray.every((q) => !q)) tray = deal(placed.board, rnd, st.score + gain >= st.gateAt);
  const energy = Math.min(ENERGY_MAX, st.energy + n + sinh);
  const g = breakGate(st, st.score + gain, wiped);
  const done = settle({ ...st, board: placed.board, tray, score: st.score + gain, combo, idle, lines: st.lines + n, energy, ...g }, rnd);
  return { state: done.state, placed, casts, gain, wiped, broke: g.gates > st.gates, trib: done.trib };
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
  return { ...st, energy: st.energy - COST.redeal, tray: deal(st.board, rnd, gateOpen(st)) };
}
// Phi Kiếm: one row is cut away, full or not
export function sword(st: State, row: number, rnd: () => number = Math.random): { state: State; cleared: number[]; cast: Cast; gain: number; wiped: boolean; broke: boolean; trib: Trib } | null {
  if (st.energy < COST.sword || row < 0 || row >= N) return null;
  const cleared = Array.from({ length: N }, (_, j) => row * N + j).filter((i) => st.board[i]);
  if (!cleared.length) return null;
  const board = st.board.slice();
  for (const i of cleared) board[i] = 0;
  const wiped = board.every((v) => !v), gain = cleared.length * 2 + (wiped ? WIPE_BONUS : 0);
  const g = breakGate(st, st.score + gain, wiped);
  const done = settle({ ...st, board, energy: st.energy - COST.sword, score: st.score + gain, ...g }, rnd);
  return { state: done.state, cleared, cast: { row: true, i: row, el: 1, sinh: false }, gain, wiped, broke: g.gates > st.gates, trib: done.trib };
}

// a game read back from the browser: anything that does not look right is thrown away
export function restore(raw: unknown): State | null {
  const s = raw as State | null;
  const int = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
  if (!s || !Array.isArray(s.board) || s.board.length !== N * N || !s.board.every((v) => int(v, 0, STONE))) return null;
  if (!Array.isArray(s.tray) || s.tray.length !== 3 || !s.tray.every((p) => p === null || (!!p && int(p.s, 0, SHAPES.length - 1) && int(p.c, 1, COLORS))) || s.tray.every((p) => !p)) return null;
  if (![s.score, s.combo, s.idle, s.lines].every((v) => int(v, 0, Number.MAX_SAFE_INTEGER))) return null;
  if (!int(s.energy, 0, ENERGY_MAX) || !int(s.realm, 0, REALMS.length - 1) || typeof s.kiep !== 'boolean') return null;
  // games kept before the worlds (or their gates) came have no count and no gate
  const gates = int(s.gates, 0, Number.MAX_SAFE_INTEGER) ? s.gates : 0;
  return { ...s, gates, gateAt: int(s.gateAt, 0, Number.MAX_SAFE_INTEGER) ? s.gateAt : gates ? nextGate(s.score) : REALMS[1].at };
}
