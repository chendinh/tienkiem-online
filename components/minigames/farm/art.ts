// The pixel sheets of Nông Trại Tu Tiên (public/art/pixel, made by scripts/gen-pixel-*.py) and how to draw from them.
import beasts from '@/public/art/pixel/beasts.json';
import decor from '@/public/art/pixel/decor.json';
import scene from '@/public/art/pixel/scene.json';

export const V = '?v=7';   // the sheets are kept a week by browsers: a redrawn set needs a new number
export type Ctx = CanvasRenderingContext2D;
export type Kind = 'walk' | 'fly' | 'wave' | 'swim' | 'crawl' | 'hop';
export const BEAST = beasts as unknown as Record<string, [number, number, number, Kind]>;   // width, height, ground line, way of moving
export const SCENE = scene as unknown as { things: Record<string, number[]>; build: Record<string, number[]>; world: Record<string, number[]>; size: Record<string, number[]>; skills: string[]; herbs: string[]; items: string[]; fx: string[] };
export const DECO = decor as unknown as { decor: Record<string, number[]>; size: number[]; floors: string[] };
export const EL_COLOR: Record<string, [string, string, string]> = {   // deep, plain, light
  Kim: ['#a8702a', '#f2c84a', '#fff6c0'], Mộc: ['#1f7a4a', '#5cd07a', '#dcffc8'], Thủy: ['#1f5ab8', '#5ab4ff', '#e0f6ff'], Hỏa: ['#b02a1c', '#ff7a30', '#ffe89a'],
  Thổ: ['#6a4426', '#c9904e', '#ffe2b0'], Lôi: ['#5a2ab0', '#a878ff', '#f2e4ff'], Âm: ['#262a78', '#6a6cf0', '#cfd4ff'], Dương: ['#d07a1c', '#ffcf4a', '#fffbe0'], Kiếm: ['#2f7ab0', '#a4e4ff', '#ffffff'], Máu: ['#9a1c3c', '#ff5a6a', '#ffe0e0'],
};
export const canvas = (w: number, h: number): [HTMLCanvasElement, Ctx] => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.imageSmoothingEnabled = false; return [c, g]; };

export class Art {
  private pics = new Map<string, HTMLImageElement>(); private waits = new Map<string, Promise<void>>(); private tints = new Map<string, HTMLCanvasElement>(); private whites = new Map<string, HTMLCanvasElement>();
  constructor(private base: string) {}
  load(...names: string[]): Promise<unknown> {
    return Promise.all(names.map((n) => {
      let p = this.waits.get(n);
      if (!p) { p = new Promise<void>((ok) => { const im = new Image(); im.onload = () => { this.pics.set(n, im); ok(); }; im.onerror = () => { this.waits.delete(n); ok(); }; im.src = `${this.base}/${n}.png${V}`; }); this.waits.set(n, p); }
      return p;
    }));
  }
  get(n: string) { return this.pics.get(n); }
  thing(g: Ctx, look: string, k: string, x: number, y: number) { const r = SCENE.things[k], im = this.get(`things_${look}`); if (r && im) g.drawImage(im, r[0], r[1], r[2], r[3], Math.round(x - r[2] / 2), Math.round(y - r[3]), r[2], r[3]); }
  build(g: Ctx, k: string, x: number, y: number) { const r = SCENE.build[k], im = this.get('build'); if (r && im) g.drawImage(im, r[0], r[1], r[2], r[3], Math.round(x - r[2] / 2), Math.round(y - r[3]), r[2], r[3]); }
  /** A piece from the bazaar, its foot at (x, y). */
  piece(g: Ctx, k: string, x: number, y: number, flip = false) { const r = DECO.decor[k], im = this.get('decor'); if (!r || !im) return; x = Math.round(x); y = Math.round(y); if (flip) { g.save(); g.translate(x, 0); g.scale(-1, 1); g.drawImage(im, r[0], r[1], r[2], r[3], -Math.round(r[2] / 2), y - r[3], r[2], r[3]); g.restore(); } else g.drawImage(im, r[0], r[1], r[2], r[3], x - Math.round(r[2] / 2), y - r[3], r[2], r[3]); }
  item(g: Ctx, id: string, x: number, y: number, rot = 0, s = 1) {
    if (id[1] === ':' && id[0] === 'd') { const r = DECO.decor[id.slice(2)], im = this.get('decor'); if (r && im) { const z = Math.min(1, 24 / Math.max(r[2], r[3])) * s; g.drawImage(im, r[0], r[1], r[2], r[3], Math.round(x - r[2] * z / 2), Math.round(y - r[3] * z / 2), Math.round(r[2] * z), Math.round(r[3] * z)); } return; }
    const [k, v] = id.split(':'), herb = k === 'h' || k === 'H', im = this.get(herb ? 'herbs' : 'items'); if (!im) return;
    g.save(); g.translate(Math.round(x), Math.round(y)); if (rot) g.rotate(rot); if (s !== 1) g.scale(s, s);
    if (herb) g.drawImage(im, 54, SCENE.herbs.indexOf(v) * 26, 18, 26, -9, -16, 18, 26); else g.drawImage(im, SCENE.items.indexOf(k === 's' ? 'hat' : k === 'e' || k === 'k' ? v : id) * 20, 0, 20, 20, -10, -10, 20, 20);
    g.restore();
  }
  herb(g: Ctx, id: string, stage: number, x: number, y: number) { const im = this.get('herbs'); if (im) g.drawImage(im, stage * 18, SCENE.herbs.indexOf(id) * 26, 18, 26, Math.round(x - 9), Math.round(y - 25), 18, 26); }
  /** who: the sheet of a person. row 0 front, 1 back, 2 side, 3 special; (x, y) is between the feet. */
  hero(g: Ctx, who: string, col: number, row: number, x: number, y: number, flip = false, white = false) {
    const im = white ? this.white(who) : this.get(who); if (!im) return; x = Math.round(x); y = Math.round(y);
    if (flip) { g.save(); g.translate(x, 0); g.scale(-1, 1); g.drawImage(im, col * 32, row * 40, 32, 40, -16, y - 38, 32, 40); g.restore(); } else g.drawImage(im, col * 32, row * 40, 32, 40, x - 16, y - 38, 32, 40);
  }
  /** A tree in the wind: the crown leans a pixel or two while the foot stays. */
  sway(g: Ctx, look: string, k: string, x: number, y: number, lean: number) {
    const r = SCENE.things[k], im = this.get(`things_${look}`); if (!r || !im) return; const [X, Y, w, h] = r, x0 = Math.round(x - w / 2), y0 = Math.round(y - h), n = k === 'bamboo' || k === 'reed' ? 6 : 4, s = Math.ceil(h / n);
    for (let i = 0; i < n; i++) { const hh = Math.min(s, h - i * s); if (hh > 0) g.drawImage(im, X, Y + i * s, w, hh, x0 + Math.round(lean * (1 - (i + .5) / n)), y0 + i * s, w, hh); }
  }
  private white(name: string) { let w = this.whites.get(name); const im = this.get(name); if (!w && im) { const [c, k] = canvas(im.width, im.height); k.drawImage(im, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = '#fff'; k.fillRect(0, 0, c.width, c.height); this.whites.set(name, w = c); } return w; }
  part(g: Ctx, sheet: string, sx: number, sy: number, w: number, h: number, x: number, y: number, rot = 0, s = 1, fx = false) { const im = this.get(sheet); if (!im) return; if (!rot && s === 1 && !fx) { g.drawImage(im, sx, sy, w, h, Math.round(x - w / 2), Math.round(y - h / 2), w, h); return; } g.save(); g.translate(Math.round(x), Math.round(y)); if (rot) g.rotate(rot); g.scale(fx ? -s : s, s); g.drawImage(im, sx, sy, w, h, -w / 2, -h / 2, w, h); g.restore(); }
  // (x, y) is where it stands. white: the flash of a blow
  beast(g: Ctx, name: string, frame: number, x: number, y: number, left = false, white = false, sx = 1, sy = 1) {
    const m = BEAST[name]; let im: HTMLImageElement | HTMLCanvasElement | undefined = this.get(`beasts/${name}`); if (!m) return;
    if (!im) { this.load(`beasts/${name}`); return; }
    if (white) im = this.white(`beasts/${name}`) || im;
    g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(left ? -sx : sx, sy); g.drawImage(im, frame * m[0], 0, m[0], m[1], -Math.floor(m[0] / 2), -m[2], m[0], m[1]); g.restore();
  }
  /** A battle effect in three tones of one colour: the five steps of light in the sheet become clear, deep, plain, light and white. */
  fx(name: string, el: string): HTMLCanvasElement | null {
    const k = `${name}|${el}`, had = this.tints.get(k); if (had) return had;
    const im = this.get('fx'), i = SCENE.fx.indexOf(name); if (!im || i < 0) return null;
    const [c, g] = canvas(48, 48); g.drawImage(im, i * 48, 0, 48, 48, 0, 0, 48, 48);
    const d = g.getImageData(0, 0, 48, 48), rgb = (h: string) => [1, 3, 5].map((n) => parseInt(h.slice(n, n + 2), 16)), tone = [[0, 0, 0], ...(EL_COLOR[el] || EL_COLOR.Kiếm).map(rgb), [255, 255, 255]];
    for (let p = 0; p < d.data.length; p += 4) { const lv = Math.min(4, Math.round(d.data[p] / 60)); [d.data[p], d.data[p + 1], d.data[p + 2]] = tone[lv]; d.data[p + 3] = lv === 0 ? 0 : lv === 1 ? 150 : 255; }
    g.putImageData(d, 0, 0); this.tints.set(k, c); return c;
  }
}
// Numbers over a fight: 3 x 5 pixels each, with a dark line around them.
const DIG: Record<string, number[]> = { 0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [7, 1, 7, 4, 7], 3: [7, 1, 7, 1, 7], 4: [5, 5, 7, 1, 1], 5: [7, 4, 7, 1, 7], 6: [7, 4, 7, 5, 7], 7: [7, 1, 2, 2, 2], 8: [7, 5, 7, 5, 7], 9: [7, 5, 7, 1, 7], '+': [0, 2, 7, 2, 0], '-': [0, 0, 7, 0, 0], '!': [2, 2, 2, 0, 2], '%': [5, 1, 2, 4, 5], '♪': [3, 2, 2, 6, 6], x: [0, 5, 2, 5, 0] };
export function digits(g: Ctx, s: string, x: number, y: number, color: string, z = 1) {
  const X = Math.round(x - s.length * 2 * z); y = Math.round(y);
  for (const pass of [0, 1]) { let px = X; g.fillStyle = pass ? color : '#22162e'; for (const ch of s) { (DIG[ch] || []).forEach((row, j) => { for (let i = 0; i < 3; i++) if (row & (4 >> i)) { if (pass) g.fillRect(px + i * z, y + j * z, z, z); else g.fillRect(px + i * z - 1, y + j * z - 1, z + 2, z + 2); } }); px += 4 * z; } }
}
