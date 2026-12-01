// Phó Bản on WebGL: one PixiJS canvas for everything of the stage that moves each frame — the cultivators (with their names and Sinh Lực), the bullets, lightning,
// smoke and jaws, the pictures of the techniques (components/fx/SkillFx.ts through its sink), the mist, the dim sky and the red edge of rage. The lair's clips, the
// numbers, the banners and the HUD stay in the DOM. Loaded only by the browser, only when a stage is shown (components/RaidScene.tsx imports it dynamically).
// It draws when told to (`render`): the caller owns the loop, so it can slow it down or stop it. `destroy` frees every texture.
import { Application, CanvasSource, Container, Graphics, ImageSource, Rectangle, Sprite, Texture } from 'pixi.js';
import type { FxSink, Tex } from '../fx/SkillFx';
import { gpuTrial } from './trial';

export interface CastMember { name: string; art: string; color: string; face: 1 | -1; me: boolean; mvp: boolean; home: { x: number; y: number } /* percent of the stage */; bob: { dur: number; delay: number } /* ms */ }
export interface Pose { x: number; y: number; rot: number /* degrees */; scale: number; op: number }
type Img = HTMLCanvasElement | HTMLImageElement;

const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const loadImg = (src: string) => new Promise<HTMLImageElement | null>((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });

// ---- CSS timing and keyframes, for what was a Web Animation or a CSS animation
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (t: number, a: number, b: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t * t * t;
  return (x: number) => {
    let lo = 0, hi = 1;
    for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (at(m, x1, x2) < x) lo = m; else hi = m; }
    return at((lo + hi) / 2, y1, y2);
  };
}
const EASE: Record<string, (x: number) => number> = { linear: (x) => x, 'ease-in': bezier(0.42, 0, 1, 1), 'ease-out': bezier(0, 0, 0.58, 1), 'ease-in-out': bezier(0.42, 0, 0.58, 1) };
const ENTER = bezier(0.2, 0.8, 0.3, 1);
interface Key { at: number; o: number; tx: number; ty: number; r: number; sx: number; sy: number; clip: number /* share cut off the right */ }
// the transforms SkillFx writes: translate(x, y), translateY(y), rotate(rad), scale(a[, b]), scaleY(b), always in that order
function keyOf(f: Keyframe): Key {
  const k: Key = { at: (f.offset as number) ?? NaN, o: f.opacity === undefined ? 1 : Number(f.opacity), tx: 0, ty: 0, r: 0, sx: 1, sy: 1, clip: 0 };
  for (const [, fn, args] of String(f.transform || '').matchAll(/(\w+)\(([^)]*)\)/g)) {
    const [a, b] = args.split(',').map((x) => parseFloat(x));
    if (fn === 'translate') { k.tx = a; k.ty = b || 0; } else if (fn === 'translateY') k.ty = a; else if (fn === 'rotate') k.r = a; else if (fn === 'scale') { k.sx = a; k.sy = b ?? a; } else if (fn === 'scaleY') k.sy = a;
  }
  const cut = /inset\(\S+ ([\d.]+)%/.exec(String(f.clipPath || '')); if (cut) k.clip = Number(cut[1]) / 100;
  return k;
}
function keysOf(frames: Keyframe[]): Key[] {
  const l = frames.map(keyOf), n = l.length;
  if (Number.isNaN(l[0].at)) l[0].at = 0;
  if (Number.isNaN(l[n - 1].at)) l[n - 1].at = 1;
  for (let i = 1; i < n - 1; i++) if (Number.isNaN(l[i].at)) { let j = i; while (Number.isNaN(l[j].at)) j++; const a = l[i - 1].at, step = (l[j].at - a) / (j - i + 1); for (let m = i; m < j; m++) l[m].at = a + step * (m - i + 1); }
  return l;
}

// ---- the pictures of a cultivator: the shadow and the glows that were CSS filters, drawn into the picture once
type Look = 'normal' | 'me' | 'act' | 'ko' | 'flash';
const PAD = 0.22;   // room round the figure for its glow (share of its width)
function bake(im: HTMLImageElement, w: number, cq: number /* 1cqw in texture pixels */, look: Look, color: string): HTMLCanvasElement {
  const h = (w * im.naturalHeight) / im.naturalWidth, pad = Math.ceil(w * PAD);
  const fig = canvas(w, h), f = fig.getContext('2d', { willReadFrequently: true })!;
  f.imageSmoothingQuality = 'high'; f.drawImage(im, 0, 0, fig.width, fig.height);
  if (look === 'ko' || look === 'flash') {
    // grayscale(0.55) brightness(0.9) of the fallen; brightness(2.8) saturate(0.3) of the one just hit
    const d = f.getImageData(0, 0, fig.width, fig.height), px = d.data, keep = look === 'ko' ? 0.45 : 0.3, gain = look === 'ko' ? 0.9 : 2.8;
    for (let i = 0; i < px.length; i += 4) {
      const grey = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
      for (let c = 0; c < 3; c++) px[i + c] = Math.min(255, (grey + (px[i + c] - grey) * keep) * gain);
    }
    f.putImageData(d, 0, 0);
  }
  const out = canvas(w + pad * 2, h + pad * 2), g = out.getContext('2d')!;
  if (look === 'flash') { g.drawImage(fig, pad, pad); return out; }
  const shadows: [number, number, number, string][] = look === 'me' ? [[0, 0, 1.6, 'rgba(255,214,110,0.75)'], [0, 0.6, 0.8, 'rgba(0,0,0,0.6)']]
    : look === 'act' ? [[0, 0, 1.2, color], [-2, 0.4, 1.4, `${color}8c`]]
      : look === 'ko' ? [[0, 0, 0.5, 'rgba(255,90,70,0.55)'], [0, 0.5, 0.6, 'rgba(0,0,0,0.8)']]
        : [[0, 0.6, 0.8, 'rgba(0,0,0,0.6)']];
  let src: HTMLCanvasElement = fig, x = pad, y = pad;
  for (const [dx, dy, blur, col] of shadows) {   // one after another, as a list of drop-shadows does
    const next = canvas(out.width, out.height), n = next.getContext('2d')!;
    n.shadowColor = col; n.shadowOffsetX = dx * cq; n.shadowOffsetY = dy * cq; n.shadowBlur = blur * cq * 2;
    n.drawImage(src, x, y);
    src = next; x = 0; y = 0;
  }
  g.drawImage(src, 0, 0);
  return out;
}

/** The name under the sword (.rdFname), drawn once: the text, its pill; the viewer's in gold, the MVP starred, the fallen struck through. */
function nameTag(name: string, o: { W: number; res: number; me: boolean; mvp: boolean; ko: boolean; font: string }): HTMLCanvasElement {
  const size = clamp(o.W * 0.0255, 8.5, 12), weight = o.me ? 700 : 600, padX = o.W * 0.012, padY = o.W * 0.001, line = size * 1.35, glow = 10;
  const font = `${weight} ${size}px ${o.font}`, probe = canvas(1, 1).getContext('2d')!;
  probe.font = font;
  const max = o.W * 0.23 - padX * 2, star = o.mvp ? '★ ' : '';
  let text = name;
  if (probe.measureText(star + text).width > max) { while (text.length > 1 && probe.measureText(`${star}${text}…`).width > max) text = text.slice(0, -1); text = `${text}…`; }
  const tw = probe.measureText(star + text).width, w = tw + padX * 2, h = line + padY * 2;
  const c = canvas((w + glow * 2) * o.res, (h + glow * 2) * o.res), g = c.getContext('2d')!;
  g.scale(o.res, o.res); g.translate(glow, glow);
  if (o.me) {
    const gold = g.createLinearGradient(0, 0, 0, h); gold.addColorStop(0, '#ffe9a8'); gold.addColorStop(1, '#e8bf5e');
    g.shadowColor = '#ffd36e'; g.shadowBlur = 8 * o.res; g.fillStyle = gold;
  } else g.fillStyle = 'rgba(6,10,14,0.55)';
  g.beginPath(); g.moveTo(h / 2, 0); g.arcTo(w, 0, w, h, h / 2); g.arcTo(w, h, 0, h, h / 2); g.arcTo(0, h, 0, 0, h / 2); g.arcTo(0, 0, w, 0, h / 2); g.closePath(); g.fill();
  g.shadowColor = 'transparent'; g.shadowBlur = 0;
  g.font = font; g.textBaseline = 'middle';
  if (!o.me) { g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowOffsetY = o.res; g.shadowBlur = 2 * o.res; }
  g.globalAlpha = o.ko ? 0.55 : 1;
  if (star) { g.fillStyle = o.me ? '#2a1a05' : '#ffd36e'; g.fillText(star, padX, h / 2); }
  const x = padX + g.measureText(star).width;
  g.fillStyle = o.me ? '#2a1a05' : '#f2efe6'; g.fillText(text, x, h / 2);
  if (o.ko) g.fillRect(x, h / 2, g.measureText(text).width, 1);
  return c;
}

/** An elliptic radial gradient as CSS writes it: radii and middle in shares of the box. */
function radial(w: number, h: number, cx: number, cy: number, rx: number, ry: number, stops: [number, string][], into?: HTMLCanvasElement): HTMLCanvasElement {
  const c = into || canvas(w, h), g = c.getContext('2d')!;
  g.save(); g.translate(cx * w, cy * h); g.scale(rx * w, ry * h);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [at, col] of stops) gr.addColorStop(at, col);
  g.fillStyle = gr; g.fillRect(-cx / rx, -cy / ry, 1 / rx, 1 / ry); g.restore();
  return c;
}

interface Member {
  m: CastMember; im: HTMLImageElement | null;
  card: Container; body: Container; bob: Container; fig: Sprite; flash: Sprite; hpBack: Sprite; hpFill: Sprite; tag: Sprite;
  pose: Pose; ko: boolean; act: boolean; mvp: boolean;
  hp: number; hpFrom: number; hpTo: number; hpAt: number;
  flashAt: number; flashMs: number; flashPeak: number; flashHold: number;
  enterAt: number; enterFrom: number;
}
interface FxSprite { s: Sprite; url: string; w: number; h: number; x: number; y: number; originY: number; keys: Key[]; start: number; dur: number; ease: (x: number) => number }

export async function createRaidStage(host: HTMLElement, o: { resolution: number }) {
  const app = new Application();
  // WebGL (WebGPU only on the trial page, see trial.ts): without either this throws and the stage stays plain DOM (Pixi would otherwise fall back to a 2D canvas)
  await app.init({ preference: gpuTrial.webgpu ? ['webgpu', 'webgl'] : ['webgl'], backgroundAlpha: 0, antialias: false, autoStart: false, autoDensity: true, resolution: o.resolution, width: 360, height: 640, powerPreference: 'low-power' });
  app.canvas.className = 'rdGl'; app.canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(app.canvas);

  let W = 360, H = 640, res = o.resolution, dead = false;
  const font = getComputedStyle(host).fontFamily || 'sans-serif';

  // ---- textures: everything made here is destroyed with the stage
  const made = new Set<Texture>();
  const texCache = new Map<Img, Texture>();
  const keep = (t: Texture) => { made.add(t); return t; };
  const texFrom = (img: Img) => {
    let t = texCache.get(img);
    if (!t) { t = keep(new Texture({ source: img instanceof HTMLCanvasElement ? new CanvasSource({ resource: img }) : new ImageSource({ resource: img }) })); texCache.set(img, t); }
    return t;
  };
  const drop = (t: Texture | undefined, source = true) => { if (t && made.delete(t)) t.destroy(source); };

  // ---- the layers, bottom to top
  const root = app.stage;
  const mistA = new Sprite(), mistB = new Sprite(), rageEdge = new Sprite(), cast = new Container(), dim = new Sprite(Texture.WHITE), light = new Container(), strokes = new Graphics(), over = new Container(), skills = new Container();
  cast.sortableChildren = true;
  dim.tint = 0x040612; dim.alpha = 0; dim.visible = false;
  strokes.blendMode = 'add';
  root.addChild(mistA, mistB, rageEdge, cast, dim, light, strokes, over, skills);

  // the mist (.rdMist) and the red edge of rage (.rdRage), painted once, small: they are soft
  const mist = canvas(360, 136);
  radial(360, 136, 0.3, 0.7, 0.4, 0.6, [[0, 'rgba(220,230,240,0.14)'], [0.7, 'rgba(220,230,240,0)']], mist);
  radial(360, 136, 0.75, 0.8, 0.35, 0.5, [[0, 'rgba(220,230,240,0.12)'], [0.7, 'rgba(220,230,240,0)']], mist);
  mistA.texture = mistB.texture = texFrom(mist); mistB.alpha = 0.7;
  rageEdge.texture = texFrom(radial(180, 320, 0.5, 0.4, 0.85, 0.7, [[0, 'rgba(190,20,20,0)'], [0.45, 'rgba(190,20,20,0)'], [1, 'rgba(190,20,20,0.42)']]));
  rageEdge.visible = false;
  const hpGrad = canvas(64, 4);
  { const g = hpGrad.getContext('2d')!, gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, '#4fd27b'); gr.addColorStop(1, '#b6f27a'); g.fillStyle = gr; g.fillRect(0, 0, 64, 4); }
  const hpTex = texFrom(hpGrad);

  // ---- the cultivators
  let members: Member[] = [];
  let size = 15 /* width of a cultivator, percent of the stage */, film = false;
  const cardW = () => (size / 100) * W, cardH = () => cardW() * 0.75;
  const looks = new Map<string, Texture>();   // per picture, look and colour, for the size of the stage
  const lookTex = (x: Member, look: Look): Texture => {
    if (!x.im) return Texture.EMPTY;
    const key = `${x.m.art}|${look}|${look === 'act' ? x.m.color : ''}`;
    let t = looks.get(key);
    if (!t) { t = keep(new Texture({ source: new CanvasSource({ resource: bake(x.im, Math.round(cardW() * res), (W / 100) * res, look, x.m.color) }) })); looks.set(key, t); }
    return t;
  };
  const dress = (x: Member) => {
    if (!x.im) return;
    const look: Look = x.ko && film ? 'ko' : x.act ? 'act' : x.m.me ? 'me' : 'normal';
    x.fig.texture = lookTex(x, look);
    const w = cardW() * (1 + PAD * 2), h = (w * x.fig.texture.height) / x.fig.texture.width;
    x.fig.setSize(w, h); x.fig.scale.x = Math.abs(x.fig.scale.x) * x.m.face;
    if (x.flash.visible) { x.flash.texture = lookTex(x, 'flash'); x.flash.setSize(w, h); x.flash.scale.x = Math.abs(x.flash.scale.x) * x.m.face; }
  };
  const tagOf = (x: Member) => {
    const old = x.tag.texture;
    x.tag.texture = keep(new Texture({ source: new CanvasSource({ resource: nameTag(x.m.name, { W, res, me: x.m.me, mvp: x.mvp, ko: x.ko, font }) }) }));
    x.tag.scale.set(1 / res);
    if (old !== Texture.EMPTY) drop(old);
  };
  // the sizes inside a card (they change with the size of the stage)
  const layout = (x: Member) => {
    const cw = cardW(), ch = cardH(), hpH = Math.max(3, W * 0.009), px = cw / 2, py = ch * (film ? 0.62 : 0.5);   // the middle the body turns about
    x.body.pivot.set(px, py); x.body.position.set(px, py);
    x.fig.position.set(cw / 2, ch / 2); x.flash.position.set(cw / 2, ch / 2);
    x.hpBack.position.set(cw * 0.32 - 1, ch * 0.02 - 1); x.hpBack.setSize(cw * 0.36 + 2, hpH + 2);
    x.hpFill.position.set(cw * 0.32, ch * 0.02); x.hpFill.setSize(Math.max(0.001, cw * 0.36 * x.hp), hpH);
    x.tag.position.set(cw / 2, ch * 0.88 + clamp(W * 0.0255, 8.5, 12) * 0.675);
    dress(x); tagOf(x);
  };
  const place = (x: Member) => {
    const q = x.pose, cw = cardW(), ch = cardH(), hx = (x.m.home.x / 100) * W, hy = (x.m.home.y / 100) * H;
    x.card.position.set((q ? q.x : hx) - cw * 0.5, (q ? q.y : hy) - ch * 0.82);
  };
  const clearCast = () => {
    for (const x of members) { drop(x.tag.texture); x.card.destroy({ children: true }); }
    members = [];
  };
  function setCast(list: CastMember[], opts: { size: number; film: boolean }) {
    clearCast(); size = opts.size; film = opts.film;
    members = list.map((m): Member => {
      const card = new Container(), body = new Container(), bob = new Container();
      const fig = new Sprite(), flash = new Sprite(), hpBack = new Sprite(Texture.WHITE), hpFill = new Sprite(hpTex), tag = new Sprite();
      fig.anchor.set(0.5); flash.anchor.set(0.5); flash.visible = false; flash.blendMode = 'normal'; tag.anchor.set(0.5);
      hpBack.tint = 0x000000; hpBack.alpha = 0.55;
      bob.addChild(hpBack, hpFill, fig, flash); body.addChild(bob); card.addChild(body, tag); cast.addChild(card);
      card.zIndex = Math.round(m.home.y);
      return { m, im: null, card, body, bob, fig, flash, hpBack, hpFill, tag, pose: null as unknown as Pose, ko: false, act: false, mvp: m.mvp, hp: 1, hpFrom: 1, hpTo: 1, hpAt: 0, flashAt: -1e9, flashMs: 1, flashPeak: 0, flashHold: 0.15, enterAt: -1e9, enterFrom: 0 };
    });
    for (const x of members) {
      layout(x); place(x);
      void loadImg(x.m.art).then((im) => { if (dead || !members.includes(x) || !im) return; x.im = im; dress(x); api.dirty = true; });
    }
  }
  const zOf = (x: Member) => { x.card.zIndex = x.ko && film ? 5 : x.act ? 90 : Math.round(x.m.home.y); };

  const resize = (w: number, h: number, r: number) => {
    if (w === W && h === H && r === res && app.canvas.width) return;
    W = w; H = h; res = r;
    app.renderer.resize(W, H, res);
    for (const t of looks.values()) drop(t);
    looks.clear();
    for (const x of members) { x.fig.texture = Texture.EMPTY; x.flash.visible = false; layout(x); place(x); }
    api.dirty = true;
  };

  // ---- the painter: sprites put one after another each frame, in drawing order, from a pool (what the 2D canvas did with drawImage)
  const pool = (parent: Container) => ({ parent, list: [] as Sprite[], n: 0 });
  const pools = [pool(light), pool(over)];
  let cur = pools[0];
  const brush = {
    alpha: 1, add: false,
    begin() { for (const p of pools) p.n = 0; cur = pools[0]; brush.alpha = 1; brush.add = false; strokes.clear(); },
    /** What is put from now on goes over the lightning. */
    upper() { cur = pools[1]; },
    put(img: Img, x: number, y: number, ang: number, w: number, h: number, ay = 0.5, flip = false) {
      if (x < -w || x > W + w || y < -w || y > H + w || brush.alpha <= 0.004) return;
      let s = cur.list[cur.n];
      if (!s) { s = new Sprite(); cur.list.push(s); cur.parent.addChild(s); }
      cur.n++;
      const t = texFrom(img);
      s.texture = t; s.visible = true; s.anchor.set(0.5, ay); s.position.set(x, y); s.rotation = ang;
      s.scale.set(w / t.width, ((flip ? -1 : 1) * h) / t.height);
      s.alpha = Math.min(1, brush.alpha); s.blendMode = brush.add ? 'add' : 'normal';
    },
    /** A jagged line (lightning): points as x, y, x, y... */
    line(pts: number[], width: number, color: number, alpha: number) {
      strokes.moveTo(pts[0], pts[1]);
      for (let k = 2; k < pts.length; k += 2) strokes.lineTo(pts[k], pts[k + 1]);
      strokes.stroke({ width, color, alpha: Math.min(1, alpha), join: 'round', cap: 'round' });
    },
    end() { for (const p of pools) for (let k = p.n; k < p.list.length; k++) p.list[k].visible = false; },
  };

  // ---- the techniques: each sprite plays its keyframes, then goes
  let fxList: FxSprite[] = [];
  const urls = new Map<string, Texture | null>(), cuts = new Map<string, Texture>();
  const fromUrl = (url: string) => {
    if (urls.has(url)) return urls.get(url);
    urls.set(url, null);
    void loadImg(url).then((im) => { if (!dead && im) urls.set(url, texFrom(im)); });
    return null;
  };
  // the left part of a picture (the wipe of a slash), in twelve steps
  const cutOf = (url: string, t: Texture, clip: number) => {
    const step = Math.round(clip * 12); if (step <= 0) return t;
    const key = `${url}|${step}`; let c = cuts.get(key);
    if (!c) { c = keep(new Texture({ source: t.source, frame: new Rectangle(0, 0, Math.max(1, t.width * (1 - step / 12)), t.height) })); cuts.set(key, c); }
    return c;
  };
  const sink: FxSink = (tex: Tex, w, h, cx, cy, frames, delay, duration, easing) => {
    const s = new Sprite(); s.visible = false; skills.addChild(s);
    fromUrl(tex.url);
    fxList.push({ s, url: tex.url, w, h, x: cx, y: cy, originY: frames[0].transformOrigin ? 1 : 0.5, keys: keysOf(frames), start: performance.now() + delay, dur: Math.max(1, duration), ease: EASE[easing] || EASE.linear });
  };
  const playFx = (now: number) => {
    fxList = fxList.filter((f) => {
      const p = (now - f.start) / f.dur;
      if (p >= 1) { f.s.destroy(); return false; }
      const base = fromUrl(f.url); if (!base) { f.s.visible = false; return true; }
      // before its delay it shows its first keyframe (fill: 'both')
      const e = f.ease(clamp(p, 0, 1)), k = f.keys;
      let i = 0; while (i < k.length - 2 && e > k[i + 1].at) i++;
      const a = k[i], b = k[i + 1] || a, u = b.at > a.at ? clamp((e - a.at) / (b.at - a.at), 0, 1) : 1, mix = (x: number, y: number) => x + (y - x) * u;
      const op = mix(a.o, b.o), clip = mix(a.clip, b.clip);
      if (op <= 0.004 || clip >= 0.96) { f.s.visible = false; return true; }
      const t = cutOf(f.url, base, clip), shown = t.width / base.width;
      f.s.texture = t; f.s.visible = true; f.s.alpha = Math.min(1, op);
      f.s.anchor.set(0.5 / shown, f.originY);
      f.s.position.set(f.x + mix(a.tx, b.tx), f.y + mix(a.ty, b.ty) + (f.originY - 0.5) * f.h);
      f.s.rotation = mix(a.r, b.r);
      f.s.scale.set((mix(a.sx, b.sx) * f.w) / base.width, (mix(a.sy, b.sy) * f.h) / base.height);
      return true;
    });
  };

  const api = {
    dirty: true,
    brush, sink, setCast, resize,
    /** Pictures of the techniques, loaded before they are needed. */
    preload(list: string[]) { for (const u of list) fromUrl(u); },
    cardH,
    pose(s: number, q: Pose) {
      const x = members[s]; if (!x) return;
      x.pose = q; place(x);
      x.body.rotation = (q.rot * Math.PI) / 180; x.body.scale.set(q.scale); x.body.alpha = q.op;
    },
    hp(s: number, share: number) {
      const x = members[s]; if (!x) return;
      const v = clamp(share, 0, 1); if (v === x.hpTo) return;
      x.hpFrom = x.hp; x.hpTo = v; x.hpAt = performance.now(); api.dirty = true;
    },
    ko(s: number, down: boolean) {
      const x = members[s]; if (!x || x.ko === down) return;
      x.ko = down; zOf(x);
      x.hpFill.texture = down ? Texture.WHITE : hpTex;
      x.hpFill.tint = down ? 0x6b6f75 : 0xffffff;
      x.hpFill.visible = x.hpBack.visible = !(down && film);
      layout(x); api.dirty = true;
    },
    act(s: number, on: boolean) { const x = members[s]; if (!x || x.act === on) return; x.act = on; zOf(x); dress(x); api.dirty = true; },
    mvp(s: number) { const x = members[s]; if (!x || x.mvp) return; x.mvp = true; tagOf(x); api.dirty = true; },
    /** The white flash of one who is hit: `peak` of the flash picture at `hold` of the time, then gone. */
    flash(s: number, ms: number, peak: number, hold: number) {
      const x = members[s]; if (!x || !x.im) return;
      x.flashAt = performance.now(); x.flashMs = ms; x.flashPeak = peak; x.flashHold = hold; x.flash.visible = true; dress(x);
    },
    /** A cultivator who has just signed up flies in from below. */
    enter(s: number) { const x = members[s]; if (!x) return; x.enterAt = performance.now(); x.enterFrom = H * 0.5; },
    /** One frame. `still`: nothing moves by itself (reduced motion); `veil`: the sky's dimming; `clip`: a clip of the great attack covers the lair, so no mist or red edge over it. */
    render(now: number, f: { veil: number; rage: boolean; clip: boolean; still: boolean; hover: boolean /* the idle hover of the lobby */ }) {
      if (dead) return;
      // the mist drifts across and starts over (26 s, and 38 s the other way)
      const mh = H * 0.38, mw = W * 1.8, drift = (ms: number) => (f.still ? 0 : ((now % ms) / ms) * 0.24 - 0.12);
      for (const [s, d] of [[mistA, drift(26000)], [mistB, -drift(38000)]] as const) { s.visible = !f.clip; s.setSize(mw, mh); s.position.set(-0.4 * W + d * mw, H - mh); }
      rageEdge.visible = f.rage && !f.clip;
      if (rageEdge.visible) { rageEdge.setSize(W, H); rageEdge.alpha = f.still ? 0.8 : 0.8 - 0.2 * Math.cos((now / 1600) * TAU); }
      dim.visible = f.veil > 0.008; if (dim.visible) { dim.setSize(W, H); dim.alpha = f.veil * 0.72; }
      for (const x of members) {
        // the idle hover (rd-bob), the entrance, the flash, the bar sliding to its length
        let bx = 0, by = 0;
        if (f.hover && !f.still && !x.act && !x.ko) {
          const u = ((((now - x.m.bob.delay) / x.m.bob.dur) % 1) + 1) % 1, pts = [[0, 0], [0.9, -1.1], [0, -1.8], [-0.9, -0.8], [0, 0]], i = Math.min(3, Math.floor(u * 4)), e = EASE['ease-in-out'](u * 4 - i);
          bx = ((pts[i][0] + (pts[i + 1][0] - pts[i][0]) * e) * W) / 100; by = ((pts[i][1] + (pts[i + 1][1] - pts[i][1]) * e) * W) / 100;
        }
        x.bob.position.set(bx, by);
        const en = (now - x.enterAt) / 1100;
        if (en >= 0 && en < 1) {
          const e = ENTER(en), a = e < 0.7 ? e / 0.7 : (e - 0.7) / 0.3, lerp = (p: number, q: number) => p + (q - p) * a;
          const [dy, sc, op] = e < 0.7 ? [lerp(x.enterFrom, -12), lerp(0.5, 1.1), lerp(0, 1)] : [lerp(-12, 0), lerp(1.1, 1), 1];
          x.bob.position.set(bx, by + dy); x.body.scale.set(sc); x.body.alpha = op;
        } else if (en >= 1 && x.enterAt > 0) { x.enterAt = -1e9; x.body.scale.set(x.pose?.scale ?? 1); x.body.alpha = x.pose?.op ?? 1; }
        if (x.flash.visible) {
          const u = (now - x.flashAt) / x.flashMs;
          if (u >= 1) x.flash.visible = false;
          else x.flash.alpha = x.flashPeak * (u < x.flashHold ? u / x.flashHold : 1 - (u - x.flashHold) / (1 - x.flashHold));
        }
        if (x.hp !== x.hpTo) { const u = clamp((now - x.hpAt) / 350, 0, 1); x.hp = u >= 1 ? x.hpTo : x.hpFrom + (x.hpTo - x.hpFrom) * EASE['ease-out'](u); x.hpFill.width = Math.max(0.001, cardW() * 0.36 * x.hp); }
      }
      playFx(now);
      const t0 = gpuTrial.frame ? performance.now() : 0;
      app.renderer.render(root);
      gpuTrial.frame?.(performance.now() - t0, app.renderer.name);
      api.dirty = false;
    },
    /** Takes away every bullet and technique (a film ends or starts again). */
    reset() { if (dead) return; brush.begin(); brush.end(); for (const f of fxList) f.s.destroy(); fxList = []; dim.alpha = 0; dim.visible = false; },
    destroy() {
      if (dead) return;
      dead = true; fxList = []; members = [];
      app.destroy({ removeView: true }, { children: true });
      for (const t of made) t.destroy(true);
      made.clear(); texCache.clear(); looks.clear(); urls.clear(); cuts.clear();
    },
  };
  return api;
}
export type RaidStage = Awaited<ReturnType<typeof createRaidStage>>;
