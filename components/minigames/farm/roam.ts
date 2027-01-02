// The wide world of Nông Trại Tu Tiên: the cloud sea and everything one meets on it. game.ts keeps the farm, the hero and the camera; this file paints the
// lands (in squares of 16 x 16 tiles, kept while they are near), carries the hero over the clouds, and looks after people, treasures, wild creatures and lights.
import * as F from '@/lib/farm';
import { greet, scenery, type Shop } from '@/lib/bazaar';
import { decorOf, setOf, tilesOf } from '@/lib/decor';
import { SPECIES } from '@/lib/content';
import { buildWorld, findsToday, GREAT, idx, inside, ISLES, MOUNTS, NPCS, WORLD, TILE, type Npc, type World } from '@/lib/world';
import { canvas, DECO, SCENE, type Ctx } from './art';
import { Flight } from './flight';
import { clamp, DIRV, rnd, T, type FarmGame, type Pal } from './game';

/** What one can do with the great pieces of the bazaar. */
const PLAY: Record<string, string> = { truc_lon2: 'Xoay guồng', tra_lon1: 'Pha trà', nguyet_lon2: 'Vốc trăng', tuyet_lon1: 'Chào đạo sĩ', tuyet_lon2: 'Vốc nước', hoa_lon1: 'Khai lò', hoa_lon2: 'Gọi phượng', kiem_lon1: 'Múa kiếm', kiem_lon2: 'Chạm kiếm', cung_lon1: 'Soi gương', cung_lon2: 'Rung chuông' };
const CH = 16, FAR = 1e9;
type Flyer = { x: number; y: number; vx: number; who: number; on: number; p: number };
type Square = { c: HTMLCanvasElement; t: number };
export type Near = { kind: string; label: string; icon: string; run: () => void };

export class Roam {
  w: World; flight: Flight; where: Shop = 'nha'; seat: F.Decor | null = null; z = 0; up = false; h = 0; vx = 0; vy = 0; rush = 0; air = 'xuan'; gloom = 0; note = ''; private spd = 0; private squares = new Map<string, Square>(); private orb = new Map<number, number>(); private run = 0; private runT = 0; private trail = 0; private lying: F.Lying[] = []; private lieKey = '';
  private folk: { x: number; y: number; dir: 'd' | 'u' | 'l' | 'r'; who: string; an: number; t: number; go: boolean; hi: number; i: number }[] = []; wilds: Pal[] = []; private wildZ = -1; flyers: Flyer[] = []; private kun = { x: -FAR, y: 0, v: 24, on: 14 }; private tune = ''; private tuneT = 0; private ring = 0; private wisps = Array.from({ length: 7 }, (_, i) => ({ x: F.hash(i, 1), y: F.hash(i, 2), s: .6 + F.hash(i, 3) * .7 }));
  constructor(private G: FarmGame) { this.w = buildWorld(G.st.day); this.flight = new Flight(G); }
  lookOf(z: number) { return z >= 10 ? this.w.islets[z - 10]?.look || this.G.look : ISLES[z]?.look || this.G.look; }
  /** The world as it is this morning. */
  fresh() { return buildWorld(this.G.st.day); }
  get away() { return this.z !== 0 || this.up; }

  get riding() { return MOUNTS.find((m) => m.id === this.G.st.mount)?.name || ''; }

  // ---------- painting the lands
  wipe() { this.squares.clear(); }
  /** The pictures of every land, fetched after the farm is already on the screen. */
  load() { const A = this.G.art; A.load('sea', 'world', 'mounts', 'folk', 'decor', 'floor', `edge_${this.G.look}`).then(() => { this.wipe(); this.G.still(); }); for (const k of new Set(['xuan', 'ha', 'thu', 'dong', ...ISLES.map((i) => i.look).filter(Boolean)])) A.load(`ground_${k}`, `things_${k}`, `edge_${k}`).then(() => this.wipe()); }
  repaint(x: number, y: number) { const q = this.squares.get(`${Math.floor(x / CH)},${Math.floor(y / CH)}`); if (q) this.tile(q.c.getContext('2d')!, x, y, (x - Math.floor(x / CH) * CH) * T, (y - Math.floor(y / CH) * CH) * T); }
  /** A tile and its neighbours again, after the soil changed. */
  soil(x: number, y: number) { for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) this.repaint(x + i, y + j); }
  private square(cx: number, cy: number) {
    const k = `${cx},${cy}`; let q = this.squares.get(k); if (!q) { const [c, g] = canvas(CH * T, CH * T); q = { c, t: 0 }; for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) this.tile(g, cx * CH + x, cy * CH + y, x * T, y * T); this.squares.set(k, q); if (this.squares.size > 60) { const old = [...this.squares].sort((a, b) => a[1].t - b[1].t)[0]; this.squares.delete(old[0]); } }
    q.t = this.G.t; return q.c;
  }
  private zone = (x: number, y: number) => inside(x, y) ? this.w.zone[idx(x, y)] : 255;
  private tile(g: Ctx, x: number, y: number, X: number, Y: number) {
    const G = this.G, at = G.at, land = (a: number, b: number) => at(a, b) !== TILE.cloud && at(a, b) !== 9, full = (a: number, b: number) => land(a, b) || land(a, b - 1) || land(a, b - 2) || land(a, b - 3), t = at(x, y); g.clearRect(X, Y, T, T); const A = G.art;   // full: land, or the rock under it
    if (t === 9) return;
    if (t === TILE.cloud) {   // the torn rock under a land, hanging into the clouds
      for (let k = 1; k < 4; k++) if (land(x, y - k)) { const im = A.get(`edge_${this.lookOf(this.zone(x, y - k))}`); if (im) { g.drawImage(im, Math.floor(F.hash(x, 7) * 4) * 16, (k - 1) * 16, 16, 16, X, Y, 16, 16); for (const s of [-1, 1]) if (!full(x + s, y)) for (let j = 0; j < 16; j++) { const n = 2 + Math.floor(F.hash(x, (y * 16 + j) >> 1, s + 5) * 3) + (k - 1) * 2; g.clearRect(s < 0 ? X : X + 16 - n, Y + j, n, 1); } } return; } return;
    }
    const z = this.zone(x, y), look = this.lookOf(z), im = A.get(`ground_${look}`), ed = A.get(`edge_${look}`); if (!im) return; const v = F.hash(x, y, 3), kind = v < .5 ? 0 : v < .7 ? 1 : v < .83 ? 2 : v < .88 ? 3 : v < .98 ? 4 : 5; g.drawImage(im, kind * T, 0, T, T, X, Y, T, T);
    const over = (base: number, same: (x: number, y: number) => boolean) => { for (const qy of [0, 1]) for (const qx of [0, 1]) { const ax = x + (qx ? 1 : -1), ay = y + (qy ? 1 : -1), h = same(ax, y), w = same(x, ay), c = !h && !w ? 0 : h && !w ? 1 : !h ? 2 : same(ax, ay) ? 4 : 3; g.drawImage(im, (base + c) * T + qx * 8, qy * 8, 8, 8, X + qx * 8, Y + qy * 8, 8, 8); } };
    const road = (a: number, b: number) => [1, 5, 8].includes(at(a, b)), wet = (a: number, b: number) => at(a, b) === 2 || at(a, b) === 3;
    if (t === 1) over(6, road); if (wet(x, y)) over(21, wet);
    if (ed) {
      if (t === 5) { g.drawImage(ed, 192 + Math.floor(F.hash(x, y, 6) * 4) * 16, 0, 16, 16, X, Y, 16, 16); g.fillStyle = 'rgba(40,24,50,.32)'; const same = (a: number, b: number) => at(a, b) === 5 || at(a, b) === 8; if (!same(x, y + 1)) g.fillRect(X, Y + 14, 16, 2); if (!same(x - 1, y)) g.fillRect(X, Y, 1, 16); if (!same(x + 1, y)) g.fillRect(X + 15, Y, 1, 16); if (!same(x, y - 1)) g.fillRect(X, Y, 16, 1); }
      if (t === 3 && !(z === 0 && x > 15 && x < 27 && y < 12)) { g.drawImage(ed, 256, 0, 16, 16, X, Y, 16, 16); g.fillStyle = '#7a4630'; if (at(x - 1, y) !== 3) g.fillRect(X, Y, 2, 16); if (at(x + 1, y) !== 3) g.fillRect(X + 14, Y, 2, 16); }
      if (t === 7) { const j = at(x, y - 1) !== 7 && at(x, y - 1) !== 8 ? 0 : at(x, y + 1) !== 7 ? 2 : 1; g.drawImage(ed, 64 + (j * 2 + (F.hash(x, y, 4) < .5 ? 0 : 1)) * 16, 0, 16, 16, X, Y, 16, 16); }
      if (t === 8) { const l = at(x - 1, y) !== 8, r = at(x + 1, y) !== 8; g.drawImage(ed, l ? 176 : 160, 0, 16, 16, X, Y, 16, 16); if (r) { g.fillStyle = '#77758c'; g.fillRect(X + 14, Y, 2, 16); } }
    }
    const s = (a: number, b: number) => F.inLand(G.st, a, b), w = (a: number, b: number) => !!G.st.plots[F.key(a, b)]?.h; if (s(x, y)) { over(11, s); if (w(x, y)) over(16, w); }
    const fl = z === 0 && G.st.floor[F.key(x, y)], fm = fl && A.get('floor'); if (fl && fm) {   // a floor one laid: its loose corners are rounded
      g.drawImage(fm, Math.floor(F.hash(x, y, 9) * 4) * 16, DECO.floors.indexOf(fl) * 16, 16, 16, X, Y, 16, 16); const f = (a: number, b: number) => !!G.st.floor[F.key(x + a, y + b)], thin = fl === 'soi' || fl === 'hoa'; if (!thin) { g.fillStyle = 'rgba(40,24,50,.3)'; if (!f(0, 1)) g.fillRect(X, Y + 15, 16, 1); if (!f(1, 0)) g.fillRect(X + 15, Y, 1, 16); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (!f(a, 0) && !f(0, b)) for (const [n, j] of [[3, 0], [1, 1], [1, 2]]) { const gx = a < 0 ? X : X + 16 - n, gy = b < 0 ? Y + j : Y + 15 - j, v0 = kind * T + gx - X; g.drawImage(im, v0, gy - Y, n, 1, gx, gy, n, 1); } }
    }
    // a shore that is not made of squares: two or three pixels gone here and there, and a dark line where the land ends
    const N = !land(x, y - 1), S = !land(x, y + 1), W = !full(x - 1, y), E = !full(x + 1, y); if (!N && !S && !W && !E) return; const cut = (n: number) => 1 + Math.floor(F.hash(n >> 1, 3, 8) * 2.9); g.fillStyle = 'rgba(40,24,50,.42)';
    for (let j = 0; j < 16; j++) { const round = (N ? Math.max(0, 6 - j) : 0); if (W) { const n = Math.min(15, cut(y * 16 + j + x) + round); g.clearRect(X, Y + j, n, 1); g.fillRect(X + n, Y + j, 1, 1); } if (E) { const n = Math.min(15, cut(y * 16 + j + x + 9) + round); g.clearRect(X + 16 - n, Y + j, n, 1); g.fillRect(X + 15 - n, Y + j, 1, 1); } }
    if (N) for (let i = 0; i < 16; i++) { const n = cut(x * 16 + i + y * 5); if ((W && i < 5) || (E && i > 10)) continue; g.clearRect(X + i, Y, 1, n); g.fillRect(X + i, Y + n, 1, 1); }
  }
  /** Sky, clouds, the great fish under them, then the lands. */
  back(g: Ctx, cx: number, cy: number) {
    const { vw, vh, art, t } = this.G, sea = art.get('sea'); g.fillStyle = '#8fc0ea'; g.fillRect(cx, cy, vw, vh);
    if (sea) { const ox = Math.round(cx * .28 - t * 5), oy = Math.round(cy * .28), m = (v: number) => ((v % 256) + 256) % 256; for (let y = cy - m(cy - oy); y < cy + vh; y += 256) for (let x = cx - m(cx - ox); x < cx + vw; x += 256) g.drawImage(sea, x, y); }
    const k = this.kun; if (k.x > -FAR) { const r = SCENE.world.kun, im = art.get('world'); if (im) { g.save(); g.globalAlpha = .88; g.translate(Math.round(k.x), Math.round(k.y + Math.sin(t * .5) * 6)); if (k.v < 0) g.scale(-1, 1); const n = 23; for (let i = 0; i < n; i++) { const w = r[2] / n, bend = Math.round(Math.sin(t * 1.5 - i * .24) * (1 - i / n) ** 1.4 * 9); g.drawImage(im, r[0] + i * w, r[1], w, r[3], Math.round(-r[2] / 2 + i * w), -Math.round(r[3] / 2) + bend, w, r[3]); } g.restore(); g.globalAlpha = 1; } }
    for (let y = Math.floor(cy / 256); y * 256 < cy + vh; y++) for (let x = Math.floor(cx / 256); x * 256 < cx + vw; x++) g.drawImage(this.square(x, y), x * 256, y * 256);
  }

  // ---------- walking and flying
  move(ux: number, uy: number, m: number, dt: number) {
    const G = this.G, p = G.p, over = G.at(Math.floor(p.x / T), Math.floor((p.y - 1) / T)) === TILE.cloud; if (over !== this.up) { this.up = over; if (over) this.takeOff(); else this.land(); }
    this.h += ((over ? 17 : 0) - this.h) * (1 - Math.exp(-dt * (over ? 6 : 11))); this.rush = Math.max(0, this.rush - dt); const top = (over ? 212 + (this.rush > 0 ? 96 : 0) : this.z === 0 ? 114 : 124) * m;
    if (!over) { this.spd = m ? Math.max(top, this.spd + (top - this.spd) * (1 - Math.exp(-dt * 5))) : 0; if (m) G.walk(ux, uy, this.spd * dt); this.vx = ux * this.spd; this.vy = uy * this.spd; return m > 0; }
    const k = 1 - Math.exp(-dt * (m ? 4.2 : 2.4)); this.vx += (ux * top - this.vx) * k; this.vy += (uy * top - this.vy) * k; this.spd = Math.hypot(this.vx, this.vy); if (this.spd < 6) { if (!m) this.vx = this.vy = 0; return m > 0; }
    for (let i = 0; i < 2; i++) { const x = p.x, y = p.y; G.go(p, this.vx * dt / 2, this.vy * dt / 2); if (p.x === x) this.vx *= .4; if (p.y === y) this.vy *= .4; }
    this.trail -= dt; if (this.trail < 0 && this.spd > 70) { this.trail = .035; const b = this.spd || 1; G.bits.push({ x: p.x - this.vx / b * 14 + rnd(6, -6), y: p.y - this.h + 5 - this.vy / b * 8 + rnd(3, -3), vx: -this.vx * .12, vy: -this.vy * .12 + 3, g: 0, t: rnd(.7, .35), c: this.rush > 0 ? ['#fff6c0', '#ffe27a', '#ffffff'][Math.floor(rnd(3))] : Math.random() < .7 ? '#ffffff' : '#d4f0ff', s: Math.random() < .5 ? 2 : 1 }); }
    return this.spd > 24;
  }
  private takeOff() { const G = this.G, p = G.p; G.fx('shock_ring', 'Kiếm', p.x, p.y - 2, .2, 1.1, .5, { low: true }); for (let i = 0; i < 14; i++) G.bit(p.x, p.y - 4, i % 2 ? '#ffffff' : '#c8ecff', 1 + i % 2, 60, 30); G.snd.lift(); this.vx *= 1.1; this.vy *= 1.1; if (!G.st.done.fly) { F.mark(G.st, 'fly'); G.after(); } this.run = 0; }
  private land() { const G = this.G, p = G.p; for (let i = 0; i < 12; i++) G.bit(p.x + rnd(8, -8), p.y, ['#fff4dc', '#d8c8a8', '#ffffff'][i % 3], 1 + i % 2, 46, 120); G.fx('shock_ring', 'Dương', p.x, p.y, .15, .7, .35, { low: true }); G.snd.down(); this.rush = 0; }

  // ---------- each moment
  step(dt: number) {
    const G = this.G, p = G.p, st = G.st, t = G.t, tx = Math.floor(p.x / T), ty = Math.floor((p.y - 1) / T), here = this.zone(tx, ty); this.air = this.up ? 'sea' : this.lookOf(here);
    if (here !== 255 && here !== this.z) { this.z = here; const q = ISLES[here]; if (q) { const first = F.arrive(st, q.id); G.on.place({ name: q.name, sub: q.sub, first }); if (first) { G.on.sound('gong'); G.after(); } else G.on.save(); } else { const i = this.w.islets[here - 10]; if (i) { const first = F.strand(st, here); G.on.place({ name: i.name, sub: i.sub, first: false }); if (first) { G.snd.pluck(9, .3); G.snd.pluck(12, .3, .1); } G.after(); } } } const q = ISLES[this.z], dusk = this.up ? 0 : q?.dusk || 0; this.gloom += (dusk - this.gloom) * (1 - Math.exp(-dt * 1.2));
    // the music follows the land, but not every hop over the edge
    const want = this.up ? 'fly' : q?.tune || 'still'; if (want !== this.tune) { this.tuneT += dt; if (this.tuneT > (this.tune ? 1.1 : 0)) { this.tune = want; this.tuneT = 0; G.snd.play(want); } } else this.tuneT = 0;
    const lk = `${this.z},${st.day},${F.today(st).got.length}`; if (lk !== this.lieKey) { this.lieKey = lk; this.lying = F.lying(st, this.z); this.note = this.z > 0 && q ? `${q.name}${this.lying.length ? ` · còn ${this.lying.length} ${F.itemName(`k:${q.find}`)}` : ' · đã hái hết hôm nay'}` : this.z >= 10 && this.w.islets[this.z - 10] ? `${this.w.islets[this.z - 10].name}${this.lying.length ? ` · còn ${this.lying.length} món` : ' · mai đảo lại trôi đi'}` : ''; }
    for (const [x, y] of this.lying) if (Math.hypot(x * T + 8 - p.x, y * T + 8 - p.y) < 19) { const id = F.gather(st, this.z, x, y); if (id) { G.toss(id, x * T + 8, y * T + 4); G.snd.pick(4 + this.ring++ % 9); for (let i = 0; i < 10; i++) G.bit(x * T + 8, y * T + 4, ['#fff6c0', '#ffffff', '#a8ecff'][i % 3], 1 + i % 2, 50, 40); if (id[0] === 'd') { G.on.sound('rare'); G.on.say(`Nhặt được ${F.itemName(id)}`, id); } else if (this.lying.length % 4 === 1) G.on.say(`${F.itemName(id)} ×${st.bag[id]}`, id); G.after(); } break; }
    // lights along the way: each is a note higher, and a push
    this.runT -= dt; if (this.runT < 0) this.run = 0; if (this.up) this.w.orbs.forEach(([x, y], i) => { if (Math.abs(x - p.x) < 24 && Math.abs(y - p.y + 8) < 24 && t - (this.orb.get(i) ?? -99) > 40) { this.orb.set(i, t); G.snd.pick(Math.min(14, this.run)); this.run++; this.runT = 4; this.rush = 1.3; for (let k = 0; k < 10; k++) G.bit(x, y - 10, ['#fff6c0', '#ffe27a', '#ffffff'][k % 3], 1 + k % 2, 70, 0); if (this.run % 10 === 0) { const g = 20 + st.lv * 4; st.gold += g; G.num(`+${g}`, p.x, p.y - 56, '#ffe27a'); G.after(); } } });
    // wild creatures keep to themselves
    if (this.wildZ !== this.z) { this.wildZ = this.z; this.wilds = []; this.people(); if (this.z > 0 && q) { const all = SPECIES.filter((s) => s.el.some((e) => q.els.includes(e))), day = st.day; for (let i = 0; i < 6; i++) { const s = all[Math.floor(F.hash(day, this.z, i) * all.length)]; for (let k = 0; k < 20; k++) { const x = (q.cx + (F.hash(i, k, day) - .5) * q.rx * 1.5) * T, y = (q.cy + (F.hash(k, i, day + 5) - .5) * q.ry * 1.5) * T; if (!G.free(x, y, 8) || G.at(Math.floor(x / T), Math.floor(y / T)) !== 0) continue; this.wilds.push({ ...G.pal({ id: 0, sp: s.id, lv: 1, xp: 0, love: 0, pet: 1 }, x, y) }); break; } } } const isle = this.w.islets[this.z - 10]; if (isle?.kind === 'thu') { const s = SPECIES[Math.floor(F.hash(st.day, 71) * SPECIES.length)]; for (let i = 0, n = 0; i < 40 && n < 5; i++) { const x = (isle.x + (F.hash(i, 72, st.day) - .5) * isle.r * 2) * T, y = (isle.y + (F.hash(i, 73, st.day) - .5) * isle.r * 1.5) * T; if (!G.free(x, y, 8) || G.at(Math.floor(x / T), Math.floor(y / T)) !== 0) continue; n++; this.wilds.push({ ...G.pal({ id: 0, sp: s.id, lv: 1, xp: 0, love: 0, pet: 1 }, x, y) }); } } }
    for (const b of this.wilds) {
      b.an += dt; b.t -= dt; b.hop = Math.max(0, b.hop - dt); const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < 30 && !b.b.mut && b.hop <= 0 && b.t < 20 && !(b as Pal & { met?: number }).met) { (b as Pal & { met?: number }).met = 1; b.hop = .9; b.left = p.x < b.x; b.go = false; b.t = 2; if (this.z >= 10) { const e = `e:${F.essenceOf(F.spOf(b.b.sp).el[0])}`; F.give(st.bag, e); G.toss(e, b.x, b.y - 20); } G.loft('tim', b.x, b.y - 40); G.snd.heart(); if (!st.seen[b.b.sp]) { st.seen[b.b.sp] = 1; G.on.say(`Gặp ${F.spOf(b.b.sp).name} ngoài hoang dã`); } F.mark(st, 'meet'); G.after(); }
      if (b.go) { const dx = b.tx - b.x, dy = b.ty - b.y, L = Math.hypot(dx, dy), s = Math.min(L, 20 * dt); if (L < 2 || b.t <= 0 || !G.go(b, dx / L * s, dy / L * s, 6)) { b.go = false; b.t = rnd(5, 1.5); } else if (Math.abs(dx) > 1) b.left = dx < 0; } else if (b.t <= 0) { const x = b.x + rnd(70, -70), y = b.y + rnd(50, -50); if (G.at(Math.floor(x / T), Math.floor(y / T)) === 0) { b.tx = x; b.ty = y; b.go = true; b.t = 6; } else b.t = 1; }
    }
    for (const f of this.folk) {
      f.t -= dt; f.hi = Math.max(0, f.hi - dt); const d = Math.hypot(f.x - p.x, f.y - p.y); if (d < 20 && f.hi <= 0 && f.t < 30) { f.hi = 1.5; f.t = 40; f.go = false; const r = this.z === 0 && !G.deco ? greet(st, f.i) : null; if (r) { G.on.say(`“${r.text}” +${r.gold} vàng`, 'vang'); G.num(`+${r.gold}`, f.x, f.y - 46, '#ffe27a'); G.loft('tim', f.x, f.y - 40); G.snd.heart(); G.after(); } } if (f.hi > 0) continue; if (f.t > 30) { f.t = 3; f.go = true; }
      if (!f.go) { if (f.t <= 0) { f.go = true; f.t = rnd(6, 2.5); f.dir = (['d', 'u', 'l', 'r', 'l', 'r'] as const)[Math.floor(rnd(6))]; } continue; }
      const [dx, dy] = DIRV[f.dir], fx = Math.floor((f.x + dx * 12) / T), fy = Math.floor((f.y + dy * 10) / T), road = [1, 5, 8].includes(G.at(fx, fy)) || (this.z === 0 && !!st.floor[F.key(fx, fy)]); if (!road || !G.go(f, dx * 33 * dt, dy * 33 * dt)) { f.dir = (['d', 'u', 'l', 'r'] as const)[Math.floor(rnd(4))]; if (Math.random() < .2) { f.go = false; f.t = rnd(3, 1); } } else { f.an += dt * 7; if (f.t <= 0) { f.go = false; f.t = rnd(3, .8); } }
    }
    this.flight.step(dt);
    // others on their way, and the great fish
    const K = this.kun; K.on -= dt; if (K.x > -FAR) { K.x += K.v * dt; if (Math.abs(K.x - p.x) > G.vw / 2 + 520) { K.x = -FAR; K.on = rnd(70, 35); } } else if (K.on < 0) { const r = Math.random() < .5 ? 1 : -1; K.v = 26 * r; K.x = p.x - r * (G.vw / 2 + 150); K.y = p.y + rnd(150, -150); if (this.up) G.snd.whale(); }
    if (this.up && this.flyers.length < 2 && Math.random() < dt * .12) { const r = Math.random() < .5 ? 1 : -1; this.flyers.push({ x: p.x - r * (G.vw / 2 + 60), y: p.y + rnd(170, -170), vx: r * rnd(150, 80), who: Math.floor(rnd(NPCS.length)), on: Math.floor(rnd(MOUNTS.length)), p: rnd(6) }); }
    for (const f of this.flyers) f.x += f.vx * dt; this.flyers = this.flyers.filter((f) => Math.abs(f.x - p.x) < G.vw / 2 + 140);
  }

  /** People of the towns on their daily way. They wave when one comes close. */
  people() {
    const G = this.G, q = ISLES[this.z]; if (!q) { this.folk = []; return; } const n = this.z === 0 ? scenery(G.st).star : { tran: 9, son: 6, dao: 2 }[q.id] || 0; this.folk = []; for (let i = 0; i < n * 30 && this.folk.length < n; i++) { const x = q.cx + Math.floor((F.hash(i, 5, G.st.day) - .5) * q.rx * 1.7), y = q.cy + Math.floor((F.hash(i, 6, G.st.day) - .5) * q.ry * 1.7); if (!([1, 5].includes(G.at(x, y)) || (this.z === 0 && G.st.floor[F.key(x, y)])) || !G.free(x * T + 8, y * T + 10)) continue; const who = `hero_${i % 2 ? 'f' : 'm'}${Math.floor(F.hash(i, 7) * 4)}`; if (who === G.who) continue; G.art.load(who); this.folk.push({ x: x * T + 8, y: y * T + 10, dir: 'd', who, an: 0, t: rnd(3), go: false, hi: 0, i: this.folk.length }); }
  }
  // ---------- what is within reach
  near(): Near | null {
    const G = this.G, p = G.p, st = G.st, d = (x: number, y: number) => Math.hypot(p.x - x * T - 8, p.y - y * T - 12); if (this.up) return this.flight.aboard ? { kind: 'shop', label: 'Ghé thuyền', icon: 'vang', run: () => { this.where = 'thuyen'; G.on.panel('shop'); } } : null;
    const who = G.garden.guest, gp = G.garden.guestAt(), here = this.w.npcs.map((q) => ({ npc: q.npc, x: q.x, y: q.y })); if (who && this.z === 0) here.push({ npc: who, x: (gp.x - 8) / T, y: (gp.y - 12) / T });
    for (const q of here) if (d(q.x, q.y) < 27) return { kind: 'talk', label: 'Trò chuyện', icon: `folk:${q.npc.look}`, run: () => { F.mark(st, 'talk'); p.dir = Math.abs(q.x * T + 8 - p.x) > 8 ? q.x * T + 8 < p.x ? 'l' : 'r' : 'u'; G.snd.pluck(8, .4); G.snd.pluck(10, .3, .1); G.on.talk(q.npc.id); G.after(); } };
    if (this.z === 0 && G.garden.near(p)) return { kind: 'tree', label: 'Xem cây', icon: 'world:wt1', run: () => G.on.panel('tree') };
    for (let i = 0; i < this.w.boxes.length; i++) { const q = this.w.boxes[i]; if (d(q.x, q.y) < 27 && !F.today(st).box.includes(i)) return { kind: 'box', label: 'Mở rương', icon: 'world:box', run: () => this.open(i) }; }
    for (const q of this.w.steles) if (d(q.x, q.y) < 27) return { kind: 'lore', label: 'Đọc bia', icon: 'world:stele', run: () => { const r = F.learnStone(st, q.title); G.snd.pluck(5, .4); G.snd.pluck(7, .3, .14); G.snd.pluck(12, .3, .28); G.on.lore({ title: q.title, text: q.text, ...r }); G.after(); } };
    for (const o of this.w.things) { if (o.z !== this.z || o.s !== 'w' || Math.abs(o.x - p.x) > 50 || Math.abs(o.y - p.y) > 44) continue; if (o.k === 'bell' && p.y > o.y - 4) return { kind: 'bell', label: 'Thỉnh chuông', icon: 'world:bell', run: () => { G.on.sound('gong'); G.shake = 2; G.fx('shock_ring', 'Dương', o.x, o.y - 40, .2, 2.6, 1.3); G.fx('shock_ring', 'Dương', o.x, o.y - 40, .2, 1.7, 1); } }; if (o.k === 'stall4' && p.y > o.y) return { kind: 'chest', label: 'Bán đồ', icon: 'build:chest', run: () => G.on.panel('chest') }; if (o.k.startsWith('stall') && p.y > o.y) return { kind: 'shop', label: o.z > 9 ? 'Xem sạp' : 'Chợ', icon: 'vang', run: () => { this.where = o.z > 9 ? 'may' : 'tran'; G.on.panel('shop'); } }; if (o.k === 'court' && p.y > o.y - 4) return { kind: 'mirror', label: 'Soi gương', icon: 'nha', run: () => { G.on.say('Gương hiện ra mái nhà tranh của bạn'); G.swap(() => { G.toFarm(); G.push(); }); } }; }
    for (const q of this.w.gates) if (q.z === this.z && d(q.x, q.y) < 34) return { kind: 'gate', label: 'Bước qua', icon: 'world:moon_gate', run: () => { const all = this.w.islets.filter((_, i) => i + 10 !== q.z), to = all[Math.floor(rnd(all.length))]; this.to(to.x, to.y + 2); } };
    if (this.z === 0) { let best: F.Decor | null = null, d0 = 23; for (const o of st.decor) { if (Math.abs(o.x * T - p.x) > 70 || !(decorOf(o.k).sit || PLAY[o.k])) continue; for (const [x, y] of tilesOf(o)) { const e = Math.hypot(x * T + 8 - p.x, y * T + 10 - p.y); if (e < d0) { d0 = e; best = o; } } } if (best) { const o = best, k = decorOf(o.k); if (k.sit) return { kind: 'sit', label: 'Ngồi', icon: 'sit', run: () => { this.seat = o; p.x = o.x * T + 8; p.y = o.y * T + 16; p.dir = 'd'; G.snd.sow(3); } }; return { kind: 'play', label: PLAY[o.k], icon: `d:${o.k}`, run: () => this.play(o) }; } }
    for (const s of this.w.spots) if (Math.hypot(p.x - s.x, p.y - s.y) < s.r) return { kind: 'sit', label: 'Ngồi ngắm', icon: 'sit', run: () => G.on.say(s.name) }; return null;
  }
  /** Touching a great piece wakes it for a moment. */
  private play(o: F.Decor) {
    const G = this.G, k = decorOf(o.k), s = setOf(k.set!), X = o.x * T + 8, Y = o.y * T + 15, h = DECO.decor[o.k][3]; G.pops.set(`d${o.x},${o.y}`, G.t); G.fx('burst_star', s.el, X, Y - h * .55, .3, 1.5, .8, { vr: 1.4 }); G.fx('shock_ring', s.el, X, Y - 2, .3, 1.6, .9, { low: true }); for (let i = 0; i < 26; i++) G.bit(X + rnd(14, -14), Y - rnd(h), i % 3 ? s.color : '#ffffff', 1 + i % 2, 60, o.k === 'hoa_lon1' ? -40 : 50);
    const base = 3 + (s.id.length * 3 + s.id.charCodeAt(0)) % 6; for (const [i, n] of [0, 2, 4, 7, 9].entries()) G.snd.pluck(base + n, .32, i * .11); if (o.k === 'cung_lon2' || o.k === 'kiem_lon2') G.on.sound('gong'); G.p.happy = 1;
  }
  private open(i: number) {
    const G = this.G, q = this.w.boxes[i], r = F.openBox(G.st, i); if (!r) return; const X = q.x * T + 8, Y = q.y * T + 8; G.fx('burst_star', 'Dương', X, Y - 6, .2, 1.3, .7, { vr: 1.5 }); for (let k = 0; k < 24; k++) G.bit(X, Y - 6, ['#ffe27a', '#fff6c0', '#ff9a7a'][k % 3], 1 + k % 2, 80, 120); for (let k = 0; k < 7; k++) G.toss('vang', X + rnd(8, -8), Y - 8); if (r.item[1]) G.toss(r.item[0], X, Y - 12); G.on.sound('equip'); for (const k of [7, 9, 12, 14]) G.snd.pluck(k, .34, (k - 7) * .045); G.num(`+${r.gold}`, X, Y - 34, '#ffe27a');
    G.on.say(r.decor ? `+${r.gold} vàng, ${F.decorOf(r.decor).name} để bày` : `+${r.gold} vàng, ${F.itemName(r.item[0])} ×${r.item[1]}`, r.decor ? 'vang' : r.item[0]); G.after();
  }
  /** Someone or something the finger pointed at. */
  pointed(x: number, y: number): [number, number] | null {
    const hit = (X: number, Y: number, w: number, h: number) => Math.abs(x - X * T - 8) < w && y < Y * T + 20 && y > Y * T + 16 - h;
    if (Math.abs(x - GREAT.x * T - 8) < 40 && y < GREAT.y * T + 16 && y > GREAT.y * T - 60) return [GREAT.x * T + 8, GREAT.y * T + 30]; for (const q of this.w.npcs) if (hit(q.x, q.y, 14, 44)) return [q.x * T + 8, q.y * T + 27]; for (const q of [...this.w.boxes, ...this.w.steles]) if (hit(q.x, q.y, 16, 40)) return [q.x * T + 8, q.y * T + 27]; return null;
  }

  // ---------- drawing what stands and flies
  stand(list: { y: number; f: () => void }[], see: (x: number, y: number, r?: number) => boolean) {
    const G = this.G, g = G.g, A = G.art, t = G.t, p = G.p, st = G.st, late = F.today(st);
    for (const q of this.w.npcs) { const X = q.x * T + 8, Y = q.y * T + 13; if (see(X, Y, 50)) list.push({ y: Y, f: () => { const near = Math.hypot(p.x - X, p.y - Y) < 46, glad = late.fav.includes(q.npc.id) && near, side = near && Math.abs(p.x - X) > 20 && Math.abs(p.y - Y) < 14; G.shade(X, Y, 8); A.hero(g, 'folk', glad ? 4 + Math.floor(t * 4) % 2 : side ? 6 : Math.floor(t * 2 + q.npc.look) % 4, q.npc.look, X, Y, side && p.x < X); if (!late.fav.includes(q.npc.id)) { const f = F.favor(st, q.npc), by = Y - 52 + Math.round(Math.sin(t * 2.4 + X) * 1.4); g.fillStyle = '#22162e'; g.fillRect(X - 11, by - 11, 22, 20); g.fillRect(X - 2, by + 9, 4, 3); g.fillStyle = f.ready ? '#ffe9a0' : '#f8ebcb'; g.fillRect(X - 10, by - 10, 20, 18); g.fillRect(X - 1, by + 7, 2, 3); A.item(g, f.id, X, by, 0, .85); } } }); }
    for (const q of this.w.stalls) { const X = q.x * T - 30, Y = q.y * T + 24; if (see(X, Y, 50)) list.push({ y: Y, f: () => { G.shade(X, Y, 8); A.hero(g, 'folk', Math.floor(t * 2) % 4, (st.day * 7) % NPCS.length, X, Y); } }); }
    this.w.boxes.forEach((q, i) => { const X = q.x * T + 8, Y = q.y * T + 15; if (!see(X, Y, 30)) return; const open = late.box.includes(i); list.push({ y: Y, f: () => { G.shade(X, Y - 1, 12); this.pic(g, open ? 'box_open' : 'box', X, Y); if (!open && Math.random() < .04) G.bit(X + rnd(10, -10), Y - 16, '#fff6c0', 1, 8, -16); } }); });
    if (this.z > 0) for (const [x, y, id] of this.lying) { const X = x * T + 8, Y = y * T + 12; if (see(X, Y, 20)) list.push({ y: Y, f: () => { const b = Math.round(Math.sin(t * 2.6 + x) * 2); G.shade(X, Y, 5); g.fillStyle = `rgba(255,246,190,${.2 + .1 * Math.sin(t * 3 + y)})`; G.oval(X, Y - 9 - b, 10, 9); A.item(g, id, X, Y - 9 - b); if (Math.random() < .03) G.bit(X + rnd(7, -7), Y - 12, '#ffffff', 1, 5, -14); } }); }
    for (const f of this.folk) if (see(f.x, f.y, 50)) list.push({ y: f.y, f: () => { G.shade(f.x, f.y, 8); const row = f.dir === 'd' ? 0 : f.dir === 'u' ? 1 : 2; if (f.hi > 0) A.hero(g, f.who, 6 + Math.floor(t * 5) % 2, 3, f.x, f.y); else A.hero(g, f.who, f.go ? 4 + Math.floor(f.an) % 6 : Math.floor(t * 2.4 + f.x) % 4, row, f.x, f.y, f.dir === 'l'); } });
    for (const b of this.wilds) if (see(b.x, b.y, 60)) list.push({ y: b.y, f: () => G.drawPal(b) });
  }
  pic(g: Ctx, k: string, x: number, y: number) { const r = SCENE.world[k], im = this.G.art.get('world'); if (r && im) g.drawImage(im, r[0], r[1], r[2], r[3], Math.round(x - r[2] / 2), Math.round(y - r[3]), r[2], r[3]); }
  steed(g: Ctx, id: string, dir: string, x: number, y: number) { const i = Math.max(0, MOUNTS.findIndex((m) => m.id === id)), side = dir === 'l' || dir === 'r'; this.G.art.part(g, 'mounts', side ? 0 : 60, i * 28, side ? 60 : 36, 28, x, y, 0, 1, dir === 'l'); }
  /** Over everything that stands: lights, travellers, loose cloud, steam, and the wind in one's face. */
  over(g: Ctx, cx: number, cy: number) {
    const G = this.G, { vw, vh, t, art } = G; this.w.orbs.forEach(([x, y], i) => { if (x < cx - 20 || y < cy - 20 || x > cx + vw + 20 || y > cy + vh + 30 || t - (this.orb.get(i) ?? -99) < 40) return; const Y = y - 10 + Math.round(Math.sin(t * 2 + i) * 3), r = 3 + Math.round(Math.sin(t * 4 + i * 2) * .8); g.fillStyle = 'rgba(255,226,122,.28)'; G.oval(x, Y, r + 5, r + 5); g.fillStyle = '#ffd35e'; G.oval(x, Y, r + 1, r + 1); g.fillStyle = '#fffbe0'; G.oval(x, Y, r - 1, r - 1); });
    this.flight.draw(g); for (const f of this.flyers) { const y = f.y + Math.sin(t * 1.6 + f.p) * 5, l = f.vx < 0; g.fillStyle = 'rgba(20,30,70,.14)'; G.oval(f.x, y + 46, 13, 4); this.steed(g, MOUNTS[f.on].id, l ? 'l' : 'r', f.x, y + 4); art.hero(g, 'folk', 6, f.who, f.x, y, l); }
    for (const [x, y] of this.w.steam) { if (x < cx - 20 || x > cx + vw + 20 || y < cy - 40 || y > cy + vh + 40) continue; const k = (t * .22 + F.hash(x, y)) % 1; g.fillStyle = `rgba(255,255,255,${.36 * Math.sin(k * 3.14)})`; G.oval(x + Math.sin(t * .8 + x) * 5, y - k * 34, 7 + k * 9, 4 + k * 5); }
    if (this.up || this.wisp > 0) { this.wisp = clamp(this.wisp + (this.up ? .016 : -.04), 0, 1); for (const w of this.wisps) { const m = (v: number, n: number) => ((v % n) + n) % n, x = cx - 90 + m(w.x * 900 - cx * 1.35 + t * 9, vw + 180), y = cy - 40 + m(w.y * 700 - cy * 1.35, vh + 80); g.fillStyle = `rgba(255,255,255,${.3 * this.wisp})`; G.oval(x, y, 46 * w.s, 8 * w.s); G.oval(x + 22 * w.s, y - 6 * w.s, 24 * w.s, 7 * w.s); G.oval(x - 20 * w.s, y - 4 * w.s, 18 * w.s, 6 * w.s); } }
    if (this.up && this.spd > 120) { const a = Math.atan2(this.vy, this.vx), L = this.rush > 0 ? 26 : 13; g.fillStyle = `rgba(255,255,255,${this.rush > 0 ? .5 : .32})`; for (let i = 0; i < (this.rush > 0 ? 22 : 12); i++) { const k = (t * 1.9 + F.hash(i, 4)) % 1, s = (F.hash(i, Math.floor(t * 1.9 + F.hash(i, 4)), 6) - .5) * Math.max(vw, vh) * 1.1, R = (.5 - k) * Math.max(vw, vh) * 1.2, x = cx + vw / 2 + Math.cos(a) * R - Math.sin(a) * s, y = cy + vh / 2 + Math.sin(a) * R + Math.cos(a) * s; for (let j = 0; j < L; j += 2) g.fillRect(Math.round(x - Math.cos(a) * j), Math.round(y - Math.sin(a) * j), 2, 1); } }
  }
  private wisp = 0;
  /** Through a gate of the moon to another place. */
  to(x: number, y: number) { const G = this.G; G.on.sound('whoosh'); G.swap(() => { Object.assign(G.p, { x: x * T + 8, y: y * T + 10, dir: 'd' }); this.vx = this.vy = 0; this.up = false; this.h = 0; G.snap(); G.push(); }); }
  /** Steps out at the landing of a land one has been to. */
  jump(z: number) { const G = this.G, [x, y] = this.w.ports[z]; G.swap(() => { if (G.mode !== 'farm') G.toFarm(); Object.assign(G.p, { x: x * T + 8, y: y * T + 10, dir: 'd' }); this.vx = this.vy = 0; this.up = false; this.h = 60; G.snap(); G.push(); }); }
  enter() { this.w = buildWorld(this.G.st.day); this.seat = null; this.flight.clear(); this.tune = ''; this.tuneT = 0; this.lieKey = ''; this.wildZ = -1; this.up = false; this.h = 0; this.vx = this.vy = 0; this.z = this.zone(Math.floor(this.G.p.x / T), Math.floor(this.G.p.y / T)); }
}
export { WORLD, findsToday };
export type { Npc };
