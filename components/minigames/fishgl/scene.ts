// Câu Cá Linh Thú on WebGL: one PixiJS canvas for the whole sea. Loaded only by the browser, only on the fishing page (components/minigames/Fishing.tsx imports it dynamically).
// Smoothness rules (the journey once stuttered on a canvas because textures were made while playing, see the notes on Phó Bản):
//  - every texture is made and uploaded BEFORE the first cast (pictures, waves, glints, rings, drops, the float): nothing is baked during play;
//  - nothing is redrawn per frame except the one fishing line; everything else only changes position, scale, rotation or alpha;
//  - no filters (shadows are tinted sprites), resolution at most 2, a delta cap so a slow frame never jumps the game ahead.
// The DOM keeps the words: hints, the result card, the book.
import { Application, Container, Graphics, MeshRope, NineSliceSprite, Point, Sprite, Text, Texture, TilingSprite } from 'pixi.js';

export interface Species { id: string; cm: number; el: string }
export interface Fish { sp: string; mut: boolean; cm: number; d: number; hard: boolean }
export type Phase = 'idle' | 'charge' | 'cast' | 'wait' | 'bite' | 'reel' | 'won' | 'lost';
export interface Events { phase(p: Phase): void; msg(text: string): void; won(f: Fish): void }
export interface Opts { species: Species[]; art: (id: string, mut: boolean) => string; sea: string; reduced: boolean }

const TAU = Math.PI * 2;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const CHARGE_MS = 1400;
const SQ = 0.55;     // how flat the water plane looks from where we stand (a circle on it is this much shorter than wide)
const H_MIN = 10;    // the shortest a rounded fill can be drawn (its two round ends)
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
interface Drop { s: Sprite; vx: number; vy: number; life: number; max: number; g: number }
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
  private fishC = new Container(); private shadow!: MeshRope; private spine: Point[] = [];
  // the fish under the water, simulated on the water plane (y not yet squashed): the nose at (x, y), heading a, speed v, and a chain of joints that follows the nose
  private sw = { mode: 'off' as 'off' | 'seek' | 'bite' | 'hooked' | 'flee', x: 0, y: 0, a: 0, v: 0, turn: 0, f: 0.4, ph: 0, beat: 0.4, kick: 0, t: 0, T: 1, bx: 0, by: 0, dir: 1, aim: 0, fight: false, j: [] as { x: number; y: number }[] };
  private nibbled = false; private tassel = new Container(); private halo!: Sprite; private jump!: Sprite; private rings: Ring[] = []; private drops: Drop[] = [];
  private barC = new Container(); private powerC = new Container(); private powerFill!: NineSliceSprite; private reelC = new Container(); private zone1!: NineSliceSprite; private zone2!: NineSliceSprite; private mark!: Sprite; private prog!: NineSliceSprite; private progBack!: NineSliceSprite;
  private caps: Sprite[] = [];
  // state
  phase: Phase = 'idle';
  private clock = 0; private tws: Tw[] = []; private jobs: { at: number; fn: () => void }[] = [];
  private chargeAt = 0; private power = 0; private fish: Fish | null = null; private tg = { x: 0, y: 0, s: 1 };
  private holding = false; private reelS = { m: 0.5, p: 0.38, t: 0, z: 0.5, zoneW: 0.3, d: 0, a1: 0, a2: 0, f1: 1, f2: 2, amp: 0.3 };
  private fl = { x: 0, y: 0, s: 1, dip: 0, vis: 0 };   // the float: position, size, how far it sank, its alpha
  private shake = 0; private dead = false;
  // extra life of the scene: fireflies, mist, a falling star, fish jumping far away, a flash, a red edge when the line is about to break
  private flies: { s: Sprite; x: number; y: number; sp: number; ph: number; sw: number }[] = []; private mists: { s: Sprite; sp: number }[] = [];
  private star!: Sprite; private flash!: Sprite; private vignette!: Sprite; private rays!: Sprite; private farFish!: Sprite;
  private nextStar = 8; private nextFar = 5; private punchK = 0; private far = { t: -1, x: 0, y: 0, dir: 1 }; private starT = -1; private starFrom = { x: 0, y: 0 };
  private glowTex!: Texture; private sparkAt = 0; private bubbleAt = 0; private lineHot = false;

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
    // soft dot and soft glow (additive pieces of light)
    const dc = canvas(32, 32), d = dc.getContext('2d')!, dg = d.createRadialGradient(16, 16, 0, 16, 16, 16); dg.addColorStop(0, 'rgba(255,255,255,1)'); dg.addColorStop(0.35, 'rgba(190,240,255,0.5)'); dg.addColorStop(1, 'rgba(190,240,255,0)'); d.fillStyle = dg; d.fillRect(0, 0, 32, 32);
    const dotTex = T(dc);
    const lc = canvas(128, 128), l = lc.getContext('2d')!, lg = l.createRadialGradient(64, 64, 0, 64, 64, 64); lg.addColorStop(0, 'rgba(255,255,255,0.9)'); lg.addColorStop(0.4, 'rgba(255,255,255,0.25)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); l.fillStyle = lg; l.fillRect(0, 0, 128, 128);
    const glowTex = this.glowTex = T(lc);
    // the moon's path on the water: thin streaks of light that shimmer (they are only reflections, nothing to touch)
    for (let i = 0; i < 26; i++) { const s2 = new Sprite(dotTex); s2.anchor.set(0.5); s2.blendMode = 'add'; s2.tint = 0xd8f4ff; this.glints.push({ s: s2, ph: Math.random() * TAU, sp: 0.8 + Math.random() * 1.8 }); }
    // fireflies (linh quang) drifting up, mist banks, a falling star, a flash, a red edge, rays behind the fish that was caught
    for (let i = 0; i < 16; i++) { const s2 = new Sprite(glowTex); s2.anchor.set(0.5); s2.blendMode = 'add'; s2.tint = i % 3 ? 0x9fffe0 : 0xffe7a0; this.flies.push({ s: s2, x: Math.random(), y: 0.4 + Math.random() * 0.65, sp: 0.012 + Math.random() * 0.02, ph: Math.random() * TAU, sw: 0.015 + Math.random() * 0.03 }); }
    for (let i = 0; i < 3; i++) { const s2 = new Sprite(glowTex); s2.anchor.set(0.5); s2.tint = 0xb8dcea; s2.alpha = 0.1; this.mists.push({ s: s2, sp: (i % 2 ? -1 : 1) * (6 + i * 3) }); }
    this.star = new Sprite(dotTex); this.star.anchor.set(0.5); this.star.blendMode = 'add'; this.star.alpha = 0; this.star.tint = 0xf2fbff;
    this.flash = new Sprite(Texture.WHITE); this.flash.blendMode = 'add'; this.flash.tint = 0xcfeeff; this.flash.alpha = 0;
    const vc = canvas(64, 64), v = vc.getContext('2d')!, vg = v.createRadialGradient(32, 32, 14, 32, 32, 46); vg.addColorStop(0, 'rgba(220,40,30,0)'); vg.addColorStop(1, 'rgba(220,40,30,0.85)'); v.fillStyle = vg; v.fillRect(0, 0, 64, 64);
    this.vignette = new Sprite(T(vc)); this.vignette.alpha = 0;
    this.rays = new Sprite(glowTex); this.rays.anchor.set(0.5); this.rays.blendMode = 'add'; this.rays.alpha = 0; this.rays.tint = 0xffe9a0;
    // ring (ripple), drops
    const rc = canvas(128, 64), r = rc.getContext('2d')!; r.strokeStyle = 'rgba(235,250,255,0.95)'; r.lineWidth = 3; r.beginPath(); r.ellipse(64, 32, 58, 26, 0, 0, TAU); r.stroke();
    const ringTex = T(rc);
    for (let i = 0; i < 9; i++) { const s = new Sprite(ringTex); s.anchor.set(0.5); s.alpha = 0; this.rings.push({ s, t: 0, dur: 1, big: false, active: false }); }
    for (let i = 0; i < 90; i++) { const s = new Sprite(dotTex); s.anchor.set(0.5); s.alpha = 0; s.blendMode = 'add'; this.drops.push({ s, vx: 0, vy: 0, life: 0, max: 1, g: 1 }); }
    // the float: drawn once into a texture
    const fg = new Graphics();
    const petal = (ang: number, len: number, wid: number, color: number, al = 1) => {
      const c = Math.cos(ang), sn = Math.sin(ang), q = (x: number, y: number): [number, number] => [x * c - y * sn, x * sn + y * c];
      fg.moveTo(...q(0, 0)).bezierCurveTo(...q(-wid, -len * 0.25), ...q(-wid * 0.9, -len * 0.8), ...q(0, -len)).bezierCurveTo(...q(wid * 0.9, -len * 0.8), ...q(wid, -len * 0.25), ...q(0, 0)).fill({ color, alpha: al });
    };
    fg.ellipse(0, 7, 26, 8.5).fill(0x1f6b50); fg.ellipse(0, 6, 24, 7.5).fill(0x2f8f6a); fg.ellipse(0, 6, 24, 7.5).stroke({ width: 1.4, color: 0x8ff0c0, alpha: 0.8 });
    fg.moveTo(0, 6).lineTo(-18, 3).moveTo(0, 6).lineTo(18, 3).moveTo(0, 6).lineTo(0, 12).stroke({ width: 0.8, color: 0x8ff0c0, alpha: 0.5 });
    petal(-1.1, 21, 7, 0xe58fb0); petal(1.1, 21, 7, 0xe58fb0); petal(-0.55, 25, 8, 0xf4b5cf); petal(0.55, 25, 8, 0xf4b5cf); petal(0, 28, 8.5, 0xffe3ee); petal(0, 20, 4.5, 0xffffff, 0.7);
    fg.circle(0, -3, 3.4).fill(0xffd86a); fg.circle(0, -3, 3.4).stroke({ width: 1, color: 0xfff2b8 });
    const floatTex = app.renderer.generateTexture({ target: fg, resolution: 2 }); this.owned.push(floatTex); fg.destroy();
    this.bob = new Sprite(floatTex); this.bob.anchor.set(0.5, 0.78);
    this.halo = new Sprite(glowTex); this.halo.anchor.set(0.5); this.halo.blendMode = 'add'; this.halo.tint = 0xffb8d8; this.halo.alpha = 0.5; this.halo.scale.set(0.9); this.halo.y = -14;
    this.bang = new Text({ text: '!', style: { fontFamily: 'system-ui, sans-serif', fontSize: 40, fontWeight: '900', fill: '#fff4c2', stroke: { color: '#c0392b', width: 7 } } }); this.bang.anchor.set(0.5, 1); this.bang.visible = false; this.bang.y = -44;
    this.floatC.addChild(this.halo, this.bob, this.bang); this.floatC.alpha = 0;
    // fish shadow and the jumping fish
    // the shadow under the water is the same dark fish shape for every creature, facing right (drawn once)
    const sg = new Graphics();
    sg.ellipse(0, 0, 48, 20).fill(0x021018); sg.poly([-36, 0, -62, -20, -56, 0, -62, 20]).fill(0x021018); sg.poly([-6, -14, 14, -30, 22, -12]).fill(0x021018); sg.poly([-4, 14, 10, 26, 18, 12]).fill(0x021018);
    const shadowTex = app.renderer.generateTexture({ target: sg, resolution: 1.5 }); this.owned.push(shadowTex); sg.destroy();
    // the dark fish under the water bends along a spine, so it swims with a body wave (head to the right in the picture)
    // drawn through a canvas shadow (works on every browser, unlike ctx.filter): soft edges, so it reads as a body under the water and not as a sticker on it
    const fc = canvas(200, 84), fq = fc.getContext('2d')!;
    fq.translate(20 - 1000, 14); fq.shadowOffsetX = 1000; fq.shadowBlur = 5; fq.shadowColor = 'rgba(3,22,32,1)';
    fq.fillStyle = '#000'; fq.beginPath(); fq.moveTo(158, 28); fq.bezierCurveTo(146, 12, 118, 8, 86, 10); fq.bezierCurveTo(62, 12, 44, 18, 32, 26); fq.lineTo(4, 5); fq.quadraticCurveTo(14, 28, 4, 51); fq.lineTo(32, 30);
    fq.bezierCurveTo(44, 38, 62, 44, 86, 46); fq.bezierCurveTo(118, 48, 146, 44, 158, 28); fq.fill();
    fq.beginPath(); fq.moveTo(100, 12); fq.quadraticCurveTo(112, 0, 126, 5); fq.lineTo(110, 14); fq.fill(); fq.beginPath(); fq.moveTo(104, 44); fq.quadraticCurveTo(114, 54, 124, 50); fq.lineTo(112, 42); fq.fill();
    for (let i = 0; i < 14; i++) this.spine.push(new Point(-100 + i * (200 / 13), 0));
    this.shadow = new MeshRope({ texture: T(fc), points: this.spine });
    // the fish lies on the water plane, which we see at a slant: the container squashes it in depth, the body turns inside it
    this.fishC.addChild(this.shadow); this.fishC.alpha = 0; this.fishC.scale.set(0.5, 0.5 * SQ);
    this.farFish = new Sprite(shadowTex); this.farFish.anchor.set(0.5); this.farFish.alpha = 0; this.farFish.scale.set(0.16);
    this.jump = new Sprite(Texture.WHITE); this.jump.anchor.set(0.5); this.jump.alpha = 0;
    // rod: a tapered pole, its base at the right end of the sprite (the corner the hand holds)
    // a bamboo rod: green segments with dark joints, a grip wrapped in red silk and gold, a jade cap, a gold ring at the tip, a tassel with a jade bead
    const RG = this.rodG, wAt = (x: number) => 1.1 + (x + 300) / 300 * 4.6;
    for (let i = 0; i < 6; i++) { const x0 = -300 + i * 40, x1 = i === 5 ? -60 : x0 + 40; RG.poly([x0, -wAt(x0), x1, -wAt(x1), x1, wAt(x1), x0, wAt(x0)]).fill(i % 2 ? 0x8fa244 : 0x9db34f); RG.poly([x0, -wAt(x0), x1, -wAt(x1), x1, -wAt(x1) * 0.2, x0, -wAt(x0) * 0.2]).fill({ color: 0xd8e88a, alpha: 0.35 }); if (i) RG.rect(x0 - 1.2, -wAt(x0) - 0.8, 2.4, wAt(x0) * 2 + 1.6).fill(0x4b5a20); }
    RG.poly([-60, -wAt(-60), 0, -wAt(0), 0, wAt(0), -60, wAt(-60)]).fill(0x8b1e24);
    for (let i = 0; i < 5; i++) RG.rect(-56 + i * 13, -wAt(-30) - 0.6, 3.2, wAt(-30) * 2 + 1.2).fill(0xe4bf55);
    RG.circle(0, 0, 7).fill(0x57d6a0).circle(0, 0, 7).stroke({ width: 1.6, color: 0xe4bf55 }); RG.circle(-2, -2, 2).fill({ color: 0xffffff, alpha: 0.6 });
    RG.circle(-300, 0, 3.2).stroke({ width: 1.6, color: 0xe4bf55 });
    const TG = new Graphics();   // hangs from the grip, always pointing down (counter-rotated every frame)
    TG.circle(0, 0, 2.6).fill(0xe4bf55); TG.moveTo(0, 2).lineTo(0, 10).stroke({ width: 1.4, color: 0xc83a3a }); TG.circle(0, 14, 5).fill(0x57d6a0).circle(0, 14, 5).stroke({ width: 1, color: 0xe4bf55 });
    TG.poly([-3.5, 19, 3.5, 19, 5.5, 44, -5.5, 44]).fill(0xc83a3a); for (let i = -1; i <= 1; i++) TG.moveTo(i * 2.4, 22).lineTo(i * 3.6, 50).stroke({ width: 1, color: i ? 0xe4bf55 : 0xff7a6a });
    this.tassel.addChild(TG); this.tassel.position.set(-66, 4); this.rod.addChild(this.tassel);
    this.rod.addChild(this.rodG);
    // power bar and reel bar
    // the bars: rounded pills baked once (2x pixels) and stretched in the middle only (nine-slice), a jade bead at each end
    const PX = 2, pillTex = (wd: number, ht: number, paint: (g: CanvasRenderingContext2D, wd: number, ht: number) => void) => {
      const c2 = canvas(wd * PX, ht * PX), g2 = c2.getContext('2d')!; g2.scale(PX, PX); paint(g2, wd, ht);
      const t = Texture.from({ resource: c2, resolution: PX }); this.owned.push(t); return t;
    };
    const pill = (g2: CanvasRenderingContext2D, x: number, y: number, wd: number, ht: number) => { const r = ht / 2; g2.beginPath(); g2.moveTo(x + r, y); g2.lineTo(x + wd - r, y); g2.arc(x + wd - r, y + r, r, -Math.PI / 2, Math.PI / 2); g2.lineTo(x + r, y + ht); g2.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5); g2.closePath(); };
    const frame = (ht: number) => pillTex(ht * 2 + 4, ht, (g2, wd, h2) => {
      pill(g2, 1, 1, wd - 2, h2 - 2); const gr2 = g2.createLinearGradient(0, 0, 0, h2); gr2.addColorStop(0, 'rgba(2,10,16,0.92)'); gr2.addColorStop(1, 'rgba(10,30,40,0.88)'); g2.fillStyle = gr2; g2.fill();
      g2.lineWidth = 1.4; g2.strokeStyle = 'rgba(228,191,85,0.85)'; g2.stroke();
      pill(g2, 3.2, 3.2, wd - 6.4, h2 - 6.4); g2.lineWidth = 0.8; g2.strokeStyle = 'rgba(228,191,85,0.22)'; g2.stroke();
    });
    // white fills, coloured by tint: lighter on top with a gloss line, so a flat colour looks like lacquer
    const fill = (ht: number) => pillTex(ht * 2 + 2, ht, (g2, wd, h2) => {
      pill(g2, 0, 0, wd, h2); const gr2 = g2.createLinearGradient(0, 0, 0, h2); gr2.addColorStop(0, '#ffffff'); gr2.addColorStop(0.55, '#d8d8d8'); gr2.addColorStop(1, '#9a9a9a'); g2.fillStyle = gr2; g2.fill();
      pill(g2, h2 * 0.3, h2 * 0.14, wd - h2 * 0.6, h2 * 0.26); g2.fillStyle = 'rgba(255,255,255,0.75)'; g2.fill();
    });
    const glow = (ht: number) => pillTex(ht * 2 + 2, ht, (g2, wd, h2) => {
      const gr2 = g2.createLinearGradient(0, 0, 0, h2); gr2.addColorStop(0, 'rgba(255,255,255,0.15)'); gr2.addColorStop(0.5, 'rgba(255,255,255,0.7)'); gr2.addColorStop(1, 'rgba(255,255,255,0.15)');
      pill(g2, 0, 0, wd, h2); g2.fillStyle = gr2; g2.fill(); g2.lineWidth = 1.2; g2.strokeStyle = 'rgba(255,255,255,0.9)'; g2.stroke();
    });
    const nine = (t: Texture, ht: number) => { const r = Math.ceil(ht / 2); return new NineSliceSprite({ texture: t, leftWidth: r, rightWidth: r, topHeight: 0, bottomHeight: 0 }); };
    const beadTex = pillTex(16, 16, (g2) => {
      g2.beginPath(); g2.arc(8, 8, 6.4, 0, TAU); const gr2 = g2.createRadialGradient(6, 5.5, 0.5, 8, 8, 7); gr2.addColorStop(0, '#d9fff0'); gr2.addColorStop(0.45, '#57d6a0'); gr2.addColorStop(1, '#1d7a5a'); g2.fillStyle = gr2; g2.fill();
      g2.lineWidth = 1.4; g2.strokeStyle = '#e4bf55'; g2.stroke();
    });
    const H_POW = 18, H_PROG = 12, H_REEL = 28;
    this.powerBack = nine(frame(H_POW), H_POW); this.powerFill = nine(fill(H_POW - 8), H_POW - 8); this.powerFill.tint = 0xe4bf55; this.powerFill.position.set(4, 4);
    this.powerC.addChild(this.powerBack, this.powerFill); this.powerC.visible = false;
    this.progBack = nine(frame(H_PROG), H_PROG); this.prog = nine(fill(H_PROG - 6), H_PROG - 6); this.prog.tint = 0x6fd08c;
    const rb = this.reelBack = nine(frame(H_REEL), H_REEL);
    this.zone1 = nine(glow(H_REEL - 6), H_REEL - 6); this.zone1.tint = 0x7fe8ff; this.zone1.alpha = 0.28; this.zone1.y = 3;
    this.zone2 = nine(fill(12), 12); this.zone2.tint = 0x8fefff; this.zone2.alpha = 0.85; this.zone2.y = 8;
    this.mark = new Sprite(floatTex); this.mark.anchor.set(0.5); this.mark.scale.set(0.8); this.mark.y = 15;
    this.reelC.addChild(this.progBack, this.prog, rb, this.zone1, this.zone2, this.mark); this.reelC.visible = false;
    for (let i = 0; i < 6; i++) { const b2 = new Sprite(beadTex); b2.anchor.set(0.5); this.caps.push(b2); (i < 2 ? this.powerC : this.reelC).addChild(b2); }
    this.barC.addChild(this.powerC, this.reelC);

    app.stage.addChild(this.bg, ...this.mists.map((x) => x.s), this.water, ...this.waves.map((x) => x.s), ...this.glints.map((x) => x.s), this.star, this.farFish, this.fishC, ...this.rings.map((x) => x.s), this.lineG, this.floatC, this.rod, this.rays, this.jump, ...this.flies.map((x) => x.s), ...this.drops.map((x) => x.s), this.vignette, this.flash, this.barC);
    this.layout();
    // upload every texture now (a frame with all of them visible), so the first catch does not stall
    this.fishC.alpha = this.jump.alpha = 0.01; this.floatC.alpha = 0.01; this.bang.visible = true; this.powerC.visible = this.reelC.visible = true;
    for (const t of this.tex.values()) { this.jump.texture = t; app.render(); }
    this.fishC.alpha = this.jump.alpha = 0; this.floatC.alpha = 0; this.bang.visible = false; this.powerC.visible = this.reelC.visible = false;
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
    // the moon is at the upper left of the picture: its path of light falls under it, wider the nearer to us
    this.glints.forEach((x, i) => { const k = i / this.glints.length, wd = 0.03 + k * 0.1; x.s.position.set(w * (0.2 + (Math.random() - 0.5) * wd * 2), g.horizon + 6 + k * h * 0.26); x.s.scale.set(2 + k * 5 + Math.random() * 2, 0.16 + k * 0.1); });
    this.mists.forEach((m, i) => { m.s.position.set(w * (0.2 + i * 0.35), g.horizon + h * (0.02 + i * 0.07)); m.s.scale.set(w / 40, h / 260); });
    this.flash.width = w; this.flash.height = h; this.vignette.width = w; this.vignette.height = h;
    this.app.stage.pivot.set(w / 2, h / 2); this.app.stage.position.set(w / 2, h / 2);
    this.rod.scale.set(g.R / 300); this.rod.position.set(g.B.x, g.B.y);
    const bw = Math.min(w * 0.82, 380), bx = (w - bw) / 2;
    this.powerC.position.set(bx, h - 62); this.powerBack.width = bw; this.powerFill.width = bw - 8;
    this.reelC.position.set(bx, h - 74); this.reelBack.width = bw; this.progBack.width = bw; this.progBack.y = -20; this.prog.position.set(3, -17);
    [[0, 9], [bw, 9]].forEach(([x, y], i) => this.caps[i].position.set(x, y));   // power bar ends
    [[0, -14], [bw, -14], [0, 14], [bw, 14]].forEach(([x, y], i) => this.caps[i + 2].position.set(x, y));   // progress and reel bar ends
    this.bw = bw;
  }
  private bw = 300; private powerBack!: NineSliceSprite; private reelBack!: NineSliceSprite;
  resize(w: number, h: number) { if (this.dead || (w === this.w && h === this.h)) return; this.w = w; this.h = h; this.app.renderer.resize(w, h); this.layout(); if (this.phase !== 'reel') this.reset(); }

  // ── tiny scheduler: tweens and timed jobs that follow the game clock ──────────
  private tw(dur: number, ease: (t: number) => number, step: (k: number) => void, done?: () => void) { this.tws.push({ t: 0, dur, ease, step, done }); }
  private after(ms: number, fn: () => void) { this.jobs.push({ at: this.clock + ms / 1000, fn }); }
  private cancel() { this.jobs.length = 0; }
  private setPhase(p: Phase) { this.phase = p; this.ev.phase(p); }

  private ring(x: number, y: number, big = false) { const r = this.rings.find((q) => !q.active); if (!r) return; r.active = true; r.t = 0; r.big = big; r.dur = big ? 1.4 : 0.95; r.s.position.set(x, y + 6); }
  private fx(x: number, y: number, vx: number, vy: number, life: number, scale: number, tint: number, g = 1) {
    const d = this.drops.find((q) => q.life <= 0); if (!d) return; d.vx = vx; d.vy = vy; d.max = d.life = life; d.g = g; d.s.position.set(x, y); d.s.tint = tint; d.s.alpha = 1; d.s.scale.set(scale);
  }
  private splash(x: number, y: number, n: number, speed: number, tint = 0xd8f6ff) {
    for (let i = 0; i < n; i++) { const d = this.drops.find((q) => q.life <= 0); if (!d) return; const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = speed * (0.5 + Math.random() * 0.7); d.vx = Math.cos(a) * v; d.vy = Math.sin(a) * v; d.max = d.life = 0.5 + Math.random() * 0.4; d.g = 1; d.s.position.set(x, y); d.s.tint = tint; d.s.alpha = 1; d.s.scale.set(0.3 + Math.random() * 0.35); }
  }

  // ── main loop ─────────────────────────────────────────────
  private tick(dt: number) {
    if (this.dead) return;
    this.clock += dt;
    for (let i = this.jobs.length - 1; i >= 0; i--) if (this.clock >= this.jobs[i].at) { const j = this.jobs.splice(i, 1)[0]; j.fn(); }
    for (let i = this.tws.length - 1; i >= 0; i--) { const t = this.tws[i]; t.t += dt; const k = clamp(t.t / t.dur); t.step(t.ease(k)); if (k >= 1) { this.tws.splice(i, 1); t.done?.(); } }
    if (!this.o.reduced) {
      this.waves.forEach((x) => { x.s.tilePosition.x -= x.speed * dt; });
      this.glints.forEach((x) => { x.s.alpha = 0.1 + 0.55 * Math.max(0, Math.sin(this.clock * x.sp + x.ph)); });
    }
    // rings and drops
    for (const r of this.rings) if (r.active) { r.t += dt; const k = clamp(r.t / r.dur); r.s.alpha = (1 - k) * 0.85; const s = (r.big ? 1.7 : 0.9) * easeOut(k) + 0.1; r.s.scale.set(s * (this.fl.s * 0.8 + 0.2)); if (k >= 1) { r.active = false; r.s.alpha = 0; } }
    for (const d of this.drops) if (d.life > 0) { d.life -= dt; d.vy += 520 * d.g * dt; d.s.x += d.vx * dt; d.s.y += d.vy * dt; d.s.alpha = clamp(d.life / d.max); if (d.life <= 0) d.s.alpha = 0; }
    const p = this.phase;
    // the float rides the water: a slow bob, a dip when a fish touches the bait
    const bobY = Math.sin(this.clock * 2.1) * 2.2 * this.fl.s;
    this.floatC.position.set(this.fl.x, this.fl.y + bobY + this.fl.dip * this.fl.s); this.floatC.scale.set(this.fl.s); this.floatC.alpha = this.fl.vis;
    if (p === 'wait' && this.fishC.alpha > 0.2 && this.clock > this.bubbleAt) { this.bubbleAt = this.clock + 0.3 + Math.random() * 0.3; this.fx(this.fishC.x + (Math.random() - 0.5) * 24, this.fishC.y - 6, (Math.random() - 0.5) * 8, -22, 1.0, 0.2, 0xd8f6ff, -0.2); }
    if (p === 'charge') {
      this.power = tri(performance.now() - this.chargeAt); this.powerFill.width = Math.max(H_MIN, (this.bw - 8) * this.power); this.powerFill.alpha = this.power > 0.04 ? 1 : 0;
      this.powerFill.tint = this.power > 0.8 ? 0xff9a4a : 0xe4bf55;
    }
    if (p === 'reel') this.reelTick(dt);
    // a shake and a small zoom "punch" (bite, catch)
    const sa = this.shake > 0 ? (this.shake -= dt, Math.max(0, this.shake) * 38) : 0;
    this.app.stage.position.set(this.w / 2 + (sa ? (Math.random() - 0.5) * sa : 0), this.h / 2 + (sa ? (Math.random() - 0.5) * sa : 0));
    if (this.punchK > 0) { this.punchK = Math.max(0, this.punchK - dt * 2.6); this.app.stage.scale.set(1 + 0.045 * easeOut(this.punchK)); } else if (this.app.stage.scale.x !== 1) this.app.stage.scale.set(1);
    this.life(dt);
    // the line follows the float, with a little sag while it is slack
    if (this.lineG.visible) this.drawLine(p === 'reel' ? 0.02 : p === 'cast' ? 0.12 : 0.07);
    this.tassel.rotation = -this.rod.rotation + Math.sin(this.clock * 2.2) * 0.16;
    this.halo.alpha = 0.38 + 0.18 * Math.sin(this.clock * 2.6); this.halo.visible = this.floatC.alpha > 0.02;
    this.swim(dt);
  }
  // the life of the scene: always cheap, only positions and alphas
  private life(dt: number) {
    if (this.o.reduced) return;
    const { w, h } = this, hor = this.geo().horizon;
    for (const f of this.flies) {
      f.y -= f.sp * dt; if (f.y < 0.4) { f.y = 1.05; f.x = Math.random(); }
      f.s.position.set(w * (f.x + Math.sin(this.clock * 0.6 + f.ph) * f.sw), h * f.y); const tw = 0.5 + 0.5 * Math.sin(this.clock * 1.7 + f.ph * 3); f.s.alpha = 0.2 + 0.5 * tw; f.s.scale.set(0.09 + 0.1 * tw);
    }
    for (const m of this.mists) { m.s.x += m.sp * dt; if (m.s.x > w * 1.3) m.s.x = -w * 0.3; else if (m.s.x < -w * 0.3) m.s.x = w * 1.3; }
    // a falling star across the sky now and then
    if (this.starT < 0 && this.clock > this.nextStar) { this.starT = 0; this.starFrom = { x: w * (0.4 + Math.random() * 0.6), y: h * (0.04 + Math.random() * 0.14) }; this.nextStar = this.clock + 14 + Math.random() * 14; }
    if (this.starT >= 0) { this.starT += dt / 0.7; const k = this.starT; if (k >= 1) { this.starT = -1; this.star.alpha = 0; } else { this.star.position.set(this.starFrom.x - k * w * 0.42, this.starFrom.y + k * h * 0.16); this.star.rotation = Math.atan2(h * 0.16, -w * 0.42); this.star.scale.set(16, 0.2); this.star.alpha = Math.sin(k * Math.PI) * 0.9; } }
    // a creature leaps far away
    if (this.far.t < 0 && this.clock > this.nextFar && this.phase !== 'reel') { this.far = { t: 0, x: w * (0.1 + Math.random() * 0.8), y: hor + h * (0.03 + Math.random() * 0.09), dir: Math.random() < 0.5 ? -1 : 1 }; this.nextFar = this.clock + 6 + Math.random() * 8; }
    if (this.far.t >= 0) {
      this.far.t += dt / 0.8; const k = this.far.t;
      if (k >= 1) { this.far.t = -1; this.farFish.alpha = 0; this.ring(this.far.x + this.far.dir * 50, this.far.y, false); this.splash(this.far.x + this.far.dir * 50, this.far.y, 5, 70); }
      else { this.farFish.alpha = 0.7; this.farFish.position.set(this.far.x + this.far.dir * 50 * k, this.far.y - Math.sin(k * Math.PI) * h * 0.05); this.farFish.rotation = this.far.dir * (k - 0.5) * 2.0 + (this.far.dir < 0 ? Math.PI : 0); this.farFish.scale.set(this.far.dir < 0 ? -0.16 : 0.16, this.far.dir < 0 ? -0.16 : 0.16); if (k < 0.04) { this.ring(this.far.x, this.far.y, false); this.splash(this.far.x, this.far.y, 5, 70); } }
    }
    // the flash and the red edge fade by themselves
    if (this.flash.alpha > 0) this.flash.alpha = Math.max(0, this.flash.alpha - dt * 2.4);
  }
  // Swimming. The fish only ever moves where its nose points and turns at a limited rate; it swims in bursts (a few tail beats) and then glides.
  // The body is a chain pulled along by the nose, so it bends through a turn, and a wave runs down it to the tail, stronger the harder it swims.
  private placeFish(sx: number, sy: number, a: number) {
    const m = this.sw, L = (200 / 13) * m.f; m.x = sx; m.y = sy / SQ; m.a = a; m.v = 60; m.turn = 0; m.kick = 0; m.beat = 0.5;
    m.j = this.spine.map((_, i) => ({ x: m.x - Math.cos(a) * L * i, y: m.y - Math.sin(a) * L * i }));
    this.pose();
  }
  private steer(dt: number, tx: number, ty: number, speed: number, agility: number) {
    const m = this.sw, dx = tx - m.x, dy = ty - m.y, dist = Math.hypot(dx, dy);
    const df = Math.atan2(Math.sin(Math.atan2(dy, dx) - m.a), Math.cos(Math.atan2(dy, dx) - m.a)), max = agility + 50 / Math.max(25, dist);
    m.turn = lerp(m.turn, clamp(df * 3, -max, max), 1 - Math.exp(-dt * 6)); m.a += m.turn * dt;
    // burst and glide: a kick when it has slowed down, then it coasts
    m.kick -= dt;
    if (m.v < speed * 0.65 && m.kick <= -0.25) m.kick = 0.3 + Math.random() * 0.25;
    if (m.kick > 0) m.v = lerp(m.v, speed * 1.25, 1 - Math.exp(-dt * 5)); else m.v *= Math.exp(-dt * 0.9);
    const go = m.v * (0.45 + 0.55 * Math.max(0, Math.cos(df)));
    m.x += Math.cos(m.a) * go * dt; m.y += Math.sin(m.a) * go * dt;
  }
  private swim(dt: number) {
    const m = this.sw; if (m.mode === 'off') return;
    let beat = 0.15;
    if (m.mode === 'seek') {
      m.t += dt; const e = clamp(m.t / m.T), len = 200 * m.f, R = Math.max(34, len * 0.45), dx = m.x - m.bx, dy = m.y - m.by, d = Math.hypot(dx, dy);
      let tx = m.bx, ty = m.by, sp = clamp(d * 0.9, 28, 130);
      if (e < 0.5) { const w = Math.sin(m.t * 2.3) * 36 * (1 - e * 2); tx += w * 0.4; ty += w; sp = clamp(d / Math.max(0.5, m.T * 0.6 - m.t), 45, 170); }   // wanders in
      else if (e < 0.82) { const th = Math.atan2(dy, dx) + m.dir * 0.9; tx += Math.cos(th) * R; ty += Math.sin(th) * R; sp = 55; }                              // looks the bait over
      else sp = clamp(d * 2.2, 18, 110);                                                                                                                      // closes in
      this.steer(dt, tx, ty, sp, 2.6);
      const near = clamp((m.t - (m.T - 0.4)) / 0.4); if (near > 0) { const k = 1 - Math.exp(-dt * 12 * near); m.x = lerp(m.x, m.bx, k); m.y = lerp(m.y, m.by, k); }   // it must be on the bait when it bites
      beat = clamp(m.v / 130 + Math.abs(m.turn) * 0.12 + (m.kick > 0 ? 0.25 : 0));
    } else if (m.mode === 'bite') {   // holds the bait and shakes its head
      m.t += dt; const k = 1 - Math.exp(-dt * 10); m.x = lerp(m.x, m.bx + Math.sin(m.t * 19) * 3, k); m.y = lerp(m.y, m.by + Math.cos(m.t * 15) * 3, k); m.a += Math.cos(m.t * 17) * 0.9 * dt; beat = 0.75;
    } else if (m.mode === 'hooked') {   // the nose follows the float, the head pulls away from us
      const k = 1 - Math.exp(-dt * 5), df = Math.atan2(Math.sin(m.aim - m.a), Math.cos(m.aim - m.a));
      m.x = lerp(m.x, m.bx, k); m.y = lerp(m.y, m.by, k); m.a += df * (1 - Math.exp(-dt * 4)); beat = m.fight ? 1 : 0.65;
    } else {   // gets away
      this.steer(dt, m.bx, m.by, 280, 5); beat = 1;
    }
    m.beat = lerp(m.beat, beat, 1 - Math.exp(-dt * 5));
    m.ph += dt * (3.5 + 11 * m.beat);
    this.pose(dt);
  }
  private pose(dt = 0) {
    const m = this.sw, n = this.spine.length, L = (200 / 13) * m.f, relax = Math.exp(-dt * 1.4);
    m.j[0] = { x: m.x, y: m.y };
    let prev = m.a + Math.PI;   // the way from the nose to the tail
    for (let i = 1; i < n; i++) {
      const p = m.j[i - 1], q = m.j[i], want = i === 1 ? prev : Math.atan2(q.y - p.y, q.x - p.x);
      const bend = clamp(Math.atan2(Math.sin(want - prev), Math.cos(want - prev)) * relax, -0.2, 0.2);
      prev += bend; q.x = p.x + Math.cos(prev) * L; q.y = p.y + Math.sin(prev) * L;
    }
    const A = 2.5 + 11 * m.beat;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), a = m.j[Math.max(0, i - 1)], b = m.j[Math.min(n - 1, i + 1)], d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const off = A * (0.06 - 0.16 * u + 1.1 * u * u) * Math.sin(m.ph - u * 4.4), pt = this.spine[n - 1 - i];
      pt.x = (m.j[i].x - m.x) / m.f - ((a.y - b.y) / d) * off; pt.y = (m.j[i].y - m.y) / m.f + ((a.x - b.x) / d) * off;
    }
    this.fishC.position.set(m.x, m.y * SQ); this.fishC.scale.set(m.f, m.f * SQ);
  }
  private lineEnd() { return { x: this.fl.x, y: this.fl.y + this.fl.dip * this.fl.s - 16 * this.fl.s }; }
  private drawLine(sag: number) {
    const g = this.lineG, e = this.lineEnd(), { R, B } = this.geo(), tip = { x: B.x - R * Math.cos(this.rod.rotation), y: B.y - R * Math.sin(this.rod.rotation) }, d = Math.hypot(e.x - tip.x, e.y - tip.y);   // from the tip of the rod as it is bent now
    g.clear(); g.moveTo(tip.x, tip.y).quadraticCurveTo((tip.x + e.x) / 2, (tip.y + e.y) / 2 + d * sag, e.x, e.y).stroke({ width: this.lineHot ? 2.2 : 1.4, color: this.lineHot ? 0xff8a7a : 0xf7efcf, alpha: 0.9 });
  }

  // ── game ──────────────────────────────────────────────────
  reset() {
    this.cancel(); this.tws.length = 0; this.holding = false; this.shake = 0; this.punchK = 0; this.app.stage.position.set(this.w / 2, this.h / 2); this.app.stage.scale.set(1);
    const g = this.geo(); this.fl.x = g.near.x; this.fl.y = g.near.y; this.fl.s = 1; this.fl.dip = 0; this.fl.vis = 0;
    this.lineG.visible = false; this.lineHot = false; this.vignette.alpha = 0; this.rays.alpha = 0; this.fishC.alpha = 0; this.sw.mode = 'off'; this.jump.alpha = 0; this.bang.visible = false; this.powerC.visible = this.reelC.visible = false;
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
    const mut = Math.random() < 0.06, d = clamp(Math.log(s.cm / lo) / Math.log(hi / lo));
    // most fish are gentle; now and then a fierce one (more likely when it is big or mutated)
    return { sp: s.id, mut, d, cm: Math.max(1, Math.round(s.cm * (0.7 + Math.random() * 0.6))), hard: Math.random() < 0.08 + 0.12 * d + (mut ? 0.15 : 0) };
  }

  pointerDown() {
    const p = this.phase;
    if (p === 'idle') { this.chargeAt = performance.now(); this.power = 0; this.powerC.visible = true; this.powerFill.width = 1; this.rodTo(88, 0.5, easeOut); this.setPhase('charge'); }
    else if (p === 'wait') {   // the first early pull only warns
      if (this.nibbled) this.lose('Giật sớm quá! Cá giật mình bỏ đi.');
      else { this.nibbled = true; this.dip(5, 0.3); this.ring(this.tg.x, this.tg.y); this.ev.msg('Khoan đã! Chờ dấu ! hiện ra rồi mới giật'); }
    }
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
    this.tw(dur, (t) => t, (k) => { const e = easeOut(k); this.fl.x = lerp(x0, x, e); this.fl.y = lerp(y0, y, e) - Math.sin(k * Math.PI) * lift; this.fl.s = lerp(s0, s, e); if (Math.random() < 0.5) this.fx(this.fl.x, this.fl.y, (Math.random() - 0.5) * 30, 20 + Math.random() * 30, 0.45, 0.22, 0xe8fbff); }, () => {
      if (this.dead) return; this.fl.y = y; this.ring(x, y, true); this.after(130, () => this.ring(x, y, false)); this.splash(x, y, 16, 190 * s); this.punchK = 0.5; this.startWait(f);
    });
  }

  private startWait(f: Fish) {
    this.setPhase('wait');
    const { x, y, s } = this.tg, waitMs = 2400 + Math.random() * 3200, k = (0.55 + 1.1 * f.d) * s;
    // the shadow swims in from a side while the float bobs
    const side = Math.random() < 0.5 ? -1 : 1, sx = x + side * this.w * 0.36, sy = y + 26 + Math.random() * 22;
    const T0 = waitMs / 1000, m = this.sw;
    this.nibbled = false; m.mode = 'seek'; m.f = 0.6 * k; m.t = 0; m.T = T0; m.bx = x; m.by = (y + 12) / SQ; m.dir = Math.random() < 0.5 ? -1 : 1;
    this.placeFish(sx, sy, Math.atan2(m.by - sy / SQ, x - sx) + m.dir * 0.5); this.fishC.alpha = 0;
    // it rises from the deep as it comes: fainter far away, clearer near the bait (never a solid black: the sea shows through)
    this.tw(T0, (t) => t, (e) => { this.fishC.alpha = 0.72 * clamp(e * 3) * (0.75 + 0.25 * clamp((e - 0.5) * 3)); });
    const n = Math.random() < 0.7 ? (Math.random() < 0.35 ? 2 : 1) : 0;
    for (let i = 0; i < n; i++) this.after(waitMs * (0.3 + 0.28 * i + Math.random() * 0.12), () => { if (this.phase === 'wait') { this.dip(7, 0.35); this.ring(x, y); } });
    this.after(waitMs, () => {
      if (this.phase !== 'wait') return;
      this.setPhase('bite'); this.ev.msg(''); this.sw.mode = 'bite'; this.sw.t = 0; this.dip(16, 0.5); this.ring(x, y, true); this.after(120, () => this.ring(x, y, true)); this.splash(x, y, 14, 170 * s); this.shake = 0.2; this.flash.alpha = 0.3; this.punchK = 1; this.bang.visible = true; this.bang.scale.set(0.2);
      this.tw(0.22, (t) => 1 - (1 - t) ** 4 * Math.cos(t * 10), (e) => this.bang.scale.set(0.2 + 0.8 * e)); try { navigator.vibrate?.(35); } catch { /* not every device vibrates */ }
      this.after(f.hard ? 1050 - 200 * f.d : 1600 - 300 * f.d, () => { if (this.phase === 'bite') this.lose('Cá nhả mồi mất rồi: chậm quá!'); });
    });
  }
  private dip(amount: number, sec: number) { this.tw(sec, (t) => t, (k) => { this.fl.dip = Math.sin(k * Math.PI) * amount; }); }

  private startReel() {
    this.cancel(); this.setPhase('reel'); this.holding = false; this.bang.visible = false;
    const { d, hard } = this.fish!, r = this.reelS; r.d = d; r.m = 0.5; r.p = hard ? 0.4 : 0.48; r.t = 0; r.zoneW = hard ? 0.31 - 0.1 * d : 0.5 - 0.14 * d;
    r.a1 = Math.random() * TAU; r.a2 = Math.random() * TAU; r.f1 = hard ? 1.1 + 0.9 * d : 0.6 + 0.5 * d; r.f2 = hard ? 2.2 + 1.3 * d : 1.2 + 0.7 * d; r.amp = (hard ? 0.28 : 0.2) + 0.08 * d;
    r.z = 0.5 + r.amp * (0.62 * Math.sin(r.a1) + 0.38 * Math.sin(r.a2)); r.m = r.z;   // the marker starts inside the zone
    const m = this.sw; m.mode = 'hooked'; m.bx = m.x; m.by = m.y; m.aim = m.a; m.fight = false;
    this.ev.msg(hard ? 'Cá dữ! Giữ chặt, bám theo vùng sáng' : '');
    this.zone1.width = r.zoneW * this.bw + 8; this.zone2.width = r.zoneW * this.bw; this.reelC.visible = true; this.fishC.alpha = 0.8;
    this.rodTo(66, 0.3);
  }
  private reelTick(dt: number) {
    const r = this.reelS, { near } = this.geo(), tg = this.tg;
    r.t += dt;
    const z = 0.5 + r.amp * (0.62 * Math.sin(r.t * r.f1 + r.a1) + 0.38 * Math.sin(r.t * r.f2 + r.a2));
    r.m = clamp(r.m + (this.holding ? 0.72 : -0.65) * dt);
    const inside = Math.abs(r.m - z) < r.zoneW / 2;
    const hard = this.fish!.hard;
    r.p = clamp(r.p + (inside ? (hard ? 0.21 : 0.28) : -(hard ? 0.15 + 0.08 * r.d : 0.08 + 0.05 * r.d)) * dt);
    this.zone1.x = clamp((z - r.zoneW / 2) * this.bw - 4, 3, this.bw - 3 - this.zone1.width); this.zone2.x = clamp((z - r.zoneW / 2) * this.bw, 4, this.bw - 4 - this.zone2.width); this.zone2.alpha = inside ? 0.95 : 0.6;
    this.mark.x = r.m * this.bw; this.prog.width = Math.max(H_MIN, (this.bw - 6) * r.p); this.prog.tint = r.p < 0.25 ? 0xff7a5a : 0x6fd08c;
    const sh = inside ? 1.4 : 5;
    this.fl.x = lerp(tg.x, near.x, r.p) + Math.sin(r.t * 40) * sh; this.fl.y = lerp(tg.y, near.y, r.p) + Math.cos(r.t * 33) * sh * 0.5; this.fl.s = lerp(tg.s, 1, r.p);
    // the hooked fish: its nose follows the float (no jitter: the float shakes, the body does not), it faces away and swings from side to side, harder when it is winning
    const k = (0.55 + 1.1 * r.d) * this.fl.s, sway = Math.sin(r.t * (hard ? 2.6 : 1.7)), m = this.sw;
    m.f = 0.6 * k; m.fight = !inside;
    m.bx = lerp(tg.x, near.x, r.p) + sway * 22 * this.fl.s; m.by = (lerp(tg.y, near.y, r.p) + 6 * this.fl.s) / SQ;
    m.aim = Math.atan2((tg.y - near.y) / SQ, tg.x - near.x) + sway * (inside ? 0.45 : 0.75);
    if (!inside && Math.random() < dt * 5) { this.ring(this.fl.x, this.fl.y, false); this.splash(this.fl.x, this.fl.y, 2, 100); }
    // feedback: golden sparks climb from the marker while it is in the zone (and the zone glows), the line turns red and the edges redden when it is about to break
    this.zone1.alpha = inside ? 0.36 + 0.14 * Math.sin(r.t * 12) : 0.22;
    if (inside && this.clock > this.sparkAt) { this.sparkAt = this.clock + 0.05; const o = this.reelC.position; this.fx(o.x + r.m * this.bw + (Math.random() - 0.5) * 10, o.y + 6, (Math.random() - 0.5) * 40, -70 - Math.random() * 60, 0.55, 0.2, 0xffe9a0, -0.1); }
    if (inside && Math.random() < dt * 9) this.fx(this.fl.x + (Math.random() - 0.5) * 20, this.fl.y - 4, (Math.random() - 0.5) * 70, -90 - Math.random() * 60, 0.5, 0.22, 0xd8f6ff);
    this.lineHot = !inside && r.p < 0.45; this.vignette.alpha = clamp((0.45 - r.p) * 1.6) * (inside ? 0.4 : 1) * (0.7 + 0.3 * Math.sin(r.t * 14));
    this.rod.rotation = ((66 + Math.sin(r.t * 14) * (inside ? 0.8 : 2.4)) * Math.PI) / 180;
    if (r.p >= 1) this.win(); else if (r.p <= 0 || r.t > 30) this.lose(r.p <= 0 ? 'Dây đứt rồi! Cá thoát mất.' : 'Cá quá khỏe, thoát mất rồi.');
  }

  private win() {
    const f = this.fish!, { w, h } = this, near = this.geo().near;
    this.lineHot = false; this.vignette.alpha = 0; this.flash.alpha = 0.35; this.punchK = 1; this.shake = 0.12;
    this.cancel(); this.reelC.visible = false; this.setPhase('won'); this.lineG.visible = false; this.fl.vis = 0; this.fishC.alpha = 0; this.sw.mode = 'off';
    this.ring(near.x, near.y, true); this.after(140, () => this.ring(near.x, near.y, true)); this.splash(near.x, near.y, 26, 300);
    const t = this.tex.get(f.sp + (f.mut ? '_m' : '')) || this.tex.get(f.sp) || Texture.WHITE;
    this.jump.texture = t; this.jump.width = this.jump.height = 96; this.jump.alpha = 1;
    const x0 = near.x, y0 = near.y, x1 = w * 0.5, y1 = h * 0.3;
    this.tw(0.85, (t2) => t2, (k) => { const e = easeOut(k); this.jump.x = lerp(x0, x1, e); this.jump.y = lerp(y0, y1, e) - Math.sin(k * Math.PI) * h * 0.16; this.jump.rotation = k * TAU * 1.0; const s = lerp(0.55, 1.5, e); this.jump.width = this.jump.height = 96 * s; this.jump.alpha = 1 - easeIn(Math.max(0, (k - 0.7) / 0.3)); this.rays.position.copyFrom(this.jump.position); this.rays.alpha = 0.7 * Math.sin(k * Math.PI); this.rays.scale.set(3 + 2 * k); if (Math.random() < 0.6) this.fx(this.jump.x + (Math.random() - 0.5) * 60, this.jump.y + (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, -40, 0.7, 0.3, f.mut ? 0xffd86a : 0xfff2b8, -0.1); }, () => {
      this.jump.alpha = 0; this.rays.alpha = 0; this.flash.alpha = 0.3; this.punchK = 0.8; for (let i = 0; i < 34; i++) { const a = (i / 34) * TAU, v = 150 + Math.random() * 190; this.fx(x1, y1, Math.cos(a) * v, Math.sin(a) * v, 0.9, 0.34, i % 2 ? 0xffe9a0 : f.mut ? 0xffd86a : 0xd8f6ff, 0.35); } this.rodTo(60, 0.4); this.ev.won(f);
    });
  }
  private lose(text: string) {
    this.cancel(); this.reelC.visible = false; this.bang.visible = false; this.holding = false; this.lineHot = false; this.vignette.alpha = 0; this.setPhase('lost'); this.ev.msg(text);
    const { x, y } = this.tg;
    // the fish turns and dives away
    const a0 = this.fishC.alpha, m = this.sw, side = m.x < this.w / 2 ? -1 : 1;
    if (m.mode !== 'off') { m.mode = 'flee'; m.bx = m.x + side * this.w; m.by = m.y - this.h * 0.2; m.v = 150; m.kick = 0.5; }
    this.splash(x, y, 6, 120); this.tw(0.4, (t) => t, (k) => { this.fl.vis = 1 - k; }, () => { this.lineG.visible = false; });
    this.tw(1.1, (t) => t, (k) => { this.fishC.alpha = a0 * (1 - k); }, () => { m.mode = 'off'; });
    this.rodTo(60, 0.4);
  }

  /** the GPU dropped this canvas (iPhone does it to a page left in the background): it stays blank until the scene is built again */
  lost() { try { return !!(this.app?.renderer as unknown as { gl?: WebGLRenderingContext })?.gl?.isContextLost(); } catch { return true; } }

  destroy() {
    this.dead = true; this.cancel(); this.tws.length = 0;
    try { this.app?.destroy(true, { children: true }); } catch { /* already gone */ }
    this.owned.forEach((t) => { try { t.destroy(true); } catch { /* shared */ } });
  }
}
