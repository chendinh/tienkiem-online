'use client';
import { useEffect, useState } from 'react';

export type GenStatus = 'pending' | 'ready' | 'failed' | 'limited' | 'disabled';
interface Entry { status: GenStatus; url?: string; crop?: number; tries: number; subs: Set<() => void> }
const cache = new Map<string, Entry>();
let cfgP: Promise<{ enabled: boolean; provider?: string }> | null = null;
export const genConfig = () => cfgP || (cfgP = fetch('/api/image').then((r) => r.json()).catch(() => { cfgP = null; return { enabled: false }; }));
const notify = (e: Entry) => e.subs.forEach((f) => f());

// ---- remembered across visits. A finished picture is addressed by the hash of what went into it, so the same look always gives the same address: keeping the answer in the
// browser means a returning player's bag shows at once (no gap where the tiles fill in one by one) and the server is not asked at all. Kept for a few hours only, so a new
// art style shipped later still gets through; a stand-in picture ("near") is never kept, the exact one may be drawn later.
const LS_KEY = 'tk-genimg1', KEEP_MS = 6 * 3600 * 1000, MAX_SAVED = 500;
type Saved = Record<string, [string, number, number]>;   // spec -> [url, crop, when]
let saved: Saved | null = null, saveTimer: ReturnType<typeof setTimeout> | null = null;
const savedMap = (): Saved => {
  if (saved) return saved;
  try { saved = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch { saved = {}; }
  return saved!;
};
function remember(spec: any, url: string, crop: number) {
  try {
    const m = savedMap(); m[JSON.stringify(spec)] = [url, crop || 0, Date.now()];
    const keys = Object.keys(m);
    if (keys.length > MAX_SAVED) keys.sort((x, y) => m[x][2] - m[y][2]).slice(0, keys.length - MAX_SAVED + 50).forEach((k) => delete m[k]);
    if (!saveTimer) saveTimer = setTimeout(() => { saveTimer = null; try { localStorage.setItem(LS_KEY, JSON.stringify(m)); } catch { /* full or private mode: just not kept */ } }, 2000);
  } catch { /* no storage */ }
}
// the entry for a look that was kept, made at once (also while drawing the page), so the first draw already has the picture
function prime(key: string, spec: any, nonce: number): Entry | undefined {
  if (nonce !== 0 || typeof localStorage === 'undefined') return undefined;
  const h = savedMap()[JSON.stringify(spec)];
  if (!h || Date.now() - h[2] > KEEP_MS) return undefined;
  const e: Entry = { status: 'ready', url: h[0], crop: h[1], tries: 0, subs: new Set() };
  cache.set(key, e);
  return e;
}

// ---- asking the server. Questions made within a moment of each other travel in ONE request (a bag of 150 items used to send a request each: the session check, the
// look-up and a function start every time). A picture that is not ready yet is asked about again later, and each time later than the last (5 s, 8 s, 14 s ... up to a
// minute). Nothing is asked while the page is hidden, and at most 4 requests are in flight at once.
const MAX_FLIGHT = 4, MAX_TRIES = 16, FAIL_KEEP_MS = 5 * 60 * 1000, BATCH = 30, GATHER_MS = 40;
let flight = 0; const waiting: Array<() => void> = [];
const slot = () => new Promise<void>((go) => { if (flight < MAX_FLIGHT) { flight++; go(); } else waiting.push(() => { flight++; go(); }); });
const free = () => { flight--; waiting.shift()?.(); };
const later = (tries: number) => Math.min(60000, 5000 * Math.pow(1.6, tries)) * (0.85 + Math.random() * 0.3);

type Ask = { spec: any; pri: number; done: (j: any) => void };
let asks: Ask[] = [], gather: ReturnType<typeof setTimeout> | null = null;
const post = (body: any) => fetch('/api/image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
const ask = (spec: any, pri: number) => new Promise<any>((done) => { asks.push({ spec, pri, done }); if (!gather) gather = setTimeout(flush, GATHER_MS); });
async function flush() {
  gather = null;
  const all = asks.splice(0).sort((x, y) => x.pri - y.pri);   // what is on screen and worn first
  for (let i = 0; i < all.length; i += BATCH) {
    const part = all.slice(i, i + BATCH);
    void (async () => {
      await slot();
      try {
        const j = await post({ batch: part.map((a) => ({ ...a.spec, pri: a.pri })) });
        if (Array.isArray(j.results)) part.forEach((a, k) => a.done(j.results[k] || { status: 'failed' }));
        else for (const a of part) a.done(await post({ ...a.spec, pri: a.pri }).catch(() => ({ status: 'failed' })));   // a server that does not know batches yet (during a deploy)
      } catch { part.forEach((a) => a.done({ status: 'failed' })); }
      finally { free(); }
    })();
  }
}

async function poll(key: string, spec: any, pri: number) {
  const e = cache.get(key);
  if (!e) return;
  const c = await genConfig();
  if (!c.enabled) { e.status = 'disabled'; return notify(e); }
  try {
    if (cache.get(key) !== e || e.subs.size === 0) { cache.delete(key); return; }   // nobody is looking any more: do not even ask
    const j = await ask(spec, pri);
    if (j.status === 'ready') { e.status = 'ready'; e.url = j.url; e.crop = j.crop; if (!j.near) remember(spec, j.url, j.crop); return notify(e); }
    if (j.status === 'pending' && ++e.tries < MAX_TRIES) {
      const again = () => {
        if (cache.get(key) !== e) return;
        if (e.subs.size === 0) { cache.delete(key); return; } // nobody is looking any more
        if (typeof document !== 'undefined' && document.hidden) { setTimeout(again, 30000); return; }   // hidden page: wait, ask nothing
        poll(key, spec, pri);
      };
      return void setTimeout(again, later(e.tries));
    }
    e.status = j.status === 'limited' ? 'limited' : 'failed'; notify(e);
  } catch { e.status = 'failed'; notify(e); }
  setTimeout(() => { if (cache.get(key) === e) cache.delete(key); }, FAIL_KEEP_MS);
}

// `nonce` makes a fresh request for the same spec (a new click after a failure); it is not sent to the server.
export function useGenImage(spec: any | null, pri = 2, nonce = 0): { status: 'off' | GenStatus; url?: string; crop?: number } {
  const key = spec ? `${JSON.stringify(spec)}#${nonce}` : '';
  const [, force] = useState(0);
  useEffect(() => {
    if (!key) return;
    let e = cache.get(key) || prime(key, spec, nonce);
    if (!e) { e = { status: 'pending', tries: 0, subs: new Set() }; cache.set(key, e); poll(key, spec, pri); }
    const cb = () => force((x) => x + 1);
    e.subs.add(cb);
    if (e.status !== 'pending') cb();
    return () => { e!.subs.delete(cb); };
  }, [key]);
  const e = key ? (cache.get(key) || prime(key, spec, nonce)) : undefined;
  return e ? { status: e.status, url: e.status === 'ready' ? e.url : undefined, crop: e.crop } : { status: key ? 'pending' : 'off' };
}
