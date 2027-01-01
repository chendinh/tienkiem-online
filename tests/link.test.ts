import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import * as L from '../lib/link';
import { MINI_LINK_MIN, linkPay } from '../lib/minipay';
import * as C from '../lib/content';

const seed = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const board = (rows: string[]): L.State => ({ lv: 1, w: rows[0].length, h: rows.length, n: 0, tools: { hint: 0, mix: 0, cut: 0 }, cells: rows.flatMap((r, y) => [...r].map((c, x) => (c === '.' ? null : { id: y * 10 + x, sp: c }))) });

test('link: at most two turns, around the outside too', () => {
  assert.deepEqual(L.link(board(['aa']), 0, 1), [[0, 0], [1, 0]]);
  assert.equal(L.link(board(['abc', 'dae', 'fgh']), 0, 4), null);
  assert.equal(L.link(board(['aba', 'ccc']), 0, 2)!.length, 4);              // over the top edge
  assert.equal(L.link(board(['a..', 'bb.', 'cca']), 0, 8)!.length, 3);      // one turn
  assert.equal(L.link(board(['xxxxx', 'xa.bx', 'xxx.x', 'xxbax', 'xxxxx']), 6, 18), null);   // needs three
  assert.equal(L.link(board(['ab']), 0, 1), null);
});

test('link: every board can be played to the end, and no tile is ever lost', () => {
  for (let lv = 1; lv <= 30; lv++) for (let k = 0; k < 4; k++) {
    const rng = seed(lv * 100 + k); let s = L.deal(lv, rng), mixes = 0;
    const count = new Map<string, number>(); for (const t of s.cells) count.set(t!.sp, (count.get(t!.sp) || 0) + 1);
    assert.ok([...count.values()].every((n) => n % 2 === 0)); assert.equal(count.size, L.kindsOf(lv));
    assert.equal(new Set(s.cells.map((t) => t!.id)).size, s.w * s.h);
    assert.ok(L.findMove(s), `first move of ${lv}`);
    for (let n = L.left(s); n; n -= 2) {
      const m = L.findMove(s); assert.ok(m);
      s = L.play(s, m[0], m[1])!.state; assert.equal(L.left(s), n - 2);
      const r = L.rescue(s, rng, true); if (r.changed) mixes++; s = r.state;
      if (n > 2) assert.ok(L.readSaved(JSON.parse(JSON.stringify({ st: s, sec: 5, calm: false }))));
    }
    assert.ok(mixes < 25);
  }
});

test('link: ice melts beside a pair, the sword needs no line, the lanes cover each cell once', () => {
  const s = board(['aab', 'bcc']); s.cells[2]!.ice = true;
  assert.equal(L.link(s, 2, 3), null);
  const m = L.play(s, 0, 1)!; assert.deepEqual(m.melted, [2]); assert.ok(!m.state.cells.some((t) => t?.ice));
  const far = board(['abc', 'dae', 'bdc']); assert.equal(L.play(far, 0, 4), null); assert.ok(L.play(far, 0, 4, true));
  for (const f of Object.keys(L.FLOWS) as L.Flow[]) if (f !== 'still') for (const sc of L.SCENES) assert.deepEqual(L.lanes(f, sc.w, sc.h, 1).flat().sort((a, b) => a - b), Array.from({ length: sc.w * sc.h }, (_, i) => i), f);
});

test('link: the pictures are files of the game, the sheet has room for every creature, and the pay is bounded', () => {
  for (const s of L.SCENES) for (const u of [s.pic, s.thumb]) assert.ok(existsSync(join(__dirname, '..', 'public', u)), u);
  assert.ok(existsSync(join(__dirname, '..', 'public', L.SHEET.src))); assert.ok(C.SPECIES.length <= L.SHEET.cols * L.SHEET.rows);
  assert.equal(linkPay(1, 5), 0); assert.equal(linkPay(0, 100), 0); assert.equal(linkPay(999, 300), 0);
  const fast = linkPay(1, Math.ceil(L.pairsOf(1) * MINI_LINK_MIN)), slow = linkPay(1, 9999);
  assert.ok(fast > slow && slow > 0 && fast <= slow * 4); assert.ok(linkPay(L.LV_MAX, 60) <= 1700);
});
