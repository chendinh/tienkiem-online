// Nông Trại Tu Tiên: the farm and the forest on one small canvas (about 196 pixels wide on a phone), enlarged by whole pixels.
// The rules are in lib/farm.ts; panels and buttons are React (Farm.tsx), which talks to this class through `Hooks`.
import * as F from '@/lib/farm';
import type { Species } from '@/lib/content';
import { Art, BEAST, canvas, digits, EL_COLOR, type Ctx } from './art';

export type Act = { kind: string; label: string; icon: string };
export type Hud = { mode: 'farm' | 'wild'; act: Act; gold: number; hp: number; maxHp: number; en: number; maxEn: number; lv: number; xp: number; day: number; min: number; floor: number; left: number; open: boolean; cdSkill: number; cdDash: number; phu: number; odds: number; lord: { name: string; hp: number } | null; seed: string; rain: boolean };
export type Hooks = { hud: (h: Hud) => void; panel: (name: 'chest' | 'shop' | 'bed' | 'gate') => void; say: (text: string, icon?: string) => void; caught: (sp: string, mut: boolean, how: 'new' | 'same' | 'full') => void; faint: () => void; save: () => void; sound: (n: 'tick' | 'whoosh' | 'tame' | 'levelup' | 'chime' | 'fail' | 'equip' | 'rare' | 'gong') => void };

type Dir = 'd' | 'u' | 'l' | 'r';
type Prop = { k: string; b?: 1; x: number; y: number };
type Foe = { sp: Species; name: string; mut: boolean; lord: boolean; x: number; y: number; hp: number; max: number; atk: number; spd: number; st: 'idle' | 'chase' | 'wind' | 'lunge' | 'rest' | 'seal' | 'dead'; t: number; cd: number; left: boolean; flash: number; kx: number; ky: number; wx: number; wy: number; move: string; seal: number; hit: boolean; far: boolean; an: number; r: number };
type Shot = { x: number; y: number; vx: number; vy: number; fx: string; el: string; dmg: number; life: number; foe: boolean; size: number; r: number; hit?: Set<Foe> };
type Fx = { n: string; el: string; x: number; y: number; rot: number; vr: number; s0: number; s1: number; t: number; life: number; flip?: boolean; follow?: { x: number; y: number }; low?: boolean };
type Loot = { id: string; n: number; x: number; y: number; vx: number; vy: number; z: number; vz: number; t: number };
type Pal = { b: F.Beast; x: number; y: number; tx: number; ty: number; t: number; left: boolean; go: boolean; an: number; hop: number };
type Bit = { x: number; y: number; vx: number; vy: number; g: number; t: number; c: string; s: number };
const T = 16, EL_FX: Record<string, [string, string]> = { Kim: ['slash_x', 'shard'], Mộc: ['vine', 'leaf'], Thủy: ['water_swirl', 'ice'], Hỏa: ['fire_swirl', 'flame'], Thổ: ['rock', 'rock'], Lôi: ['lightning', 'burst_star'], Âm: ['shadow', 'miasma'], Dương: ['sun', 'sun'] };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const DIRV: Record<Dir, [number, number]> = { d: [0, 1], u: [0, -1], l: [-1, 0], r: [1, 0] };
const PEN = { x: 20, y: 13, w: 10, h: 9 }, GATE = { x: 288, y: 466 }, DOOR = { x: 120, y: 134 }, CHEST = { x: 176, y: 134 }, STALL = { x: 236, y: 134 };

export class FarmGame {
  st: F.Farm; art: Art; mode: 'farm' | 'wild' = 'farm'; floor = 0; paused = true; dead = false;
  private cv: HTMLCanvasElement; private g: Ctx; private vw = 196; private vh = 400; private scale = 2;
  private W = 32; private H = 32; private ground!: HTMLCanvasElement; private gg!: Ctx; private tiles!: Uint8Array; private solid!: Uint8Array; private props: Prop[] = []; private lamps: [number, number, number][] = [];
  private look = 'xuan'; private p = { x: 120, y: 142, dir: 'd' as Dir, an: 0, moving: false, swing: 0, icon: '', combo: 0, comboT: 0, inv: 0, dash: 0, dx: 0, dy: 0, flash: 0, ang: 0 };
  private stick = { x: 0, y: 0 }; private keys = new Set<string>(); private held = false; private wait = 0; private cdSkill = 0; private cdDash = 0;
  private foes: Foe[] = []; private shots: Shot[] = []; private fxs: Fx[] = []; private loot: Loot[] = []; private pals: Pal[] = []; private mate: Pal | null = null; private mateCd = 1; private nums: { s: string; x: number; y: number; t: number; c: string }[] = []; private bits: Bit[] = []; private zones: { x: number; y: number; r: number; t: number; life: number; dmg: number; el: string }[] = [];
  private portal: { x: number; y: number; t: number } | null = null; private cam = { x: 0, y: 0 }; private shake = 0; private freeze = 0; private t = 0; private last = 0; private raf = 0; private iris: { t: number; out: boolean; then?: () => void } | null = null;
  private act: Act = { kind: '', label: '', icon: '' }; private tx = -1; private ty = -1; private hudKey = ''; private hudT = 0; private sky: { x: number; y: number; v: number; p: number }[] = []; private dark!: HTMLCanvasElement; private dg!: Ctx;

  constructor(cv: HTMLCanvasElement, st: F.Farm, base: string, private on: Hooks) {
    this.cv = cv; this.g = cv.getContext('2d')!; this.st = st; this.art = new Art(base); [this.dark, this.dg] = canvas(8, 8);
    for (let i = 0; i < 34; i++) this.sky.push({ x: rnd(), y: rnd(), v: rnd(1.3, .6), p: rnd(6.28) });
    this.fit();
  }
  async start() {
    await this.art.load('hero', 'build', 'herbs', 'items', 'fx', ...[F.SEASON_KEY[F.seasonOf(this.st.day)]].flatMap((k) => [`ground_${k}`, `things_${k}`]), ...this.st.beasts.map((b) => `beasts/${this.nameOf(b)}`));
    if (this.dead) return;
    this.toFarm(); this.iris = { t: 0, out: false }; this.last = performance.now(); const loop = (now: number) => { if (this.dead) return; this.raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - this.last) / 1000); if (now - this.last < 14) return; this.last = now; if (document.hidden || this.paused) return; this.step(dt); this.draw(); };
    this.draw(); this.raf = requestAnimationFrame(loop);
  }
  stop() { this.dead = true; cancelAnimationFrame(this.raf); }
  fit() {
    const r = this.cv.parentElement!.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1), pw = r.width * dpr, ph = r.height * dpr;
    this.scale = Math.max(1, Math.round(Math.min(pw / 190, ph / 232))); this.vw = Math.ceil(pw / this.scale); this.vh = Math.ceil(ph / this.scale);
    this.cv.width = this.vw; this.cv.height = this.vh; this.cv.style.width = `${this.vw * this.scale / dpr}px`; this.cv.style.height = `${this.vh * this.scale / dpr}px`; this.g.imageSmoothingEnabled = false;
    [this.dark, this.dg] = canvas(this.vw, this.vh); if (this.ground) this.draw();
  }

  // ---------- input
  setStick(x: number, y: number) { this.stick = { x, y }; }
  key(k: string, down: boolean) { if (down) this.keys.add(k); else this.keys.delete(k); }
  hold(on: boolean) { if (on && !this.held) this.wait = Math.min(this.wait, .05); this.held = on; if (on) this.tap = true; }
  private tap = false;
  clearInput() { this.stick = { x: 0, y: 0 }; this.keys.clear(); this.held = false; this.tap = false; }

  // ---------- places
  private nameOf = (b: { sp: string; mut?: 1 }) => b.sp + (b.mut ? '_mut' : '');
  private at = (x: number, y: number) => x < 0 || y < 0 || x >= this.W || y >= this.H ? 9 : this.tiles[y * this.W + x];
  private wall(x: number, y: number) { const tx = Math.floor(x / T), ty = Math.floor(y / T); if (tx < 0 || ty < 0 || tx >= this.W || ty >= this.H) return true; return !!this.solid[ty * this.W + tx] || (this.mode === 'farm' && !!this.st.junk[F.key(tx, ty)] && this.st.junk[F.key(tx, ty)] !== 'weed'); }
  private free = (x: number, y: number, r = 5) => !this.wall(x - r, y - 3) && !this.wall(x + r, y - 3) && !this.wall(x - r, y + 2) && !this.wall(x + r, y + 2);
  private go(o: { x: number; y: number }, dx: number, dy: number, r = 5) { let ok = false; if (dx && this.free(o.x + dx, o.y, r)) { o.x += dx; ok = true; } if (dy && this.free(o.x, o.y + dy, r)) { o.y += dy; ok = true; } return ok; }
  private paint(x: number, y: number) {
    const im = this.art.get(`ground_${this.look}`); if (!im || x < 0 || y < 0 || x >= this.W || y >= this.H) return;
    const g = this.gg, v = F.hash(x, y, 3, this.floor), k = v < .46 ? 0 : v < .66 ? 1 : v < .8 ? 2 : v < .87 ? 3 : v < .97 ? 4 : 5, X = x * T, Y = y * T; g.drawImage(im, k * T, 0, T, T, X, Y, T, T);
    const over = (base: number, same: (x: number, y: number) => boolean) => { for (const qy of [0, 1]) for (const qx of [0, 1]) { const ax = x + (qx ? 1 : -1), ay = y + (qy ? 1 : -1), h = same(ax, y), w = same(x, ay), c = !h && !w ? 0 : h && !w ? 1 : !h ? 2 : same(ax, ay) ? 4 : 3; g.drawImage(im, (base + c) * T + qx * 8, qy * 8, 8, 8, X + qx * 8, Y + qy * 8, 8, 8); } };
    const t = this.at(x, y); if (t === 1) over(6, (a, b) => [1, 9].includes(this.at(a, b))); if (t === 2) over(21, (a, b) => [2, 9].includes(this.at(a, b)));
    if (this.mode === 'farm') { const s = (a: number, b: number) => !!this.st.plots[F.key(a, b)], w = (a: number, b: number) => !!this.st.plots[F.key(a, b)]?.w; if (s(x, y)) { over(11, s); if (w(x, y)) over(16, w); } }
  }
  private repaint(x: number, y: number) { for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) this.paint(x + i, y + j); }
  private paintAll() { for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) this.paint(x, y); }
  private blank(w: number, h: number) { this.W = w; this.H = h; this.tiles = new Uint8Array(w * h); this.solid = new Uint8Array(w * h); this.props = []; this.lamps = []; [this.ground, this.gg] = canvas(w * T, h * T); this.foes = []; this.shots = []; this.fxs = []; this.loot = []; this.nums = []; this.bits = []; this.zones = []; this.portal = null; this.pals = []; }
  private block(x: number, y: number, w = 1, h = 1) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.W && j < this.H) this.solid[j * this.W + i] = 1; }
  private lay(x: number, y: number, w: number, h: number, t: number) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.tiles[j * this.W + i] = t; }
  /** Trees all around: two rows deep, a little out of line, so the edge of the map reads as a wood. */
  private wood(seed: number, open: (x: number, y: number) => boolean, kinds: string[]) {
    for (let y = 0; y < this.H + 1; y++) for (let x = 0; x < this.W; x++) {
      if (x > 1 && y > 1 && x < this.W - 2 && y < this.H - 1) continue; if (open(x, y)) continue; if (y < this.H) this.block(x, y);
      if ((x + y * (y % 2 ? 1 : 2)) % 2 === 0) continue; const h = F.hash(x, y, seed); this.props.push({ k: kinds[Math.floor(h * kinds.length)], x: x * T + 8 + Math.round((h * 7 % 1) * 8 - 4), y: y * T + 15 - Math.round((h * 13 % 1) * 5) });
    }
  }

  toFarm(atGate = false) {
    this.mode = 'farm'; this.floor = 0; this.look = F.SEASON_KEY[F.seasonOf(this.st.day)]; this.blank(32, 36);
    this.art.load(`ground_${this.look}`, `things_${this.look}`).then(() => { if (this.mode === 'farm') { this.paintAll(); if (this.paused) this.draw(); } });
    this.lay(6, 8, 3, 2, 1); this.lay(3, 9, 16, 2, 1); this.lay(17, 11, 2, 18, 1); this.lay(19, 16, 2, 2, 1);
    for (let y = 2; y < 9; y++) for (let x = 19; x < 29; x++) if (((x - 23.5) / 4.6) ** 2 + ((y - 5) / 2.9) ** 2 < 1) { this.tiles[y * this.W + x] = 2; this.block(x, y); }
    this.wood(11, () => false, ['tree', 'pine', 'tree', 'tree', 'bamboo', 'pine']);
    const add = (k: string, x: number, y: number, b?: 1) => this.props.push({ k, x, y, ...(b ? { b } : {}) });
    add('house', 120, 128, 1); this.block(5, 5, 5, 3); add('chest', CHEST.x, 128, 1); this.block(10, 7, 2, 1); add('stall', STALL.x, 128, 1); this.block(13, 6, 3, 2); add('sign', 56, 186, 1); this.block(3, 11);
    for (const [k, x, y] of [['bamboo', 52, 100], ['tree', 48, 74], ['bamboo', 196, 78], ['bush', 182, 88], ['pine', 288, 72], ['bush', 462, 150], ['tree', 300, 196], ['bush', 50, 352], ['tree', 72, 388], ['rock', 120, 400], ['boulder', 200, 420], ['bush', 236, 380], ['pine', 388, 400], ['tree', 430, 432], ['bush', 350, 430], ['bamboo', 450, 396], ['tree', 110, 500], ['bush', 180, 512], ['rock', 246, 520], ['bush', 340, 506], ['tree', 400, 520], ['pine', 54, 470]] as [string, number, number][]) { add(k, x, y); this.block(Math.floor(x / T), Math.floor((y - 4) / T)); }
    for (const [x, y] of [[262, 176], [262, 330], [318, 440], [164, 168]] as [number, number][]) { add('lantern', x, y, 1); this.block(Math.floor(x / T), Math.floor((y - 4) / T)); this.lamps.push([x, y - 15, 44]); }
    for (const [k, x, y] of [['pad', 350, 88], ['lotus', 372, 70], ['pad', 392, 96], ['lotus', 410, 86], ['pad', 426, 64], ['lotus', 346, 62], ['pad', 384, 56]] as [string, number, number][]) add(k, x, y, 1);
    add('gate', GATE.x, GATE.y, 1); this.block(16, 28); this.block(19, 28); this.lamps.push([GATE.x, GATE.y - 18, 34], [100, 100, 26], [140, 100, 26]);
    for (let x = PEN.x; x < PEN.x + PEN.w; x++) for (const y of [PEN.y, PEN.y + PEN.h]) { add('rail', x * T + 8, y * T + 15, 1); this.block(x, y); }
    for (let y = PEN.y; y <= PEN.y + PEN.h; y++) for (const x of [PEN.x - 1, PEN.x + PEN.w]) { if (x === PEN.x - 1 && (y === 16 || y === 17)) continue; add('post', x * T + 8, y * T + 15, 1); this.block(x, y); }
    add('trough', 28 * T, 15 * T + 4, 1); this.block(27, 14, 2, 1);
    for (const b of this.st.beasts) if (b.id !== this.st.mate) this.pals.push(this.pal(b, rnd(PEN.x + 8, PEN.x + 1) * T, rnd(PEN.y + 8, PEN.y + 2.5) * T));
    Object.assign(this.p, atGate ? { x: GATE.x, y: GATE.y - 26, dir: 'u' } : { x: DOOR.x, y: DOOR.y + 8, dir: 'd' }, { dash: 0, swing: 0, inv: 0 }); this.mateIn(); this.snap();
  }
  private pal = (b: F.Beast, x: number, y: number): Pal => { this.art.load(`beasts/${this.nameOf(b)}`); return { b, x, y, tx: x, ty: y, t: rnd(2), left: Math.random() < .5, go: false, an: rnd(3), hop: 0 }; };
  mateIn() { const b = this.st.beasts.find((x) => x.id === this.st.mate); this.mate = b ? this.pal(b, this.p.x - 14, this.p.y + 2) : null; }
  refreshPals() { if (this.mode === 'farm') { const was = new Map(this.pals.map((q) => [q.b.id, q])); this.pals = this.st.beasts.filter((b) => b.id !== this.st.mate).map((b) => { const q = was.get(b.id); if (q) q.b = b; return q || this.pal(b, this.mate?.b === b ? this.mate.x : rnd(PEN.x + 8, PEN.x + 1) * T, rnd(PEN.y + 8, PEN.y + 2.5) * T); }); } if (this.mate?.b.id !== this.st.mate) this.mateIn(); }
  private snap() { this.cam.x = this.p.x - this.vw / 2; this.cam.y = this.p.y - this.vh / 2; }
  swap(then: () => void) { if (this.iris?.out) return; this.iris = { t: 0, out: true, then }; this.on.sound('whoosh'); }
  enter(f: number) { this.swap(() => this.toWild(f)); }
  home() { if (this.mode === 'wild') this.swap(() => { this.toFarm(true); this.push(); }); }
  /** A new morning: the panel has already put the night into the save. */
  wake() { this.toFarm(); this.iris = { t: 0, out: false }; this.draw(); this.push(); }

  toWild(f: number) {
    this.mode = 'wild'; this.floor = f; const r = F.regionOf(f), lord = F.isLord(f); this.look = r.key; const w = clamp(Math.ceil(this.vw / T / 2) * 2 + 4, 18, 34), h = clamp(Math.ceil(this.vh / T) + 7, 26, 38), c = w / 2; this.blank(w, h);
    const who = F.dwellers(f), n = lord ? 3 : 6 + Math.min(6, Math.floor(f / 4)), mid = this.W / 2 * T;
    this.art.load(`ground_${r.key}`, `things_${r.key}`).then(() => { if (this.mode === 'wild' && this.floor === f) this.paintAll(); });
    this.wood(f, (x, y) => y <= 1 && (x === c - 1 || x === c), ['tree', 'pine', 'tree', 'bamboo', 'pine', 'boulder']); this.block(c - 1, 0, 2, 1);
    for (let y = 0; y < this.H; y++) { const w = Math.sin(y / 3.4 + f) * 1.6; for (const d of [0, 1]) this.tiles[y * this.W + clamp(Math.round(c - 1 + w * Math.min(1, Math.min(y - 1, this.H - 2 - y) / 3)) + d, 2, this.W - 3)] = 1; }
    const used = new Set<string>(), near = (x: number, y: number) => { for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (used.has(F.key(x + i, y + j))) return true; return false; };
    for (let i = 0; i < Math.round(w * h * (lord ? .05 : .1)); i++) {
      const x = 3 + Math.floor(F.hash(f, i, 1) * (w - 6)), y = 4 + Math.floor(F.hash(f, i, 2) * (h - 8)), k = F.hash(f, i, 3); if (near(x, y) || this.at(x, y) === 1 || (Math.abs(x - c + .5) < 2 && Math.abs(y - h + 8) < 2)) continue;
      if (lord && Math.abs(x - c + .5) < 4 && Math.abs(y - h * .4) < 5) continue;
      if (k < .2 && x < w - 4 && y < h - 6 && !near(x + 1, y + 1) && this.at(x + 1, y) !== 1 && this.at(x + 1, y + 1) !== 1 && this.at(x, y + 1) !== 1) { this.lay(x, y, 2, 2, 2); this.block(x, y, 2, 2); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) used.add(F.key(x + a, y + b)); continue; }
      const kind = k < .4 ? 'rock' : k < .55 ? 'bush' : k < .68 ? 'stump' : k < .78 ? 'tree' : k < .88 ? 'pine' : 'crystal'; used.add(F.key(x, y)); this.block(x, y); this.props.push({ k: kind, x: x * T + 8, y: y * T + 15, ...(kind === 'crystal' ? { b: 1 as const } : {}) }); if (kind === 'crystal') this.lamps.push([x * T + 8, y * T + 4, 30]);
    }
    for (let i = 0; i < n; i++) { const sp = who[Math.floor(Math.random() * who.length)]; for (let k = 0; k < 40; k++) { const x = rnd(w - 3, 3) * T, y = rnd(h - 15, 3) * T; if (this.free(x, y, 8)) { this.foe(sp, x, y, false); break; } } }
    if (lord) { this.foe(F.spOf(F.lordOf(f)), mid, Math.round(h * .4) * T, true); this.on.sound('gong'); }
    Object.assign(this.p, { x: mid, y: (this.H - 8) * T, dir: 'u', dash: 0, swing: 0, inv: 1 }); this.mateIn(); this.snap(); this.mateCd = 1.2; this.push();
  }
  private foe(sp: Species, x: number, y: number, lord: boolean) {
    const mut = Math.random() < F.MUT_ODDS, s = F.foeStats(sp, this.floor, lord), name = sp.id + (mut ? '_mut' : ''), k = BEAST[name][3]; this.art.load(`beasts/${name}`); const hp = Math.round(s.hp * (mut ? 1.6 : 1));
    if (!this.st.seen[name]) this.st.seen[name] = 1;
    this.foes.push({ sp, name, mut, lord, x, y, hp, max: hp, atk: s.atk, spd: s.spd, st: 'idle', t: rnd(2), cd: rnd(1.6, .6), left: Math.random() < .5, flash: 0, kx: 0, ky: 0, wx: x, wy: y, move: '', seal: 0, hit: false, far: !lord && (k === 'fly' || k === 'wave' || F.hash(sp.cm, sp.id.length) < .22), an: rnd(3), r: clamp(BEAST[name][0] * .32, 6, 16) });
  }

  // ---------- each moment
  private step(dt: number) {
    this.t += dt; if (this.iris) { this.iris.t += dt * 2.6; if (this.iris.t >= 1) { const f = this.iris; this.iris = f.out ? { t: 0, out: false } : null; f.then?.(); } if (this.iris?.out) return; }
    if (this.freeze > 0) { this.freeze -= dt; return; }
    const p = this.p; this.shake = Math.max(0, this.shake - dt * 14); for (const k of ['swing', 'inv', 'dash', 'flash', 'comboT'] as const) p[k] = Math.max(0, p[k] - dt);
    this.cdSkill = Math.max(0, this.cdSkill - dt); this.cdDash = Math.max(0, this.cdDash - dt); this.wait = Math.max(0, this.wait - dt);
    // the day: three and a half minutes, slower in the forest
    this.st.min += dt * (this.mode === 'farm' ? 5 : 2.6); if (this.st.min >= F.DAY_END) { this.st.min = F.DAY_END; this.on.faint(); return; }
    let sx = this.stick.x, sy = this.stick.y; const K = this.keys; if (K.size) { const kx = (K.has('r') ? 1 : 0) - (K.has('l') ? 1 : 0), ky = (K.has('d') ? 1 : 0) - (K.has('u') ? 1 : 0), n = Math.hypot(kx, ky); if (n) { sx = kx / n; sy = ky / n; } }
    const m = Math.hypot(sx, sy); p.moving = m > .18;
    if (p.dash > 0) { this.go(p, p.dx * 230 * dt, p.dy * 230 * dt); if (Math.random() < .6) this.bit(p.x, p.y - 8, '#d8f4ff', 1, 10); }
    else if (p.moving) {
      const slow = p.swing > .12 ? .35 : 1, v = (this.mode === 'farm' ? 84 : 92) * Math.min(1, m * 1.15) * slow; if (!this.go(p, sx / m * v * dt, sy / m * v * dt)) { const ux = -sy / m * v * dt * .7, uy = sx / m * v * dt * .7, far = (k: number) => this.free(p.x + sx / m * 5 + ux * k, p.y + sy / m * 5 + uy * k); for (let k = 2; k < 12; k += 2) { if (far(k)) { this.go(p, ux, uy); break; } if (far(-k)) { this.go(p, -ux, -uy); break; } } }   // slides round a corner it caught on
      if (p.swing <= 0) p.dir = Math.abs(sx) > Math.abs(sy) * .9 ? (sx < 0 ? 'l' : 'r') : sy < 0 ? 'u' : 'd'; p.an += dt * 8.5; p.ang = Math.atan2(sy, sx);
    } else { p.an = 0; if (!p.swing) p.ang = Math.atan2(DIRV[p.dir][1], DIRV[p.dir][0]); }
    this.stepMate(dt); if (this.mode === 'farm') this.stepFarm(dt); else this.stepWild(dt);
    if (this.dead || this.paused) { this.tap = false; return; }
    if ((this.held || this.tap) && this.wait <= 0) this.doAct(); this.tap = false;
    for (const f of this.fxs) f.t += dt; this.fxs = this.fxs.filter((f) => f.t < f.life); for (const n of this.nums) n.t += dt; this.nums = this.nums.filter((n) => n.t < .8);
    for (const b of this.bits) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += b.g * dt; } this.bits = this.bits.filter((b) => b.t > 0);
    for (const l of this.loot) {
      l.t += dt; l.z += l.vz * dt; l.vz -= 300 * dt; if (l.z < 0) { l.z = 0; l.vz *= -.4; l.vx *= .5; l.vy *= .5; } const d = Math.hypot(p.x - l.x, p.y - 6 - l.y);
      if (l.t > .55 && d < 200) { const k = Math.min(1, dt * (d < 46 ? 9 : 3.2)); l.x += (p.x - l.x) * k; l.y += (p.y - 6 - l.y) * k; } else if (!this.wall(l.x + l.vx * dt, l.y + l.vy * dt)) { l.x += l.vx * dt; l.y += l.vy * dt; }
      if (l.t > .5 && d < 10) { l.t = 99; if (l.id === 'vang') { this.st.gold += l.n; F.mark(this.st, 'earn', l.n); } else F.give(this.st.bag, l.id, l.n); this.num(`+${l.n}`, p.x, p.y - 30, l.id === 'vang' ? '#ffe27a' : '#c8ffb0'); this.on.sound('tick'); }
    }
    this.loot = this.loot.filter((l) => l.t < 90);
    const tx = p.x - this.vw / 2, ty = p.y - 10 - this.vh * (this.vh > this.vw ? .45 : .5), k = 1 - Math.pow(.0008, dt); this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k;
    this.hudT -= dt; if (this.hudT <= 0) { this.hudT = .12; this.push(); }
  }
  private stepMate(dt: number) {
    const q = this.mate, p = this.p; if (!q) return; q.an += dt; q.hop = Math.max(0, q.hop - dt); let tx = p.x - DIRV[p.dir][0] * 20 - (DIRV[p.dir][1] ? 15 : 0), ty = p.y - DIRV[p.dir][1] * 10 + 3, v = 100;
    if (this.mode === 'wild') {
      this.mateCd -= dt; const e = this.nearest(q.x, q.y, 110);
      if (e && Math.hypot(e.x - p.x, e.y - p.y) < 130) { const gap = e.r + BEAST[this.nameOf(q.b)][0] * .3; tx = e.x + (q.x < e.x ? -gap : gap); ty = e.y + 1; v = 118; if (this.mateCd <= 0 && Math.hypot(tx - q.x, ty - q.y) < 16) { this.mateCd = 1.15; q.hop = .3; q.left = e.x < q.x; const el = F.spOf(q.b.sp).el[0]; this.fx(EL_FX[el][0], el, e.x, e.y - 9, .4, .7, .34, { vr: 3 }); this.hurt(e, F.beastAtk(q.b), Math.atan2(e.y - q.y, e.x - q.x), false); } }
    }
    const dx = tx - q.x, dy = ty - q.y, d = Math.hypot(dx, dy); if (d > 190) { q.x = p.x; q.y = p.y; }
    q.go = d > 7 && q.hop <= 0; if (q.go) { const s = Math.min(d, v * dt * (d > 60 ? 1.5 : 1)); q.x += dx / d * s; q.y += dy / d * s; if (Math.abs(dx) > 3) q.left = dx < 0; } else if (this.mode === 'farm' && d < 7) q.left = p.x < q.x;
  }
  private stepFarm(dt: number) {
    const p = this.p, st = this.st;
    for (const q of this.pals) {
      q.an += dt; q.t -= dt; q.hop = Math.max(0, q.hop - dt);
      if (q.go) { const dx = q.tx - q.x, dy = q.ty - q.y, d = Math.hypot(dx, dy); if (d < 2 || q.t <= 0) { q.go = false; q.t = rnd(5, 1.5); } else { const s = Math.min(d, 15 * dt); q.x += dx / d * s; q.y += dy / d * s; if (Math.abs(dx) > 1) q.left = dx < 0; } }
      else if (q.t <= 0) { q.tx = rnd(PEN.x + 8.6, PEN.x + .8) * T; q.ty = rnd(PEN.y + 8.4, PEN.y + 2.4) * T; q.go = true; q.t = 8; }
    }
    // what the big button would do here
    const near = (o: { x: number; y: number }, r: number) => Math.hypot(p.x - o.x, p.y - o.y) < r; let a: Act = { kind: '', label: '', icon: '' }; this.tx = -1;
    const pal = [...this.pals, ...(this.mate ? [this.mate] : [])].filter((q) => !q.b.pet && near(q, 24)).sort((u, v) => Math.hypot(u.x - p.x, u.y - p.y) - Math.hypot(v.x - p.x, v.y - p.y))[0];
    if (near(DOOR, 15)) a = { kind: 'bed', label: 'Vào nhà', icon: 'nha' }; else if (near(CHEST, 17)) a = { kind: 'chest', label: 'Giao hàng', icon: 'hom' }; else if (near(STALL, 24)) a = { kind: 'shop', label: 'Tiệm', icon: 'vang' }; else if (near(GATE, 20)) a = { kind: 'gate', label: 'Yêu Lâm', icon: 'kiem' };
    else {
      const [dx, dy] = DIRV[p.dir], rank = ['pick', 'water', 'sow', 'clear', 'till']; let best = 9;
      for (const d of [13, 0]) { const x = Math.floor((p.x + dx * d) / T), y = Math.floor((p.y - 2 + dy * d) / T), b = this.work(x, y), k = b ? rank.indexOf(b.kind) + (d ? 0 : .5) : 9; if (b && k < best) { best = k; a = b; this.tx = x; this.ty = y; } }   // ahead first, then underfoot; a ripe herb before bare ground
      if (pal && (!a.kind || a.kind === 'till')) { a = { kind: 'pet', label: 'Vuốt ve', icon: 'tim' }; this.tx = -1; }
    }
    this.act = a; this.petting = a.kind === 'pet' ? pal : undefined;
    if (F.rainy(st.day) && Math.random() < dt * 30) this.bits.push({ x: this.cam.x + rnd(this.vw), y: this.cam.y + rnd(this.vh), vx: 0, vy: 0, g: 0, t: .12, c: '#cfeaff', s: 1 });
  }
  private petting?: Pal;
  private work(x: number, y: number): Act | null {
    if (!F.inField(x, y)) return null; const k = F.key(x, y), p = this.st.plots[k], j = this.st.junk[k];
    if (j) return { kind: 'clear', label: j === 'rock' ? 'Đập đá' : j === 'stump' ? 'Chặt gốc' : 'Nhổ cỏ', icon: j === 'weed' ? 'kiem' : 'cuoc' };
    if (!p) return { kind: 'till', label: 'Cuốc đất', icon: 'cuoc' }; if (F.ripe(p)) return { kind: 'pick', label: 'Hái', icon: `h:${p.h}` };
    if (!p.h && F.readySeed(this.st)) return { kind: 'sow', label: 'Gieo hạt', icon: 'hat' }; if (!p.w && p.h) return { kind: 'water', label: 'Tưới', icon: 'binh' }; return null;
  }
  private doAct() {
    const p = this.p, st = this.st;
    if (this.mode === 'wild') { this.strike(); return; }
    const a = this.act, x = this.tx, y = this.ty, X = x * T + 8, Y = y * T + 8; if (!a.kind) return; this.wait = .3;
    if (a.kind === 'bed' || a.kind === 'chest' || a.kind === 'shop' || a.kind === 'gate') { if (!this.tap) return; this.clearInput(); this.on.panel(a.kind); return; }
    if (a.kind === 'pet' && this.petting) { const q = this.petting; q.b.pet = 1; q.b.love = Math.min(100, q.b.love + 6); q.hop = .5; q.left = p.x < q.x; F.mark(st, 'pet'); for (let i = 0; i < 3; i++) this.loft('tim', q.x + rnd(10, -10), q.y - BEAST[this.nameOf(q.b)][2] - i * 5); this.on.sound('tame'); this.after(); return; }
    const size = a.kind === 'till' ? st.tools.cuoc : a.kind === 'water' ? st.tools.binh : 1, cells: [number, number][] = [[x, y]];
    if (size >= 2) { const s = DIRV[p.dir][0] ? [0, 1] : [1, 0]; if (size === 2) cells.push([x - s[0], y - s[1]], [x + s[0], y + s[1]]); else for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (i || j) cells.push([x + i, y + j]); }
    let did = 0; const tired = () => { if (!did) { this.on.say('Hết thể lực, về nhà ngủ thôi'); this.wait = 1.2; } };
    if (a.kind === 'till') { for (const [i, j] of cells) if (F.till(st, i, j)) { did++; this.repaint(i, j); for (let k = 0; k < 6; k++) this.bit(i * T + 8, j * T + 10, k % 2 ? '#9a6840' : '#c99a62', 1, 40, 160); } tired(); }
    if (a.kind === 'water') { for (const [i, j] of cells) if (F.water(st, i, j)) { did++; this.repaint(i, j); for (let k = 0; k < 7; k++) this.bit(i * T + 8 + rnd(6, -6), j * T - 2, '#8cd4ff', 1, 18, 180); } tired(); }
    if (a.kind === 'clear') { const c = F.clear(st, x, y); if (c) { did = 1; for (let k = 0; k < 10; k++) this.bit(X, Y, c.junk === 'rock' ? '#bcbac8' : c.junk === 'stump' ? '#b17f54' : '#74bf52', 1.4, 55, 170); if (c.got) this.num('+2', X, Y - 8, '#fff'); if (c.junk !== 'weed') this.shake = 2; } tired(); }
    if (a.kind === 'sow') { const s = F.readySeed(st); if (s) { st.seed = s; if (F.sow(st, x, y)) { did = 1; for (let k = 0; k < 4; k++) this.bit(X + rnd(5, -5), Y - 6, '#f0d8a0', 1, 10, 150); } } }
    if (a.kind === 'pick') { const lv = st.lv, got = F.pick(st, x, y); if (got) { did = 1; this.loft(got.id, X, Y - 6); for (let k = 0; k < 8; k++) this.bit(X, Y - 6, k % 2 ? '#fff6c0' : '#8ce07a', 1.2, 45, 90); if (got.id[0] === 'H') { this.fx('burst_star', 'Dương', X, Y - 8, .2, 1, .5, { vr: 2 }); this.on.sound('rare'); this.on.say(`${F.itemName(got.id)}! Giá gấp ${F.RARE_MUL}`, got.id); } else this.on.sound('chime'); if (st.lv > lv) this.levelUp(); } }
    if (did) { p.swing = .26; p.icon = a.kind === 'sow' || a.kind === 'pick' ? '' : a.icon; if (a.kind !== 'pick') this.on.sound('tick'); this.after(); }
  }
  private after() { const q = F.questDone(this.st); if (q) { this.on.say(`Xong: ${q.text}. +${q.gold} vàng${q.item ? `, +${q.item[1]} ${F.itemName(q.item[0])}` : ''}`, q.item?.[0] || 'vang'); this.on.sound('equip'); } this.on.save(); this.push(); }
  check() { this.after(); }
  private levelUp() { this.fx('aura', 'Dương', this.p.x, this.p.y - 14, .8, 1.1, .9, { follow: this.p }); this.fx('shock_ring', 'Dương', this.p.x, this.p.y - 4, .3, 1.5, .6, { low: true }); this.on.sound('levelup'); this.on.say(`Lên cấp ${this.st.lv}! Công ${F.attack(this.st)}, Sinh lực ${F.maxHp(this.st)}`); }

  // ---------- fighting
  private nearest(x: number, y: number, r: number) { let best: Foe | null = null, d = r; for (const e of this.foes) { if (e.st === 'dead' || e.st === 'seal') continue; const k = Math.hypot(e.x - x, e.y - y) - e.r; if (k < d) { d = k; best = e; } } return best; }
  private face(a: number) { this.p.ang = a; const c = Math.cos(a), s = Math.sin(a); this.p.dir = Math.abs(c) > .75 ? (c < 0 ? 'l' : 'r') : s < 0 ? 'u' : 'd'; }
  private strike() {
    const p = this.p; if (p.dash > 0) return; const e = this.nearest(p.x, p.y, 44); if (e) this.face(Math.atan2(e.y - p.y, e.x - p.x)); else this.face(p.ang);
    p.combo = p.comboT > 0 ? (p.combo + 1) % 3 : 0; p.comboT = .75; p.swing = .24; p.icon = 'kiem'; this.wait = p.combo === 2 ? .42 : .28; const big = p.combo === 2, a = p.ang, R = big ? 36 : 30;
    this.fx('blade_wave', 'Kiếm', p.x + Math.cos(a) * 13, p.y - 10 + Math.sin(a) * 13, big ? .7 : .55, big ? 1.05 : .8, .2, { rot: a, flip: p.combo === 1 }); this.on.sound('tick');
    this.go(p, Math.cos(a) * 4, Math.sin(a) * 4); let n = 0;
    for (const f of this.foes) { if (f.st === 'dead' || f.st === 'seal') continue; const dx = f.x - p.x, dy = f.y - p.y, d = Math.hypot(dx, dy) - f.r; let da = Math.atan2(dy, dx) - a; da = Math.atan2(Math.sin(da), Math.cos(da)); if (d < R && (Math.abs(da) < 1.35 || d < 4)) { this.hurt(f, F.attack(this.st) * (big ? 1.6 : 1), a, true); n++; } }
    if (n) { this.freeze = big ? .07 : .035; this.shake = big ? 4 : 2; }
  }
  skill() {
    const p = this.p; if (this.mode !== 'wild' || this.paused || this.cdSkill > 0) return; this.cdSkill = 4; const e = this.nearest(p.x, p.y, 120); this.face(e ? Math.atan2(e.y - 6 - (p.y - 6), e.x - p.x) : p.ang); p.swing = .3; p.icon = 'kiem'; this.on.sound('whoosh');
    const n = this.st.lv >= 12 ? 5 : this.st.lv >= 5 ? 3 : 1; for (let i = 0; i < n; i++) { const a = p.ang + (i - (n - 1) / 2) * .34; this.shots.push({ x: p.x + Math.cos(a) * 10, y: p.y - 9 + Math.sin(a) * 10, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, fx: 'blade_wave', el: 'Kiếm', dmg: F.attack(this.st) * (n > 1 ? 1.5 : 2), life: .85, foe: false, size: .85, r: 15, hit: new Set() }); }
  }
  dash() { const p = this.p; if (this.cdDash > 0 || this.paused || this.mode !== 'wild') return; this.cdDash = 1.1; p.dash = .17; p.inv = Math.max(p.inv, .34); p.dx = Math.cos(p.ang); p.dy = Math.sin(p.ang); this.fx('swirl', 'Kiếm', p.x, p.y - 8, .3, .6, .25); this.on.sound('whoosh'); }
  private aim() { const p = this.p; let best: Foe | null = null, d = 120; for (const e of this.foes) { if (e.st === 'dead' || e.st === 'seal' || e.hp / e.max > .5) continue; const k = Math.hypot(e.x - p.x, e.y - p.y); if (k < d) { d = k; best = e; } } return best; }
  private paper() { return [...F.PHU].reverse().find((f) => this.st.bag[f.id]); }
  throwPhu() {
    if (this.mode !== 'wild' || this.paused) return; const e = this.aim(), f = this.paper(); if (!f) { this.on.say('Hết phù. Mua ở Tiệm trong nông trại', 'phu0'); return; } if (!e) { this.on.say('Đánh yêu thú còn dưới nửa máu rồi hãy ném phù', f.id); return; }
    F.give(this.st.bag, f.id, -1); e.seal = Math.random() < F.tameOdds(this.st, e.sp, e.hp / e.max, f.mul, e.mut, e.lord) ? 1 : 0; e.st = 'seal'; e.t = 0; e.move = f.id; e.wx = this.p.x; e.wy = this.p.y - 14; e.kx = e.ky = 0; this.p.swing = .25; this.p.icon = ''; this.on.sound('whoosh');
  }
  private hurt(f: Foe, n: number, a: number, mine: boolean) {
    const crit = mine && Math.random() < .12, d = Math.max(1, Math.round(n * rnd(1.15, .88) * (crit ? 1.8 : 1))); f.hp -= d; f.flash = .1; if (f.st === 'idle') f.st = 'chase'; if (!f.lord) { const k = mine ? 120 : 40; f.kx = Math.cos(a) * k; f.ky = Math.sin(a) * k; if (f.st === 'wind' && mine) { f.st = 'chase'; f.cd = Math.max(f.cd, .5); } }
    this.num(`${d}${crit ? '!' : ''}`, f.x + rnd(6, -6), f.y - BEAST[f.name][2] - 4, crit ? '#ffd35e' : mine ? '#fff' : '#b8ecff'); this.fx('burst_star', mine ? 'Kiếm' : f.sp.el[0], f.x, f.y - 9, .2, .5, .16); for (let i = 0; i < 4; i++) this.bit(f.x, f.y - 8, EL_COLOR[f.sp.el[0]][1], 1, 60, 120);
    if (f.hp <= 0) this.fell(f, false);
  }
  private fell(f: Foe, tamed: boolean) {
    f.st = 'dead'; const st = this.st, lv = st.lv, el = f.sp.el[0];
    if (!tamed) {
      F.mark(st, 'kill'); this.fx(EL_FX[el][1], el, f.x, f.y - 8, .4, f.lord ? 1.8 : 1, .45, { vr: 2 }); for (let i = 0; i < (f.lord ? 30 : 12); i++) this.bit(f.x, f.y - 8, EL_COLOR[el][i % 3], 1.5, 80, 130); if (f.lord) { this.shake = 10; this.freeze = .18; }
      const drop = (id: string, n = 1) => this.loot.push({ id, n, x: f.x, y: f.y - 2, vx: rnd(50, -50), vy: rnd(40, -40), z: 6, vz: rnd(110, 60), t: 0 });
      const gold = F.foeGold(this.floor, f.lord), piles = f.lord ? 5 : 1; for (let i = 0; i < piles; i++) drop('vang', Math.ceil(gold / piles)); if (Math.random() < (f.lord ? 1 : .22)) drop(`e:${F.essenceOf(el)}`, f.lord ? 3 : 1); if (Math.random() < .2) drop(Math.random() < .5 ? 'go' : 'da', 2);
      if (Math.random() < (f.lord ? .8 : .05)) drop(Math.random() < .65 ? 's:tuvan' : 's:uminh', f.lord ? 2 : 1); if (Math.random() < .06) drop('dan');
    }
    if (f.lord) F.mark(st, 'lord'); F.addXp(st, F.foeXp(this.floor, f.lord)); if (this.mate) { if (F.beastXp(this.mate.b, F.foeXp(this.floor, f.lord) * .6, st.lv)) { this.fx('aura', 'Dương', this.mate.x, this.mate.y - 12, .6, .9, .7, { follow: this.mate }); this.loft('tim', this.mate.x, this.mate.y - 24); } }
    if (st.lv > lv) this.levelUp();
    if (!this.foes.some((e) => e.st !== 'dead')) { st.deep = Math.max(st.deep, this.floor); this.portal = { x: this.W / 2 * T, y: 3 * T, t: 0 }; this.on.sound('chime'); }
    this.after();
  }
  private ouch(n: number, a: number) {
    const p = this.p; if (p.inv > 0 || this.paused) return; const d = Math.max(1, Math.round(n * rnd(1.1, .9))); this.st.hp -= d; p.inv = .8; p.flash = .14; this.shake = 5; this.num(`-${d}`, p.x, p.y - 28, '#ff7a80'); this.fx('burst_star', 'Máu', p.x, p.y - 10, .3, .7, .2); this.go(p, Math.cos(a) * 7, Math.sin(a) * 7);
    if (this.st.hp <= 0) { this.st.hp = 1; this.on.sound('fail'); this.on.faint(); }
  }
  heal() { const st = this.st; if (!st.bag.dan || st.hp >= F.maxHp(st)) return false; F.give(st.bag, 'dan', -1); const n = Math.min(F.maxHp(st) - st.hp, Math.round(F.maxHp(st) * F.DAN.heal)); st.hp += n; this.num(`+${n}`, this.p.x, this.p.y - 28, '#8cf0a0'); this.fx('heal', 'Mộc', this.p.x, this.p.y - 12, .6, 1, .7, { follow: this.p }); this.on.sound('tame'); this.after(); return true; }

  private stepWild(dt: number) {
    const p = this.p; this.act = { kind: 'hit', label: 'Đánh', icon: 'kiem' };
    for (const f of this.foes) {
      if (f.st === 'dead') continue; f.an += dt; f.flash = Math.max(0, f.flash - dt); f.cd -= dt; f.t += dt;
      if (f.kx || f.ky) { this.go(f, f.kx * dt, f.ky * dt, 6); const k = Math.pow(.002, dt); f.kx *= k; f.ky *= k; if (Math.hypot(f.kx, f.ky) < 6) f.kx = f.ky = 0; }
      const dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), el = f.sp.el[0], reach = f.far ? 105 : f.r + 34;
      if (f.st === 'seal') { this.sealing(f); continue; }
      if (f.st === 'idle') { if (d < (f.lord ? 130 : 88)) { f.st = 'chase'; this.num('!', f.x, f.y - BEAST[f.name][2] - 6, '#ffd35e'); } else { if (f.t > 2.4) { f.t = rnd(1); f.wx = f.x + rnd(34, -34); f.wy = f.y + rnd(34, -34); } const ux = f.wx - f.x, uy = f.wy - f.y, u = Math.hypot(ux, uy); if (u > 3) { this.go(f, ux / u * 14 * dt, uy / u * 14 * dt, 6); f.left = ux < 0; } } continue; }
      if (f.st === 'chase') {
        f.left = dx < 0; let s = 0; if (f.far) s = d > 84 ? 1 : d < 52 ? -.8 : 0; else if (d > f.r + 14) s = 1; if (s) { const ok = this.go(f, dx / d * f.spd * s * dt, dy / d * f.spd * s * dt, 6); if (!ok) this.go(f, -dy / d * f.spd * dt, dx / d * f.spd * dt, 6); } else if (f.far) this.go(f, -dy / d * 16 * dt, dx / d * 16 * dt, 6);
        for (const o of this.foes) if (o !== f && o.st !== 'dead') { const ox = f.x - o.x, oy = f.y - o.y, od = Math.hypot(ox, oy); if (od < f.r + o.r && od > .1) this.go(f, ox / od * 22 * dt, oy / od * 22 * dt, 6); }
        if (f.cd <= 0 && (d < reach || f.lord)) { f.st = 'wind'; f.t = 0; f.move = f.lord ? ['ring', 'quake', 'rush', 'fan'][Math.floor(rnd(4))] : f.far ? 'shot' : 'rush'; f.hit = false; if (f.move === 'quake') for (let i = 0; i < 3 + Math.min(3, Math.floor(this.floor / 10)); i++) this.zones.push({ x: p.x + (i ? rnd(60, -60) : 0), y: p.y + (i ? rnd(60, -60) : 0), r: 20, t: -i * .16, life: .85, dmg: f.atk, el }); }
        continue;
      }
      if (f.st === 'wind') {
        f.left = dx < 0; if (f.t < (f.lord ? .62 : .48)) continue; f.t = 0; f.st = 'rest';
        const shoot = (b: number, v = 84) => this.shots.push({ x: f.x, y: f.y - 9, vx: Math.cos(b) * v, vy: Math.sin(b) * v, fx: 'orb', el, dmg: f.atk, life: 2.6, foe: true, size: f.lord ? .42 : .34, r: f.lord ? 7 : 6 });
        if (f.move === 'rush') { f.st = 'lunge'; f.wx = Math.cos(a); f.wy = Math.sin(a); this.fx('claw', el, f.x + f.wx * (f.r + 8), f.y - 8 + f.wy * (f.r + 8), .4, f.lord ? 1.2 : .7, .26, { rot: a }); } else if (f.move === 'shot') { shoot(a); this.fx(EL_FX[el][1], el, f.x, f.y - 9, .2, .5, .2); } else if (f.move === 'ring') { const n = 10 + Math.min(6, Math.floor(this.floor / 5)); for (let i = 0; i < n; i++) shoot(i / n * 6.283 + f.an, 62); this.fx('shock_ring', el, f.x, f.y - 6, .3, 1.4, .4, { low: true }); this.shake = 4; } else if (f.move === 'fan') for (let i = -2; i < 3; i++) shoot(a + i * .24, 96);
        continue;
      }
      if (f.st === 'lunge') { const v = f.lord ? 190 : 165; this.go(f, f.wx * v * dt, f.wy * v * dt, 6); if (!f.hit && d < f.r + 9) { f.hit = true; this.ouch(f.atk, a); } if (f.t > (f.lord ? .32 : .2)) { f.st = 'rest'; f.t = 0; } continue; }
      if (f.st === 'rest' && f.t > (f.lord ? .45 : .5)) { f.st = 'chase'; f.cd = f.lord ? rnd(1.3, .7) : rnd(2.1, 1.1); }
    }
    for (const s of this.shots) {
      s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.foe) { if (Math.hypot(s.x - p.x, s.y - (p.y - 8)) < s.r + 3) { s.life = 0; if (p.inv <= 0) this.ouch(s.dmg, Math.atan2(s.vy, s.vx)); this.fx(EL_FX[s.el][1], s.el, s.x, s.y, .2, .6, .22); } else if (this.wall(s.x, s.y + 9) && this.at(Math.floor(s.x / T), Math.floor((s.y + 9) / T)) !== 2) { s.life = 0; this.fx('burst_star', s.el, s.x, s.y, .15, .35, .15); } }
      else for (const f of this.foes) if (f.st !== 'dead' && f.st !== 'seal' && !s.hit!.has(f) && Math.hypot(f.x - s.x, f.y - 8 - s.y) < f.r + s.r) { s.hit!.add(f); this.hurt(f, s.dmg, Math.atan2(s.vy, s.vx), true); this.shake = 3; }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
    for (const z of this.zones) { const was = z.t; z.t += dt; if (was < z.life && z.t >= z.life) { this.fx(EL_FX[z.el][0], z.el, z.x, z.y - 10, .6, 1.1, .35); this.shake = 4; if (Math.hypot((p.x - z.x), (p.y - z.y) * 1.5) < z.r + 3) this.ouch(z.dmg, Math.atan2(p.y - z.y, p.x - z.x)); } } this.zones = this.zones.filter((z) => z.t < z.life);
    this.foes = this.foes.filter((f) => f.st !== 'dead');
    if (this.portal) { this.portal.t += dt; if (Math.hypot(p.x - this.portal.x, p.y - this.portal.y) < 13 && !this.iris) { const f = this.floor + 1; this.st.min = Math.min(F.DAY_END - 1, this.st.min + 4); this.swap(() => this.toWild(f)); } }
  }
  // the paper flies, the seal turns, the creature shrinks three times, then it holds or breaks
  private sealing(f: Foe) {
    const t = f.t, el = f.sp.el[0]; if (t < .28) return; if (f.move !== 'on') { f.move = 'on'; this.fx('rune', 'Dương', f.x, f.y - 4, .4, 1.1, 1.35, { vr: 2.4, low: true }); this.fx('bind', el, f.x, f.y - 10, 1, .5, 1.3, { vr: -4 }); }
    if (t < 1.6) return; const big = BEAST[f.name][2];
    if (f.seal) {
      const how = F.keep(this.st, f.sp.id, f.mut); this.fx('heal', 'Dương', f.x, f.y - 12, .5, 1.3, .7); this.fx('shock_ring', 'Dương', f.x, f.y - 4, .3, 1.4, .5, { low: true }); for (let i = 0; i < 4; i++) this.loft('tim', f.x + rnd(16, -16), f.y - 8 - i * 4); this.on.sound(f.mut ? 'rare' : 'tame'); if (how === 'full') this.st.gold += F.foeGold(this.floor) * 4;
      if (how === 'new' && this.mate?.b.id !== this.st.mate) { this.mateIn(); if (this.mate) { this.mate.x = f.x; this.mate.y = f.y; } } this.fell(f, true); this.clearInput(); this.on.caught(f.sp.id, f.mut, how);
    } else { f.st = 'chase'; f.cd = .6; f.hp = Math.min(f.max, f.hp + f.max * .08); this.num('!', f.x, f.y - big - 6, '#ff7a80'); this.fx('shard', 'Máu', f.x, f.y - 10, .3, .9, .3); this.on.sound('fail'); this.after(); }
  }

  private fx(n: string, el: string, x: number, y: number, s0: number, s1: number, life: number, o: Partial<Fx> = {}) { this.fxs.push({ n, el, x: o.follow ? x - o.follow.x : x, y: o.follow ? y - o.follow.y : y, rot: 0, vr: 0, s0, s1, t: 0, life, ...o }); }
  private num(s: string, x: number, y: number, c: string) { this.nums.push({ s, x, y, t: 0, c }); }
  private bit(x: number, y: number, c: string, s = 1, v = 30, g = 0) { const a = rnd(6.283); this.bits.push({ x, y, vx: Math.cos(a) * v * rnd(), vy: Math.sin(a) * v * rnd() - v * .6, g, t: rnd(.55, .25), c, s: Math.round(s) }); }
  private lofts: { id: string; x: number; y: number; t: number }[] = [];
  private loft(id: string, x: number, y: number) { this.lofts.push({ id, x, y, t: 0 }); }

  push() {
    const s = this.st, e = this.mode === 'wild' ? this.aim() : null, f = this.paper(), lord = this.foes.find((x) => x.lord);
    const h: Hud = { mode: this.mode, act: this.act, gold: s.gold, hp: Math.ceil(s.hp), maxHp: F.maxHp(s), en: s.en, maxEn: F.maxEn(s), lv: s.lv, xp: Math.floor(s.xp / F.xpNeed(s.lv) * 100), day: s.day, min: Math.floor(s.min / 10) * 10, floor: this.floor, left: this.foes.length, open: !!this.portal, cdSkill: Math.ceil(this.cdSkill * 10) / 10, cdDash: Math.ceil(this.cdDash * 5) / 5, phu: F.PHU.reduce((a, q) => a + (s.bag[q.id] || 0), 0), odds: e && f ? Math.round(F.tameOdds(s, e.sp, e.hp / e.max, f.mul, e.mut, e.lord) * 100) : 0, lord: lord ? { name: lord.sp.name + (lord.mut ? ' Dị Biến' : ''), hp: Math.max(0, lord.hp / lord.max) } : null, seed: s.seed, rain: F.rainy(s.day) };
    const k = JSON.stringify(h); if (k !== this.hudKey) { this.hudKey = k; this.on.hud(h); }
  }

  // ---------- drawing
  draw() {
    const g = this.g, { vw, vh } = this, p = this.p, t = this.t, st = this.st; if (!this.ground) return;
    const mw = this.W * T, mh = this.H * T, lim = (v: number, view: number, full: number) => full <= view ? (full - view) / 2 : clamp(v, 0, full - view); this.cam.x = lim(this.cam.x, vw, mw); this.cam.y = lim(this.cam.y, vh, mh);
    const cx = Math.round(this.cam.x + (this.shake ? rnd(this.shake, -this.shake) * .5 : 0)), cy = Math.round(this.cam.y + (this.shake ? rnd(this.shake, -this.shake) * .5 : 0));
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#10101c'; g.fillRect(0, 0, vw, vh); g.translate(-cx, -cy); g.drawImage(this.ground, 0, 0);
    const see = (x: number, y: number, r = 50) => x > cx - r && x < cx + vw + r && y > cy - 8 && y < cy + vh + r + 20;
    // light moving on the water
    for (let y = Math.max(0, Math.floor(cy / T)); y < Math.min(this.H, (cy + vh) / T + 1); y++) for (let x = Math.max(0, Math.floor(cx / T)); x < Math.min(this.W, (cx + vw) / T + 1); x++) if (this.tiles[y * this.W + x] === 2) { const h = F.hash(x, y, 8), k = (t * .5 + h) % 1; if (k < .5) { g.fillStyle = `rgba(255,255,255,${k < .1 || k > .4 ? .35 : .7})`; const X = x * T + 3 + Math.floor(h * 7), Y = y * T + 3 + Math.floor(h * 31 % 9); g.fillRect(X, Y, 4, 1); g.fillRect(X + 2, Y + 2, 2, 1); } }
    if (this.mode === 'farm' && this.tx >= 0) { const X = this.tx * T, Y = this.ty * T, o = Math.floor(t * 3) % 2; g.fillStyle = '#fff8d8'; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x0 = X + (a ? T - o : o - 1), y0 = Y + (b ? T - o : o - 1); g.fillRect(a ? x0 - 4 : x0, y0, 5, 1); g.fillRect(x0, b ? y0 - 4 : y0, 1, 5); } }
    for (const z of this.zones) if (z.t > 0) { const k = z.t / z.life; g.fillStyle = 'rgba(255,60,60,.22)'; this.oval(z.x, z.y, z.r, z.r * .66); g.fillStyle = 'rgba(255,90,70,.45)'; this.oval(z.x, z.y, z.r * k, z.r * .66 * k); }
    for (const f of this.fxs) if (f.low) this.drawFx(f);
    // everything that stands, from the back to the front
    const list: { y: number; f: () => void }[] = [];
    for (const o of this.props) if (see(o.x, o.y)) { const flat = o.k === 'pad' || o.k === 'lotus'; list.push({ y: flat ? -1 : o.y, f: () => { if (!flat && o.k !== 'rail' && o.k !== 'post') this.shade(o.x, o.y - 1, o.k === 'house' || o.k === 'gate' || o.k === 'stall' ? 0 : o.k === 'tree' || o.k === 'pine' || o.k === 'boulder' ? 12 : 7); if (o.k === 'gate') this.swirl(o.x, o.y - 20, .62, 'Lôi'); if (o.b) this.art.build(g, o.k, o.x, o.y + (flat ? Math.round(Math.sin(t * 1.4 + o.x)) : 0)); else if ((o.k === 'tree' || o.k === 'pine' || o.k === 'bamboo') && o.y > p.y + 4 && o.y - 40 < p.y && Math.abs(o.x - p.x) < 15) { g.globalAlpha = .5; this.art.thing(g, this.look, o.k, o.x, o.y); g.globalAlpha = 1; } else this.art.thing(g, this.look, o.k, o.x, o.y); } }); }
    if (this.mode === 'farm') {
      for (const k in st.junk) { const [x, y] = k.split(',').map(Number), X = x * T + 8, Y = y * T + 14; if (see(X, Y)) list.push({ y: Y, f: () => this.art.thing(g, this.look, st.junk[k], X, Y) }); }
      for (const k in st.plots) { const q = st.plots[k]; if (!q.h) continue; const [x, y] = k.split(',').map(Number), X = x * T + 8, Y = y * T + 14, s = F.stageOf(F.herbOf(q.h), q.g || 0); if (see(X, Y)) list.push({ y: Y, f: () => { const near = Math.abs(p.x - X) < 9 && Math.abs(p.y - Y) < 9 && p.moving, sway = s ? (near ? Math.round(Math.sin(t * 22)) : Math.sin(t * 1.7 + x + y * .6) > .82 ? 1 : 0) : 0; if (s === 3) this.shade(X, Y - 1, 6); this.art.herb(g, q.h!, s, X + sway, Y - (s === 3 && Math.sin(t * 2.4 + x * 2 + y) > .9 ? 1 : 0)); if (q.rare && Math.random() < .1) this.bit(X + rnd(7, -7), Y - 8, '#fff2a0', 1, 12, -20); } }); }
      list.push({ y: STALL.y - 4, f: () => { this.shade(STALL.x + 32, STALL.y - 4, 6); this.art.hero(g, 2, Math.sin(t * .9) > .93 ? 3 : 0, STALL.x + 32, STALL.y - 4); } });
      for (const q of this.pals) if (see(q.x, q.y)) list.push({ y: q.y, f: () => this.drawPal(q) });
    }
    if (this.mate) { const q = this.mate; list.push({ y: q.y, f: () => this.drawPal(q) }); }
    for (const f of this.foes) list.push({ y: f.y, f: () => this.drawFoe(f) });
    for (const l of this.loot) list.push({ y: l.y, f: () => { this.shade(l.x, l.y + 2, 4); this.art.item(g, l.id, l.x, l.y - 4 - l.z, 0, .7); } });
    if (this.portal) { const o = this.portal; list.push({ y: o.y - 20, f: () => this.swirl(o.x, o.y - 10, Math.min(1, o.t * 2) * .9, this.look === 'loivan' ? 'Dương' : 'Lôi') }); }
    list.push({ y: p.y, f: () => this.drawHero() }); list.sort((a, b) => a.y - b.y); for (const o of list) o.f();
    for (const s of this.shots) { const im = this.art.fx(s.fx, s.el); if (im) { const k = s.size * (s.foe ? 1 + Math.sin(t * 20) * .12 : 1); this.spin(im, s.x, s.y, s.foe ? t * 7 : Math.atan2(s.vy, s.vx), k, k); } }
    for (const f of this.fxs) if (!f.low) this.drawFx(f);
    for (const b of this.bits) { g.fillStyle = b.c; g.fillRect(Math.round(b.x), Math.round(b.y), b.s, b.s); }
    for (const l of this.lofts) { l.t += .016; const k = Math.min(1, l.t * 2.2); if (l.t > .62 && Math.floor(l.t * 30) % 2) continue; this.art.item(g, l.id, l.x, l.y - 18 * (1 - (1 - k) ** 2), 0, l.id === 'tim' ? .6 : 1); } this.lofts = this.lofts.filter((l) => l.t < .8);
    this.night(cx, cy); g.setTransform(1, 0, 0, 1, -cx, -cy); for (const n of this.nums) digits(g, n.s, n.x, n.y - 14 * (1 - (1 - Math.min(1, n.t * 2.5)) ** 2), n.c);
    g.setTransform(1, 0, 0, 1, 0, 0); this.weather(cx, cy);
    if (st.hp < F.maxHp(st) * .3 && this.mode === 'wild') { g.fillStyle = `rgba(220,30,50,${.16 + .1 * Math.sin(t * 6)})`; g.fillRect(0, 0, vw, 3); g.fillRect(0, vh - 3, vw, 3); g.fillRect(0, 0, 3, vh); g.fillRect(vw - 3, 0, 3, vh); }
    if (this.iris) { const k = this.iris.out ? 1 - this.iris.t : this.iris.t, r = k * k * Math.hypot(vw, vh) * .62, X = p.x - cx, Y = p.y - 10 - cy; g.fillStyle = '#120c1e'; g.beginPath(); g.rect(0, 0, vw, vh); g.arc(X, Y, Math.max(0, r), 0, 6.2832, true); g.fill(); }
  }
  private shade(x: number, y: number, r: number) { if (r) { this.g.fillStyle = 'rgba(20,12,40,.26)'; this.oval(x, y, r, Math.max(2, r * .34)); } }
  /** A filled oval made of whole rows, so its edge stays in pixels. */
  private oval(x: number, y: number, rx: number, ry: number) { x = Math.round(x); y = Math.round(y); const n = Math.round(ry); for (let j = -n; j <= n; j++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j / (n + .5)) ** 2))); this.g.fillRect(x - w, y + j, w * 2, 1); } }
  private spin(im: HTMLCanvasElement, x: number, y: number, rot: number, sx: number, sy: number) { const g = this.g; g.save(); g.translate(Math.round(x), Math.round(y)); if (rot) g.rotate(rot); g.scale(sx, sy); g.drawImage(im, -24, -24); g.restore(); }
  private drawFx(f: Fx) { const im = this.art.fx(f.n, f.el); if (!im) return; const k = f.t / f.life, e = 1 - (1 - k) ** 2, s = f.s0 + (f.s1 - f.s0) * e; this.g.globalAlpha = k > .8 ? .35 : k > .6 ? .7 : 1; this.spin(im, f.x + (f.follow?.x || 0), f.y + (f.follow?.y || 0), f.rot + f.vr * f.t, s, f.flip ? -s : s); this.g.globalAlpha = 1; }
  private swirl(x: number, y: number, s: number, el: string) { const a = this.art.fx('swirl', el), b = this.art.fx('rune', el); if (b) this.spin(b, x, y, -this.t * .7, s * 1.05, s * 1.05); if (a) this.spin(a, x, y, this.t * 2.4, s * .8, s * .8); }
  private lift = (name: string, an: number) => BEAST[name][3] === 'fly' ? 7 + Math.round(Math.sin(an * 4) * 2) : BEAST[name][3] === 'wave' || BEAST[name][3] === 'swim' ? 3 + Math.round(Math.sin(an * 2.4) * 1.5) : 0;
  private drawPal(q: Pal) {
    const name = this.nameOf(q.b), m = BEAST[name], slow = m[3] === 'fly' ? 9 : 2, hop = q.hop > 0 ? Math.round(Math.abs(Math.sin(q.hop * 12)) * 6) : 0, fr = q.hop > 0 && this.mode === 'wild' ? 7 : q.go ? 2 + Math.floor(q.an * (m[3] === 'wave' ? 6 : 9)) % 4 : m[3] === 'fly' ? 2 + Math.floor(q.an * slow) % 4 : Math.floor(q.an * slow) % 2;
    this.shade(q.x, q.y, m[0] * .34); this.art.beast(this.g, name, fr, q.x, q.y - this.lift(name, q.an) - hop, q.left); if (q.b.mut && Math.random() < .08) this.bit(q.x + rnd(12, -12), q.y - rnd(m[2]), '#c8b0ff', 1, 8, -14);
    if (this.mode === 'farm' && !q.b.pet && q !== this.mate && Math.sin(this.t * 1.6 + q.b.id * 2) > .55) this.art.item(this.g, 'tim', q.x, q.y - m[2] - 9 - this.lift(name, q.an), 0, .6);
  }
  private drawFoe(f: Foe) {
    const g = this.g, m = BEAST[f.name], up = this.lift(f.name, f.an); this.shade(f.x, f.y, m[0] * .36);
    if (f.st === 'seal') { const k = clamp((f.t - .28) / 1.3, 0, 1); if (f.t < .28) { const u = f.t / .28; this.art.beast(g, f.name, 0, f.x, f.y - up, f.left); this.art.item(g, f.move, f.wx + (f.x - f.wx) * u, f.wy + (f.y - 12 - f.wy) * u - Math.sin(u * 3.14) * 16, u * 12, .8); } else { const s = f.seal && k > .8 ? 1 - (k - .8) * 4.4 : 1 - .24 * Math.abs(Math.sin(k * 9.42)); this.art.beast(g, f.name, 0, f.x + (Math.floor(f.t * 24) % 2 ? 1 : -1), f.y - up, f.left, k > .8 && !!f.seal || Math.floor(f.t * 12) % 4 === 0, Math.max(.05, s), Math.max(.05, s)); } return; }
    const moving = f.st === 'chase' || (f.st === 'idle' && Math.hypot(f.wx - f.x, f.wy - f.y) > 3), fr = f.st === 'wind' ? 6 : f.st === 'lunge' ? 7 : moving || m[3] === 'fly' ? 2 + Math.floor(f.an * (f.st === 'idle' ? 5 : 9)) % 4 : Math.floor(f.an * 2) % 2;
    this.art.beast(g, f.name, fr, f.x + (f.st === 'wind' ? Math.floor(f.t * 30) % 2 : 0), f.y - up, f.left, f.flash > 0 || (f.st === 'wind' && f.t > .3 && Math.floor(f.t * 20) % 2 === 0));
    if (f.mut && Math.random() < .12) this.bit(f.x + rnd(12, -12), f.y - rnd(m[2]), '#d8b8ff', 1, 8, -14);
    const top = Math.round(f.y - up - m[2] - 6); if (f.st === 'wind') { g.fillStyle = '#22162e'; g.fillRect(Math.round(f.x) - 2, top - 9, 5, 8); g.fillStyle = '#ffd35e'; g.fillRect(Math.round(f.x) - 1, top - 8, 3, 4); g.fillRect(Math.round(f.x) - 1, top - 3, 3, 1); }
    if (f.hp < f.max && !f.lord) { const w = 20, X = Math.round(f.x - w / 2), low = f.hp / f.max <= .5; g.fillStyle = '#22162e'; g.fillRect(X - 1, top - 1, w + 2, 4); g.fillStyle = low ? '#ffb43c' : '#ff5a5a'; g.fillRect(X, top, Math.max(1, Math.round(w * f.hp / f.max)), 2); if (low && Math.floor(this.t * 3) % 2) this.art.item(g, 'phu0', f.x, top - 9, 0, .5); }
  }
  private drawHero() {
    const g = this.g, p = this.p, row = this.st.sex === 'm' ? 0 : 1, base = p.dir === 'd' ? 0 : p.dir === 'u' ? 4 : 8, left = p.dir === 'l', fr = base + (p.swing > .05 ? 3 : p.moving ? [1, 0, 2, 0][Math.floor(p.an) % 4] : 0);
    if (p.inv > 0 && p.dash <= 0 && this.mode === 'wild' && p.inv < .8 && Math.floor(this.t * 20) % 2) return; this.shade(p.x, p.y, 6);
    const tool = () => { if (p.swing <= 0 || !p.icon) return; const k = 1 - p.swing / .26, [dx, dy] = DIRV[p.dir], a = p.icon === 'kiem' ? p.ang + Math.PI / 4 + (k - .5) * 2.6 * (p.combo === 1 ? -1 : 1) : (left ? -1 : 1) * (-1 + k * 1.9); if (p.icon === 'binh') this.art.item(g, 'binh', p.x + (dx || .6) * 10, p.y - 11 + dy * 4, left ? 0 : .4); else this.art.item(g, p.icon, p.x + (p.icon === 'kiem' ? Math.cos(p.ang) : dx) * 11, p.y - 11 + (p.icon === 'kiem' ? Math.sin(p.ang) : dy) * 9 - (p.icon === 'cuoc' ? 8 * (1 - k) : 0), a, .9); };
    if (p.dir === 'u') tool(); this.art.hero(g, row, fr, p.x, p.y, left); if (p.dir !== 'u') tool();
  }
  private night(cx: number, cy: number) {
    const g = this.g, d = this.dg, { vw, vh } = this, m = this.st.min; let a = 0, c = '24,20,78';
    if (this.mode === 'farm') { if (m < 420) { a = (420 - m) / 60 * .26; c = '255,150,110'; } else if (m > 1020) { const k = clamp((m - 1020) / 150, 0, 1); a = .2 * Math.min(1, k * 2); c = '255,110,60'; if (m > 1110) { const n = clamp((m - 1110) / 110, 0, 1); a = .2 + .36 * n; c = `${Math.round(255 - 231 * n)},${Math.round(110 - 86 * n)},${Math.round(60 + 30 * n)}`; } } if (F.rainy(this.st.day)) a = Math.max(a, .2); if (F.rainy(this.st.day) && m < 1020) c = '40,60,110'; } else a = F.regionOf(this.floor).dark;
    if (a <= .01) return; d.setTransform(1, 0, 0, 1, 0, 0); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, vw, vh); d.fillStyle = `rgba(${c},${a})`; d.fillRect(0, 0, vw, vh);
    if (a > .24) { d.globalCompositeOperation = 'destination-out'; const lights = [...this.lamps, [this.p.x, this.p.y - 8, this.mode === 'wild' ? 46 : 30] as [number, number, number]]; for (const [x, y, r] of lights) { const X = Math.round(x - cx), Y = Math.round(y - cy), R = r + Math.sin(this.t * 5 + x) * 1.2; if (X < -r || Y < -r || X > vw + r || Y > vh + r) continue; for (const k of [1, .84, .68, .52, .36]) { d.fillStyle = x === this.p.x ? 'rgba(0,0,0,.1)' : 'rgba(0,0,0,.2)'; d.beginPath(); d.arc(X, Y, R * k, 0, 6.2832); d.fill(); } } }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.dark, 0, 0);
    if (a > .24) { g.globalCompositeOperation = 'lighter'; for (const [x, y, r] of this.lamps) { const X = Math.round(x - cx), Y = Math.round(y - cy); if (X < -r || Y < -r || X > vw + r || Y > vh + r) continue; g.fillStyle = this.mode === 'wild' ? 'rgba(60,110,160,.05)' : 'rgba(255,160,60,.08)'; for (const k of [.8, .6, .4, .2]) { g.beginPath(); g.arc(X, Y, r * k, 0, 6.2832); g.fill(); } } g.globalCompositeOperation = 'source-over'; }
  }
  // petals, leaves, snow, fireflies, embers: each place has its own air
  private weather(cx: number, cy: number) {
    const g = this.g, { vw, vh, t } = this, k = this.look, fire = this.mode === 'farm' ? k === 'ha' && this.st.min > 1080 : k === 'hannguyet' || k === 'thanhvan', rain = this.mode === 'farm' && F.rainy(this.st.day);
    if (rain) { g.fillStyle = 'rgba(200,228,255,.55)'; for (const s of this.sky) { const y = ((s.y + t * 1.5 * s.v) % 1) * (vh + 20) - 10, x = (((s.x - t * .2) % 1 + 1) % 1) * (vw + 20) - 10; g.fillRect(Math.round(x), Math.round(y), 1, 6); } return; }
    const n = k === 'dong' ? 34 : k === 'ha' && !fire ? 0 : 16; const col = ({ xuan: ['#ffc4d8', '#ff9cbc'], thu: ['#f39a3d', '#d2502a'], dong: ['#ffffff', '#e4f2ff'], xichviem: ['#ffb040', '#ff6a2c'], loivan: ['#d8b0ff', '#9a78ff'], thankhu: ['#fff0a0', '#ffd860'] } as Record<string, string[]>)[k] || ['#e8ff9a', '#b8f070'];
    this.sky.slice(0, n).forEach((s, i) => {
      if (fire) { const x = s.x * vw + Math.sin(t * s.v + s.p) * 22, y = s.y * vh + Math.cos(t * .7 * s.v + s.p * 2) * 18, a = Math.sin(t * 2 * s.v + s.p); if (a > 0) { g.fillStyle = a > .5 ? col[0] : col[1]; g.fillRect(Math.round(x), Math.round(y), a > .7 ? 2 : 1, a > .7 ? 2 : 1); } return; }
      const up = k === 'xichviem' || k === 'loivan' || k === 'thankhu', v = ((s.y + t * (k === 'dong' ? .07 : .055) * s.v) % 1), y = (((up ? 1 - v : v) * (vh + 12) - 6 - cy * .3) % (vh + 12) + vh + 12) % (vh + 12) - 6, x = ((s.x * vw + Math.sin(t * s.v + s.p) * 12 + t * 7 * s.v - cx * .3) % vw + vw) % vw; g.fillStyle = col[i % 2]; const flip = Math.sin(t * 3 * s.v + s.p) > 0; g.fillRect(Math.round(x), Math.round(y), up || k === 'dong' ? 1 + i % 2 : flip ? 3 : 2, up || k === 'dong' ? 1 + i % 2 : flip ? 1 : 2);
    });
  }
}
