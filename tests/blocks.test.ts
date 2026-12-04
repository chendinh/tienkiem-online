import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../lib/blocks';
import { newStreams, next } from '../lib/rng';
const mulberry = (seed: number) => { const s = newStreams(seed); return () => next(s, 'gen'); };

const dot = 0, square3 = B.SHAPES.findIndex((s) => s.w === 3 && s.h === 3 && s.cells.length === 9);
const state = (board: number[], tray: (B.Piece | null)[]): B.State => ({ board, tray, score: 0, combo: 0, idle: 0, lines: 0 });

test('blocks: a piece cannot leave the board or cover another', () => {
  const b = B.emptyBoard();
  assert.ok(B.canPlace(b, square3, 5, 5));
  assert.ok(!B.canPlace(b, square3, 6, 5));
  assert.ok(!B.canPlace(b, dot, -1, 0));
  b[0] = 1;
  assert.ok(!B.canPlace(b, dot, 0, 0));
});

test('blocks: a full row and column break together, and scoring grows with the chain', () => {
  const b = B.emptyBoard();
  for (let i = 1; i < B.N; i++) { b[i] = 2; b[i * B.N] = 3; }
  b[63] = 4;
  const m = B.play(state(b, [{ s: dot, c: 1 }, { s: dot, c: 1 }, null]), 0, 0, 0)!;
  assert.deepEqual([m.placed.rows, m.placed.cols, m.placed.cleared.length], [[0], [0], 15]);
  assert.equal(m.gain, 1 + 30);
  assert.equal(m.state.combo, 1);
  assert.equal(m.state.board.filter(Boolean).length, 1);
  assert.equal(m.state.tray[0], null);
});

test('blocks: the chain survives two placements without a break and ends on the third', () => {
  let st: B.State = { ...state(B.emptyBoard(), [{ s: dot, c: 1 }, { s: dot, c: 1 }, { s: dot, c: 1 }]), combo: 4 };
  st = B.play(st, 0, 0, 0)!.state; st = B.play(st, 1, 2, 2)!.state;
  assert.equal(st.combo, 4);
  st = B.play(st, 2, 4, 4)!.state;
  assert.equal(st.combo, 0);
  assert.ok(st.tray.every(Boolean), 'three new pieces once the tray is empty');
});

test('blocks: over when nothing fits', () => {
  const full = B.emptyBoard().map((_, i) => ((i % B.N + Math.floor(i / B.N)) % 2 ? 1 : 0));
  assert.ok(B.isOver(state(full, [{ s: square3, c: 1 }, null, null])));
  assert.ok(!B.isOver(state(full, [{ s: dot, c: 1 }, null, null])));
});

test('blocks: whole games stay consistent, and dealt sets can be put down', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const rnd = mulberry(seed);
    let st = B.newGame(rnd);
    assert.ok(B.solvable(st.board, st.tray.map((p) => p!.s)));
    for (let turn = 0; turn < 300 && !B.isOver(st); turn++) {
      const moves: [number, number, number][] = [];
      st.tray.forEach((p, i) => { if (p) for (let y = 0; y < B.N; y++) for (let x = 0; x < B.N; x++) if (B.canPlace(st.board, p.s, x, y)) moves.push([i, x, y]); });
      const m = B.play(st, ...moves[Math.floor(rnd() * moves.length)], rnd)!;
      assert.ok(m.state.score > st.score);
      st = m.state;
      assert.ok(B.restore(JSON.parse(JSON.stringify(st))));
    }
  }
});

test('blocks: a broken save is thrown away', () => {
  assert.equal(B.restore(null), null);
  assert.equal(B.restore({ ...B.newGame(), board: [1, 2] }), null);
  assert.equal(B.restore({ ...B.newGame(), tray: [{ s: 999, c: 1 }, null, null] }), null);
});
