// What can be put on the island of Nông Trại Tu Tiên: eight series of eight pieces, garden things, floors and fences. Only the catalogue; lib/farm.ts keeps what one has,
// lib/bazaar.ts the shelves and prices; the pictures come from scripts/gen-pixel-decor.py.
export type DecorKind = { id: string; name: string; price: number; aura: number; solid?: 1; build?: 1; after?: number; set?: string; form?: string; w?: number; h?: number; gap?: 1; sit?: number };   // after: regions of Vân Đài passed; w, h: tiles it takes, centred on its foot; gap: one walks through the middle; sit: how high one sits on it
export type SetKind = { id: string; name: string; el: string; color: string; charm: string; pieces: [string, string, string] };   // charm: what the air does around four of its pieces; pieces: the pot and the two great ones
export const SETS: SetKind[] = [
  { id: 'truc', name: 'Trúc Lâm', el: 'Mộc', color: '#8ce07a', charm: 'Lá trúc bay', pieces: ['Chậu trúc', 'Võng trúc', 'Guồng nước'] },
  { id: 'tra', name: 'Trà Viên', el: 'Thổ', color: '#ffe2b0', charm: 'Hương trà', pieces: ['Chậu tùng', 'Xe trà', 'Xích đu hoa'] },
  { id: 'sen', name: 'Liên Hoa', el: 'Máu', color: '#ffc0d8', charm: 'Mưa cánh sen', pieces: ['Chậu sen', 'Đài sen', 'Thủy đình'] },
  { id: 'nguyet', name: 'Nguyệt Dạ', el: 'Âm', color: '#c4d8ff', charm: 'Bụi trăng', pieces: ['Chậu nguyệt lan', 'Cổng trăng', 'Hồ trăng'] },
  { id: 'tuyet', name: 'Hàn Băng', el: 'Thủy', color: '#ffffff', charm: 'Tuyết rơi', pieces: ['Chậu băng tinh', 'Đạo sĩ tuyết', 'Suối băng'] },
  { id: 'hoa', name: 'Hỏa Phượng', el: 'Hỏa', color: '#ffb83c', charm: 'Tàn lửa', pieces: ['Chậu phong đỏ', 'Lò luyện đan', 'Phượng hoàng'] },
  { id: 'kiem', name: 'Kiếm Tông', el: 'Kiếm', color: '#a4e4ff', charm: 'Kiếm khí', pieces: ['Chậu kiếm thảo', 'Giá danh kiếm', 'Kiếm trong đá'] },
  { id: 'cung', name: 'Thiên Cung', el: 'Dương', color: '#fff0b0', charm: 'Mây vàng', pieces: ['Chậu ngọc thụ', 'Bảo kính', 'Tháp ngọc'] },
];
const DEAR = [1, 1, 1.15, 1.3, 1.3, 1.5, 1.5, 1.9], GREAT: Record<string, Partial<DecorKind>> = {
  truc_lon1: { w: 5, sit: 8 }, truc_lon2: { w: 3, h: 2 }, tra_lon1: { w: 3, h: 2 }, tra_lon2: { w: 3, sit: 12 }, sen_lon1: { w: 3, h: 2, sit: 14 }, sen_lon2: { w: 5, h: 2, sit: 10 }, nguyet_lon1: { w: 5, gap: 1 }, nguyet_lon2: { w: 5, h: 2 },
  tuyet_lon1: { w: 3 }, tuyet_lon2: { w: 3, h: 2 }, hoa_lon1: { w: 3 }, hoa_lon2: { w: 3 }, kiem_lon1: { w: 3 }, kiem_lon2: { w: 3 }, cung_lon1: { w: 3, h: 2 }, cung_lon2: { w: 3, h: 2 },
};
const FORMS: [string, string, number, number, Partial<DecorKind>][] = [['ghe', 'Đôn', 260, 1, { sit: 8 }], ['den', 'Đèn', 520, 2, {}], ['ban', 'Bàn', 640, 2, { w: 3 }], ['co', 'Cờ', 480, 2, {}], ['chau', '', 700, 3, {}], ['binh', 'Bình phong', 1300, 4, { w: 3 }], ['lon1', '', 3600, 9, {}], ['lon2', '', 6000, 14, {}]];
export const GARDEN: DecorKind[] = [
  { id: 'flowers', name: 'Khóm hoa dại', price: 60, aura: 1 }, { id: 'flowers2', name: 'Khóm hoa lam', price: 60, aura: 1 }, { id: 'fern', name: 'Dương xỉ', price: 40, aura: 1 }, { id: 'bush', name: 'Bụi hoa', price: 120, aura: 1, solid: 1 },
  { id: 'rock', name: 'Đá cảnh', price: 90, aura: 1, solid: 1 }, { id: 'tree2', name: 'Cây non', price: 320, aura: 2, solid: 1 }, { id: 'tree', name: 'Đại thụ', price: 560, aura: 3, solid: 1 }, { id: 'pine', name: 'Tùng xanh', price: 560, aura: 3, solid: 1 }, { id: 'bamboo', name: 'Khóm trúc', price: 480, aura: 3, solid: 1 },
  { id: 'lantern', name: 'Đèn đá', price: 400, aura: 2, solid: 1, build: 1 }, { id: 'bonsai', name: 'Bồn cảnh', price: 700, aura: 3, solid: 1, build: 1 }, { id: 'chime', name: 'Giá phong linh', price: 1000, aura: 4, solid: 1, build: 1 }, { id: 'tea', name: 'Bàn trà', price: 1300, aura: 4, solid: 1, build: 1 },
  { id: 'koi', name: 'Chum cá vàng', price: 1600, aura: 5, solid: 1, build: 1 }, { id: 'arch', name: 'Cổng hoa', price: 1900, aura: 5, build: 1, w: 3, gap: 1 }, { id: 'toad', name: 'Thiềm thừ đá', price: 2400, aura: 6, solid: 1, build: 1 },
  { id: 'urn', name: 'Lư hương', price: 1800, aura: 5, solid: 1, build: 1, after: 1 }, { id: 'crystal', name: 'Linh tinh trụ', price: 3000, aura: 7, solid: 1, build: 1, after: 2 }, { id: 'pillar', name: 'Cột rồng', price: 4200, aura: 8, solid: 1, after: 3 },
];
export const PIECES: DecorKind[] = SETS.flatMap((s, i) => FORMS.map(([f, name, price, aura, more]) => ({ id: `${s.id}_${f}`, name: f === 'chau' ? s.pieces[0] : f === 'lon1' ? s.pieces[1] : f === 'lon2' ? s.pieces[2] : `${name} ${s.name}`, price: Math.round(price * DEAR[i] / 10) * 10, aura, solid: 1 as const, set: s.id, form: f, ...more, ...GREAT[`${s.id}_${f}`] })));
export const DECOR: DecorKind[] = [...GARDEN, ...PIECES];
/** Floors and fences: once one has a pattern it can be drawn as much as one likes. In the order of floor.png. */
export type Pattern = { id: string; name: string; price: number; free?: 1 };
export const FLOORS: Pattern[] = [{ id: 'soi', name: 'Đá cuội', price: 0, free: 1 }, { id: 'gach', name: 'Gạch lam', price: 900 }, { id: 'van', name: 'Sàn gỗ', price: 700 }, { id: 'hoa', name: 'Cánh hoa', price: 800 }, { id: 'reu', name: 'Thảm rêu', price: 600 }, { id: 'bang', name: 'Nền băng', price: 1600 }, { id: 'ngoc', name: 'Bạch ngọc', price: 2600 }, { id: 'vang', name: 'Lá vàng', price: 1200 }];
export const FENCES: Pattern[] = [{ id: 'truc', name: 'Rào trúc', price: 0, free: 1 }, { id: 'go', name: 'Rào gỗ', price: 500 }, { id: 'da', name: 'Tường đá', price: 900 }, { id: 'son', name: 'Lan can son', price: 1500 }, { id: 'ngoc', name: 'Lan can ngọc', price: 2800 }];
/** nen:<floor> and rao:<fence> in the shop and the book. */
export const patternOf = (id: string): Pattern | undefined => { const [k, v] = id.split(':'); return (k === 'nen' ? FLOORS : k === 'rao' ? FENCES : []).find((p) => p.id === v); };
const byId = new Map(DECOR.map((d) => [d.id, d]));
export const decorOf = (id: string) => byId.get(id)!;
export const setOf = (id: string) => SETS.find((s) => s.id === id)!;
export const ware = (id: string): { name: string; price: number } => patternOf(id) || decorOf(id);
/** The tiles a piece stands on, and of those the ones in the way of feet. */
export const tilesOf = (d: { k: string; x: number; y: number }, blocked = false): [number, number][] => { const q = decorOf(d.k), w = q.w || 1, h = q.h || 1, r = w >> 1, out: [number, number][] = []; if (blocked && !q.solid && !q.gap) return out; for (let j = 0; j < h; j++) for (let i = -r; i <= r; i++) { if (blocked && q.gap && Math.abs(i) !== r) continue; out.push([d.x + i, d.y - j]); } return out; };
