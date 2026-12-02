import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../lib/game';
import { cutFeedLogs, makeLogCache } from '../lib/feedlogs';
import { BALANCE as B } from '../lib/balance';

const row = (id: number, withLog: boolean): G.FeedEntry => ({ id, tick: id, kind: 'monster', text: `row ${id}`, ...(withLog ? { log: [`~start ${id}`, `hit ${id}`, `end ${id}`] } : {}) });

test('cutFeedLogs: with no since every log goes, with a since only the newer rows keep theirs, and the saved state is never touched', () => {
  const feed = [row(9, true), row(7, false), row(5, true), row(3, true)];
  const none = cutFeedLogs(feed);
  assert.deepEqual(none[0], { id: 9, tick: 9, kind: 'monster', text: 'row 9', logCut: true });
  assert.equal(none[1], feed[1], 'a row without a log is never marked');
  const out = cutFeedLogs(feed, 5);
  assert.equal(out[0], feed[0], 'a row newer than since is the same object, log and all');
  assert.deepEqual(out[2], { id: 5, tick: 5, kind: 'monster', text: 'row 5', logCut: true });
  assert.deepEqual(out[3], { id: 3, tick: 3, kind: 'monster', text: 'row 3', logCut: true });
  assert.ok(feed[0].log && feed[2].log && !('logCut' in feed[2]));
});

test('the first load carries no log; later answers carry only the logs of rows the browser has not seen', () => {
  const full = [row(9, true), row(7, true), row(5, true)];
  const cache = makeLogCache();
  assert.equal(cache.since(), undefined);
  const first = structuredClone(cutFeedLogs(full, cache.since()));
  assert.ok(first.every((e) => !e.log && e.logCut));
  cache.fill(first);
  assert.equal(cache.since(), 9);
  const next = structuredClone(cutFeedLogs([row(11, true), ...full], cache.since()));
  assert.ok(next[0].log && !next[0].logCut, 'the new fight brings its log (it is replayed)');
  assert.ok(next.slice(1).every((e) => !e.log && e.logCut));
  cache.fill(next);
  assert.equal(cache.since(), 11);
  assert.deepEqual(cache.get(11), row(11, true).log);
  assert.equal(cache.get(9), undefined, 'a log the player never asked for is not kept');
});

test('a log fetched on demand, or seen once, comes back on its row after a later answer', () => {
  const cache = makeLogCache();
  cache.fill(structuredClone(cutFeedLogs([row(9, true)])));
  cache.put(9, ['~a']);
  const later = structuredClone(cutFeedLogs([row(11, false), row(9, true)], cache.since()));
  cache.fill(later);
  assert.deepEqual(later[1].log, ['~a']);
  assert.ok(!later[1].logCut);
});

test('over a whole journey polls carry only the new fight logs, and the replayed fight always has its log', () => {
  const st = G.newGame(4242, undefined, 1_700_000_000_000);
  Object.assign(st.set, { autoTame: true, autoFight: true, autoBreak: true, autoEquip: true });
  st.inv.trib = 20;
  const cache = makeLogCache();
  let fullBytes = 0, cutBytes = 0, fights = 0;
  for (let i = 0; i < 400; i++) {
    G.settle(st, 1);
    const asked = cache.since();
    const got = structuredClone(cutFeedLogs(st.feed, asked));
    cutBytes += JSON.stringify(got).length; fullBytes += JSON.stringify(st.feed).length;
    for (const e of got) if (asked !== undefined && e.id > asked && st.feed.find((x) => x.id === e.id)!.log) { assert.ok(e.log, `poll ${i}: a new fight has its log`); fights++; }
    cache.fill(got);
  }
  assert.ok(fights > 0, 'the journey fought at least once');
  assert.ok(cutBytes < fullBytes / 2, `cut ${cutBytes} < half of full ${fullBytes}`);
  console.log(`feed bytes over 400 polls: full ${fullBytes}, now ${cutBytes} (${((1 - cutBytes / fullBytes) * 100).toFixed(0)}% less)`);
});

test('the cache stays small and drops the oldest logs first', () => {
  const cache = makeLogCache(5);
  for (let id = 1; id <= 20; id++) cache.fill([row(id, true)]);
  assert.equal(cache.get(1), undefined);
  assert.ok(cache.get(20));
});
