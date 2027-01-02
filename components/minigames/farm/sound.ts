// The sounds of the farm, all made here with the Web Audio API: a plucked zither for every herb picked, coins, pops, blades, and the air of the place
// (waterfall, birds, crickets, rain). The notes keep to D major pentatonic like the game's own music, so anything played together agrees.
import type { Tune } from '@/lib/world';
import { Band, hz, PIECES, readSong } from './music';
const SEMI = [0, 2, 4, 7, 9], SONG = PIECES.home.parts.flatMap((p) => readSong(p.song).map((n) => n.i));   // the notes of the farm's own piece

export class FarmSound {
  private c: AudioContext | null = null; private out!: GainNode; private room!: GainNode; private strings = new Map<number, AudioBuffer>(); private noise!: AudioBuffer; private air: Record<'fall' | 'wind' | 'rain', GainNode> | null = null; private last: Record<string, number> = {}; private bird = 3; private song = 0; private step = 7;
  private band: Band | null = null; private tune: Tune | null = null; private beat = 0; private bar!: GainNode;
  constructor(private quiet: () => boolean, private silent: () => boolean = () => false) {}
  /** The piece for this place. It starts with the first touch if nothing may sound yet. */
  play(t: Tune | null) { this.tune = t; this.hear(); }
  /** After the music was turned on or off. */
  hear() { this.band?.play(this.silent() ? null : this.tune); }
  /** Browsers allow sound only after a touch: call from one. */
  wake() {
    if (this.c) { if (this.c.state !== 'running' && !document.hidden) this.c.resume?.(); return; } if (this.quiet() && this.silent()) return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext, c = new AC(); this.c = c; this.out = c.createGain(); this.out.gain.value = .5; const lim = c.createDynamicsCompressor(); this.out.connect(lim); lim.connect(c.destination);
      const n = c.sampleRate * 2; this.noise = c.createBuffer(1, n, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      // a soft hall
      const ir = c.createBuffer(2, Math.floor(c.sampleRate * 1.7), c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3.2; } const hall = c.createConvolver(); hall.buffer = ir; this.room = c.createGain(); this.room.gain.value = .32; this.room.connect(hall); hall.connect(this.out);
      const bed = (type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(this.out); s.start(); return g; };
      this.bar = c.createGain(); this.bar.gain.value = 1.7; this.bar.connect(this.out); const hw = c.createGain(); hw.gain.value = 1.5; hw.connect(this.room); this.band = new Band(c, this.bar, hw, this.noise, (i) => this.string(i)); this.beat = window.setInterval(() => this.band?.tick(), 150); this.hear();
      this.air = { fall: bed('bandpass', 900, .5), wind: bed('lowpass', 260, .7), rain: bed('highpass', 2600, .3) };
    } catch { this.c = null; }
  }
  rest(on: boolean) { if (on) this.c?.suspend?.(); else if (!document.hidden) this.c?.resume?.(); }
  end() { clearInterval(this.beat); this.band = null; this.c?.close?.(); this.c = null; }
  private ok(k: string, gap: number) { if (!this.c || this.c.state !== 'running' || this.quiet()) return false; const t = this.c.currentTime; if (t - (this.last[k] ?? -9) < gap) return false; this.last[k] = t; return true; }
  // a string: a burst of noise going round and losing its edge (Karplus-Strong), made once for each pitch
  private string(i: number) {
    let b = this.strings.get(i); const c = this.c!; if (b) return b; const sr = c.sampleRate, N = Math.max(2, Math.round(sr / hz(i))), len = Math.floor(sr * 1.5); b = c.createBuffer(1, len, sr); const o = b.getChannelData(0), ring = new Float32Array(N); let lp = 0; for (let k = 0; k < N; k++) { lp += ((Math.random() * 2 - 1) - lp) * .55; ring[k] = lp; }
    for (let k = 0, p = 0; k < len; k++) { const q = (p + 1) % N, v = (ring[p] + ring[q]) * .4985; o[k] = ring[p] * Math.min(1, (len - k) / (sr * .2)); ring[p] = v; p = q; } this.strings.set(i, b); return b;
  }
  /** One note; i counts up the pentatonic scale from D3. */
  pluck(i: number, vol = .5, after = 0) { if (!this.c || this.c.state !== 'running' || this.quiet()) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.string(Math.max(0, Math.min(22, i))); g.gain.value = vol; s.connect(g); g.connect(this.out); g.connect(this.room); s.start(c.currentTime + after); }
  private tone(f0: number, f1: number, len: number, vol: number, type: OscillatorType = 'sine', after = 0) { const c = this.c!, t = c.currentTime + after, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + len + .02); }
  private hush(f0: number, f1: number, len: number, vol: number, q = 1) { const c = this.c!, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(b); b.connect(g); g.connect(this.out); s.start(t, Math.random()); s.stop(t + len + .02); }
  /** The n-th herb of one sweep: the tune climbs, then dances at the top. */
  pick(n: number) { const i = n < 12 ? 5 + n : 12 + [0, 2, 4, 3, 5, 4, 2, 1][n % 8]; this.pluck(i, .46); if (n % 5 === 4) this.pluck(i - 5, .3, .02); }
  sow(n: number) { if (this.ok('sow', .03)) { this.tone(360 + (n % 6) * 46, 200, .07, .16); this.hush(1500, 3200, .1, .05, 2); } }
  coin(n: number) { if (this.ok('coin', .03)) { const f = 1320 * 2 ** (SEMI[n % 5] / 12); this.tone(f, f, .14, .1, 'triangle'); this.tone(f * 1.5, f * 1.5, .22, .07, 'triangle', .04); } }
  knock() { if (this.ok('knock', .05)) { this.tone(190, 80, .12, .3, 'triangle'); this.hush(900, 300, .09, .16); } }
  set() { if (this.ok('set', .05)) { this.tone(260, 130, .1, .26); this.pluck(8, .4, .03); this.pluck(10, .34, .1); } }
  heart() { if (this.ok('heart', .1)) { this.pluck(12, .32); this.pluck(14, .3, .08); } }
  bloom() { if (this.ok('bloom', .22)) this.pluck(15 + Math.floor(Math.random() * 5), .12); }
  /** One note in the voice of an element: gold a bell, wood the zither, water a drop that sinks, fire two quick strings, earth a block of wood. */
  note(el: string, i: number, vol = .4, after = 0) {
    if (!this.c || this.c.state !== 'running' || this.quiet()) return; const f = hz(i);
    if (el === 'K') { this.tone(f * 2, f * 1.998, 1.1, vol * .2, 'sine', after); this.tone(f * 5.52, f * 5.5, .34, vol * .06, 'sine', after); this.pluck(i, vol * .5, after); } else if (el === 'T') { this.tone(f * 2.12, f * 2, .5, vol * .3, 'sine', after); this.tone(f * 2, f * 2, .5, vol * .1, 'sine', after + .19); this.pluck(i, vol * .3, after); }
    else if (el === 'H') { this.pluck(i + 5, vol * .6, after); this.pluck(i, vol * .5, after + .055); } else if (el === 'O') { this.tone(f, f * .996, .42, vol * .5, 'sine', after); this.tone(f * 3.98, f * 3.9, .09, vol * .16, 'triangle', after); } else this.pluck(i, vol, after);
  }
  private tune_ = 0; private due = 0;
  /** Picking plays a song: each herb gives the next note of it, in its own voice, never faster than the song can bear. */
  harvest(el: string) {
    if (!this.c || this.c.state !== 'running') return; const t = this.c.currentTime; if (t - this.due > 4) this.tune_ = Math.floor(this.tune_ / 29) * 29; const at = Math.max(t, this.due); if (at - t > .5) return; this.due = at + .125; const i = SONG[this.tune_++ % SONG.length]; this.note(el[0], i, .44, at - t); if (el.length > 1) this.note(el[1], i - 5 < 3 ? i + 5 : i - 5, .22, at - t + .03);
  }
  /** A little bell of bronze. */
  bell(i: number, vol = .24) { if (!this.c || this.c.state !== 'running' || this.quiet()) return; const f = hz(i); this.tone(f, f * .999, 1.5, vol * .5); this.tone(f * 2.76, f * 2.75, .7, vol * .16); this.tone(f * 5.4, f * 5.38, .28, vol * .07); this.pluck(i, vol * .7); }
  squeak() { if (this.ok('squeak', .2)) { this.tone(620, 1250, .11, .14, 'triangle'); this.tone(900, 1500, .09, .1, 'triangle', .13); } }
  shoot() { if (this.ok('shoot', .07)) this.hush(2600 + Math.random() * 500, 1100, .09, .055, 1.6); }
  hit() { if (this.ok('hit', .045)) this.tone(300 + Math.random() * 80, 130, .05, .1, 'triangle'); }
  fell(n: number) { if (this.ok('fell', .05)) { this.pluck(5 + n % 11, .3); this.hush(700, 180, .16, .12); } }
  hurt() { if (this.ok('hurt', .2)) { this.tone(170, 60, .22, .4, 'sawtooth'); this.hush(500, 120, .2, .3); } }
  boom() { if (this.ok('boom', .12)) { this.tone(110, 38, .4, .5); this.hush(300, 70, .35, .3); } }
  /** Up onto the sword, and down on land again. */
  lift() { if (this.ok('lift', .3)) { this.hush(300, 1900, .55, .16, .8); for (const [k, i] of [5, 7, 10, 12].entries()) this.pluck(i, .24, k * .06); } }
  down() { if (this.ok('down', .3)) { this.tone(150, 70, .14, .26); this.hush(1200, 400, .16, .07); this.pluck(5, .26, .02); } }
  /** The great fish, far below. */
  whale() { if (this.ok('whale', 12)) { this.tone(98, 147, 1.6, .1); this.tone(147, 92, 2.4, .1, 'sine', 1.5); this.tone(294, 196, 2, .025, 'triangle', 1.7); } }
  /** The air of the place. near: how close the waterfall is, 0 to 1. calm: sitting in meditation, when the zither plays by itself. */
  around(dt: number, o: { near: number; night: boolean; rain: boolean; calm: boolean; sky: boolean; high?: boolean }) {
    if (!this.c || !this.air || this.c.state !== 'running') return; const mute = this.quiet(), t = this.c.currentTime, to = (g: GainNode, v: number) => g.gain.setTargetAtTime(mute ? 0 : v, t, .5); to(this.air.fall, o.sky ? 0 : .012 + .1 * o.near ** 2); to(this.air.wind, o.sky ? .1 : o.high ? .2 : .05); to(this.air.rain, o.rain && !o.sky ? .05 : 0); if (mute || o.sky || o.high) return;
    this.bird -= dt; if (this.bird < 0) { if (o.night) { for (let i = 0; i < 4; i++) this.tone(4300, 4200, .035, .018, 'square', i * .06); this.bird = 1 + Math.random() * 2.4; } else if (!o.rain) { const f = 2100 + Math.random() * 1300, n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) this.tone(f * (1 + .12 * (i % 2)), f * (1.25 - .2 * (i % 2)), .09, .03, 'sine', i * .13); this.bird = 3 + Math.random() * 6; } else this.bird = 2; }
    this.song -= dt; if (this.song < 0) { if (o.calm && !this.band?.playing) { this.step = Math.max(3, Math.min(15, this.step + Math.round(Math.random() * 4 - 2))); this.pluck(this.step, .34); if (Math.random() < .35) this.pluck(Math.max(0, this.step - 5), .22, .01); this.song = [.42, .42, .84, 1.26][Math.floor(Math.random() * 4)]; } else this.song = .3; }
  }
}
