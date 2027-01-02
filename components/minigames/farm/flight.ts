// What one meets between the lands of Vân Hải: presents under lanterns, falling stars, cranes that fly along, rings of light, a dragon, leaping carp, a merchant's ship.
// One at a time, never the same twice in a row; everything can be let pass.
import * as F from '@/lib/farm';
import { skyGift } from '@/lib/bazaar';
import { FINDS } from '@/lib/world';
import { clamp, rnd, type FarmGame } from './game';
import { DECO, SCENE, type Ctx } from './art';

type Kind = 'qua' | 'sao' | 'hac' | 'vong' | 'rong' | 'ca' | 'thuyen';
type Bob = { k: 'qua' | 'sao' | 'ngoc' | 'ca' | 'vong'; x: number; y: number; vx: number; vy: number; t: number; p: number; z: number; i: number };   // z: height over its shadow
const SAY: Record<Kind, string> = { qua: 'Đèn trời chở quà kìa, bay tới đón', sao: 'Mưa sao băng! Chạm vào sao để hứng', hac: 'Đàn hạc bay cùng bạn', vong: 'Vòng linh quang, bay xuyên qua nào', rong: 'Kim Long bay ngang, rơi lại linh châu', ca: 'Cá chép nhảy khỏi biển mây', thuyen: 'Thương thuyền đi ngang, lại gần để ghé' };
export class Flight {
  bobs: Bob[] = []; kind: Kind | '' = ''; private wait = 2.4; private left = 0; private bag: Kind[] = []; private got = 0; private cranes: { x: number; y: number; a: number }[] = []; private dragon = { x: 0, y: 0, vx: 0, drop: 0 }; ship = { x: 0, y: 0, vx: 0, on: false };
  constructor(private G: FarmGame) {}
  /** Close enough to step over to the ship. */
  get aboard() { const p = this.G.p; return this.ship.on && Math.abs(this.ship.x - p.x) < 74 && Math.abs(this.ship.y - 40 - p.y) < 74; }
  start(kind: Kind) {
    const G = this.G, p = G.p, R = G.roam, v = Math.hypot(R.vx, R.vy) || 1, ux = R.vx / v, uy = R.vy / v, ahead = (d: number, s = 0): [number, number] => [p.x + ux * d - uy * s, p.y + uy * d + ux * s]; this.kind = kind; this.got = 0; this.bobs = [];
    if (kind === 'qua') { this.left = 24; const [x, y] = ahead(190, rnd(50, -50)); this.bob('qua', x, y - 20, rnd(14, -14), 5, 26); }
    if (kind === 'sao') { this.left = 9; }
    if (kind === 'hac') { this.left = 11; this.cranes = Array.from({ length: 6 }, (_, i) => ({ x: p.x - ux * 190 + rnd(50, -50), y: p.y - uy * 190 + rnd(70, -70), a: i })); }
    if (kind === 'vong') { this.left = 16; for (let i = 0; i < 7; i++) { const [x, y] = ahead(150 + i * 84, Math.sin(i * .9) * 46); const b = this.bob('vong', x, y - 30, 0, 0, 0); b.i = i; } }
    if (kind === 'rong') { this.left = 15; const r = ux < 0 ? -1 : 1; this.dragon = { x: p.x - r * (G.vw / 2 + 90), y: p.y - 30, vx: r * 175, drop: .3 }; G.art.load('beasts/kimlong'); G.snd.whale(); }
    if (kind === 'ca') this.left = 9;
    if (kind === 'thuyen') { this.left = 45; const [x, y] = ahead(240, rnd(60, -60)); this.ship = { x, y: y + 40, vx: ux < 0 ? -15 : 15, on: true }; }
    G.on.say(SAY[kind]); G.on.sound('chime');
  }
  private bob(k: Bob['k'], x: number, y: number, vx: number, vy: number, z: number) { const b: Bob = { k, x, y, vx, vy, t: 0, p: rnd(6.28), z, i: 0 }; this.bobs.push(b); return b; }
  private end() { const G = this.G; if (this.kind === 'hac') { const g = 60 + G.st.lv * 6; G.st.gold += g; G.num(`+${g}`, G.p.x, G.p.y - 56, '#ffe27a'); G.on.say('Hạc chào bạn, thả lại một chiếc lông vàng', 'vang'); G.after(); } this.kind = ''; this.bobs = []; this.cranes = []; this.ship.on = false; this.wait = rnd(10, 6); }
  clear() { this.kind = ''; this.bobs = []; this.cranes = []; this.ship.on = false; this.wait = 2.4; }
  step(dt: number) {
    const G = this.G, p = G.p, R = G.roam, st = G.st;
    if (!this.kind) { if (!R.up || Math.hypot(R.vx, R.vy) < 60) return; this.wait -= dt; if (this.wait > 0) return; if (!this.bag.length) { const all: Kind[] = ['qua', 'sao', 'hac', 'vong', 'qua', 'rong', 'ca', 'thuyen']; this.bag = all.map((k) => [Math.random(), k] as const).sort((a, b) => a[0] - b[0]).map((q) => q[1]); } this.start(this.bag.pop()!); return; }
    this.left -= dt; const k = this.kind;
    if (k === 'sao' && this.left > 1.5 && Math.random() < dt * 3.4) this.bob('sao', p.x + R.vx * .6 + rnd(G.vw * .7, -G.vw * .3), p.y + R.vy * .6 - G.vh * .5, -62, 96, 0);
    if (k === 'ca' && this.left > 1.5 && Math.random() < dt * 3) { const b = this.bob('ca', p.x + R.vx * .5 + rnd(G.vw * .45, -G.vw * .45), p.y + R.vy * .5 + rnd(G.vh * .3, -G.vh * .3), rnd(1) < .5 ? -46 : 46, 0, 0); b.i = Math.floor(rnd(4)); this.splash(b.x, b.y); }
    if (k === 'rong') { const d = this.dragon; d.x += (d.vx + R.vx * .35) * dt; d.y += (Math.sin(G.t * 1.3) * 34 + R.vy * .5) * dt; d.drop -= dt; if (d.drop < 0 && this.left > 7 && this.bobs.length < 9) { d.drop = .34; this.bob('ngoc', d.x, d.y + 6, 0, 0, 0); } }
    if (k === 'hac') { const a = Math.atan2(R.vy, R.vx), go = R.up && Math.hypot(R.vx, R.vy) > 60; if (go) R.rush = Math.max(R.rush, .3); this.cranes.forEach((c, i) => { const s = i % 2 ? 1 : -1, n = 1 + (i >> 1), tx = p.x - Math.cos(a) * n * 24 - Math.sin(a) * s * n * 30, ty = p.y - Math.sin(a) * n * 24 + Math.cos(a) * s * n * 30, out = this.left < 1.4 ? 260 : 0, f = 1 - Math.exp(-dt * 3.4); c.x += (tx + out * s - c.x) * f; c.y += (ty - out - c.y) * f; }); if (!R.up && this.left > 1.4) this.left = 1.4; }
    if (this.ship.on) { this.ship.x += this.ship.vx * dt; if (Math.hypot(this.ship.x - p.x, this.ship.y - p.y) > 700) this.left = 0; }
    for (const b of [...this.bobs]) {
      b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.k === 'ca') { b.z = Math.sin(Math.min(1, b.t / 1.5) * 3.14) * 44; if (b.t > 1.5) { this.splash(b.x, b.y); this.drop(b); continue; } } if (b.k === 'sao' && b.t > 4.5) { this.drop(b); continue; }
      const d = Math.hypot(b.x - p.x, b.y - b.z * .5 - p.y + 30); if (d < (b.k === 'vong' ? 27 : b.k === 'qua' ? 30 : 23) && R.up) this.take(b);
    }
    if (k === 'qua' && !this.bobs.length) this.left = Math.min(this.left, 0); if (k === 'vong' && !this.bobs.length) this.left = Math.min(this.left, 0); if (this.left <= 0 && !(k === 'rong' && this.bobs.length && this.left > -5)) this.end(); void st;
  }
  private drop(b: Bob) { this.bobs = this.bobs.filter((q) => q !== b); }
  private splash(x: number, y: number) { for (let i = 0; i < 9; i++) this.G.bit(x + rnd(6, -6), y, i % 3 ? '#ffffff' : '#d4f0ff', 1 + i % 2, 44, 90); }
  private take(b: Bob) {
    const G = this.G, st = G.st; this.drop(b); this.got++; const Y = b.y - b.z * .5; G.snd.pick(Math.min(14, this.got)); for (let i = 0; i < 12; i++) G.bit(b.x, Y, ['#fff6c0', '#ffe27a', '#ffffff'][i % 3], 1 + i % 2, 66, 20);
    if (b.k === 'qua') { const r = skyGift(st); G.fx('burst_star', 'Dương', b.x, Y, .2, 1.3, .7, { vr: 1.5 }); G.toss(r.id, b.x, Y); G.num(`+${r.gold}`, G.p.x, G.p.y - 56, '#ffe27a'); G.on.say(`Đèn trời tặng ${F.itemName(r.id)}`, r.id); G.on.sound('rare'); }
    if (b.k === 'sao' || b.k === 'ca') { const g = 14 + st.lv * 2; st.gold += g; G.num(`+${g}`, b.x, Y - 10, '#ffe27a'); if (this.got === 6) { const id = b.k === 'sao' ? 'e:duong' : 'e:thuy'; F.give(st.bag, id, 2); G.toss(id, b.x, Y); G.on.say(`Hứng được sáu, thưởng ${F.itemName(id)} ×2`, id); } }
    if (b.k === 'ngoc') { const l = Object.keys(FINDS), id = `k:${l[Math.floor(rnd(l.length))]}`; F.give(st.bag, id); G.toss(id, b.x, Y); }
    if (b.k === 'vong') { G.roam.rush = 1.5; G.fx('shock_ring', 'Dương', b.x, Y, .5, 1.5, .5); if (this.got === 7) { const r = skyGift(st); G.toss(r.id, b.x, Y); G.on.say(`Xuyên đủ bảy vòng! Được ${F.itemName(r.id)}`, r.id); G.on.sound('levelup'); } }
    F.mark(st, 'sky'); G.after();
  }
  /** Under the hero: rings' far half, the dragon, the ship. */
  draw(g: Ctx) {
    const G = this.G, t = G.t, A = G.art;
    if (this.ship.on) { const r = SCENE.world.skyship, s = this.ship; g.fillStyle = 'rgba(20,30,70,.14)'; G.oval(s.x, s.y + 26, r[2] * .36, 9); G.roam.pic(g, 'skyship', s.x, s.y + Math.round(Math.sin(t * .9) * 4)); }
    if (this.kind === 'rong') { const d = this.dragon; if (Math.abs(d.x - G.p.x) < G.vw + 200) { g.fillStyle = 'rgba(20,30,70,.12)'; G.oval(d.x, d.y + 60, 40, 8); A.beast(g, 'kimlong', 2 + Math.floor(t * 6) % 4, d.x, d.y + 30, d.vx < 0, false, 2, 2); if (Math.random() < .5) G.bit(d.x + rnd(40, -40), d.y + rnd(20, -20), '#ffe27a', 1, 14, 10); } }
    for (const c of this.cranes) { const l = G.roam.vx < -10; g.fillStyle = 'rgba(20,30,70,.12)'; G.oval(c.x, c.y + 40, 10, 3); A.part(g, 'lives', [0, 1, 2, 3, 2, 1][Math.floor(t * 5 + c.a * 1.3) % 6] * 40, 60, 40, 34, c.x, c.y + Math.sin(t * 2 + c.a) * 3, 0, 1, l); }
    for (const b of this.bobs) {
      const y = b.y - b.z * .5 + (b.k === 'ca' || b.k === 'sao' ? 0 : Math.round(Math.sin(t * 2 + b.p) * 3));
      if (b.k === 'qua') { g.fillStyle = 'rgba(20,30,70,.16)'; G.oval(b.x, b.y + 40, 10, 3); A.piece(g, 'qua', b.x, y + 26); if (Math.random() < .2) G.bit(b.x + rnd(14, -14), y + 10, '#ffe27a', 1, 8, 20); }
      if (b.k === 'sao') { for (let i = 9; i > 0; i--) { g.fillStyle = `rgba(255,${226 - i * 8},${170 - i * 10},${.7 - i * .07})`; const w = i < 4 ? 3 : 2; g.fillRect(Math.round(b.x + i * 5), Math.round(y - i * 7.6), w, w); } g.fillStyle = '#ffe27a'; G.oval(b.x, y, 5, 5); g.fillRect(Math.round(b.x) - 8, Math.round(y), 16, 1); g.fillRect(Math.round(b.x), Math.round(y) - 8, 1, 16); g.fillStyle = '#fffbe0'; G.oval(b.x, y, 3, 3); }
      if (b.k === 'ngoc') { g.fillStyle = 'rgba(255,226,122,.3)'; G.oval(b.x, y, 9, 9); g.fillStyle = '#ffcf4a'; G.oval(b.x, y, 5, 5); g.fillStyle = '#fffbe0'; G.oval(b.x - 1, y - 1, 2, 2); }
      if (b.k === 'ca') { g.fillStyle = 'rgba(20,30,70,.16)'; G.oval(b.x, b.y + 4, 8, 2); const rot = (b.t / 1.5 - .5) * 1.9 * Math.sign(b.vx); A.part(g, 'lives', 24 + Math.floor(t * 9) % 4 * 22, 2 + b.i * 13, 20, 12, b.x, b.y - b.z, rot, 1.5, b.vx < 0); }
      if (b.k === 'vong') { const s = 1 + Math.sin(t * 3 + b.p) * .05, n = 60; g.fillStyle = 'rgba(255,246,192,.16)'; G.oval(b.x, y, 23, 23); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + t * .6; g.fillStyle = i % 4 === 0 ? '#ffffff' : i % 2 ? '#ffd35e' : '#5cc8ff'; const q = i % 4 === 0 ? 4 : 3; g.fillRect(Math.round(b.x + Math.cos(a) * 24 * s), Math.round(y + Math.sin(a) * 24 * s), q, q); } }
    }
    void DECO; void clamp;
  }
}
