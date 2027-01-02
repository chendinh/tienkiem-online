// The music of Nông Trại Tu Tiên: six short pieces written for it, in D major pentatonic, played live by four instruments made here with the Web Audio API
// (zither, bamboo flute, a soft choir of strings, bass) and a drum for the terraces. Each land has its own piece; on a change one fades out while the next comes in.
// A note is "step:beats", where step counts up the scale from D3 (5 is D4, 10 is D5); "-" is a rest. Bars have four beats, parts have eight bars.
import type { Tune } from '@/lib/world';
const SEMI = [0, 2, 4, 7, 9];
export const hz = (i: number) => 146.83 * 2 ** (Math.floor(i / 5) + SEMI[((i % 5) + 5) % 5] / 12);
type Lead = 'flute' | 'zither' | 'both';
type Part = { lead: Lead; song: string; chords: string };
type Piece = { bpm: number; arp: (number | null)[]; arpVol: number; pad: number; bass: number; drum?: 1; shift?: number; parts: Part[] };
const CHORD: Record<string, [number, number, number]> = { D: [0, 2, 3], B: [-1, 0, 2], A: [-2, 1, 3], E: [1, 3, 4] };
const S = {
  homeA: '8:1.5 9:.5 10:1 9:1 | 8:1 7:.5 6:.5 5:2 | 6:1.5 7:.5 8:1 9:1 | 8:4 | 10:1.5 11:.5 12:1 11:1 | 10:1 9:.5 8:.5 9:2 | 8:1 7:1 6:1 8:1 | 5:4',
  homeB: '12:2 11:1 10:1 | 11:1.5 10:.5 9:2 | 10:1 9:.5 8:.5 7:1 8:1 | 9:4 | 12:1 13:1 12:.5 11:.5 10:1 | 11:1.5 12:.5 10:2 | 9:1 10:.5 9:.5 8:1 6:1 | 8:4',
  homeC: '5:1 6:.5 7:.5 8:2 | 9:1 8:.5 7:.5 6:2 | 7:1 8:1 10:1 9:1 | 8:4 | 10:.5 11:.5 12:1 10:2 | 9:.5 10:.5 11:1 9:2 | 8:1 9:.5 8:.5 7:1 6:1 | 5:4',
  townA: '10:.5 11:.5 10:.5 9:.5 8:1 8:1 | 9:.5 10:.5 9:.5 8:.5 7:2 | 8:.5 9:.5 10:.5 12:.5 11:1 10:1 | 11:3 -:1 | 12:.5 11:.5 10:.5 11:.5 12:1 10:1 | 11:.5 10:.5 9:.5 10:.5 11:1 9:1 | 10:.5 9:.5 8:.5 7:.5 6:1 9:1 | 8:3 -:1',
  townB: '13:1 12:.5 11:.5 12:2 | 11:1 10:.5 9:.5 10:2 | 9:.5 9:.5 10:.5 11:.5 12:1 11:1 | 10:1 9:1 8:2 | 13:1 12:.5 13:.5 14:1 13:1 | 12:1 11:.5 10:.5 11:2 | 12:.5 11:.5 10:.5 9:.5 8:.5 9:.5 11:1 | 10:3 -:1',
  highA: '5:3 6:1 | 8:4 | 9:2 8:1 6:1 | 8:4 | 10:3 11:1 | 12:2 11:1 10:1 | 9:2 10:1 8:1 | 9:4',
  highB: '12:3 13:1 | 12:2 10:2 | 11:2 10:1 9:1 | 10:4 | 9:1 10:1 12:2 | 11:2 9:2 | 8:2 6:1 7:1 | 5:4',
  stillA: '-:1 10:2 9:1 | 8:3 -:1 | -:1 7:1 8:1 6:1 | 5:4 | -:1 12:2 11:1 | 10:2 9:2 | -:1 8:1 9:1 7:1 | 8:4',
  stillB: '-:2 13:2 | 12:1 11:1 10:2 | -:1 9:1 10:1 8:1 | 9:4 | -:2 11:2 | 10:1 9:1 8:2 | 6:1 7:1 8:1 6:1 | 5:4',
  flyA: '10:2 12:1 13:1 | 14:3 13:1 | 12:1.5 13:.5 12:1 11:1 | 12:4 | 11:2 12:1 13:1 | 15:3 14:1 | 13:1.5 12:.5 11:1 12:1 | 13:4',
  flyB: '15:2 14:1 13:1 | 14:2 12:2 | 13:1.5 12:.5 11:1 10:1 | 11:4 | 12:2 13:1 14:1 | 15:2 17:2 | 16:1.5 15:.5 13:1 14:1 | 15:4',
  warA: '5:.5 6:.5 8:1 9:.5 8:.5 6:1 | 8:.5 9:.5 10:1 9:1 8:1 | 10:.5 11:.5 12:1 11:.5 10:.5 9:1 | 10:1 9:.5 8:.5 9:2 | 12:1 11:.5 10:.5 11:1 9:1 | 10:.5 9:.5 8:1 9:.5 8:.5 6:1 | 8:.5 6:.5 8:.5 9:.5 10:1 11:1 | 10:3 -:1',
  warB: '10:2 8:1 9:1 | 10:1 11:1 12:2 | 11:1.5 10:.5 9:1 8:1 | 9:4 | 12:2 10:1 11:1 | 12:1 13:1 14:2 | 13:1.5 12:.5 11:1 9:1 | 10:4',
};
export const PIECES: Record<Tune, Piece> = {
  home: { bpm: 78, arp: [0, 2, 3, 4, 5, 4, 3, 2], arpVol: .15, pad: .8, bass: .5, parts: [{ lead: 'flute', song: S.homeA, chords: 'D B E A D B A D' }, { lead: 'flute', song: S.homeB, chords: 'B E D B D A E A' }, { lead: 'zither', song: S.homeC, chords: 'D E D A D B A D' }, { lead: 'both', song: S.homeA, chords: 'D B E A D B A D' }] },
  town: { bpm: 104, arp: [0, 3, 4, 3, 1, 4, 5, 4], arpVol: .14, pad: .45, bass: .7, drum: 1, parts: [{ lead: 'zither', song: S.townA, chords: 'D B D A D E B A' }, { lead: 'flute', song: S.townB, chords: 'D B E A D A E D' }, { lead: 'both', song: S.townA, chords: 'D B D A D E B A' }, { lead: 'flute', song: S.townB, chords: 'D B E A D A E D' }] },
  high: { bpm: 66, arp: [0, null, 3, null, 4, null, 5, 4], arpVol: .15, pad: 1.15, bass: .7, parts: [{ lead: 'flute', song: S.highA, chords: 'D A B A D B E E' }, { lead: 'both', song: S.highB, chords: 'D B A D E A B D' }] },
  still: { bpm: 58, arp: [0, null, 3, 4, null, 5, null, 3], arpVol: .16, pad: 1, bass: .35, parts: [{ lead: 'zither', song: S.stillA, chords: 'B A D D B D E A' }, { lead: 'flute', song: S.stillB, chords: 'D B A E A B E D' }] },
  fly: { bpm: 96, arp: [0, 2, 3, 4, 5, 3, 4, 2], arpVol: .17, pad: 1.1, bass: .6, shift: -5, parts: [{ lead: 'both', song: S.flyA, chords: 'D B D A E B A D' }, { lead: 'flute', song: S.flyB, chords: 'D E B A D B A D' }] },
  war: { bpm: 126, arp: [0, 3, 0, 4, 0, 3, 5, 4], arpVol: .14, pad: .6, bass: .9, drum: 1, parts: [{ lead: 'zither', song: S.warA, chords: 'B D E A D B A B' }, { lead: 'both', song: S.warB, chords: 'B D A E B D A B' }] },
};
export type Note = { at: number; i: number; len: number };
export const readSong = (song: string): Note[] => { let at = 0; return song.replace(/\|/g, ' ').split(/\s+/).filter(Boolean).flatMap((w) => { const [s, b] = w.split(':'), len = Number(b), n = { at, i: Number(s), len }; at += len; return s === '-' ? [] : [n]; }); };
export const songLength = (song: string) => song.replace(/\|/g, ' ').split(/\s+/).filter(Boolean).reduce((a, w) => a + Number(w.split(':')[1]), 0);

type Bus = { g: GainNode; wet: GainNode };
export class Band {
  private now: Tune | null = null; private bus: Bus | null = null; private part = 0; private beat = 0; private next = 0; private left = new Map<Tune, [number, number]>(); private notes = new Map<string, Note[]>();
  constructor(private c: AudioContext, private out: AudioNode, private room: AudioNode, private noise: AudioBuffer, private string: (i: number) => AudioBuffer) {}
  get playing() { return this.now; }
  play(t: Tune | null) {
    if (t === this.now) return; const c = this.c, o = this.bus; if (this.now) this.left.set(this.now, [this.part, Math.floor(this.beat / 16) * 16]); if (o) { for (const g of [o.g, o.wet]) { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, .5); } setTimeout(() => { o.g.disconnect(); o.wet.disconnect(); }, 5000); }
    this.now = t; this.bus = null; if (!t) return; const g = c.createGain(), wet = c.createGain(); g.gain.value = 0; wet.gain.value = 0; g.gain.setTargetAtTime(1, c.currentTime, .7); wet.gain.setTargetAtTime(1, c.currentTime, .7); g.connect(this.out); wet.connect(this.room); this.bus = { g, wet }; [this.part, this.beat] = this.left.get(t) || [0, 0]; this.next = c.currentTime + .25;
  }
  /** Writes the next half second. Called a few times a second. */
  tick() {
    const c = this.c; if (!this.now || !this.bus || c.state !== 'running') return; const P = PIECES[this.now], spb = 60 / P.bpm; if (this.next < c.currentTime - .5) this.next = c.currentTime + .1;
    while (this.next < c.currentTime + .6) {   // half a beat at a time
      const part = P.parts[this.part % P.parts.length], t = this.next, b = this.beat, bar = Math.floor(b / 4), ch = CHORD[part.chords.split(' ')[bar % 8]], tones = [...ch, ...ch.map((x) => x + 5)], step = Math.round((b % 4) * 2);
      if (step === 0) { this.pad(ch, t, 4 * spb, P.pad); this.bassNote(ch[0], t, spb * 1.8, .17 * P.bass); } if (step === 4) this.bassNote(ch[0] + (bar % 2 ? 5 : 0), t, spb * 1.4, .1 * P.bass);
      const a = P.arp[step]; if (a !== null) this.pluck(tones[a] + (tones[a] < 0 ? 5 : 0), t + Math.random() * .012, P.arpVol * (step % 4 === 0 ? 1 : .72) * (.86 + Math.random() * .2)); if (P.drum) this.drum(step, bar, t, this.now === 'war');
      let N = this.notes.get(part.song); if (!N) this.notes.set(part.song, N = readSong(part.song)); for (const n of N) if (n.at >= b && n.at < b + .5) { const at = t + (n.at - b) * spb + Math.random() * .008, sh = P.shift || 0; if (part.lead !== 'zither') this.flute(n.i + sh, at, n.len * spb, part.lead === 'both' ? .075 : .095); if (part.lead !== 'flute') { this.pluck(n.i, at, .36); if (n.len >= 2) this.pluck(n.i - 5, at + .03, .16); } }
      this.next += spb / 2; this.beat += .5; if (this.beat >= 32) { this.beat = 0; this.part = (this.part + 1) % P.parts.length; }
    }
  }
  private send(n: AudioNode, wet = 1) { n.connect(this.bus!.g); if (wet) { const w = this.c.createGain(); w.gain.value = wet; n.connect(w); w.connect(this.bus!.wet); } }
  private pluck(i: number, t: number, vol: number) { const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = this.string(Math.max(0, Math.min(22, i))); g.gain.value = vol; s.connect(g); this.send(g, 1); s.start(t); }
  // a bamboo flute: a round tone that starts with a little breath and begins to tremble once it is held
  private flute(i: number, t: number, len: number, vol: number) {
    const c = this.c, f = hz(i), g = c.createGain(), lp = c.createBiquadFilter(), L = Math.max(.16, len * .96), lfo = c.createOscillator(), dep = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = Math.min(5200, f * 4.5); lfo.frequency.value = 5.1; dep.gain.setValueAtTime(0, t); dep.gain.linearRampToValueAtTime(len > .6 ? f * .0065 : 0, t + Math.min(L, .9)); lfo.connect(dep); lfo.start(t); lfo.stop(t + L + .3);
    for (const [m, v, type] of [[1, 1, 'sine'], [2, .24, 'sine'], [1, .22, 'triangle'], [3, .07, 'sine']] as [number, number, OscillatorType][]) { const o = c.createOscillator(), q = c.createGain(); o.type = type; o.frequency.setValueAtTime(f * m * .985, t); o.frequency.exponentialRampToValueAtTime(f * m, t + .07); dep.connect(o.frequency); q.gain.value = v; o.connect(q); q.connect(lp); o.start(t); o.stop(t + L + .3); }
    const n = c.createBufferSource(), nb = c.createBiquadFilter(), ng = c.createGain(); n.buffer = this.noise; nb.type = 'bandpass'; nb.frequency.value = f * 2; nb.Q.value = 3; ng.gain.setValueAtTime(.5, t); ng.gain.exponentialRampToValueAtTime(.05, t + .14); n.connect(nb); nb.connect(ng); ng.connect(lp); n.start(t, Math.random()); n.stop(t + L + .1);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .075); g.gain.linearRampToValueAtTime(vol * .78, t + Math.max(.09, L * .7)); g.gain.linearRampToValueAtTime(.0001, t + L + .16); lp.connect(g); this.send(g, 1.3);
  }
  private pad(ch: number[], t: number, len: number, vol: number) { const c = this.c, lp = c.createBiquadFilter(), g = c.createGain(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(420, t); lp.frequency.linearRampToValueAtTime(820, t + len * .5); lp.frequency.linearRampToValueAtTime(420, t + len + .8); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.021 * vol, t + Math.min(1.1, len * .4)); g.gain.setValueAtTime(.021 * vol, t + len * .8); g.gain.linearRampToValueAtTime(.0001, t + len + .9); for (const i of [ch[0] + 5, ch[1] + 5, ch[2] + 5]) for (const d of [-5, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(i); o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + len + 1); } lp.connect(g); this.send(g, .9); }
  private bassNote(i: number, t: number, len: number, vol: number) { const c = this.c, o = c.createOscillator(), h = c.createOscillator(), hg = c.createGain(), g = c.createGain(); o.frequency.value = hz(i) / 2; h.type = 'triangle'; h.frequency.value = hz(i); hg.gain.value = .4; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g); h.connect(hg); hg.connect(g); this.send(g, .15); for (const x of [o, h]) { x.start(t); x.stop(t + len + .05); } }
  private drum(step: number, bar: number, t: number, war: boolean) {
    const c = this.c, hit = (f: number, v: number, l: number) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .42, t + l); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + l); o.connect(g); this.send(g, .5); o.start(t); o.stop(t + l + .02); }, tick = (v: number) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = 'highpass'; b.frequency.value = 5200; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + .05); s.connect(b); b.connect(g); this.send(g, .2); s.start(t, Math.random()); s.stop(t + .06); };
    if (war) { if (step === 0 || step === 3 || step === 6) hit(128, step ? .2 : .32, .34); if (bar % 4 === 3 && step > 3) hit(170 + step * 12, .2, .18); tick(step % 2 ? .035 : .018); } else { if (step === 0 || (step === 5 && bar % 2)) hit(150, .11, .2); if (step % 2 === 1) tick(.02); if (step === 4) hit(520, .035, .05); }
  }
}
