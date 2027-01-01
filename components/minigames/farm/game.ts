// Nông Trại Tu Tiên on one small canvas (about 196 pixels wide on a phone), enlarged by whole pixels. Two places:
//   farm  a slow day on the land: work, sit by the water, stroke the creatures;
//   sky   the terraces over the clouds: walk to dodge, stand still and the swords fly by themselves (sky.ts has the rooms, creatures and blades).
// The rules are in lib/farm.ts; panels and buttons are React (Farm.tsx), which talks to this class through `Hooks`.
import * as F from '@/lib/farm';
import { Art, BEAST, canvas, digits, EL_COLOR, SCENE, type Ctx } from './art';
import { Sky } from './sky';

export type Act = { kind: string; label: string; icon: string };
export type Hud = { mode: 'farm' | 'sky'; act: Act; gold: number; hp: number; maxHp: number; en: number; maxEn: number; lv: number; xp: number; day: number; min: number; floor: number; room: number; left: number; open: boolean; lord: { name: string; hp: number } | null; seed: string; rain: boolean; step: number; stepPct: number; calm: boolean };
export type RunEnd = { won: boolean; floor: number; rooms: number; kills: number; loot: Record<string, number>; tamed: string[] };
export type Hooks = { hud: (h: Hud) => void; panel: (name: 'chest' | 'shop' | 'bed' | 'gate') => void; say: (text: string, icon?: string) => void; caught: (sp: string, mut: boolean, how: 'new' | 'same' | 'full') => void; learn: (ids: string[], rest: boolean) => void; over: (r: RunEnd) => void; save: () => void; sound: (n: 'tick' | 'whoosh' | 'tame' | 'levelup' | 'chime' | 'fail' | 'equip' | 'rare' | 'gong') => void };

export type Dir = 'd' | 'u' | 'l' | 'r';
type Prop = { k: string; b?: 1; x: number; y: number; lean?: number };
export type Fx = { n: string; el: string; x: number; y: number; rot: number; vr: number; s0: number; s1: number; t: number; life: number; flip?: boolean; follow?: { x: number; y: number }; low?: boolean };
export type Loot = { id: string; n: number; x: number; y: number; vx: number; vy: number; z: number; vz: number; t: number; go?: boolean };
export type Pal = { b: F.Beast; x: number; y: number; tx: number; ty: number; t: number; left: boolean; go: boolean; an: number; hop: number };
type Bit = { x: number; y: number; vx: number; vy: number; g: number; t: number; c: string; s: number };
export const T = 16;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
export const DIRV: Record<Dir, [number, number]> = { d: [0, 1], u: [0, -1], l: [-1, 0], r: [1, 0] };
const PEN = { x: 21, y: 19, w: 10, h: 9 }, GATE = { x: 288, y: 548 }, DOOR = { x: 120, y: 166 }, CHEST = { x: 206, y: 168 }, STALL = { x: 262, y: 170 }, DOCK = { x: 384, y: 152 }, ROOT = { x: 112, y: 476 }, CLIFF = { x: 432, y: 96 };
const LEAFY = new Set(['tree', 'tree2', 'pine', 'bamboo', 'giant', 'reed']);

export class FarmGame {
  st: F.Farm; art: Art; mode: 'farm' | 'sky' = 'farm'; paused = true; dead = false; sky: Sky;
  cv: HTMLCanvasElement; g: Ctx; vw = 196; vh = 400; scale = 2;
  W = 34; H = 42; ground!: HTMLCanvasElement; gg!: Ctx; tiles!: Uint8Array; solid!: Uint8Array; props: Prop[] = []; lamps: [number, number, number][] = []; look = 'xuan';
  p = { x: 120, y: 172, dir: 'd' as Dir, an: 0, moving: false, still: 0, inv: 0, flash: 0, cast: 0, ang: 0, happy: 0 };
  job: { a: Act; x: number; y: number; t: number; done: boolean } | null = null; calm = 0;
  stick = { x: 0, y: 0 }; keys = new Set<string>(); private held = false; private tap = false; private wait = 0;
  fxs: Fx[] = []; loot: Loot[] = []; pals: Pal[] = []; mate: Pal | null = null; nums: { s: string; x: number; y: number; t: number; c: string }[] = []; bits: Bit[] = []; lofts: { id: string; x: number; y: number; t: number }[] = [];
  cam = { x: 0, y: 0 }; shake = 0; freeze = 0; t = 0; private last = 0; private raf = 0; iris: { t: number; out: boolean; then?: () => void } | null = null;
  act: Act = { kind: '', label: '', icon: '' }; tx = -1; ty = -1; private hudKey = ''; private hudT = 0; private air: { x: number; y: number; v: number; p: number }[] = []; private dark!: HTMLCanvasElement; private dg!: Ctx; private petting?: Pal;
  private flies: { x: number; y: number; hx: number; hy: number; k: number; p: number }[] = []; private koi: { a: number; r: number; v: number; k: number }[] = []; private birds: { x: number; y: number; z: number; s: number; t: number }[] = []; private crane = { x: -60, y: 0, on: 12 };

  constructor(cv: HTMLCanvasElement, st: F.Farm, base: string, public on: Hooks) {
    this.cv = cv; this.g = cv.getContext('2d')!; this.st = st; this.art = new Art(base); [this.dark, this.dg] = canvas(8, 8); this.sky = new Sky(this);
    for (let i = 0; i < 40; i++) this.air.push({ x: rnd(), y: rnd(), v: rnd(1.3, .6), p: rnd(6.28) });
    this.fit();
  }
  get who() { return `hero_${this.st.sex}${this.st.fit}`; }
  async start() {
    const k = F.SEASON_KEY[F.seasonOf(this.st.day)]; await this.art.load(this.who, 'seller', 'build', 'herbs', 'items', 'fx', 'lives', 'shots', `ground_${k}`, `things_${k}`, ...this.st.beasts.map((b) => `beasts/${this.nameOf(b)}`)); if (this.dead) return;
    this.toFarm(); this.iris = { t: 0, out: false }; this.last = performance.now(); const loop = (now: number) => { if (this.dead) return; this.raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - this.last) / 1000); if (now - this.last < 14) return; this.last = now; if (document.hidden || this.paused) return; this.step(dt); this.draw(); };
    this.draw(); this.raf = requestAnimationFrame(loop);
  }
  stop() { this.dead = true; cancelAnimationFrame(this.raf); }
  fit() {
    const r = this.cv.parentElement!.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1), pw = r.width * dpr, ph = r.height * dpr;
    this.scale = Math.max(1, Math.round(Math.min(pw / 192, ph / 260))); this.vw = Math.ceil(pw / this.scale); this.vh = Math.ceil(ph / this.scale);
    this.cv.width = this.vw; this.cv.height = this.vh; this.cv.style.width = `${this.vw * this.scale / dpr}px`; this.cv.style.height = `${this.vh * this.scale / dpr}px`; this.g.imageSmoothingEnabled = false;
    [this.dark, this.dg] = canvas(this.vw, this.vh); if (this.ground) this.draw();
  }

  // ---------- input
  setStick(x: number, y: number) { this.stick = { x, y }; }
  key(k: string, down: boolean) { if (down) this.keys.add(k); else this.keys.delete(k); }
  hold(on: boolean) { this.held = on; if (on) this.tap = true; }
  clearInput() { this.stick = { x: 0, y: 0 }; this.keys.clear(); this.held = false; this.tap = false; }
  steer(): [number, number, number] {
    let x = this.stick.x, y = this.stick.y; const K = this.keys; if (K.size) { const kx = (K.has('r') ? 1 : 0) - (K.has('l') ? 1 : 0), ky = (K.has('d') ? 1 : 0) - (K.has('u') ? 1 : 0), n = Math.hypot(kx, ky); if (n) { x = kx / n; y = ky / n; } }
    const m = Math.hypot(x, y); return m > .18 ? [x / m, y / m, Math.min(1, m * 1.15)] : [0, 0, 0];
  }

  // ---------- ground
  nameOf = (b: { sp: string; mut?: 1 }) => b.sp + (b.mut ? '_mut' : '');
  at = (x: number, y: number) => x < 0 || y < 0 || x >= this.W || y >= this.H ? 9 : this.tiles[y * this.W + x];
  wall(x: number, y: number) { const tx = Math.floor(x / T), ty = Math.floor(y / T); if (tx < 0 || ty < 0 || tx >= this.W || ty >= this.H) return true; const j = this.mode === 'farm' ? this.st.junk[F.key(tx, ty)] : undefined; return !!this.solid[ty * this.W + tx] || (!!j && j !== 'weed'); }
  free = (x: number, y: number, r = 5) => !this.wall(x - r, y - 3) && !this.wall(x + r, y - 3) && !this.wall(x - r, y + 2) && !this.wall(x + r, y + 2);
  go(o: { x: number; y: number }, dx: number, dy: number, r = 5) { let ok = false; if (dx && this.free(o.x + dx, o.y, r)) { o.x += dx; ok = true; } if (dy && this.free(o.x, o.y + dy, r)) { o.y += dy; ok = true; } return ok; }
  /** Walks and slides round a corner it caught on. */
  walk(ux: number, uy: number, d: number) {
    const p = this.p; if (this.go(p, ux * d, uy * d)) return; const sx = -uy * d * .7, sy = ux * d * .7, far = (k: number) => this.free(p.x + ux * 5 + sx * k, p.y + uy * 5 + sy * k);
    for (let k = 2; k < 14; k += 2) { if (far(k)) { this.go(p, sx, sy); return; } if (far(-k)) { this.go(p, -sx, -sy); return; } }
  }
  blank(w: number, h: number) { this.W = w; this.H = h; this.tiles = new Uint8Array(w * h); this.solid = new Uint8Array(w * h); this.props = []; this.lamps = []; [this.ground, this.gg] = canvas(w * T, h * T); this.fxs = []; this.loot = []; this.nums = []; this.bits = []; this.lofts = []; this.pals = []; this.job = null; this.calm = 0; this.flies = []; this.koi = []; this.birds = []; }
  block(x: number, y: number, w = 1, h = 1, v = 1) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.W && j < this.H) this.solid[j * this.W + i] = v; }
  lay(x: number, y: number, w: number, h: number, t: number) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.tiles[j * this.W + i] = t; }
  private paint(x: number, y: number) {
    const im = this.art.get(`ground_${this.look}`); if (!im || x < 0 || y < 0 || x >= this.W || y >= this.H) return;
    const g = this.gg, v = F.hash(x, y, 3), k = v < .5 ? 0 : v < .7 ? 1 : v < .83 ? 2 : v < .88 ? 3 : v < .98 ? 4 : 5, X = x * T, Y = y * T; g.drawImage(im, k * T, 0, T, T, X, Y, T, T);
    const over = (base: number, same: (x: number, y: number) => boolean) => { for (const qy of [0, 1]) for (const qx of [0, 1]) { const ax = x + (qx ? 1 : -1), ay = y + (qy ? 1 : -1), h = same(ax, y), w = same(x, ay), c = !h && !w ? 0 : h && !w ? 1 : !h ? 2 : same(ax, ay) ? 4 : 3; g.drawImage(im, (base + c) * T + qx * 8, qy * 8, 8, 8, X + qx * 8, Y + qy * 8, 8, 8); } };
    const t = this.at(x, y); if (t === 1) over(6, (a, b) => this.at(a, b) === 1); if (t === 2 || t === 3) over(21, (a, b) => this.at(a, b) === 2 || this.at(a, b) === 3);
    const s = (a: number, b: number) => !!this.st.plots[F.key(a, b)], w = (a: number, b: number) => !!this.st.plots[F.key(a, b)]?.w; if (s(x, y)) { over(11, s); if (w(x, y)) over(16, w); }
  }
  private repaint(x: number, y: number) { for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) this.paint(x + i, y + j); }

  toFarm(atGate = false) {
    this.mode = 'farm'; this.look = F.SEASON_KEY[F.seasonOf(this.st.day)]; this.blank(34, 42); const cold = this.look === 'dong';
    this.art.load(`ground_${this.look}`, `things_${this.look}`).then(() => { if (this.mode === 'farm') { for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) this.paint(x, y); if (this.paused) this.draw(); } });
    this.lay(3, 10, 16, 2, 1); this.lay(17, 12, 2, 22, 1); this.lay(19, 22, 2, 2, 1); this.lay(19, 12, 5, 1, 1); this.lay(8, 30, 9, 1, 1); this.lay(23, 12, 2, 1, 1);
    for (let y = 4; y < 13; y++) for (let x = 20; x < 33; x++) if (((x - 26.5) / 5.6) ** 2 + ((y - 8.2) / 3.7) ** 2 < 1) { this.tiles[y * this.W + x] = 2; this.block(x, y); }
    this.lay(23, 9, 2, 3, 3); this.block(23, 9, 2, 4, 0); this.block(20, 0, 14, 6);
    const add = (k: string, x: number, y: number, b?: 1) => this.props.push({ k, x, y, ...(b ? { b } : {}) }), solid = (k: string, x: number, y: number, b?: 1) => { add(k, x, y, b); this.block(Math.floor(x / T), Math.floor((y - 4) / T)); };
    // the wood all around
    const kinds = ['tree', 'pine', 'tree2', 'tree', 'bamboo', 'pine'];
    for (let y = 0; y < this.H + 2; y++) for (let x = -1; x < this.W + 1; x++) {
      if (x > 1 && y > 2 && x < this.W - 2 && y < this.H - 2) continue; if (y < this.H) this.block(x, y); if (x > 19 && y < 6) continue; const h = F.hash(x, y, 11); if ((x + y * 2) % 3 || h < .12) continue;
      add(kinds[Math.floor(h * kinds.length)], x * T + 8 + Math.round((h * 7 % 1) * 10 - 5), y * T + 15 - Math.round((h * 13 % 1) * 8));
    }
    add('cliff', CLIFF.x, CLIFF.y, 1); add('house', 120, 160, 1); this.block(4, 5, 8, 5); this.lamps.push([84, 92, 34], [156, 92, 34], [100, 104, 20], [142, 104, 20]);
    add('chest', CHEST.x, 158, 1); this.block(12, 9, 2, 1); add('stall', STALL.x, 158, 1); this.block(14, 8, 5, 2); this.lamps.push([234, 124, 24]); solid('sign', 52, 190, 1);
    add('dock', DOCK.x, 206, 1); add('pavilion', 478, 232, 1); this.block(28, 13, 5, 2); this.lamps.push([478, 196, 30]);
    add('giant', ROOT.x, ROOT.y - 12); this.block(6, 28, 2, 1);
    add('gate', GATE.x, GATE.y, 1); this.block(15, 33, 2, 1); this.block(19, 33, 2, 1); this.lamps.push([GATE.x - 18, GATE.y - 40, 26], [GATE.x + 18, GATE.y - 40, 26]);
    for (const [x, y] of [[262, 212], [326, 212], [262, 348], [326, 424], [330, 520], [152, 500]] as [number, number][]) { solid('lantern', x, y, 1); this.lamps.push([x, y - 25, 46]); }
    for (const [k, x, y] of [['bamboo', 42, 128], ['bamboo', 58, 112], ['tree', 218, 74], ['pine', 296, 92], ['tree2', 326, 240], ['tree', 54, 380], ['pine', 200, 392], ['boulder', 220, 470], ['tree', 60, 560], ['pine', 130, 584], ['bamboo', 196, 590], ['tree2', 228, 560], ['tree', 380, 520], ['pine', 440, 500], ['boulder', 470, 560], ['tree', 420, 592], ['bamboo', 360, 590], ['tree2', 496, 500], ['bush', 232, 362], ['bush', 352, 494], ['bush', 60, 218], ['bush', 226, 232], ['rock', 180, 560], ['rock', 400, 490], ['bush', 480, 250], ['rock', 364, 232]] as [string, number, number][]) solid(k, x, y);
    for (const [k, x, y] of [['reed', 334, 130], ['reed', 346, 176], ['reed', 420, 200], ['reed', 512, 160], ['reed', 520, 118], ['reed', 436, 204]] as [string, number, number][]) add(k, x, y);
    if (!cold) for (const [k, x, y] of [['pad', 408, 148], ['lotus', 424, 138], ['pad', 448, 158], ['lotus', 466, 150], ['pad', 490, 132], ['lotus', 352, 140], ['pad', 348, 154], ['pad', 412, 174], ['lotus', 500, 146], ['lotus', 440, 178]] as [string, number, number][]) add(k, x, y, 1);
    for (let x = PEN.x; x < PEN.x + PEN.w; x++) for (const y of [PEN.y, PEN.y + PEN.h]) { add('rail', x * T + 8, y * T + 16, 1); this.block(x, y); }
    for (let y = PEN.y; y <= PEN.y + PEN.h; y++) for (const x of [PEN.x - 1, PEN.x + PEN.w]) { if (x === PEN.x - 1 && (y === 22 || y === 23)) continue; add('post', x * T + 8, y * T + 16, 1); this.block(x, y); }
    add('trough', 29 * T, 21 * T + 4, 1); this.block(28, 20, 2, 1);
    // small things grow where nobody works
    for (let y = 3; y < this.H - 2; y++) for (let x = 2; x < this.W - 2; x++) {
      const h = F.hash(x, y, 21); if (h > .2 || this.at(x, y) || this.solid[y * this.W + x] || F.inField(x, y) || (x >= PEN.x && x < PEN.x + PEN.w && y >= PEN.y && y <= PEN.y + PEN.h && h > .05)) continue;
      add(h < .035 ? 'flowers' : h < .07 ? 'flowers2' : h < .1 ? 'fern' : 'tuft', x * T + 8 + Math.round(h * 50 % 7) - 3, y * T + 14); if (h < .06 && !cold && this.flies.length < 16) this.flies.push({ x: x * T, y: y * T, hx: x * T + 8, hy: y * T, k: (x + y) % 4, p: h * 99 });
    }
    for (let i = 0; i < 7 && !cold; i++) this.koi.push({ a: rnd(6.28), r: rnd(.86, .35), v: rnd(.16, .07) * (i % 2 ? 1 : -1), k: i % 4 }); for (let i = 0; i < 5; i++) { const q = [[60, 200], [330, 262], [150, 408], [240, 512], [400, 470]][i]; this.birds.push({ x: q[0] + rnd(20), y: q[1], z: 0, s: 0, t: rnd(4) }); }
    for (const b of this.st.beasts) if (b.id !== this.st.mate) this.pals.push(this.pal(b, rnd(PEN.x + 8, PEN.x + 1) * T, rnd(PEN.y + 8, PEN.y + 2.5) * T));
    Object.assign(this.p, atGate ? { x: GATE.x, y: GATE.y - 40, dir: 'u' } : { x: DOOR.x, y: DOOR.y + 10, dir: 'd' }, { inv: 0, cast: 0, still: 0 }); this.mateIn(); this.snap();
  }
  pal = (b: F.Beast, x: number, y: number): Pal => { this.art.load(`beasts/${this.nameOf(b)}`); return { b, x, y, tx: x, ty: y, t: rnd(3), left: Math.random() < .5, go: false, an: rnd(3), hop: 0 }; };
  mateIn() { const b = this.st.beasts.find((x) => x.id === this.st.mate); this.mate = b ? this.pal(b, this.p.x - 18, this.p.y + 2) : null; }
  refreshPals() { if (this.mode === 'farm') { const was = new Map(this.pals.map((q) => [q.b.id, q])); this.pals = this.st.beasts.filter((b) => b.id !== this.st.mate).map((b) => { const q = was.get(b.id); if (q) q.b = b; return q || this.pal(b, rnd(PEN.x + 8, PEN.x + 1) * T, rnd(PEN.y + 8, PEN.y + 2.5) * T); }); } if (this.mate?.b.id !== this.st.mate) this.mateIn(); }
  dress() { this.art.load(this.who).then(() => { if (this.paused) this.draw(); }); }
  snap() { this.cam.x = this.p.x - this.vw / 2; this.cam.y = this.p.y - this.vh / 2; }
  swap(then: () => void) { if (this.iris?.out) return; this.iris = { t: 0, out: true, then }; this.on.sound('whoosh'); }
  enter(f: number) { this.swap(() => this.sky.begin(f)); }
  home() { if (this.mode === 'sky') this.swap(() => { this.toFarm(true); this.push(); }); }
  /** A new morning: the panel has already put the night into the save. */
  wake() { this.toFarm(); this.iris = { t: 0, out: false }; this.draw(); this.push(); }

  // ---------- each moment
  private step(dt: number) {
    this.t += dt; if (this.iris) { this.iris.t += dt * 1.9; if (this.iris.t >= 1) { const f = this.iris; this.iris = f.out ? { t: 0, out: false } : null; f.then?.(); } if (this.iris?.out) return; }
    if (this.freeze > 0) { this.freeze -= dt; return; }
    const p = this.p; this.shake = Math.max(0, this.shake - dt * 12); for (const k of ['inv', 'flash', 'cast', 'happy'] as const) p[k] = Math.max(0, p[k] - dt); this.wait = Math.max(0, this.wait - dt);
    const [ux, uy, m] = this.job ? [0, 0, 0] : this.steer(); p.moving = m > 0;
    if (p.moving) { const v = this.mode === 'farm' ? 60 : this.sky.pace; this.walk(ux, uy, v * m * dt); p.dir = Math.abs(ux) > Math.abs(uy) * .9 ? (ux < 0 ? 'l' : 'r') : uy < 0 ? 'u' : 'd'; p.an += dt * m * (this.mode === 'farm' ? 7.4 : 9.5); p.ang = Math.atan2(uy, ux); p.still = 0; this.calm = 0; } else { p.still += dt; p.an = 0; }
    this.stepMate(dt); if (this.mode === 'farm') this.stepFarm(dt); else this.sky.step(dt);
    if (this.dead) return;
    for (const f of this.fxs) f.t += dt; this.fxs = this.fxs.filter((f) => f.t < f.life); for (const n of this.nums) n.t += dt; this.nums = this.nums.filter((n) => n.t < .9); for (const l of this.lofts) l.t += dt; this.lofts = this.lofts.filter((l) => l.t < 1.2);
    for (const b of this.bits) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += b.g * dt; } this.bits = this.bits.filter((b) => b.t > 0);
    const full = this.vh > this.vw, tx = p.x - this.vw / 2, ty = p.y - 14 - this.vh * (full ? .5 : .52), k = 1 - Math.pow(this.mode === 'farm' ? .06 : .004, dt); this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k;
    this.hudT -= dt; if (this.hudT <= 0) { this.hudT = .15; this.push(); }
  }
  private stepMate(dt: number) {
    const q = this.mate, p = this.p; if (!q) return; q.an += dt; q.hop = Math.max(0, q.hop - dt); const w = BEAST[this.nameOf(q.b)][0] * .3, side = p.dir === 'l' ? 1 : p.dir === 'r' ? -1 : q.x < p.x ? -1 : 1, tx = p.x + side * (14 + w), ty = p.y + (p.dir === 'u' ? 8 : p.dir === 'd' ? -6 : 3);
    const dx = tx - q.x, dy = ty - q.y, d = Math.hypot(dx, dy); if (d > 220) { q.x = p.x; q.y = p.y; } q.go = d > (q.go ? 4 : 16); if (q.go) { const s = Math.min(d, (this.mode === 'farm' ? 58 : 84) * dt * (d > 50 ? 1.5 : 1)); q.x += dx / d * s; q.y += dy / d * s; if (Math.abs(dx) > 3) q.left = dx < 0; }
  }
  private stepFarm(dt: number) {
    const p = this.p, st = this.st; st.min = Math.min(F.DAY_END, st.min + dt * 2);   // nine minutes a day; at midnight the moon simply stays
    for (const q of this.pals) {
      q.an += dt; q.t -= dt; q.hop = Math.max(0, q.hop - dt);
      if (q.go) { const dx = q.tx - q.x, dy = q.ty - q.y, d = Math.hypot(dx, dy); if (d < 2 || q.t <= 0) { q.go = false; q.t = rnd(9, 3); } else { const s = Math.min(d, 9 * dt); q.x += dx / d * s; q.y += dy / d * s; if (Math.abs(dx) > 1) q.left = dx < 0; } }
      else if (q.t <= 0) { q.tx = clamp(q.x + rnd(60, -60), (PEN.x + .8) * T, (PEN.x + 8.8) * T); q.ty = clamp(q.y + rnd(40, -40), (PEN.y + 2.4) * T, (PEN.y + 8.6) * T); q.go = true; q.t = 9; }
    }
    for (const b of this.birds) { b.t -= dt; const near = Math.hypot(b.x - p.x, b.y - p.y) < 30; if (b.s === 0 && near) { b.s = 1; b.t = 5; } if (b.s === 1) { b.z += dt * 46; b.x += dt * (b.x < p.x ? -46 : 46); if (b.t <= 0) { b.s = 0; b.z = 0; b.x = clamp(b.x + rnd(40, -40), 60, 480); b.y = clamp(b.y + rnd(60, -60), 220, 600); b.t = rnd(5, 2); } } else if (b.t <= 0) { b.t = rnd(3, .6); const x = b.x + rnd(8, -8); if (this.free(x, b.y, 3)) b.x = x; } }
    this.crane.on -= dt; if (this.crane.on < 0) { this.crane.x += dt * 26; if (this.crane.x > this.W * T + 60) this.crane = { x: -60, y: rnd(460, 60), on: rnd(60, 25) }; }
    // the work in hand: lift, swing, done, rest. What it does happens as the tool comes down
    if (this.job) { const j = this.job; j.t += dt; if (!j.done && j.t > .42) { j.done = true; this.finish(j.a, j.x, j.y); } if (j.t > .74) { this.job = null; if (!this.held) this.wait = .05; } return; }
    this.look4(); if (this.held || this.tap) { if (this.wait <= 0) this.doAct(); } this.tap = false;
    // sitting quietly
    const spot = Math.hypot(p.x - DOCK.x, p.y - DOCK.y) < 22 || Math.hypot(p.x - ROOT.x, p.y - ROOT.y) < 30; if (!this.calm && !p.moving && p.still > 7 && st.en < F.maxEn(st)) this.calm = .01;
    if (this.calm) { this.calm += dt; F.calm(st, dt, spot); if (Math.random() < dt * (spot ? 9 : 5)) { const a = rnd(6.28); this.bits.push({ x: p.x + Math.cos(a) * rnd(20, 8), y: p.y - 4 + Math.sin(a) * 7, vx: -Math.cos(a) * 5, vy: -14, g: -4, t: 1.5, c: ['#c8fff0', '#fff6c0', '#a8e8ff'][Math.floor(rnd(3))], s: 1 }); } }
  }
  /** What the big button would do here. */
  private look4() {
    const p = this.p, st = this.st, near = (o: { x: number; y: number }, r: number) => Math.hypot(p.x - o.x, p.y - o.y) < r; let a: Act = { kind: '', label: '', icon: '' }; this.tx = -1;
    const pal = [...this.pals, ...(this.mate ? [this.mate] : [])].filter((q) => !q.b.pet && near(q, 30)).sort((u, v) => Math.hypot(u.x - p.x, u.y - p.y) - Math.hypot(v.x - p.x, v.y - p.y))[0];
    if (near(DOOR, 15)) a = { kind: 'bed', label: 'Vào nhà', icon: 'nha' }; else if (near(CHEST, 17)) a = { kind: 'chest', label: 'Giao hàng', icon: 'hom' }; else if (near(STALL, 26)) a = { kind: 'shop', label: 'Tiệm', icon: 'vang' }; else if (near({ x: GATE.x, y: GATE.y - 12 }, 24)) a = { kind: 'gate', label: 'Vân Đài', icon: 'kiem' };
    else {
      const [dx, dy] = DIRV[p.dir], rank = ['pick', 'water', 'sow', 'clear', 'till']; let best = 9;
      for (const d of [13, 0]) { const x = Math.floor((p.x + dx * d) / T), y = Math.floor((p.y - 2 + dy * d) / T), b = this.work(x, y), k = b ? rank.indexOf(b.kind) + (d ? 0 : .5) : 9; if (b && k < best) { best = k; a = b; this.tx = x; this.ty = y; } }   // ahead first, then underfoot; a ripe herb before bare ground
      if (pal && (!a.kind || a.kind === 'till')) { a = { kind: 'pet', label: 'Vuốt ve', icon: 'tim' }; this.tx = -1; }
      if (!a.kind) a = this.calm ? { kind: 'up', label: 'Đứng dậy', icon: '' } : { kind: 'sit', label: 'Tọa thiền', icon: 'sit' };
    }
    this.act = a; this.petting = a.kind === 'pet' ? pal : undefined; void st;
  }
  private work(x: number, y: number): Act | null {
    if (!F.inField(x, y)) return null; const k = F.key(x, y), p = this.st.plots[k], j = this.st.junk[k];
    if (j) return { kind: 'clear', label: j === 'rock' ? 'Đập đá' : j === 'stump' ? 'Chặt gốc' : 'Nhổ cỏ', icon: j === 'weed' ? 'kiem' : 'cuoc' };
    if (!p) return { kind: 'till', label: 'Cuốc đất', icon: 'cuoc' }; if (F.ripe(p)) return { kind: 'pick', label: 'Hái', icon: `h:${p.h}` };
    if (!p.h && F.readySeed(this.st)) return { kind: 'sow', label: 'Gieo hạt', icon: 'hat' }; if (!p.w && p.h) return { kind: 'water', label: 'Tưới', icon: 'binh' }; return null;
  }
  private doAct() {
    const a = this.act, p = this.p; if (!a.kind) return;
    if (['bed', 'chest', 'shop', 'gate'].includes(a.kind)) { if (!this.tap) return; this.clearInput(); this.on.panel(a.kind as 'bed'); return; }
    if (a.kind === 'sit' || a.kind === 'up') { if (this.tap) { this.calm = a.kind === 'sit' ? .01 : 0; p.still = 0; this.wait = .4; } return; }
    this.calm = 0; p.still = 0; const cost = a.kind === 'till' ? 2 : a.kind === 'water' ? 1 : a.kind === 'clear' ? 3 : 0;
    if (cost && this.st.en < cost) { this.on.say('Hết thể lực. Tọa thiền một lát là hồi lại'); this.wait = 2; return; }
    this.job = { a, x: this.tx, y: this.ty, t: a.kind === 'pick' || a.kind === 'pet' || a.kind === 'sow' ? .18 : 0, done: false };
  }
  private finish(a: Act, x: number, y: number) {
    const p = this.p, st = this.st, X = x * T + 8, Y = y * T + 8; let did = 0;
    if (a.kind === 'pet') { const q = this.petting; if (!q) return; q.b.pet = 1; q.b.love = Math.min(100, q.b.love + 6); q.hop = .9; q.left = p.x < q.x; p.happy = 1; F.mark(st, 'pet'); for (let i = 0; i < 3; i++) this.loft('tim', q.x + (i - 1) * 9, q.y - BEAST[this.nameOf(q.b)][2] + 2 - (i % 2) * 6); this.on.sound('tame'); this.after(); return; }
    const size = a.kind === 'till' ? st.tools.cuoc : a.kind === 'water' ? st.tools.binh : 1, cells: [number, number][] = [[x, y]];
    if (size >= 2) { const s = DIRV[p.dir][0] ? [0, 1] : [1, 0]; if (size === 2) cells.push([x - s[0], y - s[1]], [x + s[0], y + s[1]]); else for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (i || j) cells.push([x + i, y + j]); }
    if (a.kind === 'till') for (const [i, j] of cells) if (F.till(st, i, j)) { did++; this.repaint(i, j); for (let k = 0; k < 8; k++) this.bit(i * T + 8, j * T + 10, k % 2 ? '#9a6840' : '#d0a468', 1 + k % 2, 34, 130); }
    if (a.kind === 'water') for (const [i, j] of cells) if (F.water(st, i, j)) { did++; this.repaint(i, j); for (let k = 0; k < 12; k++) this.bits.push({ x: i * T + 8 + rnd(7, -7), y: j * T - 8 + rnd(6), vx: rnd(6, -6), vy: 12, g: 150, t: rnd(.34, .2), c: k % 3 ? '#8cd4ff' : '#ffffff', s: 1 }); this.fx('shock_ring', 'Thủy', i * T + 8, j * T + 10, .05, .3, .5, { low: true }); }
    if (a.kind === 'clear') { const c = F.clear(st, x, y); if (c) { did = 1; for (let k = 0; k < 14; k++) this.bit(X, Y, c.junk === 'rock' ? '#bcbac8' : c.junk === 'stump' ? '#c08a5a' : '#8bd06a', 1 + k % 2, 50, 150); if (c.got) { this.loft(c.got, X, Y - 4); this.num('+2', X + 12, Y - 20, '#fff'); } if (c.junk !== 'weed') this.shake = 1.5; } }
    if (a.kind === 'sow') { const s = F.readySeed(st); if (s) { st.seed = s; if (F.sow(st, x, y)) { did = 1; for (let k = 0; k < 6; k++) this.bits.push({ x: p.x + (X - p.x) * rnd(), y: p.y - 14, vx: (X - p.x) * 1.6 + rnd(8, -8), vy: -12, g: 130, t: .42, c: '#f0d8a0', s: 1 }); } } }
    if (a.kind === 'pick') { const lv = st.lv, got = F.pick(st, x, y); if (got) { did = 1; this.loft(got.id, p.x, p.y - 34); p.happy = .9; for (let k = 0; k < 10; k++) this.bit(X, Y - 6, ['#fff6c0', '#8ce07a', '#ffffff'][k % 3], 1, 30, 50); if (got.id[0] === 'H') { this.fx('burst_star', 'Dương', p.x, p.y - 42, .2, .9, .7, { vr: 1.4 }); this.on.sound('rare'); this.on.say(`${F.itemName(got.id)}! Giá gấp ${F.RARE_MUL}`, got.id); } else this.on.sound('chime'); if (st.lv > lv) this.levelUp(); } }
    if (did) { if (a.kind !== 'pick') this.on.sound('tick'); this.after(); }
  }
  after() { const q = F.questDone(this.st); if (q) { this.on.say(`Xong: ${q.text}. +${q.gold} vàng${q.item ? `, +${q.item[1]} ${F.itemName(q.item[0])}` : ''}`, q.item?.[0] || 'vang'); this.on.sound('equip'); } this.on.save(); this.push(); }
  check() { this.after(); }
  levelUp() { this.fx('aura', 'Dương', this.p.x, this.p.y - 18, .8, 1.15, 1.1, { follow: this.p }); this.fx('shock_ring', 'Dương', this.p.x, this.p.y - 4, .3, 1.5, .8, { low: true }); this.on.sound('levelup'); this.on.say(`Lên cấp ${this.st.lv}! Công ${F.attack(this.st)}, Sinh lực ${F.maxHp(this.st)}`); this.p.happy = 1.2; }

  fx(n: string, el: string, x: number, y: number, s0: number, s1: number, life: number, o: Partial<Fx> = {}) { this.fxs.push({ n, el, x: o.follow ? x - o.follow.x : x, y: o.follow ? y - o.follow.y : y, rot: 0, vr: 0, s0, s1, t: 0, life, ...o }); }
  num(s: string, x: number, y: number, c: string) { this.nums.push({ s, x, y, t: 0, c }); }
  bit(x: number, y: number, c: string, s = 1, v = 30, g = 0) { const a = rnd(6.283); this.bits.push({ x, y, vx: Math.cos(a) * v * rnd(), vy: Math.sin(a) * v * rnd() - v * .6, g, t: rnd(.7, .35), c, s: Math.round(s) }); }
  loft(id: string, x: number, y: number) { this.lofts.push({ id, x, y, t: 0 }); }
  push() {
    const s = this.st, k = this.sky, on = this.mode === 'sky', lord = on ? k.foes.find((x) => x.lord && x.st !== 'kneel') : undefined;
    const h: Hud = { mode: this.mode, act: this.act, gold: s.gold, hp: Math.ceil(on ? k.hp : F.maxHp(s)), maxHp: on ? k.maxHp : F.maxHp(s), en: Math.floor(s.en), maxEn: F.maxEn(s), lv: s.lv, xp: Math.floor(s.xp / F.xpNeed(s.lv) * 100), day: s.day, min: Math.floor(s.min / 10) * 10, floor: k.floor, room: (k.floor - 1) % F.ROOMS + 1, left: k.foes.filter((f) => f.st !== 'kneel').length, open: k.open, lord: lord ? { name: lord.sp.name + (lord.mut ? ' Dị Biến' : ''), hp: Math.round(Math.max(0, lord.hp / lord.max) * 100) / 100 } : null, seed: s.seed, rain: F.rainy(s.day), step: k.step_, stepPct: Math.round(k.got / F.runNeed(k.step_) * 100), calm: !!this.calm };
    const q = JSON.stringify(h); if (q !== this.hudKey) { this.hudKey = q; this.on.hud(h); }
  }

  // ---------- drawing
  draw() {
    const g = this.g, { vw, vh } = this, p = this.p, t = this.t; if (!this.ground) return; const sky = this.mode === 'sky';
    const mw = this.W * T, mh = this.H * T, lim = (v: number, view: number, full: number) => full <= view ? (full - view) / 2 : clamp(v, 0, full - view); this.cam.x = lim(this.cam.x, vw, mw); this.cam.y = lim(this.cam.y, vh, mh);
    if (sky && vw > 184) this.cam.x = mw / 2 - vw / 2; if (sky && vh > 380) this.cam.y = 15 * T - vh * .5;   // a terrace that fits the screen stands still in its middle
    const cx = Math.round(this.cam.x + (this.shake ? rnd(this.shake, -this.shake) * .5 : 0)), cy = Math.round(this.cam.y + (this.shake ? rnd(this.shake, -this.shake) * .5 : 0));
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; if (sky) this.sky.back(g, cx, cy); else { g.fillStyle = '#20303a'; g.fillRect(0, 0, vw, vh); } g.translate(-cx, -cy); g.drawImage(this.ground, 0, 0);
    const see = (x: number, y: number, r = 90) => x > cx - r && x < cx + vw + r && y > cy - 8 && y < cy + vh + r + 30, list: { y: number; f: () => void }[] = [];
    if (sky) this.sky.marks(g); else this.water(cx, cy);
    if (!sky && this.tx >= 0 && !this.job) { const X = this.tx * T, Y = this.ty * T, o = Math.floor(t * 2) % 2; g.fillStyle = '#fff8d8'; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x0 = X + (a ? T - o : o - 1), y0 = Y + (b ? T - o : o - 1); g.fillRect(a ? x0 - 4 : x0, y0, 5, 1); g.fillRect(x0, b ? y0 - 4 : y0, 1, 5); } }
    for (const f of this.fxs) if (f.low) this.drawFx(f);
    const wind = Math.sin(t * .8) * .6 + Math.sin(t * .31) * .7;
    for (const o of this.props) if (see(o.x, o.y)) {
      const flat = o.k === 'pad' || o.k === 'lotus' || o.k === 'dock', low = o.k === 'tuft' || o.k.startsWith('flowers') || o.k === 'fern', r = o.b ? SCENE.build[o.k] : SCENE.things[o.k];
      list.push({ y: flat ? -1 : o.y - (low ? 2 : 0), f: () => {
        if (!flat && !low && !['rail', 'post', 'gate', 'house', 'stall', 'cliff', 'pavilion'].includes(o.k)) this.shade(o.x, o.y - 1, r[2] * (o.k === 'giant' ? .34 : LEAFY.has(o.k) ? .3 : .42));
        if (o.k === 'gate') this.swirl(o.x, o.y - 24, .72, sky ? this.sky.gateEl : 'Lôi', !sky || this.sky.open);
        const lean = wind * 1.3 + Math.sin(t * 1.5 + o.x * .05) * .9;
        if (o.b) this.art.build(g, o.k, o.x, o.y + (flat && o.k !== 'dock' ? Math.round(Math.sin(t * 1.1 + o.x)) : 0));
        else if (LEAFY.has(o.k)) { const hide = o.y > p.y + 4 && o.y - r[3] * .9 < p.y && Math.abs(o.x - p.x) < r[2] * .42; if (hide) g.globalAlpha = .5; this.art.sway(g, this.look, o.k, o.x, o.y, lean * (o.k === 'giant' ? 1.3 : 1)); g.globalAlpha = 1; }
        else if (low) this.art.sway(g, this.look, o.k, o.x, o.y, lean * .9 + (Math.hypot(o.x - p.x, o.y - p.y) < 12 && p.moving ? Math.sin(t * 16) * 2 : 0)); else this.art.thing(g, this.look, o.k, o.x, o.y);
        if (o.k === 'cliff') this.fall(o.x, o.y); if (o.k === 'house') this.smoke(o.x + 30, o.y - 118);
      } });
    }
    if (sky) this.sky.stand(list); else this.standFarm(list, see);
    if (this.mate) { const q = this.mate; list.push({ y: q.y, f: () => this.drawPal(q) }); }
    for (const l of this.loot) list.push({ y: l.y, f: () => { this.shade(l.x, l.y + 2, 5); this.art.item(g, l.id, l.x, l.y - 5 - l.z + Math.round(Math.sin(t * 3 + l.x)), 0, .8); } });
    list.push({ y: p.y, f: () => this.drawHero() }); list.sort((a, b) => a.y - b.y); for (const o of list) o.f();
    if (sky) this.sky.air(g); for (const f of this.fxs) if (!f.low) this.drawFx(f);
    for (const b of this.bits) { g.fillStyle = b.c; g.fillRect(Math.round(b.x), Math.round(b.y), b.s, b.s); }
    for (const l of this.lofts) { const k = Math.min(1, l.t * 1.9); if (l.t > 1 && Math.floor(l.t * 24) % 2) continue; this.art.item(g, l.id, l.x, l.y - 16 * (1 - (1 - k) ** 2), 0, l.id === 'tim' ? .7 : 1); }
    if (!sky) { this.skyLife(cx, cy); this.night(cx, cy); } else this.sky.veil(g, cx, cy); g.setTransform(1, 0, 0, 1, -cx, -cy); for (const n of this.nums) digits(g, n.s, n.x, n.y - 14 * (1 - (1 - Math.min(1, n.t * 2)) ** 2), n.c);
    g.setTransform(1, 0, 0, 1, 0, 0); this.weather(cx, cy);
    if (this.iris) { const k = this.iris.out ? 1 - this.iris.t : this.iris.t, r = k * k * (3 - 2 * k) * Math.hypot(vw, vh) * .62, X = p.x - cx, Y = p.y - 14 - cy; g.fillStyle = '#1a1230'; g.beginPath(); g.rect(0, 0, vw, vh); g.arc(X, Y, Math.max(0, r), 0, 6.2832, true); g.fill(); }
  }
  private standFarm(list: { y: number; f: () => void }[], see: (x: number, y: number, r?: number) => boolean) {
    const g = this.g, st = this.st, t = this.t, p = this.p;
    for (const k in st.junk) { const [x, y] = k.split(',').map(Number), X = x * T + 8, Y = y * T + 15; if (see(X, Y, 30)) list.push({ y: Y, f: () => { this.shade(X, Y - 1, 7); this.art.thing(g, this.look, st.junk[k], X, Y); } }); }
    for (const k in st.plots) { const q = st.plots[k]; if (!q.h) continue; const [x, y] = k.split(',').map(Number), X = x * T + 8, Y = y * T + 15, s = F.stageOf(F.herbOf(q.h), q.g || 0); if (see(X, Y, 30)) list.push({ y: Y - 2, f: () => { const near = Math.abs(p.x - X) < 10 && Math.abs(p.y - Y) < 10 && p.moving, sway = s ? (near ? Math.round(Math.sin(t * 14)) : Math.sin(t * 1.1 + x + y * .6) > .78 ? 1 : 0) : 0; if (s >= 2) this.shade(X, Y - 1, 6); this.art.herb(g, q.h!, s, X + sway, Y); if (s === 3 && Math.sin(t * 1.3 + x * 2.1 + y) > .985) this.bit(X + rnd(6, -6), Y - 14, '#ffffff', 1, 4, -10); if (q.rare && Math.random() < .08) this.bit(X + rnd(7, -7), Y - 8, '#fff2a0', 1, 10, -18); } }); }
    list.push({ y: 164, f: () => { this.shade(310, 164, 7); this.art.hero(g, 'seller', Math.floor(t * 2) % 4, 0, 310, 164); } });
    for (const q of this.pals) if (see(q.x, q.y)) list.push({ y: q.y, f: () => this.drawPal(q) });
    for (const b of this.birds) if (!b.s) list.push({ y: b.y, f: () => { this.shade(b.x, b.y, 4); this.art.part(g, 'lives', Math.sin(t * 5 + b.x) > .6 ? 12 : 0, 40, 12, 8, b.x, b.y - 4); } });
  }
  private water(cx: number, cy: number) {
    const g = this.g, { vw, vh, t } = this, C = { x: 26.5 * T + 8, y: 8.2 * T + 8 };
    for (const k of this.koi) { const a = k.a + t * k.v, x = C.x + Math.cos(a) * 82 * k.r, y = C.y + Math.sin(a) * 48 * k.r + Math.sin(t * .5 + k.a * 3) * 6; if (this.at(Math.floor(x / T), Math.floor(y / T)) !== 2) continue; g.fillStyle = 'rgba(20,50,90,.25)'; this.oval(x, y + 4, 8, 2); g.globalAlpha = .88; this.art.part(g, 'lives', 24 + Math.floor(t * 3.2 + k.a * 3) % 4 * 22, 2 + k.k * 13, 20, 12, x, y, 0, 1, Math.sin(a) * k.v > 0); g.globalAlpha = 1; }
    for (let y = Math.max(0, Math.floor(cy / T)); y < Math.min(this.H, (cy + vh) / T + 1); y++) for (let x = Math.max(0, Math.floor(cx / T)); x < Math.min(this.W, (cx + vw) / T + 1); x++) if (this.at(x, y) === 2) { const h = F.hash(x, y, 8), k = (t * .28 + h) % 1; if (k < .55) { g.fillStyle = `rgba(255,255,255,${k < .12 || k > .43 ? .3 : .6})`; const X = x * T + 2 + Math.floor(h * 8) + Math.floor(k * 4), Y = y * T + 3 + Math.floor(h * 31 % 9); g.fillRect(X, Y, 5, 1); g.fillRect(X + 2, Y + 2, 3, 1); } }
    for (let i = 0; i < 2; i++) { const k = (t * .35 + i * .5) % 1; g.fillStyle = `rgba(255,255,255,${.5 * (1 - k)})`; for (let j = 0; j < 26; j++) { const a = j / 26 * 6.283; g.fillRect(Math.round(CLIFF.x + Math.cos(a) * (14 + k * 26)), Math.round(CLIFF.y + 2 + Math.sin(a) * (5 + k * 10)), 2, 1); } }
  }
  private fall(x: number, y: number) {
    const g = this.g, t = this.t, x0 = x - 100 + 85, y0 = y - 92 + 14; for (let i = 0; i < 30; i += 1) { const h = F.hash(i, 5), sp = 34 + h * 26; g.fillStyle = i < 2 || i > 27 ? '#2c6ca4' : h < .3 ? '#8cd0f4' : h < .65 ? '#64b4e4' : '#4c9cd4'; g.fillRect(x0 + i, y0, 1, 76); g.fillStyle = h > .5 ? '#ffffff' : '#c4ecff'; for (let k = 0; k < 3; k++) { const Y = (t * sp + h * 90 + k * 31) % 76, L = Math.min(5 + Math.floor(h * 9), 76 - Y); g.fillRect(x0 + i, y0 + Math.floor(Y), 1, Math.ceil(L)); } }
    for (let i = 0; i < 12; i++) { const k = (t * .6 + F.hash(i, 9)) % 1; g.fillStyle = `rgba(255,255,255,${.55 * (1 - k)})`; this.oval(x0 + 15 + (F.hash(i, 3) - .5) * 40, y - 4 - k * 9, 2 + k * 5, 1 + k * 3); }
  }
  private smoke(x: number, y: number) { for (let i = 0; i < 5; i++) { const k = (this.t * .12 + i / 5) % 1; this.g.fillStyle = `rgba(255,255,255,${.34 * Math.sin(k * 3.14)})`; this.oval(x + Math.sin(k * 5 + i) * 4 + k * 16, y - k * 46, 2 + k * 5, 2 + k * 4); } }
  /** Butterflies, a passing crane, and the shade of slow clouds over the land. */
  private skyLife(cx: number, cy: number) {
    const g = this.g, t = this.t, day = this.st.min < 1110 && !F.rainy(this.st.day);
    if (day) { g.fillStyle = 'rgba(24,40,80,.07)'; for (let i = 0; i < 4; i++) { const x = (t * 7 + i * 230) % (this.W * T + 260) - 130, y = 90 + i * 150 + Math.sin(i * 9) * 40; this.oval(x, y, 62, 22); this.oval(x + 34, y + 12, 50, 18); this.oval(x - 36, y + 10, 38, 14); } for (const f of this.flies) { const x = f.hx + Math.sin(t * .5 + f.p) * 26 + Math.sin(t * 1.7 + f.p) * 7, y = f.hy - 12 + Math.sin(t * .8 + f.p * 2) * 12; this.art.part(g, 'lives', Math.floor(t * 6 + f.p) % 2 * 10, f.k * 9, 9, 8, x, y); } }
    for (const b of this.birds) if (b.s) this.art.part(g, 'lives', 24, 40, 12, 8, b.x, b.y - b.z + Math.sin(t * 20) * 2, 0, 1, b.x < this.p.x);
    if (this.crane.on < 0) { const c = this.crane; g.fillStyle = 'rgba(20,12,40,.16)'; this.oval(c.x, c.y + 74, 12, 3); this.art.part(g, 'lives', [0, 1, 2, 3, 2, 1][Math.floor(t * 4.2) % 6] * 40, 60, 40, 34, c.x, c.y + Math.sin(t * 1.4) * 3); }
    void cx; void cy;
  }
  shade(x: number, y: number, r: number) { if (r) { this.g.fillStyle = 'rgba(20,12,40,.24)'; this.oval(x, y, r, Math.max(2, r * .32)); } }
  /** A filled oval made of whole rows, so its edge stays in pixels. */
  oval(x: number, y: number, rx: number, ry: number) { x = Math.round(x); y = Math.round(y); const n = Math.round(ry); for (let j = -n; j <= n; j++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j / (n + .5)) ** 2))); this.g.fillRect(x - w, y + j, w * 2, 1); } }
  ring(x: number, y: number, r: number, c: string, part = 1) { this.g.fillStyle = c; const n = Math.ceil(r * 5); for (let i = 0; i < n * part; i++) { const a = i / n * 6.283 - 1.57; this.g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * .5), 1, 1); } }
  spin(im: HTMLCanvasElement, x: number, y: number, rot: number, sx: number, sy: number) { const g = this.g; g.save(); g.translate(Math.round(x), Math.round(y)); if (rot) g.rotate(rot); g.scale(sx, sy); g.drawImage(im, -24, -24); g.restore(); }
  private drawFx(f: Fx) { const im = this.art.fx(f.n, f.el); if (!im) return; const k = f.t / f.life, e = 1 - (1 - k) ** 2, s = f.s0 + (f.s1 - f.s0) * e; this.g.globalAlpha = k > .8 ? .35 : k > .6 ? .7 : 1; this.spin(im, f.x + (f.follow?.x || 0), f.y + (f.follow?.y || 0), f.rot + f.vr * f.t, s, f.flip ? -s : s); this.g.globalAlpha = 1; }
  swirl(x: number, y: number, s: number, el: string, on = true) { const a = this.art.fx('swirl', el), b = this.art.fx('rune', el); if (!on) this.g.globalAlpha = .32; if (b) this.spin(b, x, y, -this.t * .35, s * 1.05, s * 1.05); if (a && on) this.spin(a, x, y, this.t * 1.1, s * .8, s * .8); this.g.globalAlpha = 1; }
  lift = (name: string, an: number) => BEAST[name][3] === 'fly' ? 8 + Math.round(Math.sin(an * 2.2) * 2) : BEAST[name][3] === 'wave' || BEAST[name][3] === 'swim' ? 3 + Math.round(Math.sin(an * 1.5) * 1.5) : 0;
  private drawPal(q: Pal) {
    const name = this.nameOf(q.b), m = BEAST[name], farm = this.mode === 'farm', hop = q.hop > 0 ? Math.round(Math.abs(Math.sin(q.hop * 7)) * 7) : 0, v = farm ? 5 : 8, fr = q.hop > 0 && !farm ? 7 : q.go ? 2 + Math.floor(q.an * (m[3] === 'wave' ? v * .7 : v)) % 4 : m[3] === 'fly' ? 2 + Math.floor(q.an * 5) % 4 : Math.floor(q.an * 1.1) % 2;
    this.shade(q.x, q.y, m[0] * .32); this.art.beast(this.g, name, fr, q.x, q.y - this.lift(name, q.an) - hop, q.left); if (q.b.mut && Math.random() < .05) this.bit(q.x + rnd(12, -12), q.y - rnd(m[2]), '#c8b0ff', 1, 6, -12);
    if (farm && !q.b.pet && q !== this.mate && Math.sin(this.t * .9 + q.b.id * 2) > .6) this.art.item(this.g, 'tim', q.x, q.y - m[2] - 10 - this.lift(name, q.an) + Math.round(Math.sin(this.t * 3)), 0, .7);
  }
  private drawHero() {
    const g = this.g, p = this.p, left = p.dir === 'l', row = p.dir === 'd' ? 0 : p.dir === 'u' ? 1 : 2, W = this.who, t = this.t; this.shade(p.x, p.y, 8);
    if (this.mode === 'sky') { this.sky.hero(row, left); return; }
    if (this.calm) { const im = this.art.fx('rune', 'Mộc'); g.globalAlpha = Math.min(.5, this.calm * .3); if (im) { g.save(); g.translate(Math.round(p.x), Math.round(p.y - 2)); g.scale(1, .45); g.rotate(t * .3); g.drawImage(im, -24, -24); g.restore(); } g.globalAlpha = 1; const up = Math.round(Math.min(5, this.calm * 1.4) + Math.sin(t * 1.3) * 1.4); this.art.hero(g, W, Math.floor(t * 1.5) % 4, 3, p.x, p.y - up); return; }
    if (this.job) {
      const j = this.job, k = j.t, i = k < .2 ? 0 : k < .42 ? 1 : k < .54 ? 2 : 3, [dx, dy] = DIRV[p.dir], id = j.a.icon;
      const tool = () => { if (j.a.kind === 'water') { const tilt = k > .36 ? .5 : .1; g.save(); this.art.item(g, 'binh', p.x + (dx || .5) * 13, p.y - 15 + dy * 3, left ? -tilt : tilt, 1); g.restore(); } else if (id === 'cuoc' || id === 'kiem') { const s = left ? -1 : 1, a = [-.9, -1.5, .75, .85][i], rx = [6, 3, 14, 13][i], ry = [-27, -34, -11, -9][i]; this.art.item(g, id, p.x + (dx ? s * rx : 8 + (i > 1 ? -4 : 0)), p.y + ry + (dy > 0 && i > 1 ? 6 : 0), s * a, 1.1); } };
      if (j.a.kind === 'pet') { this.art.hero(g, W, 14 + (Math.floor(k * 6) % 2), row, p.x, p.y, left); return; } if (j.a.kind === 'sow') { this.art.hero(g, W, k < .42 ? 14 : 15, row, p.x, p.y, left); return; } if (j.a.kind === 'pick') { if (k > .42) this.art.hero(g, W, 4, 3, p.x, p.y); else this.art.hero(g, W, 13, row, p.x, p.y, left); return; }
      if (p.dir === 'u') tool(); this.art.hero(g, W, 10 + (j.a.kind === 'water' ? 3 : i), row, p.x, p.y, left); if (p.dir !== 'u') tool(); return;
    }
    if (p.happy > 0 && !p.moving) { this.art.hero(g, W, 6 + Math.floor(t * 5) % 2, 3, p.x, p.y); return; }
    this.art.hero(g, W, p.moving ? 4 + Math.floor(p.an) % 6 : Math.floor(t * 2.2) % 4, row, p.x, p.y, left);
  }
  private night(cx: number, cy: number) {
    const g = this.g, d = this.dg, { vw, vh } = this, m = this.st.min, rain = F.rainy(this.st.day); let a = 0, c = '24,20,78';
    if (m < 450) { a = (450 - m) / 90 * .24; c = '255,160,110'; } else if (m > 990) { const k = clamp((m - 990) / 170, 0, 1); a = .22 * Math.min(1, k * 1.6); c = '255,120,70'; if (m > 1110) { const n = clamp((m - 1110) / 130, 0, 1); a = .22 + .34 * n; c = `${Math.round(255 - 229 * n)},${Math.round(120 - 92 * n)},${Math.round(70 + 34 * n)}`; } } if (rain && m < 1020) { a = Math.max(a, .2); c = '40,60,110'; }
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!rain && (m < 560 || (m > 900 && m < 1100))) { const k = m < 560 ? (560 - m) / 200 : Math.sin((m - 900) / 200 * 3.14); for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(255,236,170,${.075 * Math.min(1, k) * (1 + Math.sin(this.t * .4 + i * 2) * .4)})`; const x = vw * (.1 + i * .27) + Math.sin(this.t * .1 + i) * 8; g.beginPath(); g.moveTo(x, -4); g.lineTo(x + 18 + i * 4, -4); g.lineTo(x - vh * .34 + 34, vh); g.lineTo(x - vh * .34 - 8, vh); g.fill(); } }
    if (a <= .01) return; d.setTransform(1, 0, 0, 1, 0, 0); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, vw, vh); d.fillStyle = `rgba(${c},${a})`; d.fillRect(0, 0, vw, vh);
    if (a > .26) { d.globalCompositeOperation = 'destination-out'; for (const [x, y, r] of [...this.lamps, [this.p.x, this.p.y - 10, 34] as [number, number, number]]) { const X = Math.round(x - cx), Y = Math.round(y - cy), R = r + Math.sin(this.t * 2.4 + x) * 1.2, me = y === this.p.y - 10; if (X < -r || Y < -r || X > vw + r || Y > vh + r) continue; for (const k of [1, .84, .68, .52, .36]) { d.fillStyle = me ? 'rgba(0,0,0,.08)' : 'rgba(0,0,0,.15)'; d.beginPath(); d.arc(X, Y, R * k, 0, 6.2832); d.fill(); } } }
    g.drawImage(this.dark, 0, 0);
    if (a > .26) { g.globalCompositeOperation = 'lighter'; for (const [x, y, r] of this.lamps) { const X = Math.round(x - cx), Y = Math.round(y - cy); if (X < -r || Y < -r || X > vw + r || Y > vh + r) continue; g.fillStyle = 'rgba(255,150,60,.085)'; for (const k of [.8, .6, .4, .2]) { g.beginPath(); g.arc(X, Y, r * k, 0, 6.2832); g.fill(); } } g.globalCompositeOperation = 'source-over'; }
  }
  // petals, leaves, snow, fireflies, embers: each place has its own air
  private weather(cx: number, cy: number) {
    const g = this.g, { vw, vh, t } = this, k = this.look, farm = this.mode === 'farm', late = farm && this.st.min > 1090 && k !== 'dong', rain = farm && F.rainy(this.st.day);
    if (rain) { g.fillStyle = 'rgba(200,228,255,.5)'; for (const s of this.air) { const y = ((s.y + t * 1.1 * s.v) % 1) * (vh + 20) - 10, x = (((s.x - t * .12) % 1 + 1) % 1) * (vw + 20) - 10; g.fillRect(Math.round(x), Math.round(y), 1, 6); } return; }
    const fire = late || k === 'hannguyet' || k === 'thanhvan', n = k === 'dong' ? 40 : fire ? 22 : k === 'ha' ? 0 : 20, col = fire ? ['#f4ff9a', '#b8f070'] : ({ xuan: ['#ffd0e0', '#ff9cbc'], thu: ['#f39a3d', '#d2502a'], dong: ['#ffffff', '#e4f2ff'], xichviem: ['#ffb040', '#ff6a2c'], loivan: ['#d8b0ff', '#9a78ff'], thankhu: ['#fff0a0', '#ffd860'] } as Record<string, string[]>)[k] || ['#e8ff9a', '#b8f070'];
    this.air.slice(0, n).forEach((s, i) => {
      if (fire) { const x = ((s.x * vw + Math.sin(t * .6 * s.v + s.p) * 22 - cx * .5) % vw + vw) % vw, y = ((s.y * vh + Math.cos(t * .45 * s.v + s.p * 2) * 18 - cy * .5) % vh + vh) % vh, a = Math.sin(t * 1.2 * s.v + s.p); if (a > 0) { g.fillStyle = a > .5 ? col[0] : col[1]; const z = a > .7 ? 2 : 1; g.fillRect(Math.round(x), Math.round(y), z, z); } return; }
      const up = k === 'xichviem' || k === 'loivan' || k === 'thankhu', v = ((s.y + t * (k === 'dong' ? .045 : .034) * s.v) % 1), y = (((up ? 1 - v : v) * (vh + 12) - 6 - cy * .3) % (vh + 12) + vh + 12) % (vh + 12) - 6, x = ((s.x * vw + Math.sin(t * .7 * s.v + s.p) * 14 + t * 5 * s.v - cx * .3) % vw + vw) % vw; g.fillStyle = col[i % 2]; const flip = Math.sin(t * 2 * s.v + s.p) > 0; g.fillRect(Math.round(x), Math.round(y), up || k === 'dong' ? 1 + i % 2 : flip ? 3 : 2, up || k === 'dong' ? 1 + i % 2 : flip ? 1 : 2);
    });
  }
}
export { EL_COLOR };
