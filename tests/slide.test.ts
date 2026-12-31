import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../lib/slide';
import * as MP from '../lib/minipay';
import * as G from '../lib/game';

// Shortest solution of a 3x3 by breadth-first search: proves the parity rule, not only that it agrees with itself.
function reach3(): Set<string> {
  const seen = new Set<string>([S.solvedCells(3).join()]); let edge = [S.solvedCells(3)];
  while (edge.length) {
    const next: number[][] = [];
    for (const b of edge) for (let c = 0; c < 9; c++) { const o = S.push(b, 3, c); if (o && !seen.has(o.join())) { seen.add(o.join()); next.push(o); } }
    edge = next;
  }
  return seen;
}
test('slide: every mixed 3x3 can really be solved, and the parity rule is exact', () => {
  const all = reach3();
  assert.equal(all.size, 181440);   // 9! / 2
  for (let i = 0; i < 500; i++) assert.ok(all.has(S.mix(3).join()));
  const bad = S.solvedCells(3); [bad[0], bad[1]] = [bad[1], bad[0]];
  assert.ok(!S.solvable(bad, 3) && !all.has(bad.join()));
});
test('slide: moves keep any size solvable, wherever the hole goes', () => {
  for (const { n } of S.SLIDE_LEVELS) {
    let b = S.mix(n);
    assert.ok(S.validCells(b, n) && b[n * n - 1] === n * n - 1);
    for (let i = 0; i < 300; i++) { b = S.push(b, n, Math.floor(Math.random() * n * n)) || b; assert.ok(S.solvable(b, n)); }
  }
});
test('slide: a whole line is pushed at once; a piece out of line does not move', () => {
  assert.deepEqual(S.push(S.solvedCells(3), 3, 6), [0, 1, 2, 3, 4, 5, 8, 6, 7]);
  assert.deepEqual(S.push(S.solvedCells(3), 3, 2), [0, 1, 8, 3, 4, 2, 6, 7, 5]);
  assert.equal(S.push(S.solvedCells(3), 3, 4), null);
  assert.equal(S.push(S.solvedCells(3), 3, 8), null);
});
test('slide: a damaged saved board is refused', () => {
  for (const v of [null, 'x', [], [0, 0, 1, 2, 3, 4, 5, 6, 7], S.solvedCells(3), [1, 0, 2, 3, 4, 5, 6, 7, 8]]) assert.equal(S.validCells(v, 3), false);
});
test('slide: Linh Thạch by level and time, under the shared ceiling', () => {
  for (const { id } of S.SLIDE_LEVELS) { const m = MP.SLIDE[id]; assert.equal(MP.slidePay(id, m.par), m.base); assert.equal(MP.slidePay(id, m.min - 1), 0); assert.equal(MP.slidePay(id, m.par * 9), m.base / 2); }
  assert.equal(MP.slidePay('khac', 100), 0);
  const T = 1_800_000_000_000, st = G.newGame(7, undefined, T), s0 = st.stones;
  assert.equal(G.miniPay(st, { game: 'slide', level: 'vua', sec: MP.SLIDE.vua.par }, T).data.got, MP.SLIDE.vua.base);
  assert.equal(G.miniPay(st, { game: 'slide', level: 'vua', sec: 180 }, T + 1000).data.got, 0);
  assert.equal(st.stones - s0, MP.SLIDE.vua.base);
  assert.equal(G.miniPay(st, { game: 'slide', level: 'vua', sec: -1 }, T).ok, false);
});
