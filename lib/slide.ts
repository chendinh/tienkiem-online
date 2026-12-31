// Ghép Tranh Linh Thú (/tro-choi/ghep-tranh): the rules of the sliding puzzle, with no screen in them.
// cells[c] = the piece that lies on cell c; the last piece (n*n - 1) is the hole, and a solved picture is 0, 1, 2 ... in order.
export type SlideLevel = { id: 'de' | 'vua' | 'kho'; name: string; n: number };
export const SLIDE_LEVELS: SlideLevel[] = [{ id: 'de', name: 'Dễ', n: 3 }, { id: 'vua', name: 'Vừa', n: 4 }, { id: 'kho', name: 'Khó', n: 5 }];

export const solvedCells = (n: number): number[] => Array.from({ length: n * n }, (_, i) => i);
export const isSolved = (cells: number[]): boolean => cells.every((p, c) => p === c);

// Half of all orders can never be put right. A move of the hole by one row changes the parity of the inversions only when n is even.
export function solvable(cells: number[], n: number): boolean {
  const hole = n * n - 1, a = cells.filter((p) => p !== hole);
  let inv = 0;
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) inv++;
  return n % 2 ? inv % 2 === 0 : (inv + Math.floor(cells.indexOf(hole) / n)) % 2 === 1;
}

// A mixed picture that can always be solved. The hole starts in its own corner, and only a few pieces may already lie in place.
export function mix(n: number, rnd: () => number = Math.random): number[] {
  for (;;) {
    const a = solvedCells(n).slice(0, -1);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    a.push(n * n - 1);
    if (!solvable(a, n)) [a[0], a[1]] = [a[1], a[0]];
    if (a.filter((p, c) => p === c).length <= n) return a;   // the hole is one of them
  }
}

// The cells that move when `cell` is pushed toward the hole (the pushed one last), and the way they go. null: not in line with the hole.
export function lineTo(cells: number[], n: number, cell: number): { line: number[]; dx: number; dy: number } | null {
  const h = cells.indexOf(n * n - 1);
  if (cell === h || cell < 0 || cell >= n * n) return null;
  const hx = h % n, hy = Math.floor(h / n), x = cell % n, y = Math.floor(cell / n);
  if (hx !== x && hy !== y) return null;
  const dx = Math.sign(hx - x), dy = Math.sign(hy - y), line: number[] = [];
  for (let c = h; c !== cell;) { c -= dx + dy * n; line.push(c); }
  return { line, dx, dy };
}
export function push(cells: number[], n: number, cell: number): number[] | null {
  const m = lineTo(cells, n, cell);
  if (!m) return null;
  const out = [...cells], step = m.dx + m.dy * n;
  for (const c of m.line) out[c + step] = cells[c];
  out[cell] = n * n - 1;
  return out;
}

// A game kept in the browser may be damaged or old: only a real, unfinished, solvable board is taken back.
export function validCells(v: unknown, n: number): v is number[] {
  return Array.isArray(v) && v.length === n * n && new Set(v).size === n * n && v.every((p) => Number.isInteger(p) && p >= 0 && p < n * n) && solvable(v, n) && !isSolved(v);
}
