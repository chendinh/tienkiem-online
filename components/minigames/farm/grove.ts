// What makes the field of Nông Trại Tu Tiên alive: bells that are an instrument, roots that run away, mushrooms out for a walk at night, formations of light,
// strange kinds coming up between two herbs, the drawn plan sown in one wave, and the World Tree. The rules are in lib/farm.ts; game.ts calls in here.
import * as F from '@/lib/farm';
import { GREAT, NPCS, type Npc } from '@/lib/world';
import { EL_COLOR, SCENE } from './art';
import { clamp, rnd, T, type FarmGame } from './game';

const { x: FX, y: FY, w: FW, h: FH } = F.FIELD, OFF = ['O', 'K', 'M', 'H', 'T'], TREE = { x: GREAT.x * 16 + 8, y: GREAT.y * 16 + 12 };   // 16, not T: game.ts is still loading when this line runs
type Runner = { id: string; h: string; x: number; y: number; vx: number; vy: number; t: number; rest: number; left: boolean };
type Drift = { x: number; y: number; vx: number; vy: number; t: number; life: number; k: 'fly' | 'cloud' | 'star'; c: string; p: number };

/** One colour for a herb of several. */
export const tint = (el: string) => F.SET_RGB[el] || F.EL_RGB[el[Math.floor(performance.now() / 260) % el.length] as F.El];

export class Garden {
  runners: Runner[] = []; private drift: Drift[] = []; private col = -1; private wind = -1; private windT = 0; private had = new Set<string>(); private wave: { k: string; t: number }[] = []; private waveN = 0; private swing = new Map<string, number>(); private grew = 9; private blends: { k: string; from: string; a: string; b: string; c: string; t: number }[] = []; private fedT = 0; guest: Npc | null = null; private guestDay = -1;
  constructor(private G: FarmGame) {}
  /** After the land was laid out again. */
  enter() { this.runners = []; this.drift = []; this.blends = []; this.wave = []; this.col = -1; this.had = new Set(F.standing(this.G.st).map((q) => q.a.id)); this.G.block(GREAT.x, GREAT.y - 1); if (this.G.st.tree.lv > 1) this.G.block(GREAT.x - 1, GREAT.y - 1, 3, 1); this.G.lamps.push([TREE.x, TREE.y - 20 - this.G.st.tree.lv * 24, 26 + this.G.st.tree.lv * 16]); this.guestDay = -1; }
  private note = (y: number) => 15 - (y - FY);   // the top row sings highest

  // ---------- each moment
  step(dt: number) {
    const G = this.G, p = G.p, st = G.st, t = G.t, tx = Math.floor(p.x / T), ty = Math.floor((p.y - 3) / T), home = G.roam.z === 0 && !G.roam.up; this.grew += dt; if (this.still > 0 && !this.wave.length && (this.still -= dt) <= 0) this.judge();
    // the field is a music box: a step into a column rings its bells, and when one sits at home the wind turns the whole box
    if (home && F.inField(tx, ty)) { if (tx !== this.col) { this.col = tx; if (!G.calm) this.ring(tx); } } else this.col = -1;
    if (G.calm && home) { this.windT -= dt; if (this.windT <= 0) { this.windT += .385; const w = F.landOf(st).w; this.wind = (this.wind + 1) % (w + 3); if (this.wind < w) { this.ring(FX + this.wind); this.sing(FX + this.wind); } } } else { this.wind = -1; this.windT = .5; }
    // the drawn plan goes in as one wave across the land
    while (this.wave.length && this.wave[0].t <= t) { const { k } = this.wave.shift()!, [x, y] = k.split(',').map(Number), r = F.plant(st, x, y); if (r) { const X = x * T + 8, Y = y * T + 8; if (r.got) { G.toss(r.got.id, X, Y - 4); this.picked(r.got, X, Y); } if (r.sown) { G.sprout(x, y); G.snd.pick(this.waveN++ % 12); } else G.roam.soil(x, y); if (r.poor) { this.wave = this.wave.filter((q) => st.plan[q.k] !== st.plan[k]); this.why(k); } } if (!this.wave.length) { this.look(); G.after(); } }
    // roots on the run: quick for a moment, then out of breath
    for (const q of this.runners) {
      q.t += dt; q.rest -= dt; const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1; if (q.t > .8 && d < 16) { q.t = 99; this.caught(q); continue; }
      if (q.rest < -1.9) q.rest = .75; if (q.rest > 0) { if (Math.random() < .2) G.bit(q.x + rnd(6, -6), q.y - 20, '#a8e4ff', 1, 10, 60); continue; }
      const a = Math.atan2(dy, dx) + Math.sin(q.t * 5) * .9, v = d < 90 ? 127 : 40, x = Math.cos(a) * v * dt, y = Math.sin(a) * v * dt; if (!G.go(q, x, y, 4) || q.x < 24 || q.x > 27 * T || q.y < 10 * T || q.y > 31 * T) { q.x = clamp(q.x, 26, 27 * T - 2); q.y = clamp(q.y, 10 * T + 2, 31 * T - 2); G.go(q, -Math.sin(a) * v * dt * 1.4, Math.cos(a) * v * dt * 1.4, 4); } q.left = Math.cos(a) < 0; if (Math.random() < .25) G.bit(q.x, q.y, '#c8a070', 1, 14, 40);
      if (q.t > 13 && q.t < 90) { q.t = 99; for (let i = 0; i < 12; i++) G.bit(q.x, q.y, '#a8754c', 1 + i % 2, 40, 120); G.snd.knock(); }
    } this.runners = this.runners.filter((q) => q.t < 90);
    for (const q of this.drift) { q.t += dt; q.x += (q.vx + (q.k === 'fly' ? Math.sin(q.t * 7 + q.p) * 22 : 0)) * dt; q.y += (q.vy + (q.k === 'fly' ? Math.cos(q.t * 5 + q.p) * 14 : 0)) * dt; } this.drift = this.drift.filter((q) => q.t < q.life);
    for (const q of this.blends) q.t += dt; this.blends = this.blends.filter((q) => q.t < .75);
    // the tree takes what it wants from whoever comes near
    if (home && this.near(p) && F.treeHungry(st) && (this.fedT -= dt) <= 0) { this.fedT = .11; const f = F.feed(st); if (f.gave) { G.hand(f.gave, TREE.x, TREE.y - 26); G.snd.pick(st.tree.fed); } if (f.grew) G.treeGrew(); else G.after(); }
    const S = F.standing(st); if (S.length && home) { const night = st.min > 1110; for (const { a, x, y } of S) { const w = a.rows[0].length * T, h = a.rows.length * T, X = x * T, Y = y * T; if (a.id === 'vu' && Math.random() < dt * 26) { const bx = X + rnd(w), by = Y + rnd(h); G.bits.push({ x: bx, y: by - 26, vx: -4, vy: 90, g: 0, t: .3, c: '#bfe8ff', s: 1 }); } if (a.id === 'diep' && this.drift.length < 14 && Math.random() < dt * 2.4) this.fly(X + rnd(w), Y + rnd(h), ['#ff9ce0', '#9cd4ff', '#ffe27a'][Math.floor(rnd(3))], 5); if (a.id === 'tam' && Math.random() < dt * .7) G.loft('tim', X + rnd(w), Y + rnd(h)); if ((a.id === 'tinh' || a.id === 'batquai') && Math.random() < dt * (night ? 1.3 : .35)) this.star(X + rnd(w), Y + rnd(h)); if (Math.random() < dt * 5) G.bit(X + rnd(w), Y + rnd(h), EL_COLOR[a.el][2], 1, 6, -22); } }
    if (this.guestDay !== st.day) { this.guestDay = st.day; this.guest = F.guest(st); }
    if (st.tree.lv && home && Math.random() < dt * st.tree.lv * .8) { const r = SCENE.world[`wt${st.tree.lv}`]; G.bits.push({ x: TREE.x + rnd(r[2] * .4, -r[2] * .4), y: TREE.y - r[3] * rnd(.8, .4), vx: rnd(8, -4), vy: rnd(16, 8), g: 0, t: 2.6, c: ['#94e4a8', '#ffe27a', '#e0ffd0'][Math.floor(rnd(3))], s: 1 }); }
  }
  /** Every ripe bell of a column; the others only bow. */
  private ring(x: number) { const G = this.G; let n = 0; for (let y = FY; y < FY + FH; y++) { const p = G.st.plots[F.key(x, y)]; if (!p?.h) continue; this.swing.set(F.key(x, y), G.t); if (!F.rings(p) || !F.ripe(p)) continue; G.snd.bell(this.note(y), n++ ? .2 : .26); for (let i = 0; i < 4; i++) G.bit(x * T + 8, y * T - 2, ['#b0dcff', '#ffffff', '#fff2a0'][i % 3], 1, 26, -12); G.nums.push({ s: '♪', x: x * T + 8 + rnd(4, -4), y: y * T - 4, t: 0, c: '#fff2a0' }); } if (n) F.mark(G.st, 'bell', n); }
  /** The wind over a column: each colour in it gives its own note, the old five tones from Cung to Vũ. */
  private sing(x: number) { const G = this.G, L = F.landOf(G.st), got = new Set<string>(); for (let y = L.y; y < L.y + L.h && got.size < 3; y++) { const p = G.st.plots[F.key(x, y)]; if (!F.ready(p)) continue; const el = F.herbOf(p.h!).el, e = el[(x + y) % el.length]; if (got.has(e)) continue; got.add(e); G.snd.note(e, 5 + OFF.indexOf(e) + (y - L.y < L.h / 2 ? 5 : 0), .2, got.size * .02); G.bit(x * T + 8, y * T - 2, F.EL_RGB[e as F.El], 1, 16, -24); G.nums.push({ s: '♪', x: x * T + 8, y: y * T - 4, t: 0, c: F.EL_RGB[e as F.El] }); } }
  private whyT = -9;
  /** Says once why a drawn herb is not going in. */
  why(k: string) { const G = this.G, h = F.herbOf(G.st.plan[k]); if (G.t - this.whyT < 7) return; this.whyT = G.t; const q = F.lacks(G.st, h); G.on.say(q ? `${h.name} chưa gieo được: ${q.toLowerCase()}` : `Đã gieo ${h.name}`, `h:${h.id}`); }
  lean(k: string) { const s = this.swing.get(k); if (s === undefined) return 0; const u = this.G.t - s; if (u > .8) { this.swing.delete(k); return 0; } return Math.round(Math.sin(u * 16) * 2.4 * (1 - u / .8)); }

  // ---------- things that happen
  /** A ripe herb has been taken: each kind leaves in its own way. */
  picked(got: F.Picked, X: number, Y: number) {
    const G = this.G, h = got.herb, c = h.glow || '#fff6c0';
    if (h.trait === 'run' && this.runners.length < 3) { this.runners.push({ id: got.id, h: h.id, x: X, y: Y + 4, vx: 0, vy: 0, t: 0, rest: -.1, left: Math.random() < .5 }); G.snd.squeak(); if (!G.st.done.run) G.on.say(`${h.name} bỏ chạy! Đuổi theo để nhận thêm vàng`, got.id); F.mark(G.st, 'run'); }
    if (h.trait === 'butterfly') for (let i = 0; i < 4; i++) this.fly(X, Y - 8, ['#ff9ce0', '#9cd4ff', '#ffffff', '#ffe27a'][i], 3.4); if (h.trait === 'cloud') for (let i = 0; i < 3; i++) this.drift.push({ x: X + rnd(8, -8), y: Y - 10, vx: rnd(14, -4), vy: rnd(-14, -24), t: 0, life: 2.6, k: 'cloud', c: '#ffffff', p: rnd(3) }); if (h.trait === 'star') for (let i = 0; i < 3; i++) this.star(X + rnd(30, -30), Y + rnd(20, -20));
    if (h.trait === 'boom') { G.fx('burst_star', 'Hỏa', X, Y - 8, .2, .9, .45, { vr: 2 }); G.shake = 1.6; G.snd.knock(); } if (h.trait === 'spark' || h.trait === 'glow') for (let i = 0; i < 14; i++) G.bit(X, Y - 8, i % 2 ? c : '#ffb050', 1, 70, -10); if (h.trait === 'snow') for (let i = 0; i < 16; i++) G.bits.push({ x: X + rnd(22, -22), y: Y - 26 - rnd(10), vx: rnd(6, -6), vy: 22, g: 0, t: rnd(1.3, .7), c: '#ffffff', s: 1 + i % 2 });
    if (h.trait === 'rainbow') for (let i = 0; i < 21; i++) { const a = Math.PI + i / 20 * Math.PI; G.bits.push({ x: X + Math.cos(a) * 20, y: Y + Math.sin(a) * 20, vx: 0, vy: -6, g: 0, t: .5 + i * .03, c: ['#f04858', '#ff9c3c', '#ffe04c', '#64d070', '#50c0f0', '#5c78f0', '#b868f0'][i % 7], s: 2 }); } if (h.trait === 'coin') { G.st.gold += 12; G.num('+12', X, Y - 20, '#ffe27a'); G.snd.coin(3); }
    if (got.child && got.with) { const b = G.st.plots[got.with]?.h, [x, y] = [Math.floor(X / T), Math.floor(Y / T)]; if (b) { this.blends.push({ k: F.key(x, y), from: got.with, a: h.el, b: F.herbOf(b).el, c: got.child.el, t: 0 }); G.pops.set(F.key(x, y), G.t + .45); G.roam.soil(x, y); if (!F.known(G.st, got.child)) { for (const i of [7, 10, 12, 14]) G.snd.pluck(i, .26, .3 + (i - 7) * .04); G.on.say(`${[...got.child.el].map((e) => F.EL_NAME[e as F.El]).join(' + ')}: một màu mới đang mọc`, `h:${got.child.id}`); } } }
    if (got.first) { G.on.sound('rare'); G.on.bloom(h.id); }
  }
  private fly(x: number, y: number, c: string, life: number) { this.drift.push({ x, y, vx: rnd(18, -18), vy: rnd(-4, -16), t: 0, life, k: 'fly', c, p: rnd(6) }); }
  private star(x: number, y: number) { this.drift.push({ x: x + 70, y: y - 110, vx: -116, vy: 183, t: 0, life: .6, k: 'star', c: '#fffbe0', p: 0 }); }
  private caught(q: Runner) { const G = this.G, g = Math.round(F.herbOf(q.h).sell * .6); G.st.gold += g; G.toss(q.id, q.x, q.y - 8); G.num(`+${g}`, q.x, q.y - 34, '#ffe27a'); G.fx('burst_star', 'Dương', q.x, q.y - 8, .2, .9, .5, { vr: 2 }); for (const i of [9, 12, 14]) G.snd.pluck(i, .34, (i - 9) * .04); F.mark(G.st, 'catch'); G.after(); }
  /** The field has changed. A shape counts once it has stood still for a moment, so that sowing does not call up every ring it passes through. */
  look() { this.still = 1.3; }
  private still = 0;
  private judge() {
    const G = this.G, st = G.st, now = F.standing(st); for (const q of now) if (!this.had.has(q.a.id)) { const X = (q.x + q.a.rows[0].length / 2) * T, Y = (q.y + q.a.rows.length / 2) * T, first = !st.arrays.includes(q.a.id); if (first) { st.arrays.push(q.a.id); F.mark(st, 'array'); } for (let i = 0; i < 3; i++) G.fx('shock_ring', q.a.el, X, Y, .2, 2 + i, .9 + i * .25, { low: true }); G.fx('burst_star', q.a.el, X, Y, .3, 2.4, 1, { vr: .8 }); for (const i of [5, 8, 10, 12, 15]) G.snd.pluck(i, .4, (i - 5) * .05); if (first) { G.shake = 3; G.on.sound('gong'); G.on.place({ name: q.a.name, sub: q.a.power, first }); G.after(); } else G.on.say(`${q.a.name}: ${q.a.power}`); }
    this.had = new Set(now.map((q) => q.a.id));
  }
  /** Sows the drawn plan: from one corner to the other. */
  sowPlan() { const G = this.G, keys = Object.keys(G.st.plan).filter((k) => { return F.inLand(G.st, ...k.split(',').map(Number) as [number, number]) && G.st.plots[k]?.h !== G.st.plan[k]; }).sort((a, b) => { const [x, y] = a.split(',').map(Number), [u, v] = b.split(',').map(Number); return x + y - u - v || y - v; }); this.waveN = 0; this.wave = keys.map((k) => { const [x, y] = k.split(',').map(Number); return { k, t: G.t + .15 + (x - FX + y - FY) * .07 }; }); if (!keys.length) this.look(); }

  // ---------- the World Tree
  near(p: { x: number; y: number }) { return Math.hypot(p.x - TREE.x, p.y - TREE.y - 6) < 40; }
  guestAt = () => ({ x: TREE.x - 34, y: TREE.y + 14 });
  grewUp() { const G = this.G; this.grew = 0; G.shake = 5; for (let i = 0; i < 60; i++) { const a = rnd(6.28), r = rnd(50, 8); G.bits.push({ x: TREE.x + Math.cos(a) * r, y: TREE.y - 10 + Math.sin(a) * r * .5, vx: Math.cos(a) * 30, vy: -rnd(90, 30), g: 20, t: rnd(1.8, .8), c: ['#ffe27a', '#94e4a8', '#ffffff'][i % 3], s: 1 + i % 2 }); } for (let i = 0; i < 4; i++) G.fx('shock_ring', 'Mộc', TREE.x, TREE.y - 6, .3, 3 + i, 1.1 + i * .3, { low: true }); for (const [n, i] of [5, 7, 8, 10, 12, 13, 15].entries()) G.snd.pluck(i, .4, n * .1); G.on.sound('gong'); G.on.place({ name: F.TREE_NAME(G.st.tree.lv), sub: F.TREE[G.st.tree.lv - 1].gift, first: true }); }

  // ---------- drawing
  /** Lines of light on the ground, under everything that stands. */
  ground() {
    const G = this.G, g = G.g, t = G.t; for (const { a, x, y } of F.standing(G.st)) {
      const w = a.rows[0].length, h = a.rows.length, [deep, , light] = EL_COLOR[a.el], X = (x + w / 2) * T, Y = (y + h / 2) * T, im = G.art.fx('rune', a.el), s = Math.min(w, h) * T / 46, cells = a.rows.flatMap((r, j) => [...r].flatMap((c, i) => c !== '.' && c !== ' ' ? [[x + i, y + j]] : []));
      if (im) { g.globalAlpha = .34 + .1 * Math.sin(t * 2); g.save(); g.translate(Math.round(X), Math.round(Y)); g.scale(s, s * .8); g.rotate(t * .25); g.drawImage(im, -24, -24); g.restore(); g.globalAlpha = 1; }
      for (const [i, [cx, cy]] of cells.entries()) { const k = .5 + .5 * Math.sin(t * 3 - i * .55); g.globalAlpha = .3 + .45 * k; g.fillStyle = light; const A = cx * T, B = cy * T; for (const [u, v, a1, b1] of [[1, 1, 4, 1], [1, 1, 1, 4], [11, 1, 4, 1], [14, 1, 1, 4], [1, 14, 4, 1], [1, 11, 1, 4], [11, 14, 4, 1], [14, 11, 1, 4]]) g.fillRect(A + u, B + v, a1, b1); g.globalAlpha = .16 + .12 * k; g.fillStyle = deep; g.fillRect(A + 1, B + 1, 14, 14); } g.globalAlpha = 1;
    }
  }
  /** A planted tile. Returns where the herb is drawn: some do not stay at their place. */
  pose(q: F.Plot, x: number, y: number, s: number): { dx: number; dy: number; flip: boolean; away: boolean } {
    const G = this.G, t = G.t, h = F.herbOf(q.h!), o = { dx: this.lean(F.key(x, y)), dy: 0, flip: false, away: false }; if (s < 3) return o;
    if (h.trait === 'turn') { const d = G.p.x - x * T - 8; if (Math.hypot(d, G.p.y - y * T) < 90) { o.flip = d < -4; o.dx += clamp(Math.round(d / 30), -2, 2); } }
    if (h.trait === 'walk' && (G.st.min > 1110 || G.st.min < 400)) { const a = t * .5 + x * 2.3 + y * 1.1, r = 20 + F.hash(x, y, 4) * 14; o.dx = Math.round(Math.cos(a) * r); o.dy = Math.round(Math.sin(a * 1.3) * r * .6 - Math.abs(Math.sin(t * 7 + x)) * 4); o.flip = Math.sin(a) > 0; o.away = true; } return o;
  }
  stand(list: { y: number; f: () => void }[], see: (x: number, y: number, r?: number) => boolean) {
    const G = this.G, g = G.g, t = G.t, st = G.st, p = G.p, lv = st.tree.lv, r = SCENE.world[`wt${lv}`];
    for (const q of this.runners) list.push({ y: q.y, f: () => { G.shade(q.x, q.y, 6); const hop = q.rest > 0 ? 0 : Math.abs(Math.sin(q.t * 16)) * 5; g.save(); g.translate(Math.round(q.x), Math.round(q.y - hop)); g.scale(q.left ? -1 : 1, q.rest > 0 ? .92 + Math.sin(t * 12) * .05 : 1); if (q.rest <= 0) g.rotate(Math.sin(q.t * 16) * .14); G.art.herb(g, q.h, 3, 0, 0); g.restore(); if (q.id[0] === 'H' && Math.random() < .2) G.bit(q.x, q.y - 12, '#fff2a0', 1, 12, -18); } });
    if (r && see(TREE.x, TREE.y, 180)) list.push({ y: TREE.y, f: () => {
      const hide = lv > 1 && p.y < TREE.y - 2 && p.y > TREE.y - r[3] * .98 && Math.abs(p.x - TREE.x) < r[2] * .45; G.shade(TREE.x, TREE.y - 2, Math.min(62, r[2] * .32)); const im = G.art.get('world'); if (!im) return; const pop = this.grew < 1.2 ? 1 + Math.sin(this.grew * 12) * (1.2 - this.grew) * .14 : 1;
      if (hide) g.globalAlpha = .42; const wind = Math.sin(t * .8) * 1.2, n = lv < 2 ? 1 : 8, hh = Math.ceil(r[3] / n); if (pop !== 1) { g.save(); g.translate(TREE.x, TREE.y); g.scale(2 - pop, pop); g.drawImage(im, r[0], r[1], r[2], r[3], -Math.round(r[2] / 2), -r[3], r[2], r[3]); g.restore(); } else for (let i = 0; i < n; i++) { const H = Math.min(hh, r[3] - i * hh); g.drawImage(im, r[0], r[1] + i * hh, r[2], H, Math.round(TREE.x - r[2] / 2 + (i < n * .5 ? wind * (1 - i / n * 2) : 0)), TREE.y - r[3] + i * hh, r[2], H); } g.globalAlpha = 1;
      for (let i = 0; i < lv * 3; i++) { const a = t * .35 + i * 2.1, R = r[2] * (.34 + .12 * F.hash(i, 1)), k = Math.sin(a * 1.7 + i); if (k < 0) continue; g.fillStyle = k > .6 ? '#fffbe0' : '#ffe27a'; const z = k > .6 ? 2 : 1; g.fillRect(Math.round(TREE.x + Math.cos(a) * R), Math.round(TREE.y - r[3] * .58 + Math.sin(a * 1.3) * r[3] * .32), z, z); }
    } });
    if (this.guest) { const q = this.guest, a = this.guestAt(); if (see(a.x, a.y, 50)) list.push({ y: a.y, f: () => { G.shade(a.x, a.y, 8); G.art.hero(g, 'folk', Math.floor(t * 2) % 4, q.look, a.x, a.y); if (!F.today(st).fav.includes(q.id)) G.art.item(g, F.favor(st, q).id, a.x, a.y - 50 + Math.round(Math.sin(t * 2.4) * 1.4), 0, .85); } }); }
  }
  over() {
    const G = this.G, g = G.g, t = G.t;
    // two drops of colour run into one
    for (const q of this.blends) { const [x, y] = q.k.split(',').map(Number), [u, v] = q.from.split(',').map(Number), k = Math.min(1, q.t / .5), e = k * k * (3 - 2 * k), X = x * T + 8, Y = y * T + 8, A = u * T + 8, C = v * T + 8, sx = x - u, sy = y - v; if (k < 1) for (const [el, px, py] of [[q.b, A + (X - A) * e, C - 6 + (Y - C) * e - Math.sin(k * 3.1) * 12], [q.a, X + sx * 12 * (1 - e), Y - 6 + sy * 12 * (1 - e) - Math.sin(k * 3.1) * 12]] as [string, number, number][]) { g.fillStyle = '#fff'; G.oval(px, py, 4, 4); g.fillStyle = tint(el); G.oval(px, py, 3, 3); } else { g.globalAlpha = 1 - (q.t - .5) / .25; g.fillStyle = tint(q.c); G.ring(X, Y, 6 + (q.t - .5) * 50, tint(q.c)); G.oval(X, Y - 2, 6, 5); g.globalAlpha = 1; } } for (const q of this.drift) { const k = q.t / q.life, x = Math.round(q.x), y = Math.round(q.y); if (q.k === 'fly') { const w = Math.floor(q.t * 9 + q.p) % 2 ? 3 : 1; g.globalAlpha = k > .8 ? .5 : 1; g.fillStyle = '#3a2440'; g.fillRect(x, y - 2, 1, 5); g.fillStyle = q.c; g.fillRect(x - w, y - 2, w, 3); g.fillRect(x + 1, y - 2, w, 3); g.fillRect(x - Math.max(1, w - 1), y + 1, Math.max(1, w - 1), 2); g.fillRect(x + 1, y + 1, Math.max(1, w - 1), 2); g.globalAlpha = 1; } else if (q.k === 'cloud') { g.fillStyle = `rgba(255,255,255,${.8 * (1 - k)})`; G.oval(x, y, 9, 4); G.oval(x + 3, y - 3, 5, 3); } else { g.fillStyle = q.c; for (let i = 0; i < 9; i++) { g.globalAlpha = (1 - i / 9) * (1 - k * .4); g.fillRect(Math.round(q.x - q.vx * i * .008), Math.round(q.y - q.vy * i * .008), i < 2 ? 2 : 1, i < 2 ? 2 : 1); } g.globalAlpha = 1; } }
    const long = F.standing(G.st).find((q) => q.a.id === 'long'); if (long) { const X = (long.x + 4) * T, Y = (long.y + 1.5) * T, a = t * .9; g.globalAlpha = .85; G.roam.steed(g, 'rong', -Math.sin(a) < 0 ? 'l' : 'r', X + Math.cos(a) * 74, Y - 20 + Math.sin(a) * 34); g.globalAlpha = 1; if (Math.random() < .3) G.bit(X + Math.cos(a) * 74, Y - 18 + Math.sin(a) * 34, '#7ce4bc', 1, 8, 0); }
  }
  /** Lights of the field after dark. */
  lamps(): [number, number, number][] { const out: [number, number, number][] = [], st = this.G.st; for (const k in st.plots) { const q = st.plots[k]; if (!q.h) continue; const h = F.herbOf(q.h); if (!h.glow || !F.ripe(q)) continue; const [x, y] = k.split(',').map(Number), o = h.trait === 'walk' ? this.pose(q, x, y, 3) : { dx: 0, dy: 0 }; out.push([x * T + 8 + o.dx, y * T + 2 + o.dy, 22]); } return out; }
  /** Colour around a glowing herb, drawn as light. */
  glow(cx: number, cy: number) { const G = this.G, g = G.g, st = G.st; for (const k in st.plots) { const q = st.plots[k]; if (!q.h) continue; const h = F.herbOf(q.h); if (!h.glow || !F.ripe(q)) continue; const [x, y] = k.split(',').map(Number), o = h.trait === 'walk' ? this.pose(q, x, y, 3) : { dx: 0, dy: 0 }, X = Math.round(x * T + 8 + o.dx - cx), Y = Math.round(y * T + 2 + o.dy - cy); if (X < -24 || Y < -24 || X > G.vw + 24 || Y > G.vh + 24) continue; g.fillStyle = h.glow; g.globalAlpha = .07; for (const R of [20, 15, 10, 6]) { g.beginPath(); g.arc(X, Y, R + Math.sin(G.t * 2 + x) * 1.5, 0, 6.2832); g.fill(); } g.globalAlpha = 1; } }
  /** Green light in the sky, once the tree has reached it. */
  aurora() { const G = this.G, g = G.g, { vw, t } = G; if (G.st.tree.lv < 5 || G.roam.z !== 0 || G.st.min < 1110) return; g.globalCompositeOperation = 'lighter'; for (let b = 0; b < 3; b++) for (let x = 0; x < vw; x += 2) { const y = 34 + b * 30 + Math.sin(x * .018 + t * .25 + b * 2) * 16 + Math.sin(x * .041 - t * .17) * 8, h = 34 + Math.sin(x * .07 + t * .5 + b) * 12; g.fillStyle = ['rgba(60,220,150,.075)', 'rgba(80,160,255,.065)', 'rgba(200,110,255,.06)'][b]; g.fillRect(x, Math.round(y), 2, Math.round(h)); g.fillRect(x, Math.round(y + h * .35), 2, Math.round(h * .5)); } g.globalCompositeOperation = 'source-over'; }
}
export { NPCS };
