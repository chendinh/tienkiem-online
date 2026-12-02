// Câu Cá Linh Thú on WebGL: one PixiJS canvas for the whole sea. Loaded only by the browser, only on the fishing page (components/minigames/Fishing.tsx imports it dynamically).
// Smoothness rules (the journey once stuttered on a canvas because textures were made while playing, see the notes on Phó Bản):
//  - every texture is made and uploaded BEFORE the first cast (pictures, waves, glints, rings, drops, the float): nothing is baked during play;
//  - nothing is redrawn per frame except the one fishing line; everything else only changes position, scale, rotation or alpha;
//  - no filters (shadows are tinted sprites), resolution at most 2, a delta cap so a slow frame never jumps the game ahead.
// The DOM keeps the words: hints, the result card, the book.
import { Application, Container, Graphics, Sprite, Text, Texture, TilingSprite } from 'pixi.js';

export interface Species { id: string; cm: number; el: string }
export interface Fish { sp: string; mut: boolean; cm: number; d: number }
export type Phase = 'idle' | 'charge' | 'cast' | 'wait' | 'bite' | 'reel' | 'won' | 'lost';
export interface Events { phase(p: Phase): void; msg(text: string): void; won(f: Fish): void }
export interface Opts { species: Species[]; art: (id: string, mut: boolean) => string; sea: string; reduced: boolean }

const TAU = Math.PI * 2;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const CHARGE_MS = 1400;
const tri = (ms: number) => { const t = (ms % CHARGE_MS) / CHARGE_MS; return t < 0.5 ? t * 2 : 2 - t * 2; };
const easeOut = (t: number) => 1 - (1 - t) ** 3, easeIn = (t: number) => t * t * t, easeIO = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// the pictures of the creatures are squares with a scene behind them: for the fish that jumps out of the water they are cut into a round medal once, here
const roundCrop = (im: HTMLImageElement, ring: string) => {
  const c = canvas(192, 192), g = c.getContext('2d')!;
  g.save(); g.beginPath(); g.arc(96, 96, 90, 0, TAU); g.clip(); g.drawImage(im, 0, 0, 192, 192); g.restore();
  g.lineWidth = 7; g.strokeStyle = ring; g.beginPath(); g.arc(96, 96, 90, 0, TAU); g.stroke();
  return c;
};
const loadImg = (src: string) => new Promise<HTMLImageElement | null>((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });

interface Tw { t: number; dur: number; step: (k: number) => void; done?: () => void; ease: (t: number) => number }
interface Drop { s: Sprite; vx: number; vy: number; life: number; max: number }
interface Ring { s: Sprite; t: number; dur: number; big: boolean; active: boolean }

export class FishScene {
  private app!: Application;
  private ev: Events; private o: Opts;
  private w = 360; private h = 640;
  private tex = new Map<string, Texture>(); private owned: Texture[] = [];
  // layers
  private bg!: Sprite; private water!: Sprite; private waves: { s: TilingSprite; speed: number; y: number; k: number }[] = []; private glints: { s: Sprite; ph: number; sp: number }[] = [];
  private rod = new Container(); private rodG = new Graphics();
  private lineG = new Graphics(); private floatC = new Container(); private bob!: Sprite; private bang!: Text;
  private shadow!: Sprite; private jump!: Sprite; private rings: Ring[] = []; private drops: Drop[] = [];
  private barC = new Container(); private powerC = new Container(); private powerFill!: Sprite; private reelC = new Container(); private zone1!: Sprite; private zone2!: Sprite; private mark!: Sprite; private prog!: Sprite; private progBack!: Sprite;
  // state
  phase: Phase = 'idle';
  private clock = 0; private tws: Tw[] = []; private jobs: { at: number; fn: () => void }[] = [];
  private chargeAt = 0; private power = 0; private fish: Fish | null = null; private tg = { x: 0, y: 0, s: 1 };
  private holding = false; private reelS = { m: 0.5, p: 0.38, t: 0, z: 0.5, zoneW: 0.3, d: 0, a1: 0, a2: 0, f1: 1, f2: 2, amp: 0.3 };
  private fl = { x: 0, y: 0, s: 1, dip: 0, vis: 0 };   // the float: position, size, how far it sank, its alpha
  private shake = 0; private dead = false;

  static async create(host: HTMLElement, ev: Events, o: Opts) { const s = new FishScene(ev, o); await s.init(host); return s; }
  private constructor(ev: Events, o: Opts) { this.ev = ev; this.o = o; }

  // ── setup ───────────────────────────────────────────────
  private async init(host: HTMLElement) {
    this.w = host.clientWidth || 360; this.h = host.clientHeight || 640;
    const app = this.app = new Application();
    await app.init({ width: this.w, height: this.h, antialias: true, backgroundAlpha: 0, resolution: Math.min(window.devicePixelRatio || 1, 1.5), autoDensity: true, powerPreference: 'high-performance' });
    if (this.dead) { app.destroy(true); return; }
    host.appendChild(app.canvas); app.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
    app.ticker.maxFPS = 60;

    const T = (c: HTMLCanvasElement | HTMLImageElement) => { const t = Texture.from(c as HTMLCanvasElement); this.owned.push(t); return t; };
    // pictures: the sea and the water creatures (small pictures only: a big one would be uploaded in the middle of a catch)
    const [sea, ...fishImgs] = await Promise.all([loadImg(this.o.sea), ...this.o.species.flatMap((s) => [loadImg(this.o.art(s.id, false)), loadImg(this.o.art(s.id, true))])]);
    this.o.species.forEach((s, i) => { const a = fishImgs[i * 2], b = fishImgs[i * 2 + 1]; if (a) this.tex.set(s.id, T(roundCrop(a, '#e4bf55'))); if (b) this.tex.set(s.id + '_m', T(roundCrop(b, '#fff2b8'))); });

    const seaTex = sea ? T(sea) : Texture.WHITE;
    this.bg = new Sprite(seaTex); if (!sea) { this.bg.tint = 0x0a2a3c; }
    // the water: a gradient that is clear at the horizon and deep teal at the bottom
    const gw = canvas(4, 256), g = gw.getContext('2d')!, gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, 'rgba(6,28,42,0)'); gr.addColorStop(0.18, 'rgba(6,34,50,0.55)'); gr.addColorStop(1, 'rgba(3,16,26,0.9)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    this.water = new Sprite(T(gw));
    // wave lines: a strip of soft arcs that tiles sideways
    const wc = canvas(256, 32), c = wc.getContext('2d')!; c.strokeStyle = 'rgba(190,240,255,0.55)'; c.lineWidth = 2; c.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const x = i * 64 + 6; c.globalAlpha = 0.35 + 0.65 * ((i * 37) % 3) / 2; c.beginPath(); c.moveTo(x, 18); c.quadraticCurveTo(x + 26, 8, x + 52, 18); c.stroke(); }
    const waveTex = T(wc);
    [{ y: 0.52, k: 0.5, speed: 7, alpha: 0.35 }, { y: 0.64, k: 0.8, speed: 12, alpha: 0.5 }, { y: 0.8, k: 1.2, speed: 19, alpha: 0.65 }].forEach((p) => {
      const s = new TilingSprite({ texture: waveTex, width: this.w, height: 32 }); s.alpha = p.alpha; this.waves.push({ s, speed: p.speed, y: p.y, k: p.k });
    });
    // glints on the water under the moon: soft dots that twinkle (additive)
    const dc = canvas(32, 32), d = dc.getContext('2d')!, dg = d.createRadialGradient(16, 16, 0, 16, 16, 16); dg.addColorStop(0, 'rgba(255,255,255,1)'); dg.addColorStop(0.35, 'rgba(190,240,255,0.5)'); dg.addColorStop(1, 'rgba(190,240,255,0)'); d.fillStyle = dg; d.fillRect(0, 0, 32, 32);
    const dotTex = T(dc);
    for (let i = 0; i < 12; i++) { const s = new Sprite(dotTex); s.anchor.set(0.5); s.blendMode = 'add'; this.glints.push({ s, ph: Math.random() * TAU, sp: 0.6 + Math.random() * 1.4 }); }
    // ring (ripple), drops
    const rc = canvas(128, 64), r = rc.getContext('2d')!; r.strokeStyle = 'rgba(235,250,255,0.95)'; r.lineWidth = 3; r.beginPath(); r.ellipse(64, 32, 58, 26, 0, 0, TAU); r.stroke();
    const ringTex = T(rc);
    for (let i = 0; i < 9; i++) { const s = new Sprite(ringTex); s.anchor.set(0.5); s.alpha = 0; this.rings.push({ s, t: 0, dur: 1, big: false, active: false }); }
    for (let i = 0; i < 36; i++) { const s = new Sprite(dotTex); s.anchor.set(0.5); s.alpha = 0; s.blendMode = 'add'; this.drops.push({ s, vx: 0, vy: 0, life: 0, max: 1 }); }
    // the float: drawn once into a texture
    const fg = new Graphics();
    fg.moveTo(0, -26).bezierCurveTo(12, -26, 14, -12, 14, -4).lineTo(-14, -4).bezierCurveTo(-14, -12, -12, -26, 0, -26).fill(0xe8483f);
    fg.moveTo(-14, -4).lineTo(14, -4).bezierCurveTo(14, 8, 8, 14, 0, 14).bezierCurveTo(-8, 14, -14, 8, -14, -4).fill(0xf4efe2);
    fg.roundRect(-2.4, 12, 4.8, 12, 2.4).fill(0xe4bf55); fg.circle(-4, -16, 3).fill({ color: 0xffffff, alpha: 0.5 });
    const floatTex = app.renderer.generateTexture({ target: fg, resolution: 2 }); this.owned.push(floatTex); fg.destroy();
    this.bob = new Sprite(floatTex); this.bob.anchor.set(0.5, 0.55);
    this.bang = new Text({ text: '!', style: { fontFamily: 'system-ui, sans-serif', fontSize: 40, fontWeight: '900', fill: '#fff4c2', stroke: { color: '#c0392b', width: 7 } } }); this.bang.anchor.set(0.5, 1); this.bang.visible = false; this.bang.y = -34;
    this.floatC.addChild(this.bob, this.bang); this.floatC.alpha = 0;
    // fish shadow and the jumping fish
    // the shadow under the water is the same dark fish shape for every creature, facing right (drawn once)
    const sg = new Graphics();
    sg.ellipse(0, 0, 48, 20).fill(0x021018); sg.poly([-36, 0, -62, -20, -56, 0, -62, 20]).fill(0x021018); sg.poly([-6, -14, 14, -30, 22, -12]).fill(0x021018); sg.poly([-4, 14, 10, 26, 18, 12]).fill(0x021018);
    const shadowTex = app.renderer.generateTexture({ target: sg, resolution: 1.5 }); this.owned.push(shadowTex); sg.destroy();
    this.shadow = new Sprite(shadowTex); this.shadow.anchor.set(0.5); this.shadow.alpha = 0; this.shadow.scale.set(0.8);
    this.jump = new Sprite(Texture.WHITE); this.jump.anchor.set(0.5); this.jump.alpha = 0;
    // rod: a tapered pole, its base at the right end of the sprite (the corner the hand holds)
    this.rodG.poly([-300, -1, 0, -4.5, 0, 4.5, -300, 1]).fill(0x6b4a2a); this.rodG.poly([-300, -1, -150, -3, -150, 3, -300, 1]).fill(0x8a6238);
    for (let i = 1; i < 5; i++) this.rodG.circle(-300 + i * 62, 0, 2.2).fill(0xe4bf55);
    this.rod.addChild(this.rodG);
    // power bar and reel bar
    const bar = (wd: number) => { const t = new Sprite(Texture.WHITE); t.tint = 0x04121c; t.alpha = 0.7; t.width = wd; t.height = 16; return t; };
    this.powerFill = new Sprite(Texture.WHITE); this.powerFill.tint = 0xe4bf55; this.powerFill.height = 10; this.powerFill.position.set(3, 3);
    const pb = this.powerBack = bar(1); this.powerC.addChild(pb, this.powerFill); this.powerC.visible = false;
    this.progBack = bar(1); this.prog = new Sprite(Texture.WHITE); this.prog.tint = 0x6fd08c; this.prog.height = 6; this.prog.position.set(2, 2);
    const rb = this.reelBack = bar(1); rb.height = 26; this.zone1 = new Sprite(Texture.WHITE); this.zone1.tint = 0x7fe8ff; this.zone1.alpha = 0.28; this.zone1.height = 26;
    this.zone2 = new Sprite(Texture.WHITE); this.zone2.tint = 0xcaf7ff; this.zone2.alpha = 0.85; this.zone2.height = 12; this.zone2.y = 7;
    this.mark = new Sprite(floatTex); this.mark.anchor.set(0.5); this.mark.scale.set(0.8); this.mark.y = 13;
    this.reelC.addChild(this.progBack, this.prog, rb, this.zone1, this.zone2, this.mark); this.reelC.visible = false;
    this.barC.addChild(this.powerC, this.reelC);

    app.stage.addChild(this.bg, this.water, ...this.waves.map((x) => x.s), ...this.glints.map((x) => x.s), this.shadow, ...this.rings.map((x) => x.s), this.lineG, this.floatC, this.rod, this.jump, ...this.drops.map((x) => x.s), this.barC);
    this.layout();
    // upload every texture now (a frame with all of them visible), so the first catch does not stall
    this.shadow.alpha = this.jump.alpha = 0.01; this.floatC.alpha = 0.01; this.bang.visible = true; this.powerC.visible = this.reelC.visible = true;
    for (const t of this.tex.values()) { this.jump.texture = t; app.render(); }
    this.shadow.alpha = this.jump.alpha = 0; this.floatC.alpha = 0; this.bang.visible = false; this.powerC.visible = this.reelC.visible = false;
    app.ticker.add((tk) => this.tick(Math.min(0.05, tk.deltaMS / 1000)));
    this.reset();
  }

  // ── geometry ─────────────────────────────────────────────
  private geo() {
    const { w, h } = this, R = h * 0.5, a = (52 * Math.PI) / 180, B = { x: w * 1.04, y: h * 1.02 };
    return { R, B, tip: { x: B.x - R * Math.cos(a), y: B.y - R * Math.sin(a) }, near: { x: w * 0.7, y: h * 0.86 }, horizon: h * 0.42 };
  }
  private layout() {
    const { w, h } = this, g = this.geo(), tw = this.bg.texture.width, th = this.bg.texture.height;
    const sc = Math.max(w / tw, h / th); this.bg.scale.set(sc); this.bg.position.set(w * 0.5 - tw * sc * 0.36, h * 0.5 - th * sc * 0.5);
    this.water.position.set(0, g.horizon - h * 0.04); this.water.width = w; this.water.height = h - (g.horizon - h * 0.04);
    this.waves.forEach((x) => { x.s.width = w; x.s.y = h * x.y; x.s.scale.y = x.k; x.s.tileScale.set(x.k, 1); });
    this.glints.forEach((x, i) => x.s.position.set(w * (0.18 + (i % 4) * 0.07 + Math.random() * 0.03), g.horizon + 8 + (i / 12) * h * 0.2));
    this.rod.scale.set(g.R / 300); this.rod.position.set(g.B.x, g.B.y);
    const bw = Math.min(w * 0.82, 380), bx = (w - bw) / 2;
    this.powerC.position.set(bx, h - 62); this.powerBack.width = bw; this.powerFill.width = bw - 6;
    this.reelC.position.set(bx, h - 74); this.reelBack.width = bw; this.progBack.width = bw; this.progBack.height = 10; this.progBack.y = -18; this.prog.y = -16; this.prog.height = 6;
    this.bw = bw;
  }
  private bw = 300; private powerBack!: Sprite; private reelBack!: Sprite;
  resize(w: number, h: number) { if (this.dead || (w === this.w && h === this.h)) return; this.w = w; this.h = h; this.app.renderer.resize(w, h); this.layout(); if (this.phase !== 'reel') this.reset(); }

  // ── tiny scheduler: tweens and timed jobs that follow the game clock ──────────
  private tw(dur: number, ease: (t: number) => number, step: (k: number) => void, done?: () => void) { this.tws.push({ t: 0, dur, ease, step, done }); }
  private after(ms: number, fn: () => void) { this.jobs.push({ at: this.clock + ms / 1000, fn }); }
  private cancel() { this.jobs.length = 0; }
  private setPhase(p: Phase) { this.phase = p; this.ev.phase(p); }

  private ring(x: number, y: number, big = false) { const r = this.rings.find((q) => !q.active); if (!r) return; r.active = true; r.t = 0; r.big = big; r.dur = big ? 1.4 : 0.95; r.s.position.set(x, y + 6); }
  private splash(x: number, y: number, n: number, speed: number, tint = 0xd8f6ff) {
    for (let i = 0; i < n; i++) { const d = this.drops.find((q) => q.life <= 0); if (!d) return; const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = speed * (0.5 + Math.random() * 0.7); d.vx = Math.cos(a) * v; d.vy = Math.sin(a) * v; d.max = d.life = 0.5 + Math.random() * 0.4; d.s.position.set(x, y); d.s.tint = tint; d.s.alpha = 1; d.s.scale.set(0.3 + Math.random() * 0.35); }
  }

  // ── main loop ─────────────────────────────────────────────
  private tick(dt: number) {
    if (this.dead) return;
    this.clock += dt;
    for (let i = this.jobs.length - 1; i >= 0; i--) if (this.clock >= this.jobs[i].at) { const j = this.jobs.splice(i, 1)[0]; j.fn(); }
    for (let i = this.tws.length - 1; i >= 0; i--) { const t = this.tws[i]; t.t += dt; const k = clamp(t.t / t.dur); t.step(t.ease(k)); if (k >= 1) { this.tws.splice(i, 1); t.done?.(); } }
    if (!this.o.reduced) {
      this.waves.forEach((x) => { x.s.tilePosition.x -= x.speed * dt; });
      this.glints.forEach((x) => { x.s.alpha = 0.15 + 0.7 * Math.max(0, Math.sin(this.clock * x.sp + x.ph)); x.s.scale.set(0.5 + 0.4 * Math.abs(Math.sin(this.clock * x.sp * 0.7 + x.ph))); });
    }
    // rings and drops
    for (const r of this.rings) if (r.active) { r.t += dt; const k = clamp(r.t / r.dur); r.s.alpha = (1 - k) * 0.85; const s = (r.big ? 1.7 : 0.9) * easeOut(k) + 0.1; r.s.scale.set(s * (this.fl.s * 0.8 + 0.2)); if (k >= 1) { r.active = false; r.s.alpha = 0; } }
    for (const d of this.drops) if (d.life > 0) { d.life -= dt; d.vy += 520 * dt; d.s.x += d.vx * dt; d.s.y += d.vy * dt; d.s.alpha = clamp(d.life / d.max); if (d.life <= 0) d.s.alpha = 0; }
    const p = this.phase;
    // the float rides the water: a slow bob, a dip when a fish touches the bait
    const bobY = Math.sin(this.clock * 2.1) * 2.2 * this.fl.s;
    this.floatC.position.set(this.fl.x, this.fl.y + bobY + this.fl.dip * this.fl.s); this.floatC.scale.set(this.fl.s); this.floatC.alpha = this.fl.vis;
    if (p === 'charge') {
      this.power = tri(performance.now() - this.chargeAt); this.powerFill.scale.x = 1; this.powerFill.width = Math.max(1, (this.bw - 6) * this.power);
      this.powerFill.tint = this.power > 0.8 ? 0xff9a4a : 0xe4bf55;
    }
    if (p === 'reel') this.reelTick(dt);
    if (this.shake > 0) { this.shake -= dt; const a = Math.max(0, this.shake) * 38; this.app.stage.position.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a); if (this.shake <= 0) this.app.stage.position.set(0, 0); }
    // the line follows the float, with a little sag while it is slack
    if (this.lineG.visible) this.drawLine(p === 'reel' ? 0.02 : p === 'cast' ? 0.12 : 0.07);
    if (this.shadow.alpha > 0.01 && p !== 'reel') { this.shadow.rotation = Math.sin(this.clock * 3.2) * 0.1; }
  }
  private lineEnd() { return { x: this.fl.x, y: this.fl.y + this.fl.dip * this.fl.s - 22 * this.fl.s }; }
  private drawLine(sag: number) {
    const g = this.lineG, e = this.lineEnd(), { R, B } = this.geo(), tip = { x: B.x - R * Math.cos(this.rod.rotation), y: B.y - R * Math.sin(this.rod.rotation) }, d = Math.hypot(e.x - tip.x, e.y - tip.y);   // from the tip of the rod as it is bent now
    g.clear(); g.moveTo(tip.x, tip.y).quadraticCurveTo((tip.x + e.x) / 2, (tip.y + e.y) / 2 + d * sag, e.x, e.y).stroke({ width: 1.4, color: 0xf2f6f8, alpha: 0.85 });
  }

  // ── game ──────────────────────────────────────────────────
  reset() {
    this.cancel(); this.tws.length = 0; this.holding = false; this.shake = 0; this.app.stage.position.set(0, 0);
    const g = this.geo(); this.fl.x = g.near.x; this.fl.y = g.near.y; this.fl.s = 1; this.fl.dip = 0; this.fl.vis = 0;
    this.lineG.visible = false; this.shadow.alpha = 0; this.jump.alpha = 0; this.bang.visible = false; this.powerC.visible = this.reelC.visible = false;
    this.rodTo(60, 0.35); this.setPhase('idle');
  }
  private rodAng = 60;
  private rodTo(deg: number, sec: number, ease = easeOut) { const from = this.rodAng; this.rodAng = deg; if (sec <= 0) { this.rod.rotation = (deg * Math.PI) / 180; return; } this.tw(sec, ease, (k) => { this.rod.rotation = (lerp(from, deg, k) * Math.PI) / 180; }); }
  // the rod is drawn pointing left, so a rotation of +deg lifts its tip by deg above the horizontal
  private pickFish(power: number): Fish {
    const sp = this.o.species, lo = Math.min(...sp.map((s) => s.cm)), hi = Math.max(...sp.map((s) => s.cm));
    const target = Math.log(lo * 1.2) + power * (Math.log(hi * 0.7) - Math.log(lo * 1.2));
    const wt = sp.map((s) => Math.exp(-((Math.log(s.cm) - target) ** 2) / (2 * 0.8 ** 2)) + 0.02);
    let r = Math.random() * wt.reduce((a, b) => a + b, 0), i = 0; while (i < wt.length - 1 && r > wt[i]) { r -= wt[i]; i++; }
    const s = sp[i];
    return { sp: s.id, mut: Math.random() < 0.06, cm: Math.max(1, Math.round(s.cm * (0.7 + Math.random() * 0.6))), d: clamp(Math.log(s.cm / lo) / Math.log(hi / lo)) };
  }

  pointerDown() {
    const p = this.phase;
    if (p === 'idle') { this.chargeAt = performance.now(); this.power = 0; this.powerC.visible = true; this.powerFill.width = 1; this.rodTo(88, 0.5, easeOut); this.setPhase('charge'); }
    else if (p === 'wait') this.lose('Giật sớm quá! Cá giật mình bỏ đi.');
    else if (p === 'bite') this.startReel();
    else if (p === 'reel') this.holding = true;
  }
  pointerUp() {
    if (this.phase === 'charge') this.cast(this.power);
    else if (this.phase === 'reel') this.holding = false;
  }

  private cast(power: number) {
    this.powerC.visible = false;
    const f = this.pickFish(power); this.fish = f;
    const { tip } = this.geo(), x = this.w * (0.34 + Math.random() * 0.22), y = this.h * (0.77 - 0.3 * power), s = 1 - 0.4 * power;
    this.tg = { x, y, s };
    this.setPhase('cast'); this.ev.msg('');
    // flick the rod forward, then the float flies out along an arc
    this.rodTo(40, 0.16, easeIn); this.after(170, () => this.rodTo(52, 0.5));
    this.fl.x = tip.x; this.fl.y = tip.y; this.fl.s = 0.8; this.fl.dip = 0; this.fl.vis = 1; this.lineG.visible = true;
    const x0 = tip.x, y0 = tip.y, s0 = 0.8, dur = 0.78, lift = this.h * 0.22;
    this.tw(dur, (t) => t, (k) => { const e = easeOut(k); this.fl.x = lerp(x0, x, e); this.fl.y = lerp(y0, y, e) - Math.sin(k * Math.PI) * lift; this.fl.s = lerp(s0, s, e); }, () => {
      if (this.dead) return; this.fl.y = y; this.ring(x, y, true); this.splash(x, y, 9, 150 * s); this.shake = 0; this.startWait(f);
    });
  }

  private startWait(f: Fish) {
    this.setPhase('wait');
    const { x, y, s } = this.tg, waitMs = 2400 + Math.random() * 3200, k = (0.55 + 1.1 * f.d) * s;
    // the shadow swims in from a side while the float bobs
    const side = Math.random() < 0.5 ? -1 : 1, sx = x + side * this.w * 0.34, sy = y + 22 + Math.random() * 18;
    this.dir = side > 0 ? -1 : 1; this.sizeShadow(k);
    this.shadow.position.set(sx, sy); this.shadow.alpha = 0;
    this.tw(waitMs / 1000, easeIO, (e) => { this.shadow.x = lerp(sx, x, e); this.shadow.y = lerp(sy, y + 16, e); this.shadow.alpha = Math.min(0.55, e * 2.4 * 0.55); });
    const n = Math.random() < 0.7 ? (Math.random() < 0.35 ? 2 : 1) : 0;
    for (let i = 0; i < n; i++) this.after(waitMs * (0.3 + 0.28 * i + Math.random() * 0.12), () => { if (this.phase === 'wait') { this.dip(7, 0.35); this.ring(x, y); } });
    this.after(waitMs, () => {
      if (this.phase !== 'wait') return;
      this.setPhase('bite'); this.dip(16, 0.5); this.ring(x, y, true); this.splash(x, y, 7, 130 * s); this.shake = 0.18; this.bang.visible = true; this.bang.scale.set(0.2);
      this.tw(0.22, (t) => 1 - (1 - t) ** 4 * Math.cos(t * 10), (e) => this.bang.scale.set(0.2 + 0.8 * e)); try { navigator.vibrate?.(35); } catch { /* not every device vibrates */ }
      this.after(820 - 300 * f.d, () => { if (this.phase === 'bite') this.lose('Cá nhả mồi mất rồi: chậm quá!'); });
    });
  }
  private dir = 1;
  private sizeShadow(k: number) { const f = (0.62 * k) ; this.shadow.scale.set(this.dir * f, f); }
  private dip(amount: number, sec: number) { this.tw(sec, (t) => t, (k) => { this.fl.dip = Math.sin(k * Math.PI) * amount; }); }

  private startReel() {
    this.cancel(); this.setPhase('reel'); this.holding = false; this.bang.visible = false;
    const d = this.fish!.d, r = this.reelS; r.d = d; r.m = 0.5; r.p = 0.38; r.t = 0; r.zoneW = clamp(0.36 - 0.17 * d, 0.16, 0.4);
    r.a1 = Math.random() * TAU; r.a2 = Math.random() * TAU; r.f1 = 0.9 + 1.1 * d; r.f2 = 1.9 + 1.6 * d; r.amp = 0.27 + 0.1 * d;
    this.zone1.width = r.zoneW * this.bw + 8; this.zone2.width = r.zoneW * this.bw; this.reelC.visible = true;
    this.rodTo(66, 0.3);
  }
  private reelTick(dt: number) {
    const r = this.reelS, { near } = this.geo(), tg = this.tg;
    r.t += dt;
    const z = 0.5 + r.amp * (0.62 * Math.sin(r.t * r.f1 + r.a1) + 0.38 * Math.sin(r.t * r.f2 + r.a2));
    r.m = clamp(r.m + (this.holding ? 0.85 : -0.8) * dt);
    const inside = Math.abs(r.m - z) < r.zoneW / 2;
    r.p = clamp(r.p + (inside ? 0.2 : -(0.15 + 0.1 * r.d)) * dt);
    this.zone1.x = (z - r.zoneW / 2) * this.bw - 4; this.zone2.x = (z - r.zoneW / 2) * this.bw; this.zone2.alpha = inside ? 0.95 : 0.6;
    this.mark.x = r.m * this.bw; this.prog.width = Math.max(1, (this.bw - 4) * r.p); this.prog.tint = r.p < 0.25 ? 0xff7a5a : 0x6fd08c;
    const sh = inside ? 1.4 : 5;
    this.fl.x = lerp(tg.x, near.x, r.p) + Math.sin(r.t * 40) * sh; this.fl.y = lerp(tg.y, near.y, r.p) + Math.cos(r.t * 33) * sh * 0.5; this.fl.s = lerp(tg.s, 1, r.p);
    const k = (0.55 + 1.1 * r.d) * this.fl.s; this.dir = 1; this.sizeShadow(k); this.shadow.position.set(this.fl.x + Math.sin(r.t * 2.3) * 14, this.fl.y + 18); this.shadow.alpha = 0.55; this.shadow.rotation = Math.sin(r.t * 9) * 0.3;
    if (!inside && Math.random() < dt * 5) { this.ring(this.fl.x, this.fl.y, false); this.splash(this.fl.x, this.fl.y, 2, 100); }
    this.rod.rotation = ((66 + Math.sin(r.t * 14) * (inside ? 0.8 : 2.4)) * Math.PI) / 180;
    if (r.p >= 1) this.win(); else if (r.p <= 0 || r.t > 26) this.lose(r.p <= 0 ? 'Dây đứt rồi! Cá thoát mất.' : 'Cá quá khỏe, thoát mất rồi.');
  }

  private win() {
    const f = this.fish!, { w, h } = this, near = this.geo().near;
    this.cancel(); this.reelC.visible = false; this.setPhase('won'); this.lineG.visible = false; this.fl.vis = 0; this.shadow.alpha = 0;
    this.ring(near.x, near.y, true); this.splash(near.x, near.y, 16, 260);
    const t = this.tex.get(f.sp + (f.mut ? '_m' : '')) || this.tex.get(f.sp) || Texture.WHITE;
    this.jump.texture = t; this.jump.width = this.jump.height = 96; this.jump.alpha = 1;
    const x0 = near.x, y0 = near.y, x1 = w * 0.5, y1 = h * 0.3;
    this.tw(0.85, (t2) => t2, (k) => { const e = easeOut(k); this.jump.x = lerp(x0, x1, e); this.jump.y = lerp(y0, y1, e) - Math.sin(k * Math.PI) * h * 0.16; this.jump.rotation = k * TAU * 1.0; const s = lerp(0.55, 1.5, e); this.jump.width = this.jump.height = 96 * s; this.jump.alpha = 1 - easeIn(Math.max(0, (k - 0.7) / 0.3)); }, () => {
      this.jump.alpha = 0; this.splash(x1, y1, 14, 220, f.mut ? 0xffd86a : 0xd8f6ff); this.rodTo(60, 0.4); this.ev.won(f);
    });
  }
  private lose(text: string) {
    this.cancel(); this.reelC.visible = false; this.bang.visible = false; this.holding = false; this.setPhase('lost'); this.ev.msg(text);
    const { x, y } = this.tg;
    this.splash(x, y, 6, 120); this.tw(0.4, (t) => t, (k) => { this.fl.vis = 1 - k; this.shadow.alpha = 0.55 * (1 - k); this.shadow.x += 2.2; }, () => { this.lineG.visible = false; });
    this.rodTo(60, 0.4);
  }

  destroy() {
    this.dead = true; this.cancel(); this.tws.length = 0;
    try { this.app?.destroy(true, { children: true }); } catch { /* already gone */ }
    this.owned.forEach((t) => { try { t.destroy(true); } catch { /* shared */ } });
  }
}
