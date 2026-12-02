'use client';
import { useEffect, useState } from 'react';

export type GenStatus = 'pending' | 'ready' | 'failed' | 'limited' | 'disabled';
interface Entry { status: GenStatus; url?: string; crop?: number; tries: number; subs: Set<() => void> }
const cache = new Map<string, Entry>();
let cfgP: Promise<{ enabled: boolean; provider?: string }> | null = null;
export const genConfig = () => cfgP || (cfgP = fetch('/api/image').then((r) => r.json()).catch(() => { cfgP = null; return { enabled: false }; }));
const notify = (e: Entry) => e.subs.forEach((f) => f());

// A picture that is not ready yet is asked about again later, and each time later than the last (5 s, 8 s, 14 s ... up to a minute): a bag of 150 items used to ask every
// 5 seconds for every look, about 9 requests a second from one idle tab. Nothing is asked while the page is hidden, and at most 4 questions are in flight at once.
const MAX_FLIGHT = 4, MAX_TRIES = 16, FAIL_KEEP_MS = 5 * 60 * 1000;
let flight = 0; const waiting: Array<() => void> = [];
const slot = () => new Promise<void>((go) => { if (flight < MAX_FLIGHT) { flight++; go(); } else waiting.push(() => { flight++; go(); }); });
const free = () => { flight--; waiting.shift()?.(); };
const later = (tries: number) => Math.min(60000, 5000 * Math.pow(1.6, tries)) * (0.85 + Math.random() * 0.3);

async function poll(key: string, spec: any, pri: number) {
  const e = cache.get(key);
  if (!e) return;
  const c = await genConfig();
  if (!c.enabled) { e.status = 'disabled'; return notify(e); }
  await slot();
  try {
    if (cache.get(key) !== e || e.subs.size === 0) { cache.delete(key); return; }   // nobody is looking any more: do not even ask
    const r = await fetch('/api/image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...spec, pri }) });
    const j = await r.json();
    if (j.status === 'ready') { e.status = 'ready'; e.url = j.url; e.crop = j.crop; return notify(e); }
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
  finally { free(); }
  setTimeout(() => { if (cache.get(key) === e) cache.delete(key); }, FAIL_KEEP_MS);
}

// `nonce` makes a fresh request for the same spec (a new click after a failure); it is not sent to the server.
export function useGenImage(spec: any | null, pri = 2, nonce = 0): { status: 'off' | GenStatus; url?: string; crop?: number } {
  const key = spec ? `${JSON.stringify(spec)}#${nonce}` : '';
  const [, force] = useState(0);
  useEffect(() => {
    if (!key) return;
    let e = cache.get(key);
    if (!e) { e = { status: 'pending', tries: 0, subs: new Set() }; cache.set(key, e); poll(key, spec, pri); }
    const cb = () => force((x) => x + 1);
    e.subs.add(cb);
    if (e.status !== 'pending') cb();
    return () => { e!.subs.delete(cb); };
  }, [key]);
  const e = key ? cache.get(key) : undefined;
  return e ? { status: e.status, url: e.status === 'ready' ? e.url : undefined, crop: e.crop } : { status: key ? 'pending' : 'off' };
}
