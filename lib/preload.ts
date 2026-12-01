// Pictures fetched before they are needed. `bootPictures` is what the first screen shows: the loading screen waits for it (never longer than BOOT_WAIT_MS).
// `laterPictures` is what is likely to be wanted soon: fetched when the browser has nothing else to do, and not at all when the phone asks to save data.
// The lists follow the CSS (app/ds/game.css, header.css, atmosphere.css): a picture a screen size never shows must not be listed, or it is downloaded for nothing.
import * as C from './content';
import { raidArt, bossOfDay, raidDay } from './raid';
import { MARKET_ON } from './features';

export const BOOT_WAIT_MS = 3000;

export interface PreloadView {
  width: number;      // window width in CSS px
  portrait: boolean;  // taller than wide (the same test as the max-aspect-ratio: 1/1 rule of the background)
  zone: string;
  avatar?: string;    // the character's picture, when it has one
  prologue?: boolean; // a new character: the game opens on the first picture of the prologue (components/Onboarding.tsx)
  now: number;
}

// header buttons: from 721px every one is a painted medallion; a phone shows only a few, partly from the ico_* pictures
const PHONE_MAX = 720, KHO_COLUMN = 1600;
const MEDALS = ['rank', 'market', 'alchemy', 'daily', 'arts', 'pen', 'story', 'odds', 'settings', 'zoo', 'galaxy'];
const medal = (id: string) => `/art/ui/nav/${id}.webp`;
const zoneBg = (zone: string, portrait: boolean) => (C.ZONES.some((z) => z.id === zone) ? [portrait ? C.zoneArt(`${zone}_v`) : C.zoneArt(zone)] : []);

export function bootPictures(v: PreloadView): string[] {
  const phone = v.width <= PHONE_MAX;
  const header = phone
    ? [C.uiArt('ico_rank'), C.uiArt('ico_quest'), C.uiArt('ico_bag'), medal('zoo'), medal('galaxy')]
    : [...MEDALS, ...(MARKET_ON ? ['night'] : []), ...(v.width < KHO_COLUMN ? ['kho'] : [])].map(medal);
  return [...new Set([
    ...(v.prologue ? [C.zoneArt('onboard_1_v')] : []),
    ...zoneBg(v.zone, v.portrait),
    ...(phone ? [] : [C.zoneArt(v.zone)]),   // the zone button of the character card (always the wide picture)
    ...header,
    raidArt(bossOfDay(raidDay(v.now)).id, 'boss'),
    ...(v.avatar ? [phone ? `${v.avatar}?s=face` : v.avatar] : []),
  ])];
}

export function laterPictures(v: PreloadView): string[] {
  const first = new Set(bootPictures(v));
  const species = Object.keys(C.ZONES.find((z) => z.id === v.zone)?.species || {});
  return [...new Set([
    C.cutArt('seal_a'),       // the close button of every window
    C.uiArt('loading'),
    C.zoneArt(v.zone),
    raidArt(bossOfDay(raidDay(v.now)).id, 'bg'),
    ...species.map((s) => C.monsterArt(s, false, true)),
  ])].filter((u) => !first.has(u));
}

// The images are kept referenced, so the browser answers the page's own request from memory instead of asking the server again.
const HELD = new Map<string, HTMLImageElement>();
const one = (url: string) => new Promise<void>((done) => {
  if (HELD.has(url)) return done();
  const im = new Image();
  HELD.set(url, im);
  im.onload = () => done();
  im.onerror = () => { HELD.delete(url); done(); };   // a missing picture never holds the game back: the screen has its own stand-in
  im.src = url;
});

/** Resolves when every picture has loaded or failed, or after `waitMs`, whichever comes first. `onStep` gets the share done (0..1). */
export function preload(urls: string[], waitMs: number, onStep?: (share: number) => void): Promise<void> {
  if (!urls.length) return Promise.resolve();
  return new Promise((done) => {
    let n = 0, over = false;
    const end = () => { if (!over) { over = true; clearTimeout(t); done(); } };
    const t = setTimeout(end, waitMs);
    for (const u of urls) one(u).then(() => { n++; if (!over) onStep?.(n / urls.length); if (n === urls.length) end(); });
  });
}

/** One picture after another while the browser is idle. Returns a function that stops it. */
export function preloadWhenIdle(urls: string[]): () => void {
  const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (net?.saveData || /2g/.test(net?.effectiveType || '')) return () => {};
  let stopped = false, i = 0;
  const idle = (fn: () => void) => { if ('requestIdleCallback' in window) window.requestIdleCallback(fn, { timeout: 4000 }); else setTimeout(fn, 400); };
  const next = () => { if (!stopped && i < urls.length) one(urls[i++]).then(() => idle(next)); };
  const t = setTimeout(() => idle(next), 1500);   // let the first screen settle
  return () => { stopped = true; clearTimeout(t); };
}
