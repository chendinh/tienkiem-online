import { LV_MAX, pairsOf, secondsOf } from './link';

// Linh Thạch paid by the mini games (/tro-choi). The games run in the browser, so the server cannot see them being played: what it trusts is bounded.
// Each claim is clamped, claims of one game cannot come closer together than a real game takes, and all the games share one daily ceiling.
export const DAY_CAP = 50000;
export type MiniGame = 'blocks' | 'fish' | 'memory' | 'slide' | 'link';
export const GAP_SEC: Record<MiniGame, number> = { blocks: 10, fish: 5, memory: 8, slide: 8, link: 15 };

// Xếp Linh Ngọc: the score of a finished (or abandoned) game
export const BLOCK_POINTS = 2;        // points for one Linh Thạch
export const blocksPay = (score: number): number => Math.floor(score / BLOCK_POINTS)   // no ceiling of its own: only the daily one;

// Câu Cá: the kind of fish sets the base (bigger kinds are harder to land), the length against the usual one of its kind scales it, Dị Biến triples it
export const FISH_MIN = 15, FISH_MAX = 60, FISH_MUT = 3;
export function fishPay(cm: number, usual: number, lo: number, hi: number, mut: boolean): number {
  const d = Math.max(0, Math.min(1, Math.log(usual / lo) / Math.log(hi / lo)));
  const size = Math.max(0.7, Math.min(1.3, cm / usual));
  return Math.round((FISH_MIN + (FISH_MAX - FISH_MIN) * d) * size * size * (mut ? FISH_MUT : 1));
}

// Lật Thẻ: each level has a base, paid at its par time; faster pays up to double, slower down to half
type Timed = Record<string, { base: number; par: number; min: number }>;
export const MEMORY: Timed = {
  de: { base: 40, par: 25, min: 6 }, vua: { base: 70, par: 40, min: 8 }, kho: { base: 120, par: 55, min: 10 },
};
// Ghép Tranh: paid the same way
export const SLIDE: Timed = {
  de: { base: 80, par: 60, min: 6 }, vua: { base: 260, par: 180, min: 20 }, kho: { base: 600, par: 420, min: 45 },
};
function timedPay(table: Timed, level: string, sec: number): number {
  const m = Object.hasOwn(table, level) ? table[level] : undefined;
  if (!m || sec < m.min) return 0;
  return Math.round(m.base * Math.max(0.5, Math.min(2, 1 - (sec - m.par) / m.par)));
}
export const memoryPay = (level: string, sec: number) => timedPay(MEMORY, level, sec);
export const slidePay = (level: string, sec: number) => timedPay(SLIDE, level, sec);

// Nối Linh Thú: later boards have more tiles and pay more; paid at 60% of the clock of the board (three stars)
export const MINI_LINK_MIN = 0.7;   // seconds a pair: nobody plays a whole board faster
export const linkBase = (lv: number) => 100 + 30 * Math.min(lv, 24);
export function linkPay(lv: number, sec: number): number {
  if (!Number.isInteger(lv) || lv < 1 || lv > LV_MAX) return 0;
  return timedPay({ x: { base: linkBase(lv), par: Math.round(secondsOf(lv) * 0.6), min: Math.floor(pairsOf(lv) * MINI_LINK_MIN) } }, 'x', sec);
}
