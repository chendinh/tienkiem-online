// The fight of Hành trình on WebGL: the two fighters (round faces on a phone, tall portraits on a wide screen), their lunge, flinch and fall, the Linh Sủng and the
// pictures of the techniques. The DOM of components/BattleStage.tsx stays the source of truth: it lays out the boxes, names the pictures and their states and takes the
// clicks; this canvas mirrors them (`sync`) and marks each box it draws with data-gl, which hides the DOM picture (app/ds/game.css). A picture that does not load is
// not marked, so the DOM keeps showing it. One of these lives as long as the game (components/raidgl/journeyGl.ts).
import { Application, Container, Sprite, Texture } from 'pixi.js';
import { EASE, bezier, canvas, clamp, easeOf, fxPlayer, keyAt, keysOf, loadImg, textureStore, type Key } from './core';

export type Slot = 'you' | 'foe' | 'pet';
export type Boxes = Record<Slot, HTMLElement | null>;
interface Box { x: number; y: number; w: number; h: number }
interface Look { src: string; box: Box; color: string; wide: boolean; face: boolean; mut: boolean; gold: string }
const PAD = 90;   // room round a box for its glow (the largest: 0 0 80px 8px of the winner's halo)
const DOWN_MS = 900, DOWN = bezier(0.34, 1.4, 0.5, 1), HALO_MS = 1800, BOB_MS = 3800;

// a hex colour with an opacity (what color-mix(..., transparent) did)
const fade = (hex: string, a: number) => { const n = parseInt(hex.slice(1, 7), 16); return /^#[0-9a-f]{6}/i.test(hex) ? `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})` : hex; };
const mixed = (hex: string, share: number, base: [number, number, number]) => { const n = parseInt(hex.slice(1, 7), 16); if (!/^#[0-9a-f]{6}/i.test(hex)) return `rgb(${base})`; return `rgb(${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v * share + base[i] * (1 - share)))})`; };
// round (a circle) or the card of a wide screen (16px 4px 16px 4px)
function shape(g: CanvasRenderingContext2D, w: number, h: number, wide: boolean, grow = 0) {
  g.beginPath();
  if (!wide) { g.ellipse(w / 2, h / 2, w / 2 + grow, h / 2 + grow, 0, 0, Math.PI * 2); return; }
  const a = Math.max(0, 16 + grow), b = Math.max(0, 4 + grow), x = -grow, y = -grow, W = w + grow * 2, H = h + grow * 2;
  g.moveTo(x + a, y); g.arcTo(x + W, y, x + W, y + H, b); g.arcTo(x + W, y + H, x, y + H, a); g.arcTo(x, y + H, x, y, b); g.arcTo(x, y, x + W, y, a); g.closePath();
}
/** An outer box-shadow alone: `blur` and `spread` as CSS writes them. */
function glow(w: number, h: number, res: number, wide: boolean, shadows: [number, number, string][]): HTMLCanvasElement {
  const c = canvas((w + PAD * 2) * res, (h + PAD * 2) * res), g = c.getContext('2d')!, far = 4000;
  g.scale(res, res);
  for (const [blur, spread, color] of shadows) {
    g.save(); g.shadowColor = color; g.shadowBlur = blur * res; g.shadowOffsetX = far * res;
    g.translate(PAD - far, PAD); shape(g, w, h, wide, spread); g.fillStyle = '#000'; g.fill(); g.restore();
  }
  // nothing of it under the box itself
  g.globalCompositeOperation = 'destination-out'; g.translate(PAD, PAD); shape(g, w, h, wide); g.fill();
  return c;
}
/** The box of a fighter (.stFig): its background, the picture covering it, the inner shadow and the border; `down` is the fallen one (grey, dim). */
function card(im: HTMLImageElement, o: Look, res: number, down: boolean): HTMLCanvasElement {
  const { w, h } = o.box, c = canvas(w * res, h * res), g = c.getContext('2d')!, border = o.wide ? 1 : 2;
  g.scale(res, res); g.imageSmoothingQuality = 'high';
  g.save(); shape(g, w, h, o.wide); g.clip();
  if (o.wide) {
    g.fillStyle = 'rgb(5,12,18)'; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h); g.scale(w * 0.75, h * 1.1);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, mixed(o.color, 0.3, [5, 12, 18])); gr.addColorStop(0.75, 'rgb(5,12,18)');
    g.fillStyle = gr; g.fillRect(-1, -1.2, 2, 1.4); g.restore();
  } else {
    const gr = g.createRadialGradient(w * 0.35, h * 0.28, 0, w * 0.35, h * 0.28, Math.hypot(w, h) * 0.75); gr.addColorStop(0, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  // object-fit: cover in the box inside the border; object-position: top (phone), 50% 8% or 20% (wide); the full-length portrait of a Tu Sĩ is zoomed on its head
  const iw = w - border * 2, ih = h - border * 2, k = Math.max(iw / im.naturalWidth, ih / im.naturalHeight), dw = im.naturalWidth * k, dh = im.naturalHeight * k;
  const py = o.wide ? (o.face ? 0.2 : 0.08) : 0;
  g.save();
  if (o.face && !o.wide) { g.translate(border + iw * 0.5, border + ih * 0.11); g.scale(2.2, 2.2); g.translate(-(border + iw * 0.5), -(border + ih * 0.11)); }
  g.drawImage(im, border + (iw - dw) * 0.5, border + (ih - dh) * py, dw, dh);
  g.restore();
  // inset 0 0 14px: a dark ring just outside, throwing its shadow inwards
  g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = (o.wide ? 18 : 14) * res; g.lineWidth = 20; shape(g, w, h, o.wide, 10); g.strokeStyle = '#000'; g.stroke(); g.restore();
  g.restore();
  shape(g, w, h, o.wide, -border / 2); g.lineWidth = border; g.strokeStyle = fade(o.color, o.wide ? 0.6 : 0.65); g.stroke();
  if (down) {   // grayscale(1) brightness(0.7), done on the pixels (Safari has no canvas filter)
    const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
    for (let i = 0; i < px.length; i += 4) { const v = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) * 0.7; px[i] = px[i + 1] = px[i + 2] = v; }
    g.putImageData(d, 0, 0);
  }
  return c;
}
/** The Linh Sủng's round painting (.stPet .petPic), plain or with the glow of its colour while it acts. */
function painting(im: HTMLImageElement, o: Look, res: number, on: boolean): HTMLCanvasElement {
  const { w, h } = o.box, c = canvas((w + PAD * 2) * res, (h + PAD * 2) * res), g = c.getContext('2d')!;
  g.scale(res, res);
  const under = glow(w, h, res, false, on ? [[40, 0, fade(o.color, 0.5)], [22, 0, o.color], [0, 2, o.color]] : [[8, 0, 'rgba(0,0,0,0.5)'], [12, 0, 'rgba(239,229,207,0.3)'], [0, 2, 'rgba(239,229,207,0.35)']]);
  g.drawImage(under, 0, 0, w + PAD * 2, h + PAD * 2);
  g.translate(PAD, PAD); g.imageSmoothingQuality = 'high';
  g.save(); shape(g, w, h, false); g.clip();
  const k = Math.max(w / im.naturalWidth, h / im.naturalHeight); g.drawImage(im, (w - im.naturalWidth * k) / 2, (h - im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k);
  g.restore();
  shape(g, w, h, false, -0.75); g.lineWidth = 1.5; g.strokeStyle = 'rgba(58,47,34,0.85)'; g.stroke();
  return c;
}

interface Anim { keys: Key[]; start: number; dur: number; ease: (x: number) => number }
interface Actor {
  el: HTMLElement | null; key: string; box: Box | null;
  node: Container; glow: Sprite; halo: Sprite; halo2: Sprite; body: Sprite; grey: Sprite; lit: [Sprite, Sprite];
  down: boolean; downAt: number; win: boolean; winAt: number; on: boolean; onAt: number; anim: Anim | null;
}

export async function createJourneyStage() {
  const app = new Application();
  // WebGL only: without it this throws and the fight stays plain DOM
  await app.init({ preference: ['webgl'], backgroundAlpha: 0, antialias: false, autoStart: false, autoDensity: true, resolution: 2, width: 320, height: 180, powerPreference: 'low-power' });
  app.canvas.className = 'stGlCanvas'; app.canvas.setAttribute('aria-hidden', 'true');
  let dead = false, lost = false, W = 320, H = 180, res = 2, onLost: (() => void) | null = null;
  app.canvas.addEventListener('webglcontextlost', () => { if (dead) return; lost = true; unmark(); onLost?.(); });

  const store = textureStore(), skills = new Container();
  const fx = fxPlayer(skills, store, () => !dead);
  const actor = (add: boolean): Actor => {
    const node = new Container();
    const g = new Sprite(), halo = new Sprite(), halo2 = new Sprite(), body = new Sprite(), grey = new Sprite(), lit: [Sprite, Sprite] = [new Sprite(), new Sprite()];
    for (const s of [g, halo, halo2, body, grey, ...lit]) { s.anchor.set(0.5); s.visible = false; node.addChild(s); }
    if (add) for (const s of lit) s.blendMode = 'add';
    return { el: null, key: '', box: null, node, glow: g, halo, halo2, body, grey, lit, down: false, downAt: -1e9, win: false, winAt: 0, on: false, onAt: -1e9, anim: null };
  };
  const actors: Record<Slot, Actor> = { you: actor(true), foe: actor(true), pet: actor(true) };
  app.stage.addChild(actors.you.node, actors.pet.node, actors.foe.node, skills);

  // the pictures and what is baked from them: kept for the fights to come, a few dozen at most
  const images = new Map<string, Promise<HTMLImageElement | null>>(), baked = new Map<string, Texture>();
  const image = (src: string) => { let p = images.get(src); if (!p) { p = loadImg(src); images.set(src, p); } return p; };
  const bake = (key: string, make: () => HTMLCanvasElement) => { let t = baked.get(key); if (!t) { t = store.fresh(make()); baked.set(key, t); } return t; };
  const trim = () => {
    if (baked.size <= 40) return;
    const used = new Set(Object.values(actors).flatMap((a) => [a.glow, a.halo, a.halo2, a.body, a.grey, ...a.lit].map((s) => s.texture)));
    for (const [k, t] of baked) if (!used.has(t)) { store.drop(t); baked.delete(k); }
  };
  const show = (s: Sprite, t: Texture, w: number, h: number) => { s.texture = t; s.setSize(w, h); s.visible = true; };

  const mark = (a: Actor) => { if (a.el && !lost) a.el.dataset.gl = '1'; };
  function unmark() { for (const a of Object.values(actors)) if (a.el) delete a.el.dataset.gl; }

  const dress = (slot: Slot, a: Actor, o: Look, im: HTMLImageElement) => {
    const { w, h } = o.box, size = `${Math.round(w)}x${Math.round(h)}@${res}`, id = `${o.src}|${size}|${o.color}|${o.wide}|${o.face}`;
    if (slot === 'pet') {
      show(a.body, bake(`p|${id}`, () => painting(im, o, res, false)), w + PAD * 2, h + PAD * 2);
      show(a.grey, bake(`P|${id}`, () => painting(im, o, res, true)), w + PAD * 2, h + PAD * 2);
      for (const s of [a.glow, a.halo, a.halo2, ...a.lit]) s.visible = false;
    } else {
      const shadow: [number, number, string][] = o.mut ? [[28, -2, o.gold]] : [[22, o.wide ? -6 : -4, o.color]];
      show(a.glow, bake(`g|${size}|${o.wide}|${o.mut}|${o.color}`, () => glow(w, h, res, o.wide, shadow)), w + PAD * 2, h + PAD * 2);
      show(a.halo, bake(`h|${size}|${o.wide}`, () => glow(w, h, res, o.wide, [[22, -2, o.gold]])), w + PAD * 2, h + PAD * 2);
      show(a.halo2, bake(`H|${size}|${o.wide}`, () => glow(w, h, res, o.wide, [[80, 8, fade(o.gold, 0.4)], [40, 4, o.gold]])), w + PAD * 2, h + PAD * 2);
      const body = bake(`c|${id}`, () => card(im, o, res, false));
      show(a.body, body, w, h);
      show(a.grey, bake(`d|${id}`, () => card(im, o, res, true)), w, h);
      for (const s of a.lit) show(s, body, w, h);
    }
    mark(a);
  };

  // where a box sits in the stage, unmoved by its transforms
  const boxOf = (el: HTMLElement, stage: HTMLElement): Box => {
    let x = 0, y = 0;
    for (let n: HTMLElement | null = el; n && n !== stage; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  };

  const api = {
    sink: fx.sink,
    preload: fx.preload,
    lost: () => lost || dead,
    /** Moves the canvas into the stage of a fight; `gone` is called if the browser takes the context back while it plays. */
    attach(host: HTMLElement, gone: () => void) { onLost = gone; host.appendChild(app.canvas); },
    /** Reads the boxes, pictures and states from the DOM. Called after every change of the fight and of the size. */
    sync(stage: HTMLElement, els: Boxes, wide: boolean, resolution: number) {
      if (dead || lost) return;
      const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
      if (w !== W || h !== H || resolution !== res) { W = w; H = h; res = resolution; app.renderer.resize(W, H, res); }
      const css = getComputedStyle(stage), gold = css.getPropertyValue('--gold-300').trim() || '#eed08a';
      const now = performance.now();
      for (const slot of ['you', 'foe', 'pet'] as const) {
        const a = actors[slot], el = els[slot], img = el?.querySelector('img');
        if (a.el && a.el !== el) delete a.el.dataset.gl;
        a.el = el;
        if (!el || !img) { a.node.visible = false; a.key = ''; if (el) delete el.dataset.gl; continue; }   // no picture (an emblem instead): the DOM shows it
        const box = boxOf(el, stage); if (!box.w || !box.h) continue;
        const first = !a.box;
        a.box = box;
        const down = el.classList.contains('down'), win = el.classList.contains('win'), on = el.classList.contains('on');
        if (down !== a.down) { a.down = down; a.downAt = first ? -1e9 : now; }
        if (win !== a.win) { a.win = win; a.winAt = now; }
        if (on !== a.on) { a.on = on; a.onAt = now; }
        const color = (el.style.getPropertyValue('--el') || (slot === 'pet' ? el.style.getPropertyValue('--pc') : '')).trim() || gold;
        const o: Look = { src: img.getAttribute('src') || '', box, color, wide, face: img.classList.contains('stFace'), mut: el.classList.contains('mut'), gold };
        const key = `${o.src}|${box.w}x${box.h}@${res}|${color}|${wide}|${o.mut}`;
        if (key === a.key) { if (a.node.visible) mark(a); continue; }
        a.key = key;
        void image(o.src).then((im) => {
          if (dead || a.key !== key) return;
          if (!im) { a.node.visible = false; delete el.dataset.gl; return; }
          // a picture that cannot be drawn stays on the DOM
          try { a.node.visible = true; dress(slot, a, o, im); trim(); } catch { a.node.visible = false; delete el.dataset.gl; }
          api.dirty = true;
        });
      }
      api.dirty = true;
    },
    /** What was element.animate on a fighter or the Linh Sủng: the same keyframes and options. */
    animate(slot: Slot, frames: Keyframe[], o: KeyframeAnimationOptions) {
      actors[slot].anim = { keys: keysOf(frames), start: performance.now(), dur: Number(o.duration) || 1, ease: easeOf(o.easing) };
    },
    drawn: (slot: Slot) => !!actors[slot].el?.dataset.gl,
    dirty: true,
    /** Something is moving fast (a lunge, a flinch, a fall, a technique): worth every frame of the screen. The bob and the winner's halo are slow. */
    busy(now: number) { return fx.busy() || Object.values(actors).some((a) => a.anim !== null || now - a.downAt < DOWN_MS); },
    /** One frame. `still`: the Linh Sủng does not bob; `bare`: no technique pictures (a window is over the stage). */
    render(now: number, still: boolean, bare: boolean) {
      if (dead || lost) return;
      for (const slot of ['you', 'foe', 'pet'] as const) {
        const a = actors[slot], b = a.box; if (!b) continue;
        let x = 0, y = 0, r = 0, s = 1, bright = 1, alpha = 1;
        // the fall (.stFig.down): 900 ms to its place, a little past it and back
        const t = clamp((now - a.downAt) / DOWN_MS, 0, 1), d = a.down ? DOWN(t) : 1 - DOWN(t), dim = a.down ? EASE['ease-out'](t) : 1 - EASE['ease-out'](t);
        if (slot !== 'pet') { y += 14 * d; r += ((slot === 'foe' ? 14 : -14) * d * Math.PI) / 180; s *= 1 - 0.08 * d; alpha = 1 - 0.7 * dim; }
        else if (!still) y -= 4 * EASE['ease-in-out'](1 - Math.abs(((now % BOB_MS) / BOB_MS) * 2 - 1));
        const an = a.anim;
        if (an) {
          const p = (now - an.start) / an.dur;
          if (p >= 1) a.anim = null;
          else {   // an animation takes the place of the box's own transform and filter, as in CSS
            const k = keyAt(an.keys, an.ease(clamp(p, 0, 1)));
            x = k.tx; y = k.ty + (slot === 'pet' ? y : 0); r = k.r; s = k.sx; bright = k.bright;
          }
        }
        a.node.position.set(b.x + b.w / 2 + x, b.y + b.h / 2 + y); a.node.rotation = r; a.node.scale.set(s); a.node.alpha = alpha;
        if (slot === 'pet') { const u = clamp((now - a.onAt) / 400, 0, 1); a.grey.alpha = a.on ? u : 1 - u; a.body.alpha = 1 - a.grey.alpha; continue; }
        a.grey.alpha = dim; a.grey.visible = dim > 0.004;
        // brightness above 1: the picture added to itself
        a.lit[0].alpha = clamp(bright - 1, 0, 1); a.lit[1].alpha = clamp(bright - 2, 0, 1);
        for (const l of a.lit) l.visible = l.alpha > 0.004;
        const halo = a.win ? EASE['ease-in-out'](1 - Math.abs((((now - a.winAt) % HALO_MS) / HALO_MS) * 2 - 1)) : 0;
        a.glow.visible = !a.win; a.halo.visible = a.win; a.halo2.visible = a.win; a.halo.alpha = 1 - halo; a.halo2.alpha = halo;
      }
      skills.visible = !bare;
      fx.play(now);
      app.renderer.render(app.stage);
      api.dirty = false;
    },
    /** A fight leaves the screen: its effects and figures go, the canvas waits for the next one. */
    detach() {
      if (dead) return;
      onLost = null; fx.clear(); unmark();
      for (const a of Object.values(actors)) { a.el = null; a.box = null; a.key = ''; a.anim = null; a.down = a.win = a.on = false; a.downAt = a.onAt = -1e9; a.node.visible = false; }
      app.canvas.remove();
    },
    destroy() {
      if (dead) return;
      api.detach(); dead = true;
      fx.forget(); app.destroy({ removeView: true }, { children: true }); store.destroy(); baked.clear(); images.clear();
    },
  };
  return api;
}
export type JourneyStage = Awaited<ReturnType<typeof createJourneyStage>>;
