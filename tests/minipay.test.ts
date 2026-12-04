import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../lib/game';
import * as MP from '../lib/minipay';

const T0 = 1_800_000_000_000;
test('mini games: stones by score, fish and time, with a gap between claims and a daily ceiling', () => {
  assert.equal(MP.blocksPay(1001), 500);
  assert.equal(MP.memoryPay('kho', 55), 120);
  assert.equal(MP.memoryPay('kho', 10), 218);
  assert.equal(MP.memoryPay('kho', 600), 60);
  assert.equal(MP.memoryPay('kho', 3), 0);
  const st = G.newGame(7, undefined, T0), s0 = st.stones;
  const claim = (b: object, at: number) => G.miniPay(st, b, at);
  assert.equal(claim({ game: 'blocks', score: 1000 }, T0).data.got, 500);
  assert.equal(claim({ game: 'blocks', score: 1000 }, T0 + 1000).data.got, 0);
  assert.equal(claim({ game: 'blocks', score: 99999 }, T0 + 20000).data.got, MP.BLOCK_MAX);
  st.mini!.got = MP.DAY_CAP - 100;
  assert.equal(claim({ game: 'blocks', score: 99999 }, T0 + 40000).data.got, 100);
  st.mini!.got = MP.DAY_CAP;
  assert.equal(st.stones - s0, 500 + MP.BLOCK_MAX + 100);
  assert.equal(claim({ game: 'blocks', score: 100 }, T0 + 86400000).data.got, 50);
  assert.equal(claim({ game: 'fish', sp: 'koi', cm: 9999, mut: false }, T0).ok, false);
  assert.ok(claim({ game: 'fish', sp: 'koi', cm: 50, mut: false }, T0 + 2 * 86400000).data.got > 0);
});
