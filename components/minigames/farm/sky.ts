// Vân Đài: terraces of stone over the clouds, seen from twice as far as the farm. One thumb: walk to dodge, the flying swords strike the nearest creature
// by themselves all the while, and a little faster when standing still. Creatures come in waves.
// Cleared creatures leave their breath behind; enough of it is a lesson (one of three). Some creatures kneel instead of falling: stand by one and it can be tamed.
import * as F from '@/lib/farm';
import type { Species } from '@/lib/content';
import { BEAST, EL_COLOR, SCENE, type Ctx } from './art';
import { clamp, rnd, T, type FarmGame, type RunEnd } from './game';

type Foe = { sp: Species; name: string; mut: boolean; lord: boolean; x: number; y: number; hp: number; max: number; atk: number; spd: number; st: 'in' | 'move' | 'wind' | 'dash' | 'jump' | 'rest' | 'kneel' | 'seal' | 'gone'; t: number; cd: number; left: boolean; flash: number; kx: number; ky: number; vx: number; vy: number; move: string; z: number; an: number; r: number; fire: number; tick: number; cold: number; held: number; yes: boolean; paper: string; kind: string; n: number };
type Shot = { x: number; y: number; vx: number; vy: number; el: number; dmg: number; life: number; r: number; wave?: number; a?: number };
type Blade = { x: number; y: number; vx: number; vy: number; el: number; dmg: number; life: number; pierce: boolean; bounce: number; hop: number; hit: Set<Foe> };
const ELS = ['Kim', 'Mộc', 'Thủy', 'Hỏa', 'Thổ', 'Lôi', 'Âm', 'Dương'], HITFX: Record<string, string> = { Kim: 'slash_x', Mộc: 'leaf', Thủy: 'water_swirl', Hỏa: 'flame', Thổ: 'rock', Lôi: 'lightning', Âm: 'shadow', Dương: 'sun' };
// what stands on a terrace, drawn in cells of two tiles: # pillar, o boulder, * crystal, c incense burner, ~ open sky (swords and orbs cross it)
const PLANS = [
  ['', '', '', '  #     #', '', '', '', '', '', '', '  #     #'],
  ['', '', '', '', '   o   o', '', '', '', '~~       ~~', '~~       ~~', '', '   o   o'],
  ['', '', '', ' *       *', '', '', '    ~~~', '    ~~~', '    ~~~', '', '', ' *       *'],
  ['', '', '', '  oo   oo', '', '', '', '#    c    #', '', '', '', '  oo   oo'],
  ['', '', '', '#         #', '', '~~~', '~~~     *', '', '', '        ~~~', '  *     ~~~', '', '#         #'],
  ['', '', '', '', '  #  #  #', '', '', '', '', '  #  #  #'],
  ['', '', '', '   *   *', '', '~         ~', '~    o    ~', '~         ~', '', '   *   *', '', 'c         c'],
  ['', '', '', 'o    #    o', '', '', '  ~~   ~~', '  ~~   ~~', '', '', 'o    #    o'],
];

const k4 = (n: number) => Math.floor(n / 2);
export class Sky {
  floor = 1; first = 1; hp = 1; maxHp = 1; pace = 168; open = false; gateEl = 'Lôi'; foes: Foe[] = []; shots: Shot[] = []; blades: Blade[] = []; zones: { x: number; y: number; r: number; t: number; life: number; dmg: number; el: string }[] = []; rain: { x: number; y: number; t: number; dmg: number }[] = [];
  have: F.Learned = {}; step_ = 1; got = 0; private cd = 0; private queue: { t: number; a: number }[] = []; private mateCd = 1; private storm = 3; private shield = 0; private orbit = 0; private ox = 0; private oy = 4; private TW = 22; private TH = 36; tall = 700; mid = 400; private waves: Species[][] = []; private kills = 0; private killT = 0; private run: RunEnd = { won: false, floor: 1, rooms: 0, kills: 0, loot: {}, tamed: [] }; private ended = false; private rested = false; private clouds: { x: number; y: number; k: number; v: number }[] = []; private owed = 0;
  constructor(private G: FarmGame) {}
  get left() { return this.foes.filter((f) => f.st !== 'kneel' && f.st !== 'seal').length + this.waves.reduce((a, w) => a + w.length, 0); }
  private lv = (k: string) => this.have[k] || 0;
  private get atk() { return F.attack(this.G.st) * (1 + .25 * this.lv('cong')); }

  begin(f: number) {
    this.first = f; this.have = {}; this.step_ = 1; this.got = 0; this.maxHp = F.maxHp(this.G.st); this.hp = this.maxHp; this.pace = 168; this.ended = false; this.owed = 1 + Math.min(3, Math.floor((f - 1) / F.ROOMS)); this.run = { won: false, floor: f, rooms: 0, kills: 0, loot: {}, tamed: [] };
    this.room(f);
  }
  private room(f: number) {
    const G = this.G, r = F.regionOf(f), lord = F.isLord(f), rest = F.isRest(f); this.floor = f; this.open = false; this.rested = false; this.gateEl = r.key === 'loivan' ? 'Dương' : 'Lôi'; G.mode = 'sky'; G.look = r.key;
    G.fit(true); this.TH = clamp(Math.floor(G.vh / T) - 15, 26, 38); const { TW, TH } = this, w = Math.max(TW + 4, Math.ceil(G.vw / T / 2) * 2 + 2), h = TH + 18; G.blank(w, h); this.foes = []; this.shots = []; this.blades = []; this.zones = []; this.rain = []; this.queue = []; this.waves = []; this.storm = 2; this.shield = this.lv('giap'); this.ox = Math.floor((w - TW) / 2); this.oy = 10; G.block(0, 0, w, h);
    this.tall = (TH + 13) * T; this.mid = (this.oy + TH / 2 - 1.2) * T; G.lay(this.ox, this.oy, TW, TH, 1); G.block(this.ox, this.oy, TW, TH, 0);
    const plan = rest ? ['', '', '', ' *       *', '', '', '', '', '', ' *       *'] : lord ? ['', '', '', ' #       #', '', '', '', '', '', '', '', ' #       #'] : PLANS[Math.floor(F.hash(f, 4) * PLANS.length)], flip = F.hash(f, 6) < .5, gap = (TH - 8) / 13;
    plan.forEach((line, j) => [...line.padEnd(11)].forEach((c, i0) => {
      if (c === ' ') return; const i = flip ? 10 - i0 : i0, X = this.ox + i * 2, Y = this.oy + 1 + Math.round(j * gap); if (Y > this.oy + TH - 8) return;
      if (c === '~') { for (let b = 0; b < Math.ceil(gap); b++) for (const a of [0, 1]) { G.tiles[(Y + b) * w + X + a] = 2; G.block(X + a, Y + b, 1, 1, 2); } return; }
      G.block(X, Y, 2, 1); const k = { '#': 'pillar', o: 'boulder', '*': 'crystal', c: 'urn' }[c]!; G.props.push({ k, x: X * T + 16, y: Y * T + 15, ...(c === '*' || c === 'c' ? { b: 1 as const } : {}) });
    }));
    if (rest) { G.props.push({ k: 'urn', x: w * 8, y: this.urn, b: 1 }); G.block(w / 2 - 1, Math.floor(this.urn / T) - 1, 2, 1); }
    G.props.push({ k: 'gate', x: w * 8, y: this.oy * T + 6, b: 1 }); const n = (b: string, x: number) => G.props.push({ k: b, x, y: this.oy * T + 10 }); for (const x of [1, 4.4, 17.6, 21]) n(x > 3 && x < 20 ? 'tree2' : 'pine', (this.ox + x) * T); for (const x of [0, 2, 19, 21]) G.props.push({ k: 'bush', x: (this.ox + x) * T + 8, y: (this.oy + TH) * T - 1 });
    G.art.load(`sky_${r.key}`, `floor_${r.key}`, `cloud_${r.key}`, `things_${r.key}`, 'shots').then(() => { if (G.mode === 'sky' && this.floor === f) this.paint(); });
    if (!this.clouds.length) for (let i = 0; i < 16; i++) this.clouds.push({ x: rnd(260), y: rnd(440, 90), k: i % 3, v: rnd(5, 2) });
    if (!rest) {
      // a first wave on the floor, the others waiting; further in, more at once
      const who = F.dwellers(f), local = (f - 1) % F.ROOMS, num = lord ? 8 + Math.floor(f / 10) : Math.min(42, 11 + Math.floor(local * 1.7) + Math.floor(f / 6)), ws = lord ? 2 : num > 20 ? 3 : 2, kinds = [0, 1, 2, 3].map(() => who[Math.floor(Math.random() * who.length)]);
      for (let k = 0; k < ws; k++) this.waves.push([]); for (let i = 0; i < num; i++) this.waves[i % ws].push(kinds[Math.floor(Math.random() * (2 + Math.min(2, k4(local))))]); this.wave();
      if (lord) { this.spawn(F.spOf(F.lordOf(f)), w * 8, (this.oy + 9) * T, true, .3); G.on.sound('gong'); }
    }
    Object.assign(G.p, { x: w * 8, y: (this.oy + this.TH - 3) * T, dir: 'u', ang: -1.57, still: 0, inv: 1, cast: 0 }); G.mateIn(); G.snap(); this.mateCd = 1.4; this.cd = .5; if (rest) this.clear(); G.push();
  }
  private get urn() { return (this.oy + Math.floor(this.TH * .45)) * T; }
  /** The next wave steps out of its seals, most of them away from the cultivator. */
  private wave() {
    const G = this.G, ws = this.waves.shift(); if (!ws) return; ws.forEach((sp, i) => { for (let k = 0; k < 80; k++) { const x = (this.ox + rnd(this.TW - 1, 1)) * T, y = (this.oy + rnd(this.TH - 9, 2)) * T; if (G.free(x, y, 8) && Math.hypot(x - G.p.x, y - G.p.y) > 130 && !this.foes.some((e) => Math.hypot(e.x - x, e.y - y) < 26)) { this.spawn(sp, x, y, false, i * .09); break; } } });
  }
  private paint() {
    const G = this.G, im = G.art.get(`floor_${G.look}`); if (!im) return; const g = G.gg, w = G.W; g.clearRect(0, 0, w * T, G.H * T); const solid = (x: number, y: number) => G.at(x, y) === 1;
    for (let y = 0; y < G.H; y++) for (let x = 0; x < w; x++) { if (!solid(x, y)) continue; const e = x === this.ox || x === this.ox + this.TW - 1 || y === this.oy || y === this.oy + this.TH - 1, v = F.hash(x, y, this.floor), k = e && (x + y) % 2 ? 4 : v < .04 ? 5 : Math.floor(v * 40) % 4; g.drawImage(im, k * T, 0, T, T, x * T, y * T, T, T); if (!solid(x, y + 1)) { g.drawImage(im, 7 * T + (x % 2) * T, 0, T, 32, x * T, y * T + T + 8, T, 32); g.drawImage(im, 6 * T, 0, T, 10, x * T, y * T + T, T, 10); } }
    for (let y = 0; y < G.H; y++) for (let x = 0; x < w; x++) if (G.at(x, y) === 2 && solid(x, y + 1)) { g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x * T, y * T + T - 1, T, 1); }
    const c = { x: w / 2, y: this.oy + Math.floor(this.TH * .47) }; let hole = false; for (let y = -5; y < 5; y++) for (let x = -5; x < 5; x++) if (!solid(c.x + x, c.y + y)) hole = true; if (!hole) g.drawImage(im, 9 * T, 0, 80, 80, c.x * T - 80, c.y * T - 80, 160, 160);
  }
  private spawn(sp: Species, x: number, y: number, lord: boolean, wait: number) {
    const mut = Math.random() < F.MUT_ODDS, s = F.foeStats(sp, this.floor, lord), name = sp.id + (mut ? '_mut' : ''), G = this.G; G.art.load(`beasts/${name}`); const hp = Math.round(s.hp * (mut ? 1.5 : 1)); if (!G.st.seen[name]) G.st.seen[name] = 1;
    this.foes.push({ sp, name, mut, lord, x, y, hp, max: hp, atk: s.atk, spd: s.spd * 1.5, st: 'in', t: -wait, cd: rnd(2, .6), left: x > G.p.x, flash: 0, kx: 0, ky: 0, vx: 0, vy: 0, move: '', z: 0, an: rnd(3), r: clamp(BEAST[name][0] * .32, 7, 18), fire: 0, tick: 0, cold: 0, held: 0, yes: false, paper: '', kind: BEAST[name][3], n: 0 });
  }

  // ---------- lessons
  pick(id: string) {
    const G = this.G; if (id === 'heal') { this.heal(.5); } else { this.have[id] = this.lv(id) + 1; if (id === 'mau') { const d = Math.round(F.maxHp(G.st) * .25); this.maxHp += d; this.hp += d; } if (id === 'than') this.pace = 168 * (1 + .12 * this.lv('than')); if (id === 'giap') this.shield++; G.fx('aura', 'Dương', G.p.x, G.p.y - 18, .8, 1.2, .9, { follow: G.p }); }
    G.on.sound('equip'); G.push(); this.teach();
  }
  private teach() { if (this.owed > 0) { const o = F.offer(this.have, !!this.G.mate); if (o.length) { this.owed--; this.G.clearInput(); this.G.on.learn(o, false); } else this.owed = 0; } }
  private heal(k: number) { const n = Math.min(this.maxHp - this.hp, Math.round(this.maxHp * k)); this.hp += n; if (n > 0) { this.G.num(`+${n}`, this.G.p.x, this.G.p.y - 40, '#8cf0a0'); this.G.fx('heal', 'Mộc', this.G.p.x, this.G.p.y - 16, .6, 1, .9, { follow: this.G.p }); } }
  potion() { const st = this.G.st; if (!st.bag.dan || this.hp >= this.maxHp) return; F.give(st.bag, 'dan', -1); this.heal(F.DAN.heal); this.G.on.sound('tame'); this.G.after(); }

  private near(x: number, y: number, r: number, not?: Set<Foe>) { let b: Foe | null = null, d = r; for (const e of this.foes) { if (e.st === 'kneel' || e.st === 'seal' || e.st === 'gone' || e.st === 'in' || not?.has(e)) continue; const k = Math.hypot(e.x - x, e.y - y); if (k < d) { d = k; b = e; } } return b; }
  /** The nearest creature with nothing of stone in between; if all are hidden, simply the nearest. */
  private target() {
    const G = this.G, p = G.p, open = (f: Foe) => { const n = Math.ceil(Math.hypot(f.x - p.x, f.y - p.y) / 8); for (let i = 1; i < n; i++) { const x = p.x + (f.x - p.x) * i / n, y = p.y - 4 + (f.y - p.y) * i / n; if (G.solid[Math.floor(y / T) * G.W + Math.floor(x / T)] === 1 && this.inside(x, y)) return false; } return true; };
    let b: Foe | null = null, d = 1e9; for (const f of this.foes) if (this.live(f)) { const k = Math.hypot(f.x - p.x, f.y - p.y) + (open(f) ? 0 : 500); if (k < d) { d = k; b = f; } } return b;
  }
  private get el() { return this.lv('hoa') ? 1 : this.lv('bang') ? 2 : this.lv('loi') ? 3 : 0; }
  private blade(a: number, side = 0, mul = 1) { const p = this.G.p, v = 390; this.blades.push({ x: p.x + Math.cos(a) * 12 - Math.sin(a) * side, y: p.y - 16 + Math.sin(a) * 12 + Math.cos(a) * side, vx: Math.cos(a) * v, vy: Math.sin(a) * v, el: this.el, dmg: this.atk * mul, life: 1.9, pierce: !!this.lv('xuyen'), bounce: this.lv('doi'), hop: this.lv('lien'), hit: new Set() }); }
  private volley(a: number) { const n = 1 + this.lv('phan'), m = [1, .78, .64][n - 1]; for (let i = 0; i < n; i++) this.blade(a, (i - (n - 1) / 2) * 13, m); for (let i = 1; i <= this.lv('tan'); i++) { this.blade(a + .42 * i, 0, .6); this.blade(a - .42 * i, 0, .6); } if (this.lv('hau')) this.blade(a + Math.PI, 0, .8); this.G.snd.shoot(); }

  step(dt: number) {
    const G = this.G, p = G.p; if (this.owed > 0 && !G.iris) { this.teach(); return; } this.killT -= dt; if (this.killT <= 0) this.kills = 0; for (const c of this.clouds) { c.x += c.v * dt; if (c.x > 300) c.x = -110; }
    this.cd -= dt; const e = this.target(); if (e && this.cd <= 0) { const a = Math.atan2(e.y - 8 - (p.y - 16), e.x - p.x); this.cd = (p.moving ? .74 : .56) * .8 ** this.lv('toc'); p.cast = .26; p.ang = a; const c = Math.cos(a), s = Math.sin(a); if (!p.moving) p.dir = Math.abs(c) > .72 ? (c < 0 ? 'l' : 'r') : s < 0 ? 'u' : 'd'; this.volley(a); for (let i = 1; i <= this.lv('song'); i++) this.queue.push({ t: .11 * i, a }); }
    for (const q of this.queue) { q.t -= dt; if (q.t <= 0) this.volley(q.a); } this.queue = this.queue.filter((q) => q.t > 0);
    if (this.lv('vong')) { this.orbit += dt * 3; const n = this.lv('vong') + 1; for (let i = 0; i < n; i++) { const a = this.orbit + i / n * 6.283, x = p.x + Math.cos(a) * 46, y = p.y - 12 + Math.sin(a) * 38; for (const f of this.foes) if (this.live(f) && f.tick <= 0 && Math.hypot(f.x - x, f.y - 8 - y) < f.r + 7) { f.tick = .45; this.hurt(f, this.atk * .55, a, 4); } } }
    if (this.lv('tran') && e) { this.storm -= dt; if (this.storm <= 0) { this.storm = 4.4 - this.lv('tran'); for (let i = 0; i < 3 + this.lv('tran') * 2; i++) { const f = this.near(p.x + rnd(150, -150), p.y - 90 + rnd(200, -200), 300) || e; this.rain.push({ x: f.x + rnd(14, -14), y: f.y + rnd(10, -10), t: -i * .1, dmg: this.atk * .9 }); } } }
    for (const r of this.rain) { const was = r.t; r.t += dt; if (was < .36 && r.t >= .36) { G.fx('burst_star', 'Dương', r.x, r.y - 4, .2, .6, .24); for (const f of this.foes) if (this.live(f) && Math.hypot(f.x - r.x, f.y - r.y) < f.r + 20) this.hurt(f, r.dmg, -1.57, 4); } } this.rain = this.rain.filter((r) => r.t < .5);
    const q = G.mate; if (q) { this.mateCd -= dt; const f = this.near(q.x, q.y, 460); if (f && this.mateCd <= 0) { this.mateCd = 1.5; q.hop = .34; q.left = f.x < q.x; const el = ELS.indexOf(F.spOf(q.b.sp).el[0]), a = Math.atan2(f.y - q.y, f.x - q.x); this.blades.push({ x: q.x, y: q.y - 10, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, el: 10 + el, dmg: F.beastAtk(q.b) * (1 + .6 * this.lv('thu')), life: 2, pierce: false, bounce: 0, hop: 0, hit: new Set() }); } }
    this.fly(dt); for (const f of this.foes) this.mind(f, dt); this.foes = this.foes.filter((f) => f.st !== 'gone'); this.orbs(dt); this.pickUp(dt);
    for (const z of this.zones) { const was = z.t; z.t += dt; if (was < z.life && z.t >= z.life) { G.fx(HITFX[z.el], z.el, z.x, z.y - 10, .5, 1, .45); G.shake = 3; G.snd.boom(); if (Math.hypot(p.x - z.x, (p.y - z.y) * 1.5) < z.r + 3) this.ouch(z.dmg, Math.atan2(p.y - z.y, p.x - z.x)); } } this.zones = this.zones.filter((z) => z.t < z.life);
    if (this.open && !G.iris && !this.ended) {
      if (F.isRest(this.floor) && !this.rested && Math.hypot(p.x - G.W * 8, p.y - this.urn) < 38) { this.rested = true; G.clearInput(); G.on.learn([...F.offer(this.have, !!G.mate, 2), 'heal'], true); return; }
      if (p.y < (this.oy + 1.1) * T && Math.abs(p.x - G.W * 8) < 26) { if (F.isLord(this.floor)) this.end(true); else G.swap(() => this.room(this.floor + 1)); }
    }
  }
  private live = (f: Foe) => f.st !== 'kneel' && f.st !== 'seal' && f.st !== 'gone' && f.st !== 'in';
  private inside = (x: number, y: number) => x > this.ox * T && y > this.oy * T - 10 && x < (this.ox + this.TW) * T && y < (this.oy + this.TH) * T;
  private fly(dt: number) {
    const G = this.G; for (const b of this.blades) {
      b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; const mate = b.el >= 10; if (Math.random() < .5) G.bits.push({ x: b.x, y: b.y, vx: 0, vy: 0, g: 0, t: .22, c: mate ? EL_COLOR[ELS[b.el - 10]][1] : ['#bfe8ff', '#ffb050', '#d8f6ff', '#d0a0ff'][b.el], s: 1 });
      const ground = b.y + 12; if (!this.inside(b.x, ground)) { if (b.bounce > 0) { b.bounce--; b.hit.clear(); if (b.x < this.ox * T || b.x > (this.ox + this.TW) * T) b.vx *= -1; else b.vy *= -1; b.x += b.vx * dt * 2; b.y += b.vy * dt * 2; } else { b.life = 0; } continue; }
      if (G.solid[Math.floor(ground / T) * G.W + Math.floor(b.x / T)] === 1 && !mate) { b.life = 0; G.fx('burst_star', 'Kiếm', b.x, b.y, .1, .34, .16); continue; }
      for (const f of this.foes) if (this.live(f) && !b.hit.has(f) && Math.hypot(f.x - b.x, f.y - 8 - f.z - b.y) < f.r + 6) {
        b.hit.add(f); this.hurt(f, b.dmg, Math.atan2(b.vy, b.vx), mate ? 4 : b.el, mate);
        if (b.el === 3) { let from = f; const done = new Set([f]); for (let i = 0; i < 1 + this.lv('loi'); i++) { const n = this.near(from.x, from.y, 130, done); if (!n) break; done.add(n); this.arc(from.x, from.y - 8, n.x, n.y - 8); this.hurt(n, b.dmg * .4, 0, 3); from = n; } } if (b.el === 1) { f.fire = 3; } if (b.el === 2) f.cold = 2.4;
        const n = b.hop > 0 ? this.near(f.x, f.y, 190, b.hit) : null; if (n) { b.hop--; const a = Math.atan2(n.y - 8 - b.y, n.x - b.x), v = Math.hypot(b.vx, b.vy); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.dmg *= .75; } else if (!b.pierce) b.life = 0; else b.dmg *= .75; if (b.life <= 0) break;
      }
    } this.blades = this.blades.filter((b) => b.life > 0);
  }
  private arc(x0: number, y0: number, x1: number, y1: number) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3); let o = 0; for (let i = 0; i <= n; i++) { o = clamp(o + rnd(3, -3), -6, 6); this.G.bits.push({ x: x0 + (x1 - x0) * i / n + o, y: y0 + (y1 - y0) * i / n + o, vx: 0, vy: 0, g: 0, t: .2, c: i % 2 ? '#f0e0ff' : '#b07cff', s: 2 }); } }
  private hurt(f: Foe, n: number, a: number, el: number, mate = false) {
    if (!this.live(f)) return; const G = this.G, crit = Math.random() < .08 + .15 * this.lv('bao'), d = Math.max(1, Math.round(n * rnd(1.12, .9) * (crit ? 2 : 1))); f.hp -= d; f.flash = .1; if (!f.lord && f.st !== 'dash' && f.st !== 'jump') { f.kx = Math.cos(a) * 80; f.ky = Math.sin(a) * 80; }
    G.num(`${d}${crit ? '!' : ''}`, f.x + rnd(6, -6), f.y - BEAST[f.name][2] - 4, crit ? '#ffd35e' : mate ? '#b8ffcf' : el === 1 ? '#ffb070' : el === 3 ? '#e0c0ff' : '#ffffff'); G.fx('burst_star', ['Kiếm', 'Hỏa', 'Thủy', 'Lôi', 'Dương'][el] || 'Kiếm', f.x, f.y - 9 - f.z, .15, .45, .18); if (f.hp <= 0) this.fell(f); else G.snd.hit();
  }
  private fell(f: Foe) {
    const G = this.G, st = G.st, lv = st.lv, el = f.sp.el[0]; this.run.kills++; F.mark(st, 'kill'); if (f.lord) F.mark(st, 'lord'); F.addXp(st, F.foeXp(this.floor, f.lord)); if (G.mate && F.beastXp(G.mate.b, F.foeXp(this.floor, f.lord) * .6, st.lv)) { G.fx('aura', 'Mộc', G.mate.x, G.mate.y - 12, .6, .9, .8, { follow: G.mate }); G.loft('tim', G.mate.x, G.mate.y - 26); }
    if (st.lv > lv) { const d = F.maxHp(st) - F.maxHp({ lv }); this.maxHp += d; this.hp += d; G.levelUp(); } if (this.lv('hut')) this.heal(.03 * this.lv('hut')); this.got += f.lord ? 15 : 1; this.killT = 1.6; G.snd.fell(this.kills++); if (f.lord) G.snd.boom(); if (this.kills >= 5 && this.kills % 5 === 0) G.num(`x${this.kills}`, G.p.x, G.p.y - 62, '#ffe27a');
    const kneel = Math.random() < (f.lord ? .5 : f.mut ? .6 : !st.beasts.length && !st.done.tame ? .6 : .07) && !this.foes.some((e) => e.st === 'kneel');
    for (let i = 0; i < (f.lord ? 34 : 14); i++) G.bit(f.x, f.y - 8, EL_COLOR[el][i % 3], 1 + i % 2, 60, 70); if (f.lord) { G.shake = 8; G.freeze = .2; }
    const drop = (id: string, n = 1) => G.loot.push({ id, n, x: f.x, y: f.y - 2, vx: rnd(64, -64), vy: rnd(54, -54), z: 6, vz: rnd(90, 50), t: 0 }); const gold = F.foeGold(this.floor, f.lord), piles = f.lord ? 6 : 1; for (let i = 0; i < piles; i++) drop('vang', Math.ceil(gold / piles));
    if (Math.random() < (f.lord ? 1 : .09)) drop(`e:${F.essenceOf(el)}`, f.lord ? 3 : 1); if (Math.random() < .08) drop(Math.random() < .5 ? 'go' : 'da', 2); if (Math.random() < (f.lord ? .8 : .016)) drop(Math.random() < .65 ? 's:tuvan' : 's:uminh', f.lord ? 2 : 1); if (Math.random() < .016) drop('dan'); if (Math.random() < .03) drop('phu0');
    if (kneel) { f.st = 'kneel'; f.t = 0; f.held = 0; f.z = 0; f.hp = 1; G.fx('shock_ring', 'Dương', f.x, f.y - 4, .2, .9, .6, { low: true }); } else { f.st = 'gone'; G.fx(HITFX[el], el, f.x, f.y - 8, .35, f.lord ? 1.6 : .9, .55, { vr: 1 }); }
    const left = this.foes.filter((e) => this.live(e) || e.st === 'in').length; if (!this.open && this.waves.length && left <= 3 + Math.min(5, Math.floor(this.floor / 8))) this.wave(); else if (!this.open && !left) this.clear(); G.after();
  }
  private clear() {
    const G = this.G; this.open = true; this.shots = []; this.zones = []; this.run.rooms++; if (!F.isRest(this.floor)) { G.on.sound('chime'); F.grow(G.st, 20); G.fx('rune', this.gateEl, G.W * 8, this.oy * T - 18, .4, 1.3, .9, { vr: 1 }); } for (const l of G.loot) l.go = true;
    if (F.isLord(this.floor)) { G.st.deep = Math.max(G.st.deep, this.floor); } while (this.got >= F.runNeed(this.step_)) { this.got -= F.runNeed(this.step_); this.step_++; this.owed++; }
  }
  private end(won: boolean) { if (this.ended) return; this.ended = true; const G = this.G; this.run.won = won; this.run.floor = this.floor; G.clearInput(); G.after(); G.on.over({ ...this.run }); }
  leave() { this.end(false); }
  private ouch(n: number, a: number) {
    const G = this.G, p = G.p; if (p.inv > 0 || this.ended) return; if (Math.random() < .12 * this.lv('than')) { p.inv = .4; G.num('0', p.x, p.y - 40, '#b8f0ff'); return; } if (this.shield > 0) { this.shield--; p.inv = .9; G.fx('shield', 'Dương', p.x, p.y - 14, .7, 1.1, .5, { follow: p }); G.on.sound('equip'); return; }
    const d = Math.max(1, Math.round(n * rnd(1.1, .9))); this.hp -= d; p.inv = .8; p.flash = .12; G.shake = 4; G.num(`-${d}`, p.x, p.y - 58, '#ff7a80'); G.fx('burst_star', 'Máu', p.x, p.y - 14, .3, .7, .22); G.go(p, Math.cos(a) * 8, Math.sin(a) * 8); G.snd.hurt(); if (this.hp <= 0) { this.hp = 0; G.on.sound('fail'); this.end(false); }
  }

  // ---------- what goes on in a creature's head: the way it moves decides the way it fights
  private mind(f: Foe, dt: number) {
    const G = this.G, p = G.p, dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), el = ELS.indexOf(f.sp.el[0]), slow = f.cold > 0 ? .5 : 1; f.an += dt * slow; f.flash = Math.max(0, f.flash - dt); f.tick = Math.max(0, f.tick - dt); f.cold = Math.max(0, f.cold - dt); f.t += dt * slow;
    if (f.st === 'in') { if (f.t > .7) { f.st = 'move'; f.t = 0; } return; } if (f.st === 'kneel' || f.st === 'seal') { this.kneeling(f, dt, d); return; } if (f.st === 'gone') return;
    if (f.fire > 0) { const was = f.fire; f.fire -= dt; if (Math.floor(was * 2) !== Math.floor(f.fire * 2)) { this.hurt(f, this.atk * .16 * this.lv('hoa'), 0, 1); if (!this.live(f)) return; } if (Math.random() < dt * 14) G.bit(f.x + rnd(8, -8), f.y - rnd(16), '#ff9040', 1, 10, -30); } if (f.cold > 0 && Math.random() < dt * 6) G.bit(f.x + rnd(8, -8), f.y - rnd(16), '#c8f4ff', 1, 5, 10);
    if (f.kx || f.ky) { G.go(f, f.kx * dt, f.ky * dt, 6); const k = Math.pow(.002, dt); f.kx *= k; f.ky *= k; if (Math.hypot(f.kx, f.ky) < 4) f.kx = f.ky = 0; }
    const air = f.kind === 'fly', step = (x: number, y: number) => { if (air) { const X = f.x + x, Y = f.y + y; if (X > (this.ox + .6) * T && X < (this.ox + this.TW - .6) * T) f.x = X; if (Y > (this.oy + 1) * T && Y < (this.oy + this.TH - .4) * T) f.y = Y; return true; } return G.go(f, x, y, 6); };
    if (d < f.r + 7 && f.z < 10) this.ouch(f.atk * (f.st === 'dash' ? 1.2 : .8), a);
    const shoot = (b: number, v = 138, wave = 0) => this.shots.push({ x: f.x, y: f.y - 10 - f.z, vx: Math.cos(b) * v, vy: Math.sin(b) * v, el, dmg: f.atk, life: 5, r: 6, ...(wave ? { wave, a: b } : {}) }), v = f.spd * slow;
    f.cd -= dt * slow;
    if (f.st === 'move') {
      if (Math.abs(dx) > 4) f.left = dx < 0;
      if (f.kind === 'swim' && !f.lord) { if (!f.vx && !f.vy) { const b = Math.PI / 4 + Math.floor(rnd(4)) * Math.PI / 2 + rnd(.3, -.3); f.vx = Math.cos(b); f.vy = Math.sin(b); } if (!G.free(f.x + f.vx * v * 1.5 * dt, f.y, 7)) f.vx *= -1; if (!G.free(f.x, f.y + f.vy * v * 1.5 * dt, 7)) f.vy *= -1; G.go(f, f.vx * v * 1.5 * dt, f.vy * v * 1.5 * dt, 7); f.left = f.vx < 0; }
      else if (f.kind === 'hop' && !f.lord) { if (f.cd < .4) f.cd = Math.min(f.cd, 0); }
      else {
        let s = air || f.kind === 'wave' ? (d > 190 ? 1 : d < 100 ? -.7 : 0) : d > f.r + 20 ? 1 : 0; const turn = Math.sin(f.an * .8 + f.sp.cm) * .7; if (!s) { step(-dy / d * v * .5 * dt * Math.sign(turn), dx / d * v * .5 * dt * Math.sign(turn)); } else if (f.held > 0) { f.held -= dt; step(-dy / d * v * dt * f.vx, dx / d * v * dt * f.vx); } else { const X = f.x, Y = f.y; step(Math.cos(a + turn * .5) * v * s * .8 * dt, Math.sin(a + turn * .5) * v * s * .8 * dt); if (Math.hypot(f.x - X, f.y - Y) < v * dt * .3) { f.held = rnd(1.2, .6); f.vx = Math.random() < .5 ? 1 : -1; } } s = 0;   // caught on a stone: goes round it for a while
      }
      for (const o of this.foes) if (o !== f && this.live(o)) { const ox = f.x - o.x, oy = f.y - o.y, od = Math.hypot(ox, oy); if (od < f.r + o.r && od > .1) step(ox / od * 18 * dt, oy / od * 18 * dt); }
      if (f.cd <= 0) { f.st = 'wind'; f.t = 0; f.n++; f.held = 0; f.move = f.lord ? ['ring', 'rain', 'rush', 'fan', 'spiral'][(f.n + f.sp.cm) % 5] : { walk: 'rush', fly: 'aim', wave: 'wave', crawl: 'fan3', swim: 'cross', hop: 'jump' }[f.kind]!; f.vx = f.kind === 'swim' && !f.lord ? f.vx : Math.cos(a); f.vy = f.kind === 'swim' && !f.lord ? f.vy : Math.sin(a); if (f.move === 'rain') for (let i = 0; i < 7; i++) this.zones.push({ x: clamp(p.x + (i ? rnd(150, -150) : 0), (this.ox + .7) * T, (this.ox + this.TW - .7) * T), y: clamp(p.y + (i ? rnd(160, -160) : 0), (this.oy + 1) * T, (this.oy + this.TH - 1) * T), r: 28, t: -i * .16, life: .95, dmg: f.atk, el: f.sp.el[0] }); }
      return;
    }
    if (f.st === 'wind') {
      if (f.move === 'rush' && f.t < .38) { f.vx = Math.cos(a); f.vy = Math.sin(a); f.left = dx < 0; } if (f.t < (f.move === 'jump' ? .3 : f.move === 'rush' ? .62 : .5)) return; f.t = 0; f.st = 'rest'; const far = this.floor > 20;
      switch (f.move) {
        case 'rush': f.st = 'dash'; break; case 'jump': { f.st = 'jump'; const k = Math.min(1, 130 / d); f.vx = dx * k; f.vy = dy * k; break; }
        case 'aim': shoot(a); if (this.floor > 5) { shoot(a + .2); shoot(a - .2); } break; case 'fan3': for (const k of [-.34, 0, .34]) shoot(a + k, 104); break; case 'cross': for (let i = 0; i < 4; i++) shoot(i * 1.5708 + (f.n % 2 ? .785 : 0), 96); break;
        case 'wave': for (let i = 0; i < (far ? 3 : 2); i++) shoot(a + (i - .5) * .5, 100, 1); break; case 'ring': { const n = 16 + Math.min(10, Math.floor(this.floor / 12)); for (let i = 0; i < n; i++) shoot(i / n * 6.283 + f.an, 96); G.fx('shock_ring', f.sp.el[0], f.x, f.y - 6, .3, 1.3, .5, { low: true }); break; } case 'fan': for (let i = -3; i < 4; i++) shoot(a + i * .2, 128); break; case 'spiral': f.st = 'rest'; f.held = 1.6; break;
      } return;
    }
    if (f.st === 'dash') { const s = f.lord ? 300 : 250; const ok = step(f.vx * s * slow * dt, f.vy * s * slow * dt); if (Math.random() < .5) G.bit(f.x, f.y, '#ffffff', 1, 12, 0); if (!ok || f.t > (f.lord ? .62 : .5)) { f.st = 'rest'; f.t = 0; if (!ok) G.shake = 2; } return; }
    if (f.st === 'jump') { const k = Math.min(1, f.t / .62); f.z = Math.sin(k * Math.PI) * 40; const nx = f.x + f.vx * dt / .62, ny = f.y + f.vy * dt / .62; if (nx > (this.ox + .5) * T && nx < (this.ox + this.TW - .5) * T && ny > (this.oy + .8) * T && ny < (this.oy + this.TH - .4) * T) { f.x = nx; f.y = ny; } if (k >= 1) { f.z = 0; if (!G.free(f.x, f.y, 6)) { for (let r = 4; r < 60; r += 4) { let ok = false; for (let i = 0; i < 8; i++) { const X = f.x + Math.cos(i * .785) * r, Y = f.y + Math.sin(i * .785) * r; if (G.free(X, Y, 6)) { f.x = X; f.y = Y; ok = true; break; } } if (ok) break; } } f.st = 'rest'; f.t = 0; G.fx('shock_ring', f.sp.el[0], f.x, f.y - 2, .1, .5, .35, { low: true }); if (this.floor > 10) for (let i = 0; i < 4; i++) shoot(i * 1.5708, 92); } return; }
    if (f.st === 'rest') { if (f.held > 0 && f.lord) { const was = f.held; f.held -= dt; if (Math.floor(was * 9) !== Math.floor(f.held * 9)) { for (const q of [0, 2.094, 4.189]) shoot(f.held * 5 + q, 108); } f.t = 0; return; } if (f.t > (f.kind === 'hop' ? .25 : .5)) { f.st = 'move'; f.cd = f.lord ? rnd(.9, .45) : f.kind === 'hop' ? rnd(.9, .4) : rnd(2, .9); } }
  }
  private orbs(dt: number) {
    const G = this.G, p = G.p; for (const s of this.shots) { s.life -= dt; if (s.wave) { s.wave += dt; const b = s.a! + Math.sin(s.wave * 4) * .7, v = Math.hypot(s.vx, s.vy); s.vx = Math.cos(b) * v; s.vy = Math.sin(b) * v; } s.x += s.vx * dt; s.y += s.vy * dt; if (Math.hypot(s.x - p.x, s.y - (p.y - 10)) < s.r + 4) { if (p.inv <= 0) { this.ouch(s.dmg, Math.atan2(s.vy, s.vx)); s.life = 0; } } else if (!this.inside(s.x, s.y + 10) || G.solid[Math.floor((s.y + 10) / T) * G.W + Math.floor(s.x / T)] === 1) { s.life = 0; G.fx('burst_star', ELS[s.el], s.x, s.y, .1, .3, .16); } } this.shots = this.shots.filter((s) => s.life > 0);
  }
  private pickUp(dt: number) {
    const G = this.G, p = G.p; for (const l of G.loot) { l.t += dt; l.z += l.vz * dt; l.vz -= 240 * dt; if (l.z < 0) { l.z = 0; l.vz *= -.4; l.vx *= .5; l.vy *= .5; } const d = Math.hypot(p.x - l.x, p.y - 8 - l.y); if (l.t > .6 && (l.go || d < 60)) { const k = Math.min(1, dt * (l.go ? 4.6 : 8)); l.x += (p.x - l.x) * k; l.y += (p.y - 8 - l.y) * k; } else if (!G.wall(l.x + l.vx * dt, l.y + l.vy * dt)) { l.x += l.vx * dt; l.y += l.vy * dt; } if (l.t > .5 && d < 15) { l.t = 99; this.run.loot[l.id] = (this.run.loot[l.id] || 0) + l.n; if (l.id === 'vang') { G.st.gold += l.n; F.mark(G.st, 'earn', l.n); } else F.give(G.st.bag, l.id, l.n); if (l.id !== 'vang') G.num(`+${l.n}`, p.x, p.y - 58, '#c8ffb0'); G.snd.coin(Math.floor(rnd(5))); } } G.loot = G.loot.filter((l) => l.t < 90);
  }
  private kneeling(f: Foe, dt: number, d: number) {
    const G = this.G, paper = [...F.PHU].reverse().find((x) => G.st.bag[x.id]);
    if (f.st === 'kneel') { f.left = G.p.x < f.x; if (d < 40 && paper) { f.held += dt; if (f.held > .8) { F.give(G.st.bag, paper.id, -1); f.paper = paper.id; f.yes = Math.random() < F.tameOdds(G.st, f.sp, .1, paper.mul, f.mut, f.lord); f.st = 'seal'; f.t = 0; G.p.cast = .5; G.on.sound('whoosh'); } } else { f.held = Math.max(0, f.held - dt); if (d < 40 && !paper && f.n !== -1) { f.n = -1; G.on.say('Hết phù. Mua ở Tiệm trong nông trại', 'phu0'); } } return; }
    if (f.t > .3 && f.move !== 'on') { f.move = 'on'; G.fx('rune', 'Dương', f.x, f.y - 4, .4, 1.1, 1.5, { vr: 1.6, low: true }); G.fx('bind', f.sp.el[0], f.x, f.y - 10, 1, .5, 1.4, { vr: -3 }); } if (f.t < 1.8) return;
    if (f.yes) { const how = F.keep(G.st, f.sp.id, f.mut); G.fx('heal', 'Dương', f.x, f.y - 12, .5, 1.3, .8); for (let i = 0; i < 3; i++) G.loft('tim', f.x + (i - 1) * 10, f.y - 12 - (i % 2) * 5); G.on.sound(f.mut ? 'rare' : 'tame'); if (how === 'full') G.st.gold += F.foeGold(this.floor) * 5; this.run.tamed.push(f.name); if (G.mate?.b.id !== G.st.mate) { G.mateIn(); if (G.mate) { G.mate.x = f.x; G.mate.y = f.y; } } f.st = 'gone'; G.clearInput(); G.after(); G.on.caught(f.sp.id, f.mut, how); }
    else { f.st = 'gone'; G.fx('swirl', 'Kiếm', f.x, f.y - 10, .8, .2, .4, { vr: 6 }); G.on.sound('fail'); G.on.say(`${f.sp.name} đã thoát đi`, f.paper); G.after(); }
  }

  // ---------- drawing
  back(g: Ctx, cx: number, cy: number) {
    const G = this.G, im = G.art.get(`sky_${G.look}`), { vw, vh } = G; if (!im) { g.fillStyle = '#4a6a8c'; g.fillRect(0, 0, vw, vh); return; } const k = Math.max(vw / 240, vh / 480), w = Math.ceil(240 * k) + 8, h = Math.ceil(480 * k); g.drawImage(im, Math.round(-4 - (w - 8 - vw) / 2 - cx * .04), Math.round((vh - h) / 2), w, h); void cy;
    for (const c of this.clouds) this.cloud(g, c.k, c.x * vw / 200, c.y / 440 * vh, .9, 2);
  }
  private cloud(g: Ctx, k: number, x: number, y: number, a: number, s = 1) { const q = [[0, 0, 96, 44], [98, 8, 64, 30], [163, 16, 36, 18]][k]; g.globalAlpha = a; this.G.art.part(g, `cloud_${this.G.look}`, q[0], q[1], q[2], q[3], x, y, 0, s); g.globalAlpha = 1; }
  // on the stone, under everybody: marks of what is about to fall
  marks(g: Ctx) { const G = this.G; for (const z of this.zones) if (z.t > 0) { const k = z.t / z.life; g.fillStyle = 'rgba(255,60,60,.2)'; G.oval(z.x, z.y, z.r, z.r * .6); g.fillStyle = 'rgba(255,110,80,.5)'; G.oval(z.x, z.y, z.r * k, z.r * .6 * k); }
    for (const f of this.foes) { if (f.st === 'wind' && f.move === 'rush') { g.fillStyle = `rgba(255,80,70,${.18 + .2 * f.t})`; const L = f.lord ? 180 : 122; for (let i = 10; i < L; i += 7) G.oval(f.x + f.vx * i, f.y + f.vy * i, 6, 4); } if (f.st === 'jump') { g.fillStyle = 'rgba(255,90,80,.28)'; const k = 1 - Math.min(1, f.t / .62); G.oval(f.x + f.vx * k, f.y + f.vy * k, f.r + 2, (f.r + 2) * .5); } if (f.st === 'kneel') { G.ring(f.x, f.y, 36, 'rgba(255,240,170,.8)'); G.ring(f.x, f.y, 35, 'rgba(255,240,170,.8)'); if (f.held) { for (const q of [36, 35, 34, 33]) G.ring(f.x, f.y, q, '#ffd35e', f.held / .8); } } }
    if (F.isRest(this.floor) && !this.rested) for (const q of [0, 1]) G.ring(G.W * 8, this.urn - 4, 38 + q + Math.sin(G.t * 2), 'rgba(170,255,210,.9)'); }
  stand(list: { y: number; f: () => void }[]) { for (const f of this.foes) list.push({ y: f.y, f: () => this.drawFoe(f) }); const G = this.G; if (F.isRest(this.floor)) list.push({ y: this.urn + 1, f: () => { for (let i = 0; i < 4; i++) { const k = (G.t * .2 + i / 4) % 1; G.g.fillStyle = `rgba(210,255,230,${.5 * Math.sin(k * 3.14)})`; G.oval(G.W * 8 + Math.sin(k * 7 + i) * 4, this.urn - 38 - k * 34, 1 + k * 3, 1 + k * 2); } } }); }
  private drawFoe(f: Foe) {
    const G = this.G, g = G.g, A = G.art, m = BEAST[f.name], up = G.lift(f.name, f.an) + f.z, t = G.t; if (f.st === 'in') { if (f.t < 0) return; const k = clamp(f.t / .7, 0, 1), im = A.fx('rune', f.sp.el[0]); g.globalAlpha = 1 - k * .6; if (im) { g.save(); g.translate(Math.round(f.x), Math.round(f.y)); g.scale(.9, .42); g.rotate(f.t * 4); g.drawImage(im, -24, -24); g.restore(); } g.globalAlpha = 1; A.beast(g, f.name, 0, f.x, f.y - Math.round((1 - k) * 14), f.left, k < .6, Math.max(.1, k), Math.max(.1, k)); return; }
    G.shade(f.x, f.y, m[0] * .34);
    if (f.st === 'seal') { if (f.t < .3) { const u = f.t / .3; A.beast(g, f.name, 0, f.x, f.y, f.left); A.item(g, f.paper, G.p.x + (f.x - G.p.x) * u, G.p.y - 20 + (f.y - 12 - G.p.y + 20) * u - Math.sin(u * 3.14) * 14, u * 8, .9); return; } const k = clamp((f.t - .3) / 1.5, 0, 1), s = k > .8 ? (f.yes ? Math.max(.05, 1 - (k - .8) * 4.6) : 1) : 1 - .18 * Math.abs(Math.sin(k * 9.42)); A.beast(g, f.name, 0, f.x, f.y, f.left, Math.floor(f.t * 7) % 4 === 0, s, s); return; }
    if (f.st === 'kneel') { A.beast(g, f.name, 6, f.x, f.y + 1, f.left, false, 1, .92); A.item(g, 'tim', f.x, f.y - m[2] - 10 + Math.round(Math.sin(t * 2.6) * 2), 0, .8); return; }
    const go = f.st === 'move', slow = m[3] === 'fly' || f.cold > 0 ? 6 : 7, fr = f.st === 'wind' ? 6 : f.st === 'dash' || f.st === 'jump' ? 7 : go || m[3] === 'fly' ? 2 + Math.floor(f.an * slow) % 4 : Math.floor(f.an * 1.6) % 2;
    A.beast(g, f.name, fr, f.x + (f.st === 'wind' ? Math.floor(f.t * 18) % 2 : 0), f.y - up, f.left, f.flash > 0 || (f.st === 'wind' && f.t > .4 && Math.floor(f.t * 14) % 2 === 0)); if (f.mut && Math.random() < .08) G.bit(f.x + rnd(12, -12), f.y - rnd(m[2]), '#d8b8ff', 1, 6, -12);
    if (f.hp < f.max && !f.lord) { const w = 22, X = Math.round(f.x - w / 2), y = Math.round(f.y - up - m[2] - 6); g.fillStyle = '#22162e'; g.fillRect(X - 1, y - 1, w + 2, 5); g.fillStyle = '#5c2438'; g.fillRect(X, y, w, 3); g.fillStyle = '#ff6a6a'; g.fillRect(X, y, Math.max(1, Math.round(w * f.hp / f.max)), 3); g.fillStyle = '#ffb0a0'; g.fillRect(X, y, Math.max(1, Math.round(w * f.hp / f.max)), 1); }
  }
  hero(row: number, left: boolean) {
    const G = this.G, g = G.g, p = G.p, t = G.t, sword = () => { const k = Math.sin(t * 1.7); G.art.part(g, 'shots', this.el * 30, 0, 30, 11, p.x + (left ? 15 : -15), p.y - 24 + k * 2, -Math.PI / 2 + (left ? -.16 : .16), .8); }; if (p.cast < .1 && p.dir !== 'u') sword();
    if (p.inv > 0 && p.inv < .78 && Math.floor(t * 14) % 3 === 0) g.globalAlpha = .45; const col = p.cast > 0 && !p.moving ? (p.cast > .15 ? 15 : 14) : p.moving ? 4 + Math.floor(p.an) % 6 : Math.floor(t * 2.4) % 4; G.art.hero(g, G.who, col, row, p.x, p.y, left, p.flash > 0); g.globalAlpha = 1; if (p.cast < .1 && p.dir === 'u') sword();
    if (this.lv('vong')) { const n = this.lv('vong') + 1; for (let i = 0; i < n; i++) { const a = this.orbit + i / n * 6.283; G.art.part(g, 'shots', 120, 0, 30, 11, p.x + Math.cos(a) * 46, p.y - 12 + Math.sin(a) * 38, a + 1.57, .9); } } if (this.shield) { const im = G.art.fx('shield', 'Dương'); g.globalAlpha = .35 + .1 * Math.sin(t * 3); if (im) G.spin(im, p.x, p.y - 15, 0, .86, .9); g.globalAlpha = 1; }
    const w = 46, X = Math.round(p.x - w / 2), y = Math.round(p.y - 52), k = Math.max(0, this.hp / this.maxHp); g.fillStyle = '#22162e'; g.fillRect(X - 2, y - 2, w + 4, 10); g.fillStyle = '#3a3050'; g.fillRect(X, y, w, 6); g.fillStyle = k < .3 ? '#ff7a4a' : '#6fdc7a'; g.fillRect(X, y, Math.round(w * k), 6); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(X, y, Math.round(w * k), 2);
  }
  air(g: Ctx) {
    const G = this.G; for (const b of this.blades) { const a = Math.atan2(b.vy, b.vx); if (b.el >= 10) G.art.part(g, 'shots', (b.el - 10) * 14, 11, 14, 14, b.x, b.y, 0, .8); else G.art.part(g, 'shots', b.el * 30, 0, 30, 11, b.x, b.y, a, 1.1); }
    for (const s of this.shots) { const k = 1 + Math.sin(G.t * 9 + s.x) * .08; G.art.part(g, 'shots', s.el * 14, 11, 14, 14, s.x, s.y, 0, k * 1.12); } for (const r of this.rain) if (r.t > 0 && r.t < .42) G.art.part(g, 'shots', 120, 0, 30, 11, r.x, r.y - 14 - Math.max(0, 1 - r.t / .36) * 120, 1.57, 1);
  }
  veil(g: Ctx, cx: number, cy: number) { const { vw, vh, t } = this.G, k = F.regionOf(this.floor).dark; g.setTransform(1, 0, 0, 1, 0, 0); if (k > .2) { g.fillStyle = `rgba(20,16,70,${k * .3})`; g.fillRect(0, 0, vw, vh); } for (let i = 0; i < 3; i++) this.cloud(g, i, ((t * (7 + i * 3) + i * 190) % (vw + 260)) - 120, vh - 22 + (i % 2) * 14 - (cy % 1), .8, 2); void cx; void SCENE; }
}
