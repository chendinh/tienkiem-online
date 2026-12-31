import { GALAXIES, gxPic } from './galaxy';

// The worlds of Xếp Linh Ngọc: every time the board is left completely empty the game breaks through to the next one (State.gates in lib/blocks.ts).
// A world is a tinh hà of Vạn Giới Tinh Đồ: its picture is the backdrop, and the gems get a cut and colours of their own. The hue of an element stays in its
// family in every world (Kim yellow, Mộc green, Thủy blue, Hỏa red, Thổ brown), because the waiting pieces show the element by colour alone.
// The gems are small SVG pictures set as CSS backgrounds: six per world, drawn once by the browser and reused by every cell.
type Cut = 'square' | 'pearl' | 'hex' | 'flower' | 'crystal' | 'bagua';
export interface World { id: string; name: string; epithet: string; tagline: string; cut: Cut; gem: string; hue: string[]; bg: string; frame: string; glow: string }
const W = (id: string, cut: Cut, gem: string, hue: string[], bg: string, frame: string, glow: string): World => {
  const g = GALAXIES.find((x) => x.id === id)!;
  return { id, name: g.name, epithet: g.epithet, tagline: g.tagline, cut, gem, hue: ['', ...hue], bg, frame, glow };
};
// hue: Kim, Mộc, Thủy, Hỏa, Thổ, Kiếp Thạch
export const WORLDS: World[] = [
  W('thienhuyen', 'square', 'Ngọc vuông', ['#d9b84a', '#3fae68', '#3b8fe0', '#e2563f', '#a97c4a', '#4a4466'], '10, 22, 33', '#6d5724', '#e4bf55'),
  W('huyenminh', 'pearl', 'Minh châu', ['#e6cf6a', '#4fbf9a', '#5a8cf0', '#e0608a', '#b08468', '#4a4466'], '16, 14, 44', '#4d4690', '#b9a2ff'),
  W('xichdiem', 'hex', 'Hỏa tinh lục giác', ['#f2bd3a', '#5fae4a', '#3f9fd0', '#e8432c', '#a8703c', '#4a4466'], '38, 11, 8', '#7a3018', '#ff8a5c'),
  W('thanhde', 'flower', 'Linh hoa năm cánh', ['#ecd050', '#3fc070', '#45a6e6', '#ee6a6a', '#b58a58', '#4a4466'], '5, 34, 30', '#22694e', '#7df0a0'),
  W('tutieu', 'crystal', 'Lôi tinh', ['#f0d45a', '#38c29a', '#4a9cff', '#f0506a', '#b8805a', '#4a4466'], '25, 13, 50', '#5a449c', '#c9b8ff'),
  W('hondon', 'bagua', 'Bát quái ngọc', ['#dcb23c', '#3b9a62', '#3a7fc4', '#cc4632', '#94683c', '#4a4466'], '20, 18, 15', '#8a7238', '#f6e2a8'),
];
export const worldOf = (gates: number): World => WORLDS[gates % WORLDS.length];
export const worldPic = (w: World, wide = false) => gxPic(w.id, wide ? '2k' : '1k');
export const worldThumb = (w: World) => gxPic(w.id, 't');

type Pt = [number, number];
const mix = (hex: string, to: number, k: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('')}`;
const light = (c: string, k: number) => mix(c, 255, k), dark = (c: string, k: number) => mix(c, 0, k);
const pts = (p: Pt[]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const ring = (n: number, r: number, from: number): Pt[] => Array.from({ length: n }, (_, i) => { const a = from + (i / n) * Math.PI * 2; return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r]; });
// a cut stone: one facet per side, lit from the top left, and a flat table in the middle
function faceted(c: string, outer: Pt[], table: number, edge: string): string {
  const inner = outer.map(([x, y]): Pt => [50 + (x - 50) * table, 50 + (y - 50) * table]);
  const facets = outer.map((a, i) => {
    const j = (i + 1) % outer.length, b = outer[j], mx = (a[0] + b[0]) / 2 - 50, my = (a[1] + b[1]) / 2 - 50;
    const lit = -(mx * 0.6 + my * 0.8) / Math.hypot(mx, my);   // 1: facing the light, -1: away from it
    return `<polygon points="${pts([a, b, inner[j], inner[i]])}" fill="${lit > 0 ? light(c, lit * 0.5) : dark(c, -lit * 0.48)}"/>`;
  }).join('');
  return `${facets}<polygon points="${pts(inner)}" fill="url(#t)"/><polygon points="${pts(outer)}" fill="none" stroke="${edge}" stroke-width="2.5" stroke-linejoin="round"/>`;
}
const SHEEN = '<ellipse cx="36" cy="26" rx="15" ry="8" fill="#fff" opacity=".6" transform="rotate(-32 36 26)"/>';
const DRAW: Record<Cut, (c: string, stone: boolean) => string> = {
  square: (c, stone) => `<rect x="2" y="2" width="96" height="96" rx="21" fill="url(#s)" stroke="${stone ? '#b78bff' : light(c, 0.5)}" stroke-width="3"/>${SHEEN}`,
  pearl: (c, stone) => `<circle cx="50" cy="50" r="46" fill="url(#s)"/><path d="M20 72A42 42 0 0 0 91 45 46 46 0 0 1 20 72Z" fill="#fff" opacity=".28"/><circle cx="50" cy="50" r="45.5" fill="none" stroke="${stone ? '#b78bff' : light(c, 0.55)}" stroke-width="2.5"/>${SHEEN}`,
  hex: (c, stone) => faceted(c, ring(6, 49, -Math.PI / 2), 0.66, stone ? '#b78bff' : light(c, 0.45)),
  flower: (c, stone) => `${ring(5, 25, -Math.PI / 2).map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${(y + 1).toFixed(1)}" r="22.5" fill="url(#s)" stroke="${stone ? '#b78bff' : light(c, 0.5)}" stroke-width="2.5"/>`).join('')}<circle cx="50" cy="51" r="22" fill="${dark(c, 0.22)}"/>`,
  crystal: (c, stone) => faceted(c, [[50, 1], [70, 16], [98, 50], [70, 84], [50, 99], [30, 84], [2, 50], [30, 16]], 0.62, stone ? '#b78bff' : light(c, 0.6)),
  bagua: (c, stone) => `${faceted(c, ring(8, 50, -Math.PI / 8), 0.72, stone ? '#b78bff' : '#f0d58a')}<circle cx="50" cy="50" r="31" fill="none" stroke="${stone ? '#b78bff' : '#f0d58a'}" stroke-width="1.8" opacity=".75"/><path d="M50 19A15.5 15.5 0 0 1 50 50 15.5 15.5 0 0 0 50 81 31 31 0 0 1 50 19Z" fill="#fff" opacity=".2"/>`,
};
const kept = new Map<string, string>();
// the CSS value of a gem's picture. On its own board the first world keeps its plain CSS gems (.bp-gem); its pictures are for the album and the gate.
export function gemPic(w: World, el: number): string {
  const key = `${w.id}${el}`, had = kept.get(key);
  if (had) return had;
  const c = w.hue[el];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="s" cx=".36" cy=".28" r=".8"><stop offset="0" stop-color="${light(c, 0.6)}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${dark(c, 0.5)}"/></radialGradient><linearGradient id="t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${light(c, 0.22)}"/><stop offset="1" stop-color="${dark(c, 0.16)}"/></linearGradient></defs>${DRAW[w.cut](c, el === 6)}</svg>`;
  const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  kept.set(key, url);
  return url;
}
// what a world sets on the screen: --h1..6 the colours, --g1..6 the gem pictures, and the colours of the board
export function worldVars(w: World): Record<string, string> {
  const v: Record<string, string> = { '--bd': w.bg, '--frame': w.frame, '--halo': w.glow };
  for (let el = 1; el <= 6; el++) { v[`--h${el}`] = w.hue[el]; v[`--g${el}`] = gemPic(w, el); }
  return v;
}
