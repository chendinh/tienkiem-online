// What the WebGL stages share (components/raidgl/stage.ts for Phó Bản, journey.ts for the fight of Hành trình): CSS timing and keyframes (for what used to be
// Web Animations), the textures a stage owns and frees, and the player of the technique pictures (components/fx/SkillFx.ts through its sink). No React here.
import { CanvasSource, Container, ImageSource, Rectangle, Sprite, Texture } from 'pixi.js';
import type { FxSink, Tex } from '../fx/SkillFx';

export type Img = HTMLCanvasElement | HTMLImageElement;
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
export const loadImg = (src: string) => new Promise<HTMLImageElement | null>((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });

// ---- CSS timing and keyframes
type Ease = (x: number) => number;
export function bezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const at = (t: number, a: number, b: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t * t * t;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1;
    for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (at(m, x1, x2) < x) lo = m; else hi = m; }
    return at((lo + hi) / 2, y1, y2);
  };
}
export const EASE: Record<string, Ease> = { linear: (x) => x, 'ease-in': bezier(0.42, 0, 1, 1), 'ease-out': bezier(0, 0, 0.58, 1), 'ease-in-out': bezier(0.42, 0, 0.58, 1) };
const eases = new Map<string, Ease>();
export function easeOf(name: string | undefined): Ease {
  if (!name) return EASE.linear;
  if (EASE[name]) return EASE[name];
  let f = eases.get(name);
  if (!f) { const n = /cubic-bezier\(([^)]+)\)/.exec(name)?.[1].split(',').map(Number); f = n ? bezier(n[0], n[1], n[2], n[3]) : EASE.linear; eases.set(name, f); }
  return f;
}
export interface Key { at: number; o: number; tx: number; ty: number; r: number /* radians */; sx: number; sy: number; clip: number /* share cut off the right */; bright: number; ease?: Ease /* of the segment that starts here */ }
// the transforms the stages write: translate(x, y), translateX/Y, rotate(rad or deg), scale(a[, b]), scaleY(b), always in that order
function keyOf(f: Keyframe): Key {
  const k: Key = { at: (f.offset as number) ?? NaN, o: f.opacity === undefined ? 1 : Number(f.opacity), tx: 0, ty: 0, r: 0, sx: 1, sy: 1, clip: 0, bright: 1 };
  for (const [, fn, args] of String(f.transform || '').matchAll(/(\w+)\(([^)]*)\)/g)) {
    const [a, b] = args.split(',').map((x) => parseFloat(x));
    if (fn === 'translate') { k.tx = a; k.ty = b || 0; } else if (fn === 'translateX') k.tx = a; else if (fn === 'translateY') k.ty = a;
    else if (fn === 'rotate') k.r = args.includes('deg') ? (a * Math.PI) / 180 : a; else if (fn === 'scale') { k.sx = a; k.sy = b ?? a; } else if (fn === 'scaleY') k.sy = a;
  }
  const cut = /inset\(\S+ ([\d.]+)%/.exec(String(f.clipPath || '')); if (cut) k.clip = Number(cut[1]) / 100;
  const br = /brightness\(([\d.]+)\)/.exec(String(f.filter || '')); if (br) k.bright = Number(br[1]);
  if (f.easing) k.ease = easeOf(f.easing);
  return k;
}
export function keysOf(frames: Keyframe[]): Key[] {
  const l = frames.map(keyOf), n = l.length;
  if (Number.isNaN(l[0].at)) l[0].at = 0;
  if (Number.isNaN(l[n - 1].at)) l[n - 1].at = 1;
  for (let i = 1; i < n - 1; i++) if (Number.isNaN(l[i].at)) { let j = i; while (Number.isNaN(l[j].at)) j++; const a = l[i - 1].at, step = (l[j].at - a) / (j - i + 1); for (let m = i; m < j; m++) l[m].at = a + step * (m - i + 1); }
  return l;
}
/** The values at progress `e` (the easing of the whole animation already applied). */
export function keyAt(k: Key[], e: number): Key {
  let i = 0; while (i < k.length - 2 && e > k[i + 1].at) i++;
  const a = k[i], b = k[i + 1] || a;
  let u = b.at > a.at ? clamp((e - a.at) / (b.at - a.at), 0, 1) : 1;
  if (a.ease) u = a.ease(u);
  const mix = (x: number, y: number) => x + (y - x) * u;
  return { at: e, o: mix(a.o, b.o), tx: mix(a.tx, b.tx), ty: mix(a.ty, b.ty), r: mix(a.r, b.r), sx: mix(a.sx, b.sx), sy: mix(a.sy, b.sy), clip: mix(a.clip, b.clip), bright: mix(a.bright, b.bright) };
}

// ---- textures: everything made here is destroyed with the stage
export function textureStore() {
  const made = new Set<Texture>(), bySource = new Map<Img, Texture>();
  const keep = (t: Texture) => { made.add(t); return t; };
  const fresh = (img: Img) => keep(new Texture({ source: img instanceof HTMLCanvasElement ? new CanvasSource({ resource: img }) : new ImageSource({ resource: img }) }));
  return {
    keep, fresh,
    from(img: Img) { let t = bySource.get(img); if (!t) { t = fresh(img); bySource.set(img, t); } return t; },
    drop(t: Texture | undefined, source = true) { if (t && made.delete(t)) t.destroy(source); },
    destroy() { for (const t of made) t.destroy(true); made.clear(); bySource.clear(); },
  };
}
export type TextureStore = ReturnType<typeof textureStore>;

// ---- the techniques: each sprite plays its keyframes, then goes
interface FxSprite { s: Sprite; url: string; w: number; h: number; x: number; y: number; originY: number; keys: Key[]; start: number; dur: number; ease: Ease }
export function fxPlayer(layer: Container, store: TextureStore, alive: () => boolean) {
  let list: FxSprite[] = [];
  const urls = new Map<string, Texture | null>(), cuts = new Map<string, Texture>();
  const fromUrl = (url: string) => {
    if (urls.has(url)) return urls.get(url);
    urls.set(url, null);
    void loadImg(url).then((im) => { if (alive() && im) urls.set(url, store.from(im)); });
    return null;
  };
  // the left part of a picture (the wipe of a slash), in twelve steps
  const cutOf = (url: string, t: Texture, clip: number) => {
    const step = Math.round(clip * 12); if (step <= 0) return t;
    const key = `${url}|${step}`; let c = cuts.get(key);
    if (!c) { c = store.keep(new Texture({ source: t.source, frame: new Rectangle(0, 0, Math.max(1, t.width * (1 - step / 12)), t.height) })); cuts.set(key, c); }
    return c;
  };
  const sink: FxSink = (tex: Tex, w, h, cx, cy, frames, delay, duration, easing) => {
    if (!alive()) return;
    const s = new Sprite(); s.visible = false; layer.addChild(s);
    fromUrl(tex.url);
    list.push({ s, url: tex.url, w, h, x: cx, y: cy, originY: frames[0].transformOrigin ? 1 : 0.5, keys: keysOf(frames), start: performance.now() + delay, dur: Math.max(1, duration), ease: easeOf(easing) });
  };
  return {
    sink,
    /** Pictures of the techniques, loaded before they are needed. */
    preload(l: string[]) { for (const u of l) fromUrl(u); },
    busy: () => list.length > 0,
    play(now: number) {
      list = list.filter((f) => {
        const p = (now - f.start) / f.dur;
        if (p >= 1) { f.s.destroy(); return false; }
        const base = fromUrl(f.url); if (!base) { f.s.visible = false; return true; }
        // before its delay it shows its first keyframe (fill: 'both')
        const k = keyAt(f.keys, f.ease(clamp(p, 0, 1)));
        if (k.o <= 0.004 || k.clip >= 0.96) { f.s.visible = false; return true; }
        const t = cutOf(f.url, base, k.clip), shown = t.width / base.width;
        f.s.texture = t; f.s.visible = true; f.s.alpha = Math.min(1, k.o);
        f.s.anchor.set(0.5 / shown, f.originY);
        f.s.position.set(f.x + k.tx, f.y + k.ty + (f.originY - 0.5) * f.h);
        f.s.rotation = k.r;
        f.s.scale.set((k.sx * f.w) / base.width, (k.sy * f.h) / base.height);
        return true;
      });
    },
    clear() { for (const f of list) f.s.destroy(); list = []; },
    /** The stage goes: its textures are the store's to destroy. */
    forget() { list = []; urls.clear(); cuts.clear(); },
  };
}
