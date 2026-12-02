// Fight logs in the journey list. A log is written once, when its entry is made, and never changes afterwards (the server only drops it from entries
// older than the newest B.feedLogKeep). They are up to 56 lines each and were most of every answer, although only the newest fight is ever replayed.
// So an answer carries a log ONLY for rows newer than `since` (`?logs=<id>`, the newest row the browser has already seen); with no `since` (the first load)
// it carries none. A row whose log was left out is marked `logCut`: its "Xem diễn biến" asks the server for that one log when the player opens it (GET ?log=<id>).
import type { FeedEntry } from './game';

// Server side: the feed as it goes into an answer. since undefined: no log at all; otherwise only the rows with an id above `since` keep theirs.
export function cutFeedLogs(feed: FeedEntry[], since?: number): FeedEntry[] {
  return feed.map((e) => {
    if (!e.log || (since !== undefined && e.id > since)) return e;
    const { log: _log, ...rest } = e;
    return { ...rest, logCut: true as const };
  });
}

// Browser side: remembers the logs it has received (a poll and the answer to a click alike), puts them back on a row a later poll left out, and keeps
// a log that the SERVER no longer has (only its newest B.feedLogKeep rows keep one) until the row leaves the list or the page is loaded again.
export function makeLogCache(keep = 30) {
  const logs = new Map<number, string[]>();
  let top: number | undefined;   // the newest feed id this browser has been told about: what the next poll sends as `logs`
  return {
    since: () => top,
    reset() { logs.clear(); top = undefined; },
    get: (id: number) => logs.get(id),
    put(id: number, log: string[]) { logs.set(id, log); },
    fill(feed: FeedEntry[]) {
      let newest = top ?? 0;
      for (const e of feed) {
        if (e.id > newest) newest = e.id;
        if (e.log) logs.set(e.id, e.log);
        else { const kept = logs.get(e.id); if (kept) { e.log = kept; delete e.logCut; } }
      }
      top = newest;
      if (logs.size > keep) for (const id of [...logs.keys()].sort((a, b) => a - b).slice(0, logs.size - keep)) logs.delete(id);   // the oldest go first
    },
  };
}
