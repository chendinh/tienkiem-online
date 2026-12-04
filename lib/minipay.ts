// Linh Thạch paid by the mini games (/tro-choi). The games run in the browser, so the server cannot see them being played: what it trusts is bounded.
// Each claim is clamped, claims of one game cannot come closer together than a real game takes, and all three games share one daily ceiling.
export const DAY_CAP = 50000;
export type MiniGame = 'blocks' | 'fish' | 'memory';
export const GAP_SEC: Record<MiniGame, number> = { blocks: 10, fish: 5, memory: 8 };

// Xếp Linh Ngọc: the score of a finished (or abandoned) game
export const BLOCK_POINTS = 2;        // points for one Linh Thạch
export const BLOCK_MAX = 3000;        // most one game pays
export const blocksPay = (score: number): number => Math.min(BLOCK_MAX, Math.floor(score / BLOCK_POINTS));

// Câu Cá: the kind of fish sets the base (bigger kinds are harder to land), the length against the usual one of its kind scales it, Dị Biến triples it
export const FISH_MIN = 15, FISH_MAX = 60, FISH_MUT = 3;
export function fishPay(cm: number, usual: number, lo: number, hi: number, mut: boolean): number {
  const d = Math.max(0, Math.min(1, Math.log(usual / lo) / Math.log(hi / lo)));
  const size = Math.max(0.7, Math.min(1.3, cm / usual));
  return Math.round((FISH_MIN + (FISH_MAX - FISH_MIN) * d) * size * size * (mut ? FISH_MUT : 1));
}

// Lật Thẻ: each level has a base, paid at its par time; faster pays up to double, slower down to half
export const MEMORY: Record<string, { base: number; par: number; min: number }> = {
  de: { base: 40, par: 25, min: 6 }, vua: { base: 70, par: 40, min: 8 }, kho: { base: 120, par: 55, min: 10 },
};
export function memoryPay(level: string, sec: number): number {
  const m = MEMORY[level];
  if (!m || sec < m.min) return 0;
  return Math.round(m.base * Math.max(0.5, Math.min(2, 1 - (sec - m.par) / m.par)));
}
