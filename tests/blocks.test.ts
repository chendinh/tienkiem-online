import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../lib/blocks';
import { newStreams, next } from '../lib/rng';
const mulberry = (seed: number) => { const s = newStreams(seed); return () => next(s, 'gen'); };

const dot = 0, square3 = B.SHAPES.findIndex((s) => s.w === 3 && s.h === 3 && s.cells.length === 9);
const state = (board: number[], tray: (B.Piece | null)[]): B.State => ({ board, tray, score: 0, combo: 0, idle: 0, lines: 0, energy: 0, realm: 0, kiep: false, gates: 0, gateAt: 300 });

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
      if (!moves.length) {   // stuck: only a treasure can go on
        const next = B.redeal(st, rnd) || [0, 1, 2].map((i) => B.turn(st, i)).find(Boolean);
        if (!next) break;
        st = next; continue;
      }
      const m = B.play(st, ...moves[Math.floor(rnd() * moves.length)], rnd)!;
      assert.ok(m.state.score > st.score);
      assert.equal(m.state.board.includes(B.STONE) && !m.state.kiep, false);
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

test('blocks: every shape has its quarter turn, and four turns bring it back', () => {
  B.SHAPES.forEach((_, i) => { assert.ok(B.TURNED[i] >= 0); assert.equal(B.TURNED[B.TURNED[B.TURNED[B.TURNED[i]]]], i); });
});

test('blocks: a line with all five elements pays double and gives more Linh Luc', () => {
  const b = B.emptyBoard();
  [1, 2, 3, 4, 5, 1, 1].forEach((c, i) => { b[i] = c; });
  b[63] = 2;
  const m = B.play(state(b, [{ s: dot, c: 1 }, { s: dot, c: 1 }, null]), 0, 7, 0)!;
  assert.ok(m.casts[0].sinh);
  assert.equal(m.casts[0].el, 1);
  assert.equal(m.gain, 1 + 20);
  assert.equal(m.state.energy, 2);
});

test('blocks: a new realm strikes stones, and breaking the last one passes the tribulation', () => {
  const b = B.emptyBoard();
  for (let i = 0; i < 7; i++) b[i] = 2;
  b[40] = 2;
  const up = B.play({ ...state(b, [{ s: dot, c: 1 }, { s: dot, c: 1 }, null]), score: 295 }, 0, 7, 0, mulberry(3))!;
  assert.equal(up.trib.realmUp, 1);
  assert.equal(up.trib.strikes.length, B.stonesFor(1));
  assert.ok(up.state.kiep && up.trib.strikes.every((i) => up.state.board[i] === B.STONE));
  const last = B.emptyBoard();
  for (let i = 0; i < 7; i++) last[i] = B.STONE;
  last[40] = 2;
  const done = B.play({ ...state(last, [{ s: dot, c: 1 }, { s: dot, c: 1 }, null]), score: 300, realm: 1, kiep: true }, 0, 7, 0)!;
  assert.equal(done.trib.passed, B.KIEP_BONUS);
  assert.ok(!done.state.kiep);
});

test('blocks: the treasures cost Linh Luc, and the game is not over while one can help', () => {
  const full = B.emptyBoard().map((_, i) => ((i % B.N + Math.floor(i / B.N)) % 2 ? 1 : 0));
  const st = state(full, [{ s: square3, c: 1 }, null, null]);
  assert.equal(B.sword(st, 0), null);
  assert.equal(B.redeal(st), null);
  assert.ok(B.isOver(st));
  assert.ok(!B.isOver({ ...st, energy: B.COST.redeal }));
  const cut = B.sword({ ...st, energy: 10 }, 0)!;
  assert.deepEqual([cut.cleared.length, cut.state.energy], [4, 10 - B.COST.sword]);
  const bar = B.SHAPES.findIndex((s) => s.w === 3 && s.h === 1);
  assert.equal(B.turn({ ...state(B.emptyBoard(), [{ s: bar, c: 1 }, null, null]), energy: B.COST.turn - 1 }, 0), null, 'one Linh Luc short');
  const t = B.turn({ ...state(B.emptyBoard(), [{ s: bar, c: 1 }, null, null]), energy: B.COST.turn }, 0)!;
  assert.equal(t.energy, 0);
  assert.equal(B.turn(t, 0)!.tray[0]!.s, bar, 'a charmed piece turns for free');
});

test('blocks: every treasure needs a full bar of Linh Luc', () => {
  assert.deepEqual([B.COST.turn, B.COST.redeal, B.COST.sword], [B.ENERGY_MAX, B.ENERGY_MAX, B.ENERGY_MAX]);
});

test('blocks: the clock of a turn gets shorter with the realm but never below the floor', () => {
  const secs = B.REALMS.map((_, r) => B.turnSeconds(r));
  assert.equal(secs[0], B.TURN_BASE);
  for (let i = 1; i < secs.length; i++) assert.ok(secs[i] <= secs[i - 1]);
  assert.ok(secs.every((v) => v >= B.TURN_MIN));
  assert.equal(secs[secs.length - 1], B.TURN_MIN);
  assert.ok(secs[1] < secs[0]);
});

test('blocks: a mark of score or an emptied board breaks through to the next world, by a piece or by the sword', () => {
  const b = B.emptyBoard();
  for (let i = 0; i < 7; i++) b[i] = 2;
  const st = { ...state(b, [{ s: dot, c: 1 }, { s: dot, c: 1 }, null]), score: 100 };
  const m = B.play(st, 0, 7, 0)!;
  assert.ok(m.wiped && m.broke);
  assert.equal(m.state.gateAt, B.nextGate(100 + m.gain));
  const full = { ...st, board: st.board.map((v, i) => (i === 63 ? 1 : v)) };   // one cell stays: only the score can do it
  assert.ok(!B.play(full, 0, 7, 0)!.broke);
  const mark = B.play({ ...full, score: 299 }, 0, 7, 0)!;
  assert.ok(!mark.wiped && mark.broke);
  assert.deepEqual([mark.state.gates, mark.state.gateAt], [1, 800]);
  assert.equal(m.state.gates, 1);
  assert.equal(B.play(st, 0, 7, 1)!.state.gates, 0);
  const cut = B.sword({ ...st, energy: B.ENERGY_MAX }, 0)!;
  assert.ok(cut.wiped);
  assert.deepEqual([cut.state.gates, cut.gain], [1, 14 + B.WIPE_BONUS]);
});

test('blocks: a game kept before the worlds came is still read', () => {
  const { gates, gateAt, ...old } = B.newGame(mulberry(5));
  assert.deepEqual([gates, gateAt], [0, 300]);
  assert.equal(B.restore({ ...old, gates: 2, score: 900 })!.gateAt, 1600);
  assert.equal(B.restore(old)!.gates, 0);
  assert.equal(B.restore({ ...old, gates: 4 })!.gates, 4);
  assert.equal(B.restore({ ...old, gates: -1 })!.gates, 0);
});

test('blocks: a lucky set really can empty the board', () => {
  const b = B.emptyBoard();
  for (let i = 0; i < 5; i++) b[i] = 3;
  assert.ok(!B.wipeable(b, [dot, dot]));
  assert.ok(B.wipeable(b, [dot, dot, dot]));
  assert.ok(!B.wipeable(B.emptyBoard(), [dot, dot, dot]));
  let seen = 0;
  for (let k = 1; k <= 20; k++) {
    const set = B.deal(b, mulberry(k), true).map((p) => p.s);
    assert.equal(set.length, 3);
    if (B.wipeable(b, set)) seen++;
  }
  assert.ok(seen >= 15, `${seen} of 20`);
});
