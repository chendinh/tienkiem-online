// Nông Trại Tu Tiên on one small canvas (about 196 pixels wide on a phone), enlarged by whole pixels. Two places (and the wide world around the first, in roam.ts):
//   farm  a day on the land: walk over the field and it is picked, sown and watered; tap a place to go there; sit and watch time fly;
//   sky   the terraces over the clouds, seen from twice as far: the swords fly by themselves, walking or not (sky.ts has the rooms, creatures and blades).
// The rules are in lib/farm.ts; panels and buttons are React (Farm.tsx), which talks to this class through `Hooks`.
import * as F from '@/lib/farm';
import { newStar, scenery, CHARM, shownOf, type View } from '@/lib/bazaar';
import { alive, cornerOf, lift as raise, missing, PH, PW, settle } from '@/lib/plots';
import { SETS, tilesOf, ware } from '@/lib/decor';
import { Art, BEAST, canvas, DECO, digits, EL_COLOR, SCENE, type Ctx } from './art';
import { Garden, tint } from './grove';
import { Roam } from './roam';
import { Sky } from './sky';
import { TILE, WORLD } from '@/lib/world';
import type { FarmSound } from './sound';

export type Act = { kind: string; label: string; icon: string };
export type Hud = { mode: 'farm' | 'sky'; act: Act; gold: number; hp: number; maxHp: number; en: number; maxEn: number; lv: number; xp: number; day: number; min: number; floor: number; room: number; left: number; open: boolean; lord: { name: string; hp: number } | null; rain: boolean; step: number; stepPct: number; calm: boolean; aura: number; ghost: { k: string; ok: boolean; have: number; from: boolean; drop: boolean } | null; undo: boolean; hand: boolean; view: View | null; brush: Brush | null; isle: number; away: boolean; fly: boolean; note: string };
export type RunEnd = { won: boolean; floor: number; rooms: number; kills: number; loot: Record<string, number>; tamed: string[] };
export type Hooks = { hud: (h: Hud) => void; panel: (name: 'chest' | 'shop' | 'bed' | 'gate' | 'bag' | 'field' | 'tree') => void; bloom: (id: string) => void; say: (text: string, icon?: string) => void; place: (p: { name: string; sub: string; first: boolean }) => void; talk: (id: string) => void; lore: (q: { title: string; text: string; first: boolean; dragon: boolean }) => void; caught: (sp: string, mut: boolean, how: 'new' | 'same' | 'full') => void; learn: (ids: string[], rest: boolean) => void; over: (r: RunEnd) => void; save: () => void; sound: (n: 'tick' | 'whoosh' | 'tame' | 'levelup' | 'chime' | 'fail' | 'equip' | 'rare' | 'gong') => void };

export type Brush = { t: 'floor' | 'fence' | 'wipe' | 'clear'; id: string };
type Leap = { kind: 'hop' | 'dash' | 'skim' | 'fly'; x0: number; y0: number; x1: number; y1: number; t: number; life: number; h: number; side: number; roll: boolean; foot: number };
export type Dir = 'd' | 'u' | 'l' | 'r';
type Prop = { k: string; b?: 1; w?: 1; q?: 1; z?: number; x: number; y: number; d?: F.Decor };
export type Fx = { n: string; el: string; x: number; y: number; rot: number; vr: number; s0: number; s1: number; t: number; life: number; flip?: boolean; follow?: { x: number; y: number }; low?: boolean };
export type Loot = { id: string; n: number; x: number; y: number; vx: number; vy: number; z: number; vz: number; t: number; go?: boolean };
export type Pal = { b: F.Beast; x: number; y: number; tx: number; ty: number; t: number; left: boolean; go: boolean; an: number; hop: number };
export type Bit = { x: number; y: number; vx: number; vy: number; g: number; t: number; c: string; s: number };
export const T = 16;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
export const DIRV: Record<Dir, [number, number]> = { d: [0, 1], u: [0, -1], l: [-1, 0], r: [1, 0] };
const PEN = { x: 18, y: 15, w: 7, h: 7 }, GATE = { x: 256, y: 452 }, DOOR = { x: 104, y: 150 }, CHEST = { x: 190, y: 152 }, STALL = { x: 246, y: 154 }, DOCK = { x: 336, y: 124 }, ROOT = { x: 80, y: 440 }, CLIFF = { x: 350, y: 84 }, POND = { x: 21.5, y: 7.2, rx: 4.5, ry: 3.1 };
const YARD = { w: 27, h: 36 };
/** Wild things of the home island that can be cleared away. */
const WILD = new Set(['tree', 'tree2', 'pine', 'bamboo', 'bush', 'rock', 'boulder']);
const LEAFY = new Set(['tree', 'tree2', 'pine', 'bamboo', 'giant', 'reed']);

export class FarmGame {
  st: F.Farm; art: Art; mode: 'farm' | 'sky' = 'farm'; paused = true; dead = false; sky: Sky;
  cv: HTMLCanvasElement; g: Ctx; vw = 196; vh = 400; scale = 2;
  W = 34; H = 42; OX = 0; OY = 0; roam!: Roam; garden!: Garden; ground!: HTMLCanvasElement; gg!: Ctx; tiles!: Uint8Array; solid!: Uint8Array; props: Prop[] = []; lamps: [number, number, number][] = []; look = 'xuan';
  p = { x: 120, y: 172, dir: 'd' as Dir, an: 0, moving: false, still: 0, inv: 0, flash: 0, cast: 0, ang: 0, happy: 0 };
  calm = 0; private trip: { path: [number, number][]; then?: string } | null = null; private sweep = { n: 0, t: 0 }; private sold = { n: 0, t: 0, sum: 0 }; private gap = 0; pops = new Map<string, number>(); private flying: { id: string; x: number; y: number; t: number; to: () => [number, number]; life: number }[] = []; ghost: { k: string; x: number; y: number; f?: 1; from?: F.Decor } | null = null; deco = false; brush: Brush | null = null; private grab: { px: number; py: number; gx: number; gy: number; cx: number; cy: number; far: boolean; on: string; hit: F.Decor | null; mine: boolean; did: boolean } | null = null; private finger = { x: 0, y: 0 };
  leap: Leap | null = null; private press = 0; private idle = 0; private was = { x: 0, y: 0 }; private thin = 0; private tall = new Map<number, number>(); private charms: { id: string; color: string; full: boolean; at: F.Decor[] }[] = []; private busy = 0;
  stick = { x: 0, y: 0 }; keys = new Set<string>(); private held = false; private tap = false; private base = 2;
  fxs: Fx[] = []; loot: Loot[] = []; pals: Pal[] = []; mate: Pal | null = null; nums: { s: string; x: number; y: number; t: number; c: string }[] = []; bits: Bit[] = []; lofts: { id: string; x: number; y: number; t: number }[] = [];
  cam = { x: 0, y: 0 }; shake = 0; freeze = 0; t = 0; private last = 0; private raf = 0; iris: { t: number; out: boolean; then?: () => void } | null = null;
  act: Act = { kind: '', label: '', icon: '' }; tx = -1; ty = -1; private hudKey = ''; private hudT = 0; private air: { x: number; y: number; v: number; p: number }[] = []; private dark!: HTMLCanvasElement; private dg!: Ctx; private petting?: Pal;
  private flies: { x: number; y: number; hx: number; hy: number; k: number; p: number }[] = []; private koi: { a: number; r: number; v: number; k: number }[] = []; private birds: { x: number; y: number; z: number; s: number; t: number }[] = []; private crane = { x: -60, y: 0, on: 12 };

  constructor(cv: HTMLCanvasElement, st: F.Farm, base: string, public on: Hooks, public snd: FarmSound) {
    this.cv = cv; this.g = cv.getContext('2d')!; this.st = st; this.art = new Art(base); [this.dark, this.dg] = canvas(8, 8); this.sky = new Sky(this); this.roam = new Roam(this); this.garden = new Garden(this);
    for (let i = 0; i < 40; i++) this.air.push({ x: rnd(), y: rnd(), v: rnd(1.3, .6), p: rnd(6.28) });
    this.fit();
  }
  get who() { return `hero_${this.st.sex}${this.st.fit}`; }
  async start() {
    const k = F.SEASON_KEY[F.seasonOf(this.st.day)]; await this.art.load(this.who, 'seller', 'build', 'herbs', 'items', 'fx', 'lives', 'shots', `ground_${k}`, `things_${k}`, ...this.st.beasts.map((b) => `beasts/${this.nameOf(b)}`)); if (this.dead) return;
    this.toFarm(); this.roam.load(); this.iris = { t: 0, out: false }; this.last = performance.now(); const loop = (now: number) => { if (this.dead) return; this.raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - this.last) / 1000); if (now - this.last < 14) return; this.last = now; if (document.hidden || this.paused) return; this.step(dt); this.draw(); };
    this.draw(); this.raf = requestAnimationFrame(loop);
  }
  /** One picture while the clock stands still. */
  still() { if (this.paused && !this.dead) this.draw(); }
  stop() { this.dead = true; cancelAnimationFrame(this.raf); }
  fit(quiet = false) {
    const r = this.cv.parentElement!.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1), pw = r.width * dpr, ph = r.height * dpr;
    this.base = Math.max(1, Math.round(Math.min(pw / 236, ph / 320))); this.scale = this.mode === 'sky' ? Math.max(1, Math.round(this.base / 2)) : this.base; this.vw = Math.ceil(pw / this.scale); this.vh = Math.ceil(ph / this.scale);
    this.cv.width = this.vw; this.cv.height = this.vh; this.cv.style.width = `${this.vw * this.scale / dpr}px`; this.cv.style.height = `${this.vh * this.scale / dpr}px`; this.g.imageSmoothingEnabled = false;
    [this.dark, this.dg] = canvas(this.vw, this.vh); if (this.ground && !quiet) this.draw();
  }

  // ---------- input
  setStick(x: number, y: number) { this.stick = { x, y }; }
  key(k: string, down: boolean) { if (down) this.keys.add(k); else this.keys.delete(k); }
  hold(on: boolean) { this.held = on; if (on) this.tap = true; }
  clearInput() { this.stick = { x: 0, y: 0 }; this.keys.clear(); this.held = false; this.tap = false; this.trip = null; }
  steer(): [number, number, number] {
    let x = this.stick.x, y = this.stick.y; const K = this.keys; if (K.size) { const kx = (K.has('r') ? 1 : 0) - (K.has('l') ? 1 : 0), ky = (K.has('d') ? 1 : 0) - (K.has('u') ? 1 : 0), n = Math.hypot(kx, ky); if (n) { x = kx / n; y = ky / n; } }
    const m = Math.hypot(x, y); return m > .18 ? [x / m, y / m, Math.min(1, m * 1.15)] : [0, 0, 0];
  }

  // ---------- ground
  nameOf = (b: { sp: string; mut?: 1 }) => b.sp + (b.mut ? '_mut' : '');
  /** Where a tile is kept: the world reaches to the north and west of the farm's corner. */
  ix = (x: number, y: number) => (y + this.OY) * this.W + x + this.OX;
  off = (x: number, y: number) => x < -this.OX || y < -this.OY || x >= this.W - this.OX || y >= this.H - this.OY;
  at = (x: number, y: number) => this.off(x, y) ? 9 : this.tiles[this.ix(x, y)];
  wall(x: number, y: number) { const tx = Math.floor(x / T), ty = Math.floor(y / T); if (this.off(tx, ty)) return true; const j = this.mode === 'farm' ? this.st.junk[F.key(tx, ty)] : undefined; return !!this.solid[this.ix(tx, ty)] || (!!j && j !== 'weed'); }
  free = (x: number, y: number, r = 5) => !this.wall(x - r, y - 3) && !this.wall(x + r, y - 3) && !this.wall(x - r, y + 2) && !this.wall(x + r, y + 2);
  go(o: { x: number; y: number }, dx: number, dy: number, r = 5) { let ok = false; if (dx && this.free(o.x + dx, o.y, r)) { o.x += dx; ok = true; } if (dy && this.free(o.x, o.y + dy, r)) { o.y += dy; ok = true; } return ok; }
  /** Walks and slides round a corner it caught on, one shoulder first. */
  walk(ux: number, uy: number, d: number) {
    const p = this.p; if (this.go(p, ux * d, uy * d)) return; const sx = -uy * d * .7, sy = ux * d * .7, far = (k: number) => this.free(p.x + ux * 5 + sx * k, p.y + uy * 5 + sy * k);
    for (let k = 2; k < 14; k += 2) { if (far(k) || far(-k)) { const s = far(k) ? 1 : -1; this.go(p, sx * s, sy * s); this.thin = .22; if (Math.random() < .12) this.bit(p.x + ux * 10, p.y - 18, '#8ce07a', 1, 20, 40); return; } }
  }
  // ---------- over, past and through whatever stands in the way
  /** Leaning against something for a moment: over a fence with a hop, past a trunk in a flash, across water on the tips of the toes, over a house on the sword. */
  private vault(ux: number, uy: number, dt: number): boolean {
    const p = this.p, flat = Math.abs(ux) > Math.abs(uy), dx = flat ? Math.sign(ux) : 0, dy = flat ? 0 : Math.sign(uy), lead = flat ? Math.abs(ux) : Math.abs(uy); this.idle = Math.hypot(p.x - this.was.x, p.y - this.was.y) < .3 ? this.idle + dt : 0; this.was = { x: p.x, y: p.y }; const stuck = this.idle > .1; if (lead < .78 || (!stuck && this.free(p.x + dx * 2.5, p.y + dy * 2.5))) { this.press = 0; return false; }
    if (!stuck) for (let k = 2; k < 13; k += 2) for (const s of [k, -k]) if (this.free(p.x + dx * 5 - dy * s, p.y + dy * 5 + dx * s)) { this.press = 0; return false; }   // there is a way round right here
    this.press += dt; if (this.press < .07) return false; const met = new Set<number>(); let to = 0, wet = true, high = 0, deep = 0, still = 0;
    for (let s = 4; s < T * 24; s += 4) { const x = p.x + dx * s, y = p.y + dy * s, tx = Math.floor(x / T), ty = Math.floor((y - 1) / T); if (this.off(tx, ty)) return false; if (s > 6 && this.free(x, y) && this.free(x + dx * 4, y + dy * 4)) { to = s + 4; break; }
      for (const e of [-5, 5]) { const a = Math.floor((x + (flat ? 0 : e)) / T), b = Math.floor((y - 1 + (flat ? e * .6 : 0)) / T); if (this.off(a, b)) continue; const n = this.ix(a, b); if (!this.wall(a * T + 8, b * T + 8) || met.has(n)) continue; if (this.st.junk[F.key(a, b)]) { this.press = 0; return false; } met.add(n); deep = Math.max(deep, s); const wt = this.at(a, b) === 2 || this.at(a, b) === 3; if (!wt) { wet = false; const h = this.at(a, b) === TILE.wall ? 99 : this.tall.get(n) ?? 110; high = Math.max(high, h); if (this.roam.w.boxes.some((q) => q.x === a && q.y === b) || this.roam.w.steles.some((q) => q.x === a && q.y === b)) still = .5; } } }
    if (!to) return false; const near = (o: { x: number; y: number }) => Math.hypot(p.x - o.x, p.y - o.y) < 34; if (near(DOOR) || near(CHEST) || near(STALL)) still = .6; const kind: Leap['kind'] = wet && met.size ? 'skim' : to < 46 && high <= 40 ? 'hop' : to < 42 ? 'dash' : 'fly'; if (this.press < Math.max(still, { hop: .07, skim: .1, dash: .12, fly: .34 }[kind])) return false;
    this.press = 0; const life = { hop: .32 + to * .0035, dash: .2 + to * .003, skim: .16 + to / 230, fly: .5 + to / 260 }[kind]; this.leap = { kind, x0: p.x, y0: p.y, x1: p.x + dx * to, y1: p.y + dy * to, t: 0, life, h: kind === 'hop' ? 13 + high * .3 : kind === 'fly' ? Math.min(96, 26 + Math.max(to * .3, high * .55)) : kind === 'skim' ? 5 : 2, side: Math.random() < .5 ? -1 : 1, roll: kind === 'hop' && Math.random() < .3, foot: 0 }; p.dir = flat ? (dx < 0 ? 'l' : 'r') : dy < 0 ? 'u' : 'd'; p.ang = Math.atan2(dy, dx); this.calm = 0;
    for (let i = 0; i < 7; i++) this.bit(p.x + rnd(5, -5), p.y, '#fff4dc', 1 + i % 2, 26, 60); if (kind === 'fly') { this.snd.lift(); this.fx('shock_ring', 'Kiếm', p.x, p.y, .15, .9, .4, { low: true }); } else if (kind === 'dash') this.on.sound('whoosh'); else { this.snd.sow(6); this.snd.sow(9); } F.mark(this.st, 'leap'); return true;
  }
  private stepLeap(dt: number) {
    const q = this.leap!, p = this.p; q.t += dt; const k = Math.min(1, q.t / q.life), e = q.kind === 'fly' ? k * k * (3 - 2 * k) : k, n = Math.hypot(q.x1 - q.x0, q.y1 - q.y0) || 1, b = q.kind === 'dash' ? Math.sin(k * 3.14) * 9 * q.side : 0; p.x = q.x0 + (q.x1 - q.x0) * e - (q.y1 - q.y0) / n * b; p.y = q.y0 + (q.y1 - q.y0) * e + (q.x1 - q.x0) / n * b * .6; p.an += dt * 15; p.still = 0;
    if (q.kind === 'dash' && Math.random() < dt * 40) this.bit(p.x, p.y - rnd(40, 10), ['#8ce07a', '#c8ffb0', '#ffc0d8'][Math.floor(rnd(3))], 2, 34, 40); if (q.kind === 'skim' && q.t > q.foot) { q.foot += .1; this.fx('shock_ring', 'Thủy', p.x, p.y, .08, .5, .5, { low: true }); this.snd.pick(Math.min(14, 3 + Math.round(q.foot * 12))); for (let i = 0; i < 5; i++) this.bit(p.x, p.y, '#d4f0ff', 1, 34, 110); } if (q.kind === 'fly' && Math.random() < dt * 40) this.bit(p.x + rnd(8, -8), p.y - q.h * Math.sin(k * 3.14) + 4, '#ffffff', 1, 10, 20);
    if (k < 1) return; this.leap = null; if (!this.free(p.x, p.y)) this.unstick(); if (this.at(Math.floor(p.x / T), Math.floor((p.y - 1) / T)) !== TILE.cloud) { for (let i = 0; i < 9; i++) this.bit(p.x + rnd(7, -7), p.y, ['#fff4dc', '#d8c8a8'][i % 2], 1 + i % 2, 34, 90); if (q.kind === 'fly') this.snd.down(); else this.snd.sow(0); }
  }
  /** To the nearest open ground, if something has come to stand where one is. */
  unstick() { const p = this.p; if (this.free(p.x, p.y)) return; for (let r = 4; r < 160; r += 4) for (let i = 0; i < 16; i++) { const a = 1.57 + i * .3927, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; if (this.free(x, y) && this.at(Math.floor(x / T), Math.floor((y - 1) / T)) !== TILE.cloud) { p.x = x; p.y = y; return; } } p.x = DOOR.x; p.y = DOOR.y + 10; }
  blank(w: number, h: number, wide = false) { this.W = w; this.H = h; this.OX = wide ? WORLD.ox : 0; this.OY = wide ? WORLD.oy : 0; this.tiles = new Uint8Array(w * h); this.solid = new Uint8Array(w * h); this.props = []; this.lamps = []; [this.ground, this.gg] = wide ? canvas(1, 1) : canvas(w * T, h * T); this.leap = null; this.press = 0; this.tall.clear(); this.fxs = []; this.loot = []; this.nums = []; this.bits = []; this.lofts = []; this.pals = []; this.calm = 0; this.trip = null; this.pops.clear(); this.flying = []; this.ghost = null; this.flies = []; this.koi = []; this.birds = []; }
  block(x: number, y: number, w = 1, h = 1, v = 1) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (!this.off(i, j)) this.solid[this.ix(i, j)] = v; }
  lay(x: number, y: number, w: number, h: number, t: number) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.tiles[this.ix(i, j)] = t; }
  private repaint(x: number, y: number) { this.roam.soil(x, y); }
  /** A seed has just gone into the ground here. */
  sprout(x: number, y: number) { const X = x * T + 8, Y = y * T + 8; this.repaint(x, y); this.pops.set(F.key(x, y), this.t); for (let i = 0; i < 7; i++) this.bits.push({ x: X + rnd(7, -7), y: Y - 12 + rnd(5), vx: rnd(8, -8), vy: 20, g: 170, t: rnd(.3, .16), c: i % 3 ? '#8cd4ff' : '#ffffff', s: 1 }); this.fx('shock_ring', 'Thủy', X, Y + 2, .05, .3, .32, { low: true }); }

  toFarm(atGate = false) {
    this.mode = 'farm'; this.fit(true); this.look = F.SEASON_KEY[F.seasonOf(this.st.day)]; const world = (this.roam.w = this.roam.fresh()); this.blank(WORLD.w, WORLD.h, true); this.tiles.set(world.tiles); this.solid.set(world.solid); this.roam.wipe(); const cold = this.look === 'dong';
    this.art.load(`ground_${this.look}`, `things_${this.look}`, `edge_${this.look}`).then(() => { if (this.mode === 'farm') { this.paintAll(); if (this.paused) this.draw(); } });
    this.lay(2, 9, 14, 2, 1); this.lay(15, 11, 2, 17, 1); this.lay(17, 18, 1, 2, 1); this.lay(16, 10, 6, 1, 1); this.lay(6, 27, 9, 1, 1); this.lay(8, 28, 2, 1, 1); this.lay(16, 23, 1, 2, 1);
    for (let y = 3; y < 11; y++) for (let x = 16; x < 27; x++) if (((x - POND.x) / POND.rx) ** 2 + ((y - POND.y) / POND.ry) ** 2 < 1) { this.tiles[this.ix(x, y)] = 2; this.block(x, y); }
    this.lay(20, 7, 2, 3, 3); this.block(20, 7, 2, 4, 0); this.block(16, 0, 11, 5);
    const add = (k: string, x: number, y: number, b?: 1) => this.props.push({ k, x, y, ...(b ? { b } : {}) }), solid = (k: string, x: number, y: number, b?: 1) => { add(k, x, y, b); this.block(Math.floor(x / T), Math.floor((y - 4) / T)); };
    // the wood all around
    const kinds = ['tree', 'pine', 'tree2', 'tree', 'bamboo', 'pine'];
    for (let y = -1; y < YARD.h + 1; y++) for (let x = -1; x < YARD.w + 2; x++) {
      if (x > 1 && y > 2 && x < YARD.w - 1 && y < YARD.h - 3) continue; if (x > 14 && y < 7) continue; if ((x < 2 && y > 6 && y < 13) || (x > 25 && y > 20 && y < 27) || (y > 30 && x > 5 && x < 12)) continue;   // the ways out to the west, east and south
      const h = F.hash(x, y, 11); if ((x + y * 2) % 3 || h < (y > 31 || x > 24 ? .58 : .3)) continue; add(kinds[Math.floor(h * kinds.length)], x * T + 8 + Math.round((h * 7 % 1) * 6 - 3), y * T + 14); this.block(x, y);
    }
    for (const q of world.things) if (!(q.z === 0 && q.s === 't' && (this.st.floor[F.key(Math.floor(q.x / T), Math.floor(q.y / T))] || this.st.decor.some((d) => tilesOf(d).some(([x, y]) => x === Math.floor(q.x / T) && y === Math.floor(q.y / T)))) && ['tuft', 'fern', 'flowers', 'flowers2'].includes(q.k))) this.props.push({ k: q.k, x: q.x, y: q.y, z: q.z, ...(q.s === 'b' ? { b: 1 as const } : q.s === 'w' ? { w: 1 as const } : {}) }); this.lamps.push(...world.lamps);
    add('cliff', CLIFF.x, CLIFF.y, 1); add('house', 104, 144, 1); this.block(3, 4, 8, 5); this.lamps.push([68, 76, 34], [140, 76, 34], [84, 88, 20], [126, 88, 20]);
    add('chest', CHEST.x, 142, 1); this.block(11, 8, 2, 1); add('stall', STALL.x, 142, 1); this.block(13, 7, 5, 2); this.lamps.push([218, 108, 24]); add('dock', DOCK.x, 176, 1);
    add('pavilion', 392, 206, 1); this.block(22, 11, 5, 2); this.lamps.push([392, 170, 30]); add('giant', ROOT.x, ROOT.y - 12); this.block(4, 26, 2, 1);
    add('gate', GATE.x, GATE.y, 1); this.block(13, 27, 2, 1); this.block(17, 27, 2, 1); this.lamps.push([GATE.x - 18, GATE.y - 40, 26], [GATE.x + 18, GATE.y - 40, 26]);
    for (const [x, y] of [[230, 190], [284, 190], [230, 330], [126, 460]] as [number, number][]) { solid('lantern', x, y, 1); this.lamps.push([x, y - 25, 46]); }
    for (const [k, x, y] of [['bamboo', 40, 112], ['tree', 190, 76], ['pine', 236, 76], ['tree', 28, 380], ['boulder', 200, 476], ['pine', 136, 506], ['bamboo', 180, 500], ['tree', 330, 430], ['pine', 372, 450], ['tree2', 404, 404], ['bush', 300, 436]] as [string, number, number][]) solid(k, x, y);
    for (const [k, x, y] of [['reed', 286, 124], ['reed', 380, 166], ['reed', 412, 132]] as [string, number, number][]) add(k, x, y);
    if (!cold) for (const [k, x, y] of [['pad', 368, 142], ['lotus', 384, 130], ['pad', 404, 116], ['lotus', 300, 112], ['pad', 304, 126], ['lotus', 366, 118]] as [string, number, number][]) add(k, x, y, 1);
    for (let x = PEN.x; x < PEN.x + PEN.w; x++) for (const y of [PEN.y, PEN.y + PEN.h]) { add('rail', x * T + 8, y * T + 16, 1); this.block(x, y); }
    for (let y = PEN.y; y <= PEN.y + PEN.h; y++) for (const x of [PEN.x - 1, PEN.x + PEN.w]) { if (x === PEN.x - 1 && (y === 18 || y === 19)) continue; add('post', x * T + 8, y * T + 16, 1); this.block(x, y); }
    add('trough', 23.5 * T, 17 * T + 4, 1); this.block(23, 16, 2, 1);
    if (this.st.cut.length) { const gone = new Set(this.st.cut); this.props = this.props.filter((o) => { if (!WILD.has(o.k) || o.z) return true; const x = Math.floor(o.x / T), y = Math.floor((o.y - 4) / T); if (!gone.has(F.key(x, y))) return true; this.block(x, y, 1, 1, 0); return false; }); }
    for (const d of this.st.decor) this.setDecor(d); for (const k in this.st.fence) { const [x, y] = k.split(',').map(Number); this.block(x, y); }
    for (const o of this.props) { const r = o.w ? SCENE.world[o.k] : o.b ? SCENE.build[o.k] : o.q ? DECO.decor[o.k] : SCENE.things[o.k], h = o.k === 'rail' || o.k === 'post' ? 16 : r?.[3] || 0, put = (x: number, y: number) => { if (!this.off(x, y)) this.tall.set(this.ix(x, y), h); }; if (o.d) for (const [x, y] of tilesOf(o.d)) put(x, y); else put(Math.floor(o.x / T), Math.floor((o.y - 4) / T)); } for (const k in this.st.fence) { const [x, y] = k.split(',').map(Number); this.tall.set(this.ix(x, y), 20); } for (const [x, y] of [[23, 16], [24, 16]]) this.tall.set(this.ix(x, y), 20);
    this.charms = SETS.map((s) => ({ id: s.id, color: s.color, full: shownOf(this.st, s.id) === 8, at: shownOf(this.st, s.id) >= CHARM ? this.st.decor.filter((d) => F.decorOf(d.k).set === s.id) : [] })).filter((c) => c.at.length);
    // small things grow where nobody works
    for (let y = 3; y < YARD.h - 2; y++) for (let x = 2; x < YARD.w - 2; x++) {
      const h = F.hash(x, y, 21); if (h > .2 || this.at(x, y) || this.solid[this.ix(x, y)] || F.inField(x, y) || this.st.floor[F.key(x, y)] || this.st.decor.some((d) => d.x === x && d.y === y) || (x >= PEN.x && x < PEN.x + PEN.w && y >= PEN.y && y <= PEN.y + PEN.h && h > .05)) continue;
      add(h < .035 ? 'flowers' : h < .07 ? 'flowers2' : h < .1 ? 'fern' : 'tuft', x * T + 8 + Math.round(h * 50 % 7) - 3, y * T + 14);
    }
    const n = Math.min(26, 6 + Math.floor(F.aura(this.st) / 3)); for (let i = 0; i < n && !cold; i++) { const d = this.st.decor[i % Math.max(1, this.st.decor.length)], x = d && i % 2 ? d.x * T : 40 + F.hash(i, 31) * 350, y = d && i % 2 ? d.y * T : 190 + F.hash(i, 32) * 280; this.flies.push({ x, y, hx: x, hy: y, k: i % 4, p: i * 2.7 }); }
    for (let i = 0; i < 6 && !cold; i++) this.koi.push({ a: rnd(6.28), r: rnd(.8, .35), v: rnd(.2, .1) * (i % 2 ? 1 : -1), k: i % 4 }); for (let i = 0; i < 5; i++) { const q = [[40, 184], [290, 214], [110, 400], [200, 470], [320, 400]][i]; this.birds.push({ x: q[0] + rnd(20), y: q[1], z: 0, s: 0, t: rnd(4) }); }
    for (const b of this.st.beasts) this.pals.push(this.pal(b, rnd(PEN.x + 6, PEN.x + 1) * T, rnd(PEN.y + 6.6, PEN.y + 2.5) * T)); this.mate = null;   // at home they all stay in the pen
    Object.assign(this.p, atGate ? { x: GATE.x, y: GATE.y - 44, dir: 'u' } : { x: DOOR.x, y: DOOR.y + 10, dir: 'd' }, { inv: 0, cast: 0, still: 0 }); this.roam.enter(); this.garden.enter(); this.snap();
  }
  private paintAll() { this.roam.wipe(); }
  private setDecor(d: F.Decor) { const k = F.decorOf(d.k); this.props.push({ k: d.k, x: d.x * T + 8, y: d.y * T + 15, d, ...(k.build ? { b: 1 as const } : k.set ? { q: 1 as const } : {}) }); for (const [x, y] of tilesOf(d, true)) this.block(x, y); if (k.form === 'den') this.lamps.push([d.x * T + 8, d.y * T - 18, 50]); if (['hoa_lon1', 'hoa_lon2', 'nguyet_lon2', 'cung_lon1', 'cung_lon2', 'nguyet_lon1', 'sen_lon2'].includes(d.k)) this.lamps.push([d.x * T + 8, d.y * T - 12, 62]); if (d.k === 'lantern') this.lamps.push([d.x * T + 8, d.y * T - 10, 46]); if (d.k === 'crystal') this.lamps.push([d.x * T + 8, d.y * T, 34]); }
  pal = (b: F.Beast, x: number, y: number): Pal => { this.art.load(`beasts/${this.nameOf(b)}`); return { b, x, y, tx: x, ty: y, t: rnd(3), left: Math.random() < .5, go: false, an: rnd(3), hop: 0 }; };
  mateIn() { const b = this.st.beasts.find((x) => x.id === this.st.mate); this.mate = b ? this.pal(b, this.p.x - 18, this.p.y + 2) : null; }
  refreshPals() { if (this.mode === 'farm') { const was = new Map(this.pals.map((q) => [q.b.id, q])); this.pals = this.st.beasts.map((b) => { const q = was.get(b.id); if (q) q.b = b; return q || this.pal(b, rnd(PEN.x + 6, PEN.x + 1) * T, rnd(PEN.y + 6.6, PEN.y + 2.5) * T); }); } else if (this.mate?.b.id !== this.st.mate) this.mateIn(); }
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
    const p = this.p; this.shake = Math.max(0, this.shake - dt * 12); for (const k of ['inv', 'flash', 'cast', 'happy'] as const) p[k] = Math.max(0, p[k] - dt); this.thin = Math.max(0, this.thin - dt); this.busy = Math.max(0, this.busy - dt);
    let [ux, uy, m] = this.steer(); if (this.deco) { this.haunt(ux, uy, m, dt); ux = uy = m = 0; } else if (m) this.trip = null; else if (this.trip) [ux, uy, m] = this.follow(dt); p.moving = m > 0;
    const seat = this.roam.seat; if (seat && (m || !this.calm)) { this.roam.seat = null; this.calm = 0; p.y = seat.y * T + 26; this.unstick(); }
    if (this.leap) { this.stepLeap(dt); p.moving = true; ux = p.dir === 'l' ? -1 : p.dir === 'r' ? 1 : 0; uy = p.dir === 'u' ? -1 : p.dir === 'd' ? 1 : 0; m = 1; } else if (this.mode === 'farm' && m && !this.trip && !this.roam.up && this.vault(ux, uy, dt)) p.moving = true;
    else if (this.mode === 'farm') p.moving = this.roam.move(ux, uy, m, dt); else if (p.moving) this.walk(ux, uy, this.sky.pace * m * dt);
    if (p.moving) { if (!m) { ux = this.roam.vx; uy = this.roam.vy; const n = Math.hypot(ux, uy) || 1; ux /= n; uy /= n; } p.dir = Math.abs(ux) > Math.abs(uy) * .9 ? (ux < 0 ? 'l' : 'r') : uy < 0 ? 'u' : 'd'; p.an += dt * Math.max(m, .5) * 11.5; p.ang = Math.atan2(uy, ux); p.still = 0; this.calm = 0; } else { p.still += dt; p.an = 0; }
    this.stepMate(dt); if (this.mode === 'farm') this.stepFarm(dt); else { this.sky.step(dt); this.snd.play('war'); }
    if (this.dead) return;
    for (const f of this.fxs) f.t += dt; this.fxs = this.fxs.filter((f) => f.t < f.life); for (const n of this.nums) n.t += dt; this.nums = this.nums.filter((n) => n.t < .9); for (const l of this.lofts) l.t += dt; this.lofts = this.lofts.filter((l) => l.t < 1.2);
    for (const b of this.bits) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += b.g * dt; } this.bits = this.bits.filter((b) => b.t > 0);
    const full = this.vh > this.vw, tx = p.x - this.vw / 2, ty = p.y - 14 - this.vh * (full ? .5 : .52), k = 1 - Math.pow(.012, dt), o = this.ghost, fl = this.mode === 'farm' && this.roam.up; if (fl) { this.cam.x += this.roam.vx * dt * .22; this.cam.y += this.roam.vy * dt * .22; } if (!this.deco) { this.cam.x += ((o ? o.x * T + 8 - this.vw / 2 : tx) - this.cam.x) * k; this.cam.y += ((o ? o.y * T - this.vh * .42 : ty) - this.cam.y) * k; } else this.edge(dt); for (const f of this.flying) f.t += dt; this.flying = this.flying.filter((f) => f.t < f.life);
    this.snd.around(dt, { near: this.mode === 'farm' ? clamp(1 - Math.hypot(p.x - CLIFF.x, p.y - CLIFF.y) / 260, 0, 1) : 0, night: this.st.min > 1110, high: this.mode === 'farm' && this.roam.up, rain: F.rainy(this.st.day), calm: !!this.calm, sky: this.mode === 'sky' });
    this.hudT -= dt; if (this.hudT <= 0) { this.hudT = .15; this.push(); }
  }
  private stepMate(dt: number) {
    const q = this.mate, p = this.p; if (!q) return; q.an += dt; q.hop = Math.max(0, q.hop - dt); const w = BEAST[this.nameOf(q.b)][0] * .3, side = p.dir === 'l' ? 1 : p.dir === 'r' ? -1 : q.x < p.x ? -1 : 1, tx = p.x + side * (16 + w), ty = p.y + (p.dir === 'u' ? 8 : p.dir === 'd' ? -6 : 3);
    const dx = tx - q.x, dy = ty - q.y, d = Math.hypot(dx, dy); if (d > 420) { q.x = p.x; q.y = p.y; } q.go = d > (q.go ? 4 : 16); if (q.go) { const s = Math.min(d, 165 * dt * (d > 70 ? 1.5 : 1)); q.x += dx / d * s; q.y += dy / d * s; if (Math.abs(dx) > 3) q.left = dx < 0; }
  }
  private stepFarm(dt: number) {
    this.roam.step(dt); const p = this.p, st = this.st, flow = this.calm ? 30 : 2;   // nine minutes a day; in meditation a day goes by in half a minute
    this.garden.step(dt); st.min += dt * flow; for (const k of F.grow(st, dt * flow)) { const [x, y] = k.split(',').map(Number); this.pops.set(k, this.t); for (let i = 0; i < 5; i++) this.bit(x * T + 8, y * T + 2, i % 2 ? '#fff6c0' : '#c8ffb0', 1, 20, 20); this.snd.bloom(); }
    if (st.min >= F.DAY_END) this.newDay();
    for (const q of this.pals) {
      q.an += dt; q.t -= dt; q.hop = Math.max(0, q.hop - dt);
      if (q.go) { const dx = q.tx - q.x, dy = q.ty - q.y, d = Math.hypot(dx, dy); if (d < 2 || q.t <= 0) { q.go = false; q.t = rnd(6, 2); } else { const s = Math.min(d, 15 * dt); q.x += dx / d * s; q.y += dy / d * s; if (Math.abs(dx) > 1) q.left = dx < 0; } }
      else if (q.t <= 0) { q.tx = clamp(q.x + rnd(60, -60), (PEN.x + .8) * T, (PEN.x + PEN.w - 1) * T); q.ty = clamp(q.y + rnd(40, -40), (PEN.y + 2.4) * T, (PEN.y + PEN.h - .3) * T); q.go = true; q.t = 6; }
      if (!q.b.pet && !this.deco && Math.hypot(q.x - p.x, q.y - p.y) < 24) { q.b.pet = 1; q.b.love = Math.min(100, q.b.love + 6); q.hop = .9; q.go = false; q.left = p.x < q.x; F.mark(st, 'pet'); for (let i = 0; i < 3; i++) this.loft('tim', q.x + (i - 1) * 9, q.y - BEAST[this.nameOf(q.b)][2] + 2 - (i % 2) * 6); this.snd.heart(); this.after(); }   // passing by is enough
    }
    for (const b of this.birds) { b.t -= dt; const near = Math.hypot(b.x - p.x, b.y - p.y) < 34; if (b.s === 0 && near) { b.s = 1; b.t = 5; } if (b.s === 1) { b.z += dt * 50; b.x += dt * (b.x < p.x ? -50 : 50); if (b.t <= 0) { b.s = 0; b.z = 0; b.x = clamp(b.x + rnd(40, -40), 40, 380); b.y = clamp(b.y + rnd(60, -60), 180, 480); b.t = rnd(5, 2); } } else if (b.t <= 0) { b.t = rnd(3, .6); const x = b.x + rnd(8, -8); if (this.free(x, b.y, 3)) b.x = x; } }
    this.crane.on -= dt; if (this.crane.on < 0) { this.crane.x += dt * 34; if (this.crane.x > this.cam.x + this.vw + 60) this.crane = { x: this.cam.x - 60, y: this.cam.y + rnd(this.vh * .8, 20), on: Math.max(8, rnd(60, 25) - F.aura(st) * .3) }; }
    this.tidy(dt);
    for (const c of this.charms) if (this.roam.z === 0 && Math.random() < dt * (c.full ? 16 : 7)) {   // the air around a series that stands together
      const d = c.at[Math.floor(rnd(c.at.length))], x = d.x * T + 8 + rnd(44, -36), y = d.y * T + rnd(20, -50), soft = c.id === 'truc' || c.id === 'sen' || c.id === 'tuyet', up = c.id === 'hoa' || c.id === 'tra' || c.id === 'nguyet' || c.id === 'cung'; this.bits.push({ x, y, vx: soft ? rnd(-4, -16) : rnd(5, -5), vy: c.id === 'kiem' ? -60 : up ? rnd(-8, -22) : rnd(20, 10), g: 0, t: rnd(2.2, 1.1), c: Math.random() < .3 ? '#ffffff' : c.color, s: c.id === 'kiem' || Math.random() < .5 ? 1 : 2 });
    }
    for (const d of this.st.decor) { const X = d.x * T + 8, Y = d.y * T; if (Math.abs(X - this.cam.x - this.vw / 2) > this.vw * .7 || Math.abs(Y - this.cam.y - this.vh / 2) > this.vh * .7) continue; if (d.k === 'tuyet_lon2' && Math.random() < dt * 14) this.bit(X + rnd(3, -3), Y - 38, '#ffffff', 1, 26, 90); if (d.k === 'truc_lon2' && Math.random() < dt * 12) this.bit(X + 20, Y + 4, '#d4f0ff', 1, 24, 90); if ((d.k === 'hoa_lon1' || d.k === 'tra_lon1') && Math.random() < dt * 4) this.bits.push({ x: X + (d.k === 'tra_lon1' ? -12 : 4), y: Y - 46, vx: rnd(4, -4), vy: -14, g: 0, t: 1.4, c: '#fff4e8', s: 2 }); }
    for (const [k, t] of this.pops) if (this.t - t > .6) this.pops.delete(k);
    if (this.deco) { this.act = { kind: '', label: '', icon: '' }; this.tap = false; return; }
    this.field(dt); this.cashIn(dt); this.look4(); if (this.tap) this.doAct(); this.tap = false;
    if (this.calm) { this.calm += dt; if (Math.random() < dt * 9) { const a = rnd(6.28); this.bits.push({ x: p.x + Math.cos(a) * rnd(20, 8), y: p.y - 4 + Math.sin(a) * 7, vx: -Math.cos(a) * 5, vy: -18, g: -4, t: 1.4, c: ['#c8fff0', '#fff6c0', '#a8e8ff'][Math.floor(rnd(3))], s: 1 }); } }
  }
  /** Midnight turns into morning by itself. */
  private newDay() {
    const m = F.sleep(this.st), st = this.st, c = this.calm, seat = this.roam.seat; this.redo(); this.calm = c; this.roam.seat = seat; if (!seat && !this.roam.up) this.unstick();   // a new season has other trees, and every morning other islands
    this.on.say(`${F.SEASONS[F.seasonOf(st.day)]}, ngày ${F.dayOf(st.day)}${m.lost ? `. ${m.lost} cây non theo mùa cũ rụng lá` : F.dayOf(st.day) === F.SEASON_DAYS && st.tree.lv < 2 ? '. Mai sang mùa mới, chỉ cây chín ở lại' : ''}${m.gifts.length ? `. Linh thú tặng ${m.gifts.length} Tinh` : ''}${m.fruit.length ? '. Cây Thế Giới thả quà' : ''}${m.rain ? '. Trời mưa, cây lớn nhanh' : ''}`, m.gifts[0] || m.fruit[0]); for (const id of m.fruit) if (this.roam.z === 0) this.toss(id, this.p.x + rnd(40, -40), this.p.y - 60); this.on.sound('chime'); this.after();
  }
  /** What the feet touch gets done: ripe herbs fly up, bare ground is sown and watered, stones and stumps give way. One at a time, nearest first, so a sweep sounds like a tune. */
  private field(dt: number) {
    const p = this.p, st = this.st; this.gap -= dt; this.sweep.t -= dt; if (this.sweep.t <= 0) { if (this.sweep.n >= 10) { this.num(`x${this.sweep.n}`, p.x, p.y - 46, '#ffe27a'); this.fx('shock_ring', 'Dương', p.x, p.y - 4, .2, 1.3, .6, { low: true }); for (const i of [5, 9, 12, 14]) this.snd.pluck(i, .34, i * .012); } this.sweep.n = 0; } if (this.gap > 0 || this.calm) return;
    const R = [24, 31, 38][st.tools.cuoc - 1], tx = Math.floor(p.x / T), ty = Math.floor((p.y - 3) / T), n = Math.ceil(R / T); let best: [number, number, string] | null = null, d0 = R;
    for (let y = ty - n; y <= ty + n; y++) for (let x = tx - n; x <= tx + n; x++) { if (!F.inLand(st, x, y)) continue; const d = Math.hypot(x * T + 8 - p.x, y * T + 8 - p.y + 3); if (d >= d0) continue; const k = F.key(x, y), q = st.plots[k], what = st.junk[k] ? 'clear' : F.ready(q) ? 'pick' : !q?.h && p.moving ? F.readySeed(st, x, y) ? 'sow' : (this.garden.why(k), '') : ''; if (what) { best = [x, y, what]; d0 = d; } }
    if (!best) return; const [x, y, what] = best, X = x * T + 8, Y = y * T + 8, k = F.key(x, y); this.gap = .03;
    if (what === 'clear') { const c = F.clear(st, x, y)!; for (let i = 0; i < 14; i++) this.bit(X, Y, c.junk === 'rock' ? '#bcbac8' : c.junk === 'stump' ? '#c08a5a' : '#8bd06a', 1 + i % 2, 60, 150); if (c.got) this.toss(c.got, X, Y); if (c.junk !== 'weed') this.shake = 2; this.snd.knock(); this.gap = .1; }
    if (what === 'sow') { const h = F.sow(st, x, y); if (!h) return; this.sprout(x, y); this.snd.sow(this.sweep.n + x); this.garden.look(); this.busy = .2; }
    if (what === 'pick') {
      const lv = st.lv, got = F.pick(st, x, y)!; this.repaint(x, y); this.toss(got.id, X, Y - 4); this.garden.picked(got, X, Y); this.snd.harvest(got.herb.el); this.sweep.n++; this.sweep.t = .9; for (let i = 0; i < 8; i++) this.bit(X, Y - 6, i % 3 ? F.EL_RGB[got.herb.el[i % got.herb.el.length] as F.El] : '#ffffff', 1 + (i % 4 ? 0 : 1), 42, 70); this.busy = .2;
      if (got.id[0] === 'H') { this.fx('burst_star', 'Dương', X, Y - 8, .2, 1, .6, { vr: 2 }); this.on.sound('rare'); this.on.say(`${F.itemName(got.id)}! Giá gấp ${F.RARE_MUL}`, got.id); } if (st.lv > lv) this.levelUp(); if (F.sow(st, x, y)) { this.repaint(x, y); this.pops.set(k, this.t); } this.garden.look();   // and the next one goes in at once
    }
    this.after();
  }
  toss(id: string, x: number, y: number) { this.flying.push({ id, x, y, t: 0, life: .42, to: () => [this.p.x, this.p.y - 22] }); }
  /** Something goes from the hand to a place. */
  hand(id: string, x: number, y: number) { this.flying.push({ id, x: this.p.x, y: this.p.y - 20, t: 0, life: .5, to: () => [x, y] }); }
  /** Passing the chest sells the herbs in the bag, each with its own ring of a coin. */
  private cashIn(dt: number) {
    const p = this.p, st = this.st, s = this.sold; s.t -= dt; const near = Math.hypot(p.x - CHEST.x, p.y - CHEST.y) < 40, sale = near ? F.forSale(st) : [], id = sale[0];
    if (id) { if (s.t <= 0) { const all = sale.reduce((a, k) => a + st.bag[k] - F.spare(st, k), 0); s.sum += F.sell(st, id, Math.min(st.bag[id] - F.spare(st, id), Math.max(1, Math.round(all / 22)))); s.t = .055; this.flying.push({ id, x: p.x, y: p.y - 20, t: 0, life: .34, to: () => [CHEST.x, CHEST.y - 22] }); this.snd.coin(s.n++); for (let i = 0; i < 3; i++) this.bit(CHEST.x + rnd(10, -10), CHEST.y - 26, '#ffe27a', 2, 46, 160); } }
    else if (s.sum && s.t <= -.15) { this.num(`+${s.sum}`, CHEST.x, CHEST.y - 44, '#ffe27a'); this.fx('burst_star', 'Dương', CHEST.x, CHEST.y - 24, .2, .9, .5, { vr: 1 }); for (const i of [7, 9, 12]) this.snd.pluck(i, .3, (i - 7) * .03); s.sum = 0; s.n = 0; this.after(); }
  }
  /** What the big button would do here. */
  private reach: (() => void) | null = null;
  private look4() {
    const p = this.p, near = (o: { x: number; y: number }, r: number) => Math.hypot(p.x - o.x, p.y - o.y) < r; let a: Act;
    const wide = this.roam.near(); if (wide) { this.reach = wide.run; this.act = { kind: wide.kind === 'sit' && this.calm ? 'up' : wide.kind === 'sit' ? 'sit' : 'world', label: this.calm && wide.kind === 'sit' ? 'Đứng dậy' : wide.label, icon: wide.icon }; return; } this.reach = null;
    if (near(DOOR, 15)) a = { kind: 'bed', label: 'Vào nhà', icon: 'nha' }; else if (near(CHEST, 16)) a = { kind: 'chest', label: 'Hòm Giao', icon: 'hom' }; else if (near(STALL, 26)) a = { kind: 'shop', label: 'Tiệm', icon: 'vang' }; else if (near({ x: GATE.x, y: GATE.y - 12 }, 30)) a = { kind: 'gate', label: 'Vân Đài', icon: 'kiem' };
    else if (this.calm) a = { kind: 'up', label: 'Đứng dậy', icon: '' }; else if (F.inLand(this.st, Math.floor(p.x / T), Math.floor((p.y - 3) / T))) { a = { kind: 'field', label: 'Ruộng', icon: 'five' }; } else a = { kind: 'sit', label: 'Tọa thiền', icon: 'sit' };
    this.act = a;
  }
  private doAct() {
    const a = this.act; if (a.kind === 'world') { this.clearInput(); this.reach?.(); return; } if (a.kind === 'sit') { this.reach?.(); this.roam.vx = this.roam.vy = 0; }
    if (['bed', 'chest', 'shop', 'gate', 'bag', 'field'].includes(a.kind)) { this.clearInput(); this.roam.where = 'nha'; this.on.panel(a.kind as 'bed'); return; }
    if (a.kind === 'sit') { this.trip = null; this.calm = .01; F.mark(this.st, 'sit'); this.snd.pluck(5, .4); this.snd.pluck(10, .3, .12); this.after(); } else if (a.kind === 'up') this.calm = 0;
  }

  // ---------- a tap on the picture: go there, and do what one goes there for
  tapAt(px: number, py: number) {
    if (this.mode !== 'farm' || this.iris) return; const dpr = Math.min(3, window.devicePixelRatio || 1), x = this.cam.x + px * dpr / this.scale, y = this.cam.y + py * dpr / this.scale, box = (cx: number, foot: number, w: number, h: number) => Math.abs(x - cx) < w / 2 && y < foot && y > foot - h;
    if (this.deco) return;
    this.calm = 0; for (let i = 0; i < 6; i++) this.bit(x, y, '#fff8d8', 1, 22, 0);
    const who = this.roam.pointed(x, y); if (who) { this.travel(who[0], who[1], 'do'); return; }
    const aim = box(104, 150, 130, 120) ? [DOOR.x, DOOR.y + 4, 'bed'] : box(CHEST.x, 148, 40, 40) ? [CHEST.x, CHEST.y + 6, F.forSale(this.st).length ? '' : 'chest'] : box(250, 150, 96, 80) ? [STALL.x, STALL.y + 6, 'shop'] : box(GATE.x, GATE.y + 6, 92, 92) ? [GATE.x, GATE.y - 18, 'gate'] : box(DOCK.x, 182, 44, 66) ? [DOCK.x, DOCK.y, 'sit'] : [x, y + 3, ''];
    this.travel(aim[0] as number, aim[1] as number, aim[2] as string);
  }
  private travel(x: number, y: number, then: string) {
    const ok = (tx: number, ty: number) => !this.off(tx, ty) && !this.solid[this.ix(tx, ty)], p = this.p, W = this.W, from = this.ix(Math.floor(p.x / T), Math.floor((p.y - 1) / T)), prev = new Int32Array(W * this.H).fill(-1), q = [from], X = (c: number) => c % W - this.OX, Y = (c: number) => Math.floor(c / W) - this.OY; prev[from] = from; let best = from, d0 = 1e9;
    for (let i = 0; i < q.length && d0 > 11 && i < 14000; i++) { const c = q[i], cx = X(c), cy = Y(c), d = Math.hypot(cx * T + 8 - x, cy * T + 10 - y); if (d < d0) { d0 = d; best = c; } for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (!ok(nx, ny)) continue; const n = this.ix(nx, ny); if (prev[n] < 0) { prev[n] = c; q.push(n); } } }
    const path: [number, number][] = []; for (let c = best; c !== from; c = prev[c]) path.unshift([X(c) * T + 8, Y(c) * T + 10]); const open = (ax: number, ay: number, bx: number, by: number) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 5); for (let i = 1; i <= n; i++) { const X = ax + (bx - ax) * i / n, Y = ay + (by - ay) * i / n; for (const [ox, oy] of [[-6, -4], [6, -4], [-6, 3], [6, 3]]) if (!ok(Math.floor((X + ox) / T), Math.floor((Y + oy) / T))) return false; } return true; };
    if (d0 < 14) path.push([x, y]); const out: [number, number][] = []; let a: [number, number] = [p.x, p.y], i = 0; while (i < path.length) { let j = Math.min(path.length - 1, i + 46); while (j > i && !open(a[0], a[1], path[j][0], path[j][1])) j--; out.push(a = path[j]); i = j + 1; } this.trip = { path: out, then }; p.still = 0;
  }
  private follow(dt: number): [number, number, number] {
    const t = this.trip!, p = this.p; while (t.path.length) { const [x, y] = t.path[0], dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); if (d < (this.roam.up ? t.path.length > 1 ? 26 : 9 : 3.5) || (p.still > .12 && d < 20)) { t.path.shift(); continue; } if (p.still > .5) break; const junk = this.wall(p.x + dx / d * 9, p.y + dy / d * 9); void junk; void dt; return [dx / d, dy / d, Math.min(1, d / 6)]; }
    this.trip = null; if (t.then === 'do') { this.look4(); if (this.act.kind === 'world') this.doAct(); } else if (t.then) { if (t.then === 'sit') { p.dir = 'u'; this.act = { kind: 'sit', label: '', icon: '' }; this.doAct(); } else { const at = { bed: DOOR, chest: CHEST, shop: STALL, gate: GATE }[t.then]!; if (Math.hypot(p.x - at.x, p.y - at.y) < 44) { this.clearInput(); this.roam.where = 'nha'; this.on.panel(t.then as 'bed'); } } } return [0, 0, 0];
  }

  // ---------- arranging the land
  arrange(on: boolean) { if (!on) this.stow(); this.deco = on; this.ghost = null; this.brush = null; this.grab = null; this.calm = 0; this.leap = null; this.past = []; this.own = false; this.tour = []; this.clearInput(); if (on) this.trip = null; else { this.unstick(); this.roam.people(); } this.push(); if (on) { this.settle(false); this.gaze(); } }
  /** Takes a thing in hand, over the nearest open ground to the middle of the view. */
  take(k: string, x?: number, y?: number) { const c = this.ghost; if (c?.from) this.back(); this.brush = null; this.tour = []; const z = this.zoom(), low = this.vh - this.sill * z; this.ghost = { k, x: x ?? Math.floor((this.cam.x + this.vw / 2) / T), y: y ?? Math.floor((this.cam.y + 30 + (low - 30) / 2) / T), ...(c?.f ? { f: 1 as const } : {}) }; this.near(7); this.snd.sow(2); this.push(); }
  private zoom() { return Math.min(3, window.devicePixelRatio || 1) / this.scale; }
  /** Nudges what is in hand to the nearest place where it can stand. */
  private near(r: number): boolean { const g = this.ghost!; if (this.fits()) return true; let b: [number, number] | null = null, v = 1e9; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const e = Math.hypot(x, y); if (e < v && e <= r && this.fits({ ...g, x: g.x + x, y: g.y + y })) { v = e; b = [g.x + x, g.y + y]; } } if (!b) return false; [g.x, g.y] = b; return true; }

  // ---------- every step can be taken back
  private past: { decor: F.Decor[]; floor: Record<string, string>; fence: Record<string, string>; cut: string[]; more: { rest: string[]; hand: string[]; style: number } }[] = []; own = false; private tour: { x: number; y: number; to: number }[] = []; sill = 190;
  private keep(cut: string[] = []) { const s = this.st; this.past.push({ decor: s.decor.map((d) => ({ ...d })), floor: { ...s.floor }, fence: { ...s.fence }, cut, more: { rest: [...s.rest], hand: [...s.hand], style: s.style } }); if (this.past.length > 40) { this.past.shift(); } }
  undo() {
    if (this.ghost && !this.ghost.from) { this.stow(); return; } if (this.ghost) this.ghost = null; const e = this.past.pop(), s = this.st; if (!e) return; this.tour = []; this.brush = null; for (const d of s.decor) F.give(s.store, d.k); s.decor = []; for (const d of e.decor) if (s.store[d.k]) { F.give(s.store, d.k, -1); s.decor.push(d); } s.floor = e.floor; s.fence = e.fence; Object.assign(s, e.more); for (const k in s.store) if (!s.rest.includes(k)) s.rest.push(k); if (e.cut.length) s.cut = s.cut.filter((k) => !e.cut.includes(k)); this.redo(); this.snd.sow(1); this.after();
  }
  /** Everything into the store, floors and fences wiped. */
  private empty() { const s = this.st; for (const d of s.decor) F.give(s.store, d.k); s.decor = []; s.floor = {}; s.fence = {}; s.hand = []; s.rest = Object.keys(s.store); }
  clearAll() { this.stow(); if (!this.st.decor.length && !Object.keys(this.st.floor).length && !Object.keys(this.st.fence).length) return; this.keep(); this.empty(); this.redo(); this.snd.sow(0); this.on.say('Đã cất hết vào kho'); this.after(); }
  /** What a tile would be to one who arranges: paths stay free, wild trees may go. */
  private ground_ = (x: number, y: number): 0 | 1 | 2 => { if (!this.plain(x, y, true) || this.at(x, y) !== 0 || this.kept(x, y) || this.st.fence[F.key(x, y)]) return 0; if ([[-1, 0], [1, 0], [0, 1], [0, -1]].some(([a, b]) => this.at(x + a, y + b) === TILE.cloud)) return 0; if (!this.solid[this.ix(x, y)]) return 1; return this.props.some((o) => !o.d && !o.z && WILD.has(o.k) && Math.floor(o.x / T) === x && Math.floor((o.y - 4) / T) === y) ? 2 : 0; };
  private known = ''; private look2 = 0;
  /** New things find their own way: looked at twice a second while one is at home, and done only when something has changed. */
  private tidy(dt: number) { this.look2 -= dt; if (this.look2 > 0 || this.own || this.leap || this.roam.up || this.roam.z !== 0) return; this.look2 = .5; const s = this.st, sig = JSON.stringify([s.store, s.rest, s.own.length, s.style]); if (sig === this.known) return; this.settle(true); }
  private settle(tell: boolean): string[] {
    const s = this.st, had = this.ghost, r = settle(s, this.ground_), t0 = this.t + .15; this.ghost = had; this.known = JSON.stringify([s.store, s.rest, s.own.length, s.style]); if (!r.changed) return r.cut; this.redo(); if (!this.deco) this.unstick(); const step = Math.min(.16, 4 / Math.max(1, r.put.length));
    r.put.forEach((d, i) => { this.pops.set(`d${d.x},${d.y}`, t0 + i * step); if (i < 26) this.snd.pluck(3 + [0, 2, 4, 7, 9][i % 5] + (i % 10 > 4 ? 3 : 0), .24, .15 + i * step); }); if (r.put.length) F.mark(s, 'decor');
    if (tell && r.put.length && this.t > 4) { const d = F.decorOf(r.put[0].k); this.on.say(r.put.length > 1 ? `${r.put.length} món mới đã tự về chỗ` : d.set ? `${d.name} đã về góc ${SETS.find((q) => q.id === d.set)!.name}` : `${d.name} đã tự về chỗ`, d.set ? `d:${d.id}` : 'vang'); } this.stars(); this.after(); return r.cut;
  }
  /** One touch, another island: everything not placed by hand is laid out in the next style. */
  restyle() { this.stow(); this.brush = null; const s = this.st; if (!s.decor.length && !Object.values(s.store).some(Boolean)) { this.on.sound('fail'); return; } this.keep(); const e = this.past[this.past.length - 1]; raise(s); this.redo(); e.cut.push(...this.settle(false)); this.on.sound('whoosh'); this.gaze(); }
  /** The view wanders from corner to corner by itself until one touches it. */
  gaze(first?: string) { const s = this.st, l = alive(s).map((id) => { const c = cornerOf(s, id); return { id, x: (c.x + PW / 2) * T, y: (c.y + PH / 2 + .5) * T }; }), cx = this.cam.x + this.vw / 2, cy = this.cam.y + this.vh / 2; if (!l.length) { this.tour = []; return; } const from = first === undefined ? l.reduce((a, q) => Math.hypot(q.x - cx, q.y - cy) < Math.hypot(a.x - cx, a.y - cy) ? q : a) : l.find((q) => q.id === first) || l[0]; l.sort((a, b) => a.id === from.id ? -1 : b.id === from.id ? 1 : 0); for (let i = 1; i < l.length - 1; i++) { let b = i; for (let j = i + 1; j < l.length; j++) if (Math.hypot(l[j].x - l[i - 1].x, l[j].y - l[i - 1].y) < Math.hypot(l[b].x - l[i - 1].x, l[b].y - l[i - 1].y)) b = j; [l[i], l[b]] = [l[b], l[i]]; } this.tour = l.map((q) => ({ x: q.x, y: q.y, to: 0 })); }
  /** From the shop to where the thing now stands. */
  showcase(id: string) { this.settle(false); const set = F.decorOf(id)?.set; this.gaze(set ?? alive(this.st)[0]); }
  /** Arranging with one's own hands, for those who like to. */
  byHand(on: boolean) { this.stow(); this.brush = null; this.tour = []; this.own = on; this.push(); if (!on) this.gaze(); }
  paint(b: Brush | null) { this.stow(); this.brush = b; this.snd.sow(2); this.push(); }
  flip() { const g = this.ghost; if (!g) return; if (g.f) delete g.f; else g.f = 1; this.snd.sow(4); this.push(); }
  /** What was lifted goes back to where it stood. */
  private back() { const d = this.ghost?.from; if (d && F.place(this.st, d.k, d.x, d.y, d.f, d.h)) { this.past.pop(); this.redo(); } }
  /** A finger on the land while arranging: on a piece it carries it, and letting go sets it down, over the tray it goes into the store; on open ground it moves the view; with a brush it draws. */
  touch(phase: 'down' | 'move' | 'up', px: number, py: number) {
    const z = this.zoom(), x = this.cam.x + px * z, y = this.cam.y + py * z, tx = Math.floor(x / T), ty = Math.floor(y / T), g = this.ghost; this.finger = { x: px * z, y: py * z };
    if (phase === 'down') { this.tour = []; const on = this.own && !this.brush && !g ? this.hit(x, y) : null, mine = !!g && Math.abs(x - g.x * T - 8) < Math.max(18, (F.decorOf(g.k).w || 1) * 8 + 4) && y < g.y * T + 22 && y > g.y * T - 48; this.grab = { px, py, gx: g ? g.x * T - x : 0, gy: g ? g.y * T - y : 0, cx: this.cam.x, cy: this.cam.y, far: false, on: '', hit: on, mine, did: false }; if (this.brush) { this.keep(); this.dab(tx, ty, x, y); } return; }
    const q = this.grab; if (!q) return; if (Math.hypot(px - q.px, py - q.py) > 8) q.far = true;
    if (phase === 'move') {
      if (this.brush) { this.dab(tx, ty, x, y); return; } if (!q.far) return;
      if (q.hit) { const d = q.hit; q.hit = null; q.mine = true; q.gx = d.x * T - x + (px - q.px) * z; q.gy = d.y * T - y + (py - q.py) * z; this.pickUp(d); this.grab = q; } if (q.mine && this.ghost) this.carry(); else this.look_(q.cx - (px - q.px) * z, q.cy - (py - q.py) * z); return;
    }
    this.grab = null; if (this.brush) { if (!q.did) this.past.pop(); this.stars(); this.after(); return; }
    if (q.far) { const h = this.ghost; if (!h || !q.mine) return; if (this.over(py)) { if (h.from) this.shelve(); else this.stow(); return; } if (this.near(4)) this.put(); else { this.on.sound('fail'); this.on.say('Chỗ này vướng, thử chỗ khác nhé'); if (h.from) this.stow(); else this.push(); } return; }
    if (g) { if (q.mine) { if (this.near(4)) this.put(); } else { g.x = tx; g.y = ty; this.near(5); this.snd.sow(1); this.push(); } return; } if (q.hit) this.pickUp(q.hit);
  }
  private over(py: number) { return py > this.vh / this.zoom() - this.sill + 6; }
  /** What is in hand stays under the finger. */
  private carry() { const g = this.ghost!, q = this.grab!, f = this.finger, x = clamp(Math.round((this.cam.x + f.x + q.gx) / T), -16, 42), y = clamp(Math.round((this.cam.y + f.y + q.gy) / T), -12, 48), drop = this.over(f.y / this.zoom()); if (x !== g.x || y !== g.y || drop !== this.dropping) { g.x = x; g.y = y; this.dropping = drop; this.push(); } }
  private dropping = false;
  private hit(x: number, y: number): F.Decor | null { const size = (o: Prop) => o.q ? DECO.decor[o.k] : o.b ? SCENE.build[o.k] : SCENE.things[o.k]; return this.props.filter((o) => o.d && Math.abs(o.x - x) < Math.max(12, size(o)[2] / 2) && y < o.y + 5 && y > o.y - Math.max(18, size(o)[3])).sort((a, b) => b.y - a.y)[0]?.d || null; }
  private look_(x: number, y: number) { this.cam.x = clamp(x, -19 * T, 46 * T - this.vw); this.cam.y = clamp(y, -14 * T, 52 * T - this.vh); }
  /** Near the rim of the screen the view moves along with the finger; so it does for the arrow keys, and while the island arranges itself. */
  private edge(dt: number) {
    const [ux, uy, m] = this.steer(), f = this.finger, q = this.grab, { vw, vh } = this, g = this.ghost, floor = vh - this.sill * this.zoom(), k = 1 - Math.exp(-dt * 1.7), seen = this.tour[0];
    if (seen && !q) { if (!seen.to) seen.to = this.t + 4.2; if (this.t > seen.to) { this.tour.shift(); if (this.tour.length) this.tour.push({ ...seen, to: 0 }); } this.look_(this.cam.x + (seen.x - vw / 2 - this.cam.x) * k, this.cam.y + (seen.y - 30 - (floor - 30) / 2 - this.cam.y) * k); return; }
    let x = g ? 0 : ux * m, y = g ? 0 : uy * m; const busy = !!q && (!!this.brush || (q.far && q.mine && !!g)); if (busy) { x += f.x < 18 ? -1 : f.x > vw - 18 ? 1 : 0; y += f.y < 46 ? -1 : f.y > floor - 16 && f.y < floor ? 1 : 0; }
    if (g && !q) { const X = g.x * T + 8 - this.cam.x, Y = g.y * T - this.cam.y; x += X < 30 ? -1 : X > vw - 30 ? 1 : 0; y += Y < 70 ? -1 : Y > floor - 14 ? 1 : 0; }
    if (!x && !y) return; this.look_(this.cam.x + x * 120 * dt, this.cam.y + y * 120 * dt); if (!busy) return; if (this.brush) this.dab(Math.floor((this.cam.x + f.x) / T), Math.floor((this.cam.y + f.y) / T), this.cam.x + f.x, this.cam.y + f.y); else this.carry();
  }
  /** One touch of the brush. */
  private dab(x: number, y: number, wx: number, wy: number) {
    const b = this.brush!, q = this.grab!, k = F.key(x, y); if (b.t === 'clear') { this.fellAt(wx, wy); return; } if (q.on === k) return; q.on = k; const st = this.st; let done = false;
    if (b.t === 'wipe') done = !!(st.fence[k] ? F.draw(st, 'fence', '', x, y) : F.draw(st, 'floor', '', x, y)); else if (this.plain(x, y, b.t === 'floor') && !(b.t === 'fence' && (st.decor.some((d) => tilesOf(d).some(([a, c]) => a === x && c === y)) || this.kept(x, y)))) done = F.draw(st, b.t, b.id, x, y);
    if (!done) return; q.did = true; if (!st.hand.includes(k)) st.hand.push(k); if (!st.fence[k]) { if (b.t === 'wipe' && !st.decor.some((d) => tilesOf(d, true).some(([a, c]) => a === x && c === y)) && !this.roam.w.solid[this.ix(x, y)]) this.block(x, y, 1, 1, 0); } else { this.block(x, y); this.tall.set(this.ix(x, y), 20); } if (b.t !== 'fence') { const low = ['tuft', 'fern', 'flowers', 'flowers2']; this.props = this.props.filter((o) => o.d || !low.includes(o.k) || Math.floor(o.x / T) !== x || Math.floor((o.y - 1) / T) !== y); } this.roam.soil(x, y); this.pops.set(`n${k}`, this.t); this.snd.sow((x * 2 + y) % 10); for (let i = 0; i < 4; i++) this.bit(x * T + 8, y * T + 8, '#fff6c0', 1, 24, 30);
  }
  /** The wild tree, bush or stone under the finger goes. */
  private fellAt(x: number, y: number) {
    const o = this.props.filter((o) => !o.d && !o.z && WILD.has(o.k) && Math.abs(o.x - x) < Math.min(16, SCENE.things[o.k][2] / 2) && y < o.y + 5 && y > o.y - SCENE.things[o.k][3] * .8).sort((a, b) => b.y - a.y)[0]; if (!o) return; const tx = Math.floor(o.x / T), ty = Math.floor((o.y - 4) / T), stone = o.k === 'rock' || o.k === 'boulder', id = F.fell(this.st, tx, ty, stone); if (!id) return;
    this.props = this.props.filter((q) => q !== o); this.block(tx, ty, 1, 1, 0); this.tall.delete(this.ix(tx, ty)); this.snd.knock(); this.loft(id, o.x, o.y - 14); for (let i = 0; i < 14; i++) this.bit(o.x + rnd(12, -12), o.y - rnd(SCENE.things[o.k][3] * .8, 4), stone ? '#bcbac8' : ['#8ce07a', '#459150', '#ffc0d8'][i % 3], 2, 40, 120);
  }
  /** Ground of the home island one may build on. */
  private plain(x: number, y: number, road = false) { const pen = x >= PEN.x - 1 && x <= PEN.x + PEN.w && y >= PEN.y && y <= PEN.y + PEN.h; if (this.off(x, y) || this.roam.w.zone[this.ix(x, y)] !== 0 || F.inField(x, y) || pen) return false; const t = this.at(x, y); return (t === 0 || t === 1) && (road || (!this.solid[this.ix(x, y)] && [[-1, 0], [1, 0], [0, 1], [0, -1]].every(([a, b]) => this.at(x + a, y + b) !== TILE.cloud))); }
  /** In front of the doors and the gate nothing may stand. */
  private kept(x: number, y: number) { const X = x * T + 8, Y = y * T + 8; return [DOOR, CHEST, STALL, GATE, DOCK].some((o) => Math.abs(o.x - X) < 20 && Y > o.y - 22 && Y < o.y + 26); }
  /** More beautiful than ever: a star, and a present with it. */
  private stars() { for (let s = newStar(this.st); s; s = newStar(this.st)) { const X = this.cam.x + this.vw / 2, Y = this.cam.y + this.vh * .4; this.on.sound('gong'); this.on.sound('rare'); this.fx('burst_star', 'Dương', X, Y, .4, 2.6, 1.3, { vr: 1 }); this.fx('shock_ring', 'Dương', X, Y, .3, 3, 1.2); for (let i = 0; i < 50; i++) this.bit(X, Y, ['#ffe27a', '#fff6c0', '#ffc0d8'][i % 3], 1 + i % 3, 120, 60); this.on.say(`Đảo đạt ${s.star} sao! Quà: ${ware(s.gift).name}, ${300 * s.star} vàng`, s.gift.includes(':') ? 'vang' : `d:${s.gift}`); } }
  private pickUp(d: F.Decor) { this.keep(); F.lift(this.st, d.x, d.y); this.redo(); this.ghost = { k: d.k, x: d.x, y: d.y, ...(d.f ? { f: 1 as const } : {}), from: d }; this.snd.sow(3); this.after(); }
  /** The hoe has opened more land. */
  opened() { this.redo(); const L = F.landOf(this.st); for (let x = L.x; x < L.x + L.w; x++) for (const y of [L.y + L.h - 1, L.y + L.h - 2]) this.pops.set(F.key(x, y), this.t); this.snd.boom(); this.shake = 3; }
  /** The World Tree is a year older. */
  treeGrew() { this.redo(); this.garden.grewUp(); this.after(); }
  private redo() { const q = { ...this.p }, cam = { ...this.cam }, g = this.ghost, pals = this.pals, R = this.roam, { up, h, vx, vy, z } = R, grab = this.grab; this.toFarm(); Object.assign(this.p, q); this.cam = cam; this.ghost = g; this.pals = pals; this.grab = grab; Object.assign(R, { up, h, vx, vy, z }); this.paintAll(); }
  fits(g = this.ghost) { return !!g && tilesOf(g).every(([x, y]) => this.plain(x, y) && !this.kept(x, y) && !this.st.decor.some((d) => tilesOf(d).some(([a, b]) => a === x && b === y))); }
  put(): boolean {
    const g = this.ghost; if (!g || !this.fits()) { this.on.sound('fail'); return false; } const st = this.st, gold = st.gold, k = F.decorOf(g.k); if (!g.from) this.keep(); if (!F.place(st, g.k, g.x, g.y, g.f, 1)) { if (!g.from) this.past.pop(); this.on.sound('fail'); this.on.say(st.decor.length >= F.DECOR_MAX ? `Đã đủ ${F.DECOR_MAX} món` : 'Chưa đủ vàng'); return false; } this.ghost = null; this.redo(); this.unstick();
    const X = g.x * T + 8, Y = g.y * T + 14; this.fx('shock_ring', 'Mộc', X, Y, .2, 1, .5, { low: true }); for (let i = 0; i < 16; i++) this.bit(X, Y - 8, ['#fff6c0', '#8ce07a', '#ffc0d8'][i % 3], 1 + i % 2, 50, 60); this.pops.set(`d${g.x},${g.y}`, this.t); this.snd.set(); if (gold !== st.gold) this.num(`-${gold - st.gold}`, X, Y - 40, '#ffe27a'); this.stars(); if (!g.from && !k.set && !k.build && (st.store[g.k] || (F.decorOpen(st, g.k) && st.gold >= k.price))) { this.take(g.k, g.x + (k.w || 1), g.y); if (g.f) this.ghost!.f = 1; } this.after(); return true;
  }
  /** Lets go of what is in hand: a piece that stood somewhere goes back there, one from the store stays in it. */
  stow() { const g = this.ghost; if (g) { this.back(); this.snd.sow(0); } this.ghost = null; this.push(); }
  /** A piece that stood on the land goes into the store for good. */
  shelve() { const g = this.ghost; if (g && !this.st.rest.includes(g.k)) this.st.rest.push(g.k); this.ghost = null; this.snd.sow(0); this.push(); }
  private slide = 0;
  private haunt(ux: number, uy: number, m: number, dt: number) { const g = this.ghost; if (!g || !m) { this.slide = 0; return; } this.slide -= dt; if (this.slide > 0) return; this.slide = .11; g.x = clamp(g.x + (Math.abs(ux) > .38 ? Math.sign(ux) : 0), -16, 42); g.y = clamp(g.y + (Math.abs(uy) > .38 ? Math.sign(uy) : 0), -12, 48); this.push(); }

  after() { const q = F.questDone(this.st); if (q) { this.on.say(`Xong: ${q.text}. +${q.gold} vàng${q.item ? `, +${q.item[1]} ${F.itemName(q.item[0])}` : ''}`, q.item?.[0] || 'vang'); this.on.sound('equip'); } this.on.save(); this.push(); }
  check() { this.after(); }
  levelUp() { this.fx('aura', 'Dương', this.p.x, this.p.y - 18, .8, 1.15, 1.1, { follow: this.p }); this.fx('shock_ring', 'Dương', this.p.x, this.p.y - 4, .3, 1.5, .8, { low: true }); this.on.sound('levelup'); this.on.say(`Lên cấp ${this.st.lv}! Công ${F.attack(this.st)}, Sinh lực ${F.maxHp(this.st)}`); this.p.happy = 1.2; }

  fx(n: string, el: string, x: number, y: number, s0: number, s1: number, life: number, o: Partial<Fx> = {}) { this.fxs.push({ n, el, x: o.follow ? x - o.follow.x : x, y: o.follow ? y - o.follow.y : y, rot: 0, vr: 0, s0, s1, t: 0, life, ...o }); }
  num(s: string, x: number, y: number, c: string) { this.nums.push({ s, x, y, t: 0, c }); }
  bit(x: number, y: number, c: string, s = 1, v = 30, g = 0) { const a = rnd(6.283); this.bits.push({ x, y, vx: Math.cos(a) * v * rnd(), vy: Math.sin(a) * v * rnd() - v * .6, g, t: rnd(.7, .35), c, s: Math.round(s) }); }
  loft(id: string, x: number, y: number) { this.lofts.push({ id, x, y, t: 0 }); }
  push() {
    const s = this.st, k = this.sky, on = this.mode === 'sky', lord = on ? k.foes.find((x) => x.lord && x.st !== 'kneel') : undefined;
    const h: Hud = { mode: this.mode, act: this.act, gold: s.gold, hp: Math.ceil(on ? k.hp : F.maxHp(s)), maxHp: on ? k.maxHp : F.maxHp(s), en: Math.floor(s.en), maxEn: F.maxEn(s), lv: s.lv, xp: Math.floor(s.xp / F.xpNeed(s.lv) * 100), day: s.day, min: Math.floor(s.min / 10) * 10, floor: k.floor, room: (k.floor - 1) % F.ROOMS + 1, left: k.left, open: k.open, lord: lord ? { name: lord.sp.name + (lord.mut ? ' Dị Biến' : ''), hp: Math.round(Math.max(0, lord.hp / lord.max) * 100) / 100 } : null, rain: F.rainy(s.day), step: k.step_, stepPct: Math.round(k.got / F.runNeed(k.step_) * 100), calm: !!this.calm, aura: F.aura(s), ghost: this.ghost ? { k: this.ghost.k, ok: this.fits(), have: s.store[this.ghost.k] || 0, from: !!this.ghost.from, drop: !!this.grab?.far && this.grab.mine && this.dropping } : null, undo: !!this.past.length, hand: this.own, view: this.deco ? scenery(s) : null, brush: this.brush, isle: this.roam.z, away: !on && this.roam.away, fly: !on && this.roam.up, note: on ? '' : this.roam.up ? `Ngự ${this.roam.riding} trên Vân Hải` : this.roam.note };
    const q = JSON.stringify(h); if (q !== this.hudKey) { this.hudKey = q; this.on.hud(h); }
  }

  // ---------- drawing
  draw() {
    const g = this.g, { vw, vh } = this, p = this.p, t = this.t; if (!this.ground) return; const sky = this.mode === 'sky';
    const mw = this.W * T, mh = this.H * T, lim = (v: number, view: number, full: number, o: number) => full <= view ? (full - view) / 2 - o : clamp(v, -o, full - view - o); this.cam.x = lim(this.cam.x, vw, mw, this.OX * T); this.cam.y = lim(this.cam.y, vh, mh, this.OY * T);
    if (sky && vw > 360) this.cam.x = mw / 2 - vw / 2; if (sky && vh > this.sky.tall) this.cam.y = this.sky.mid - vh * .5;   // a terrace that fits the screen stands still in its middle
    const cx = Math.round(this.cam.x + (this.shake ? rnd(this.shake, -this.shake) * .5 : 0)), cy = Math.round(this.cam.y + (this.shake ? rnd(this.shake, -this.shake) * .5 : 0));
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; if (sky) this.sky.back(g, cx, cy); g.translate(-cx, -cy); if (sky) g.drawImage(this.ground, 0, 0); else this.roam.back(g, cx, cy);
    const see = (x: number, y: number, r = 120) => x > cx - r && x < cx + vw + r && y > cy - 8 && y < cy + vh + r + 90, list: { y: number; f: () => void }[] = [];
    if (sky) this.sky.marks(g); else this.water(cx, cy);
    if (!sky && this.deco && this.ghost) { const o = this.ghost, ok = this.fits(), X = o.x * T, Y = o.y * T; g.fillStyle = 'rgba(255,255,255,.12)'; for (let y = -3; y <= 3; y++) for (let x = -4; x <= 4; x++) if ((x + y) % 2) g.fillRect(X + x * T, Y + y * T, T, T); g.fillStyle = ok ? 'rgba(120,255,150,.45)' : 'rgba(255,80,80,.5)'; for (const [x, y] of tilesOf(o)) g.fillRect(x * T, y * T, T, T); }
    if (!sky) this.garden.ground(); for (const f of this.fxs) if (f.low) this.drawFx(f);
    const wind = Math.sin(t * .8) * .6 + Math.sin(t * .31) * .7;
    for (const o of this.props) if (see(o.x, o.y, o.w ? 130 : 90)) {
      const flat = o.k === 'pad' || o.k === 'lotus' || o.k === 'dock', low = o.k === 'tuft' || o.k.startsWith('flowers') || o.k === 'fern', r = o.w ? SCENE.world[o.k] : o.q ? DECO.decor[o.k] : o.b ? SCENE.build[o.k] : SCENE.things[o.k], look = o.z === undefined ? this.look : this.roam.lookOf(o.z);
      list.push({ y: flat ? -1 : o.y - (low ? 2 : 0), f: () => {
        const born = o.d && this.pops.get(`d${o.d.x},${o.d.y}`); if (born !== undefined) { if (t < born) return; const k = Math.min(1, (t - born) / .45), s = 1 + Math.sin(k * 9) * (1 - k) * .35; g.save(); g.translate(Math.round(o.x), Math.round(o.y)); g.scale(2 - s, s); g.translate(-Math.round(o.x), -Math.round(o.y)); if (o.q) this.art.piece(g, o.k, o.x, o.y, !!o.d!.f); else if (o.b) this.art.build(g, o.k, o.x, o.y); else this.art.thing(g, this.look, o.k, o.x, o.y); g.restore(); return; }
        if (o.q) { const flatOne = o.k === 'nguyet_lon2', hide = o.y > p.y + 4 && o.y - r[3] * .9 < p.y - 16 && Math.abs(o.x - p.x) < r[2] * .46; if (!flatOne && o.k !== 'nguyet_lon1') this.shade(o.x, o.y - 1, r[2] * .44); if (hide && !this.deco) g.globalAlpha = .5; const swing = o.k === 'hoa_lon2' ? Math.round(Math.sin(t * 2)) : 0; this.art.piece(g, o.k, o.x, o.y + swing, !!o.d!.f); g.globalAlpha = 1; return; }
        if (o.w) { const wide = r[2] > 60, hide = o.y > p.y + 4 && o.y - r[3] * .92 < p.y - 20 && Math.abs(o.x - p.x) < r[2] * .46 && !['lights', 'archway'].includes(o.k); if (!wide) this.shade(o.x, o.y - 1, r[2] * .4); if (hide) g.globalAlpha = .45; this.roam.pic(g, o.k, o.x, o.y + (o.k === 'skyship' ? Math.round(Math.sin(t * .9) * 4) : 0)); g.globalAlpha = 1; return; }
        if (!flat && !low && !['rail', 'post', 'gate', 'house', 'stall', 'cliff', 'pavilion'].includes(o.k)) this.shade(o.x, o.y - 1, r[2] * (o.k === 'giant' ? .34 : LEAFY.has(o.k) ? .3 : .42));
        if (o.k === 'gate') this.swirl(o.x, o.y - 24, .72, sky ? this.sky.gateEl : 'Lôi', !sky || this.sky.open);
        const lean = wind * 1.3 + Math.sin(t * 1.5 + o.x * .05) * .9;
        if (o.b) this.art.build(g, o.k, o.x, o.y + (flat && o.k !== 'dock' ? Math.round(Math.sin(t * 1.1 + o.x)) : 0));
        else if (LEAFY.has(o.k)) { const hide = o.y > p.y + 4 && o.y - r[3] * .9 < p.y && Math.abs(o.x - p.x) < r[2] * .42; if (hide) g.globalAlpha = .5; this.art.sway(g, look, o.k, o.x, o.y, lean * (o.k === 'giant' ? 1.3 : 1)); g.globalAlpha = 1; }
        else if (low) this.art.sway(g, look, o.k, o.x, o.y, lean * .9 + (Math.hypot(o.x - p.x, o.y - p.y) < 12 && p.moving ? Math.sin(t * 16) * 2 : 0)); else this.art.thing(g, look, o.k, o.x, o.y);
        if (o.k === 'cliff') this.fall(o.x, o.y); if (o.k === 'house') this.smoke(o.x + 30, o.y - 118);
      } });
    }
    if (sky) this.sky.stand(list); else this.standFarm(list, see);
    if (this.mate) { const q = this.mate; list.push({ y: q.y, f: () => this.drawPal(q) }); }
    for (const l of this.loot) list.push({ y: l.y, f: () => { this.shade(l.x, l.y + 2, 5); this.art.item(g, l.id, l.x, l.y - 5 - l.z + Math.round(Math.sin(t * 3 + l.x)), 0, .8); } });
    if (!sky && this.deco && !this.own) for (const q of missing(this.st)) if (see(q.x * T + 8, q.y * T + 15)) list.push({ y: q.y * T + 14, f: () => { g.globalAlpha = .2 + Math.sin(t * 1.6 + q.x) * .05; this.art.piece(g, q.k, q.x * T + 8, q.y * T + 15, !!q.f); g.globalAlpha = 1; } });
    if (!sky && this.ghost) { const o = this.ghost, d = F.decorOf(o.k); list.push({ y: o.y * T + 16, f: () => { g.globalAlpha = .78; const Y = o.y * T + 15 - 3 - Math.round(Math.sin(t * 4)); if (d.set) this.art.piece(g, o.k, o.x * T + 8, Y, !!o.f); else if (d.build) this.art.build(g, o.k, o.x * T + 8, Y); else this.art.thing(g, this.look, o.k, o.x * T + 8, Y); g.globalAlpha = 1; } }); }
    if (!(this.deco && !sky)) list.push({ y: this.leap ? Math.max(this.leap.y0, this.leap.y1) + 3 : p.y, f: () => this.drawHero() }); list.sort((a, b) => a.y - b.y); for (const o of list) o.f();
    if (sky) this.sky.air(g); for (const f of this.fxs) if (!f.low) this.drawFx(f);
    for (const b of this.bits) { g.fillStyle = b.c; g.fillRect(Math.round(b.x), Math.round(b.y), b.s, b.s); }
    for (const l of this.lofts) { const k = Math.min(1, l.t * 1.9); if (l.t > 1 && Math.floor(l.t * 24) % 2) continue; this.art.item(g, l.id, l.x, l.y - 16 * (1 - (1 - k) ** 2), 0, l.id === 'tim' ? .7 : 1); }
    for (const f of this.flying) { const k = f.t / f.life, e = k * k * (3 - 2 * k), [X, Y] = f.to(); this.art.item(g, f.id, f.x + (X - f.x) * e, f.y + (Y - f.y) * e - Math.sin(k * 3.14) * 20, 0, 1 - k * .35); }
    if (!sky) { this.skyLife(cx, cy); this.garden.over(); this.roam.over(g, cx, cy); this.night(cx, cy); } else this.sky.veil(g, cx, cy); g.setTransform(1, 0, 0, 1, -cx, -cy); for (const n of this.nums) digits(g, n.s, n.x, n.y - 14 * (1 - (1 - Math.min(1, n.t * 2)) ** 2), n.c, sky ? 2 : n.s[0] === 'x' || n.s[0] === '+' && n.s.length > 3 ? 2 : 1);
    g.setTransform(1, 0, 0, 1, 0, 0); this.weather(cx, cy);
    if (this.iris) { const k = this.iris.out ? 1 - this.iris.t : this.iris.t, r = k * k * (3 - 2 * k) * Math.hypot(vw, vh) * .62, X = clamp(p.x - cx, 0, vw), Y = clamp(p.y - 14 - cy, 0, vh); g.fillStyle = '#1a1230'; g.beginPath(); g.rect(0, 0, vw, vh); g.arc(X, Y, Math.max(0, r), 0, 6.2832, true); g.fill(); }
  }
  private standFarm(list: { y: number; f: () => void }[], see: (x: number, y: number, r?: number) => boolean) {
    const g = this.g, st = this.st, t = this.t, p = this.p;
    for (const k in st.fence) { const c = k.indexOf(','), x = +k.slice(0, c), y = +k.slice(c + 1), X = x * T + 8, Y = y * T + 14; if (!see(X, Y, 30)) continue; const id = `rao_${st.fence[k]}`, E = st.fence[F.key(x + 1, y)], S = st.fence[F.key(x, y + 1)], born = this.pops.get(`n${k}`), up = born !== undefined ? Math.round(Math.sin(Math.min(1, (t - born) / .4) * 3.14) * 5) : 0; list.push({ y: Y, f: () => { const A = this.art; if (S) A.piece(g, `${id}_d`, X, Y + 6); if (E) A.piece(g, `${id}_r`, X + 9, Y); this.shade(X, Y, 4); A.piece(g, id, X, Y - up); } }); }
    for (const k in st.junk) { const [x, y] = k.split(',').map(Number), X = x * T + 8, Y = y * T + 15; if (see(X, Y, 30)) list.push({ y: Y, f: () => { this.shade(X, Y - 1, 7); this.art.thing(g, this.look, st.junk[k], X, Y); } }); }
    for (const k in st.plan) { if (st.plots[k]?.h || st.junk[k]) continue; const [x, y] = k.split(',').map(Number), X = x * T + 8, Y = y * T + 15; if (F.inLand(st, x, y) && see(X, Y, 30)) list.push({ y: Y - 2, f: () => { g.globalAlpha = .3; this.art.herb(g, st.plan[k], 3, X, Y); g.globalAlpha = 1; } }); }   // drawn, but not in the ground yet
    for (const k in st.plots) { const q = st.plots[k]; if (!q.h) continue; const [x, y] = k.split(',').map(Number), X = x * T + 8, Y = y * T + 15, s = F.stageOf(F.herbOf(q.h), q.g || 0); if (see(X, Y, 30)) list.push({ y: Y - 2, f: () => { const near = Math.abs(p.x - X) < 10 && Math.abs(p.y - Y) < 10 && p.moving, sway = s ? (near ? Math.round(Math.sin(t * 14)) : Math.sin(t * 1.1 + x + y * .6) > .78 ? 1 : 0) : 0; if (s >= 2) { const el = F.herbOf(q.h!).el; g.globalAlpha = s === 3 ? .34 : .2; g.fillStyle = tint(el); this.oval(X, Y - 2, 8, 4); g.globalAlpha = 1; } const pop = this.pops.get(k); if (pop !== undefined && pop > t) return; if (pop !== undefined) { const u = Math.min(1, (t - pop) / .5), z = 1 + Math.sin(u * 10) * (1 - u) * .45; g.save(); g.translate(X, Y); g.scale(2 - z, z); this.art.herb(g, q.h!, s, 0, 0); g.restore(); return; } const o = this.garden.pose(q, x, y, s), HX = X + sway + o.dx, HY = Y + o.dy - (s === 3 ? Math.max(0, Math.round(Math.sin(t * 3 + x * .9 + y * .7) * 1.4)) : 0); if (o.away) this.shade(HX, Y + Math.max(0, o.dy), 5); if (o.flip) { g.save(); g.translate(HX, 0); g.scale(-1, 1); this.art.herb(g, q.h!, s, 0, HY); g.restore(); } else this.art.herb(g, q.h!, s, HX, HY); if (q.own && s < 3 && Math.random() < .03) this.bit(X + rnd(6, -6), Y - 8, '#d8b0ff', 1, 6, -14); if (s === 3 && Math.sin(t * 1.3 + x * 2.1 + y) > .985) this.bit(X + rnd(6, -6), Y - 14, '#ffffff', 1, 4, -10); if (q.rare && Math.random() < .08) this.bit(X + rnd(7, -7), Y - 8, '#fff2a0', 1, 10, -18); } }); }
    this.roam.stand(list, see); this.garden.stand(list, see); if (see(294, 150)) list.push({ y: 150, f: () => { this.shade(294, 150, 7); this.art.hero(g, 'seller', Math.floor(t * 2) % 4, 0, 294, 150); } });
    for (const q of this.pals) if (see(q.x, q.y)) list.push({ y: q.y, f: () => this.drawPal(q) });
    for (const b of this.birds) if (!b.s) list.push({ y: b.y, f: () => { this.shade(b.x, b.y, 4); this.art.part(g, 'lives', Math.sin(t * 5 + b.x) > .6 ? 12 : 0, 40, 12, 8, b.x, b.y - 4); } });
  }
  private water(cx: number, cy: number) {
    const g = this.g, { vw, vh, t } = this, C = { x: POND.x * T + 8, y: POND.y * T + 8 };
    for (const k of this.koi) { const a = k.a + t * k.v, x = C.x + Math.cos(a) * 66 * k.r, y = C.y + Math.sin(a) * 40 * k.r + Math.sin(t * .5 + k.a * 3) * 6; if (this.at(Math.floor(x / T), Math.floor(y / T)) !== 2) continue; g.fillStyle = 'rgba(20,50,90,.25)'; this.oval(x, y + 4, 8, 2); g.globalAlpha = .88; this.art.part(g, 'lives', 24 + Math.floor(t * 3.2 + k.a * 3) % 4 * 22, 2 + k.k * 13, 20, 12, x, y, 0, 1, Math.sin(a) * k.v > 0); g.globalAlpha = 1; }
    for (let y = Math.floor(cy / T); y < (cy + vh) / T + 1; y++) for (let x = Math.floor(cx / T); x < (cx + vw) / T + 1; x++) if (this.at(x, y) === 2) { const h = F.hash(x, y, 8), k = (t * .28 + h) % 1; if (k < .55) { g.fillStyle = `rgba(255,255,255,${k < .12 || k > .43 ? .3 : .6})`; const X = x * T + 2 + Math.floor(h * 8) + Math.floor(k * 4), Y = y * T + 3 + Math.floor(h * 31 % 9); g.fillRect(X, Y, 5, 1); g.fillRect(X + 2, Y + 2, 3, 1); } }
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
    if (day) { g.fillStyle = 'rgba(24,40,80,.07)'; for (let i = 0; i < 4; i++) { if (this.roam.up) break; const { vw, vh } = this, m = (v: number, n: number) => ((v % n) + n) % n, x = cx - 130 + m(t * 7 + i * 230 - cx, vw + 260), y = cy - 60 + m(i * 190 + Math.sin(i * 9) * 40 - cy, vh + 120); this.oval(x, y, 62, 22); this.oval(x + 34, y + 12, 50, 18); this.oval(x - 36, y + 10, 38, 14); } for (const f of this.flies) { const x = f.hx + Math.sin(t * .5 + f.p) * 26 + Math.sin(t * 1.7 + f.p) * 7, y = f.hy - 12 + Math.sin(t * .8 + f.p * 2) * 12; this.art.part(g, 'lives', Math.floor(t * 6 + f.p) % 2 * 10, f.k * 9, 9, 8, x, y); } }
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
  drawPal(q: Pal) {
    const name = this.nameOf(q.b), m = BEAST[name], farm = this.mode === 'farm', hop = q.hop > 0 ? Math.round(Math.abs(Math.sin(q.hop * 7)) * 7) : 0, v = farm ? 6 : 9, fr = q.hop > 0 && !farm ? 7 : q.go ? 2 + Math.floor(q.an * (m[3] === 'wave' ? v * .7 : v)) % 4 : m[3] === 'fly' ? 2 + Math.floor(q.an * 5) % 4 : Math.floor(q.an * 1.1) % 2;
    this.shade(q.x, q.y, m[0] * .32); this.art.beast(this.g, name, fr, q.x, q.y - this.lift(name, q.an) - hop, q.left); if (q.b.mut && Math.random() < .05) this.bit(q.x + rnd(12, -12), q.y - rnd(m[2]), '#c8b0ff', 1, 6, -12);
    if (farm && !q.b.pet && Math.sin(this.t * .9 + q.b.id * 2) > .6) this.art.item(this.g, 'tim', q.x, q.y - m[2] - 10 - this.lift(name, q.an) + Math.round(Math.sin(this.t * 3)), 0, .7);
  }
  private drawHero() {
    const g = this.g, q = this.p, left = q.dir === 'l', row = q.dir === 'd' ? 0 : q.dir === 'u' ? 1 : 2, W = this.who, t = this.t, h = this.mode === 'farm' ? this.roam.h : 0; if (h > 6 && this.roam.up) { g.fillStyle = 'rgba(20,30,70,.18)'; this.oval(q.x, q.y + 16, 12, 4); } else this.shade(q.x, q.y, 8);
    if (this.mode === 'sky') { this.sky.hero(row, left); return; }
    const L = this.leap; if (L) { this.drawLeap(L, row, left); return; }
    const p = { ...q, y: q.y - h + (h > 3 ? Math.round(Math.sin(t * 2.2) * 1.6) : 0) };   // in the air: a little higher than where one is
    if (this.roam.up || h > 5) { this.roam.steed(g, this.st.mount, q.dir, p.x, p.y + 4); if (!this.calm) { this.art.hero(g, W, Math.floor(t * 2.6) % 4, row, p.x, p.y, left); return; } }
    if (this.calm) { const im = this.roam.seat ? null : this.art.fx('rune', 'Mộc'); g.globalAlpha = Math.min(.5, this.calm * .3); if (im) { g.save(); g.translate(Math.round(p.x), Math.round(p.y - 2)); g.scale(1, .45); g.rotate(t * .3); g.drawImage(im, -24, -24); g.restore(); } g.globalAlpha = 1; const up = Math.round(Math.min(5, this.calm * 1.4) + Math.sin(t * 1.3) * 1.4), at = this.roam.seat; this.art.hero(g, W, Math.floor(t * 1.5) % 4, 3, p.x + (at?.k === 'tra_lon2' || at?.k === 'truc_lon1' ? Math.round(Math.sin(t * 1.5) * 2) : 0), p.y - (at ? F.decorOf(at.k).sit || 0 : up)); return; }
    if (this.busy > 0 && !p.moving) { this.art.hero(g, W, 14, row, p.x, p.y, left); return; }
    if (p.happy > 0 && !p.moving) { this.art.hero(g, W, 6 + Math.floor(t * 5) % 2, 3, p.x, p.y); return; }
    if (this.thin > 0 && p.moving) { const s = .74; g.save(); g.translate(Math.round(p.x), Math.round(p.y)); g.scale(s, 1.03); this.art.hero(g, W, 4 + Math.floor(p.an * .7) % 6, 2, 0, 0, left || q.dir === 'u'); g.restore(); return; }   // a shoulder first between two trunks
    this.art.hero(g, W, p.moving ? 4 + Math.floor(p.an) % 6 : Math.floor(t * 2.6) % 4, row, p.x, p.y, left);
  }
  private drawLeap(L: Leap, row: number, left: boolean) {
    const g = this.g, p = this.p, k = Math.min(1, L.t / L.life), z = Math.sin(k * 3.14) * L.h, x = p.x, y = p.y - z, W = this.who, A = this.art;
    if (L.kind === 'dash') { for (const b of [3, 2, 1]) { const e = Math.max(0, k - b * .11), s = Math.sin(e * 3.14) * 9 * L.side, n = Math.hypot(L.x1 - L.x0, L.y1 - L.y0) || 1; g.globalAlpha = .34 - b * .08; A.hero(g, W, 7, row, L.x0 + (L.x1 - L.x0) * e - (L.y1 - L.y0) / n * s, L.y0 + (L.y1 - L.y0) * e + (L.x1 - L.x0) / n * s * .6, left); } g.globalAlpha = 1; A.hero(g, W, 7, row, x, y, left); return; }
    if (L.kind === 'fly') { this.roam.steed(g, this.st.mount, p.dir, x, y + 4); A.hero(g, W, Math.floor(this.t * 6) % 4, row, x, y, left); return; }
    if (L.roll) { g.save(); g.translate(Math.round(x), Math.round(y - 17)); g.rotate((left || p.dir === 'u' ? -1 : 1) * Math.round(k * 8) / 8 * 6.283); A.hero(g, W, 7, row, 0, 17, left); g.restore(); return; }
    const s = 1 + Math.sin(k * 6.28) * .1; g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(2 - s, s); A.hero(g, W, L.kind === 'skim' ? 4 + Math.floor(p.an * 1.3) % 6 : k < .5 ? 5 : 8, row, 0, 0, left); g.restore();
  }
  private night(cx: number, cy: number) {
    const g = this.g, d = this.dg, { vw, vh } = this, m = this.st.min, rain = F.rainy(this.st.day); let a = 0, c = '24,20,78';
    if (m < 450) { a = (450 - m) / 90 * .24; c = '255,160,110'; } else if (m > 990) { const k = clamp((m - 990) / 170, 0, 1); a = .22 * Math.min(1, k * 1.6); c = '255,120,70'; if (m > 1110) { const n = clamp((m - 1110) / 130, 0, 1); a = .22 + .34 * n; c = `${Math.round(255 - 229 * n)},${Math.round(120 - 92 * n)},${Math.round(70 + 34 * n)}`; } } if (rain && m < 1020) { a = Math.max(a, .2); c = '40,60,110'; } const gl = this.mode === 'farm' ? this.roam.gloom : 0; if (gl > a) { a = gl; c = '26,28,104'; }
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!rain && (m < 560 || (m > 900 && m < 1100))) { const k = m < 560 ? (560 - m) / 200 : Math.sin((m - 900) / 200 * 3.14); for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(255,236,170,${.075 * Math.min(1, k) * (1 + Math.sin(this.t * .4 + i * 2) * .4)})`; const x = vw * (.1 + i * .27) + Math.sin(this.t * .1 + i) * 8; g.beginPath(); g.moveTo(x, -4); g.lineTo(x + 18 + i * 4, -4); g.lineTo(x - vh * .34 + 34, vh); g.lineTo(x - vh * .34 - 8, vh); g.fill(); } }
    if (a <= .01) return; d.setTransform(1, 0, 0, 1, 0, 0); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, vw, vh); d.fillStyle = `rgba(${c},${a})`; d.fillRect(0, 0, vw, vh);
    if (a > .26) { d.globalCompositeOperation = 'destination-out'; for (const [x, y, r] of [...this.lamps, ...(this.roam.z === 0 ? this.garden.lamps() : []), [this.p.x, this.p.y - 10, 34] as [number, number, number]]) { const X = Math.round(x - cx), Y = Math.round(y - cy), R = r + Math.sin(this.t * 2.4 + x) * 1.2, me = y === this.p.y - 10; if (X < -r || Y < -r || X > vw + r || Y > vh + r) continue; for (const k of [1, .84, .68, .52, .36]) { d.fillStyle = me ? 'rgba(0,0,0,.08)' : 'rgba(0,0,0,.15)'; d.beginPath(); d.arc(X, Y, R * k, 0, 6.2832); d.fill(); } } }
    g.drawImage(this.dark, 0, 0);
    if (a > .26) { g.globalCompositeOperation = 'lighter'; for (const [x, y, r] of this.lamps) { const X = Math.round(x - cx), Y = Math.round(y - cy); if (X < -r || Y < -r || X > vw + r || Y > vh + r) continue; g.fillStyle = 'rgba(255,150,60,.085)'; for (const k of [.8, .6, .4, .2]) { g.beginPath(); g.arc(X, Y, r * k, 0, 6.2832); g.fill(); } } if (this.roam.z === 0) { this.garden.glow(cx, cy); } g.globalCompositeOperation = 'source-over'; this.garden.aurora(); }
  }
  // petals, leaves, snow, fireflies, embers: each place has its own air
  private weather(cx: number, cy: number) {
    const g = this.g, { vw, vh, t } = this, k = this.mode === 'farm' ? this.roam.air : this.look, farm = this.mode === 'farm'; if (k === 'sea' && !F.rainy(this.st.day)) return; const late = farm && this.st.min > 1090 && k !== 'dong', rain = farm && F.rainy(this.st.day);
    if (rain) { g.fillStyle = 'rgba(200,228,255,.5)'; for (const s of this.air) { const y = ((s.y + t * 1.1 * s.v) % 1) * (vh + 20) - 10, x = (((s.x - t * .12) % 1 + 1) % 1) * (vw + 20) - 10; g.fillRect(Math.round(x), Math.round(y), 1, 6); } return; }
    const fire = late || k === 'hannguyet' || k === 'thanhvan', n = k === 'dong' ? 40 : fire ? 22 : k === 'ha' ? 0 : 20, col = fire ? ['#f4ff9a', '#b8f070'] : ({ xuan: ['#ffd0e0', '#ff9cbc'], thu: ['#f39a3d', '#d2502a'], dong: ['#ffffff', '#e4f2ff'], xichviem: ['#ffb040', '#ff6a2c'], loivan: ['#d8b0ff', '#9a78ff'], thankhu: ['#fff0a0', '#ffd860'] } as Record<string, string[]>)[k] || ['#e8ff9a', '#b8f070'];
    this.air.slice(0, n).forEach((s, i) => {
      if (fire) { const x = ((s.x * vw + Math.sin(t * .6 * s.v + s.p) * 22 - cx * .5) % vw + vw) % vw, y = ((s.y * vh + Math.cos(t * .45 * s.v + s.p * 2) * 18 - cy * .5) % vh + vh) % vh, a = Math.sin(t * 1.2 * s.v + s.p); if (a > 0) { g.fillStyle = a > .5 ? col[0] : col[1]; const z = a > .7 ? 2 : 1; g.fillRect(Math.round(x), Math.round(y), z, z); } return; }
      const up = k === 'xichviem' || k === 'loivan' || k === 'thankhu', v = ((s.y + t * (k === 'dong' ? .045 : .034) * s.v) % 1), y = (((up ? 1 - v : v) * (vh + 12) - 6 - cy * .3) % (vh + 12) + vh + 12) % (vh + 12) - 6, x = ((s.x * vw + Math.sin(t * .7 * s.v + s.p) * 14 + t * 5 * s.v - cx * .3) % vw + vw) % vw; g.fillStyle = col[i % 2]; const flip = Math.sin(t * 2 * s.v + s.p) > 0; g.fillRect(Math.round(x), Math.round(y), up || k === 'dong' ? 1 + i % 2 : flip ? 3 : 2, up || k === 'dong' ? 1 + i % 2 : flip ? 1 : 2);
    });
  }
}
export { EL_COLOR };
