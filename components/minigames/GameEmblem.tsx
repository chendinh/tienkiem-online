// Hình biểu trưng của từng trò trong mục Giải Trí: huy hiệu tròn viền vàng, vẽ bằng SVG nên nét ở mọi cỡ màn hình.
const RIM = '#d4af37';
function Medal({ id, from, to, children }: { id: string; from: string; to: string; children: React.ReactNode }) {
  return (
    <svg className="mg-emblem" viewBox="0 0 96 96" aria-hidden="true">
      <defs><radialGradient id={`em-${id}`} cx="0.4" cy="0.3" r="0.8"><stop offset="0" stopColor={from} /><stop offset="1" stopColor={to} /></radialGradient></defs>
      <circle cx="48" cy="48" r="45" fill={`url(#em-${id})`} stroke={RIM} strokeWidth="2.5" />
      <circle cx="48" cy="48" r="39.5" fill="none" stroke={RIM} strokeWidth="0.8" strokeDasharray="1 5" strokeLinecap="round" />
      {children}
    </svg>
  );
}
const gem = (x: number, y: number, c: string) => (
  <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
    <rect width="17" height="17" rx="4.5" fill={c} stroke="#fff6d8" strokeOpacity="0.6" />
    <path d="M3.5 7 Q4 3.5 8.500 3.500" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
  </g>
);
// Năm viên ngũ hành linh ngọc xếp thành khối, viên cuối đang rơi vào chỗ
export const JadeEmblem = () => (
  <Medal id="jade" from="#2f6f62" to="#0b201f">
    {gem(21, 51, '#3fbf7f')}{gem(39.5, 51, '#3d8fe0')}{gem(58, 51, '#e0574a')}{gem(39.5, 32.5, '#e8b93c')}
    <g transform="rotate(14 66 30)">{gem(58, 19, '#c9d3dc')}</g>
    <path d="M27 72 H69" stroke={RIM} strokeWidth="2" strokeLinecap="round" />
  </Medal>
);
// Hai ô ngọc mang dấu chân linh thú, nối với nhau bằng một đường sáng gấp khúc
const pawTile = (x: number, y: number) => (
  <g transform={`translate(${x} ${y})`}>
    <rect y="3" width="27" height="29" rx="6" fill="#5f8f5a" /><rect width="27" height="29" rx="6" fill="#fdf6df" stroke={RIM} strokeWidth="1.4" />
    <g fill="#c2542f"><ellipse cx="13.5" cy="19" rx="5.600" ry="4.600" /><circle cx="6.800" cy="13" r="2.300" /><circle cx="11" cy="9" r="2.300" /><circle cx="16" cy="9" r="2.300" /><circle cx="20.200" cy="13" r="2.300" /></g>
  </g>
);
export const LinkEmblem = () => (
  <Medal id="link" from="#2f7f86" to="#0a1f2c">
    <path d="M30 36 V20 H72 V58" fill="none" stroke="#ffd95e" strokeWidth="7" strokeOpacity="0.35" strokeLinejoin="round" />
    <path d="M30 36 V20 H72 V58" fill="none" stroke="#fff6cf" strokeWidth="2.6" strokeLinejoin="round" />
    {pawTile(16, 34)}{pawTile(54, 47)}
  </Medal>
);
// Cá linh vọt lên khỏi sóng dưới trăng
export const FishEmblem = () => (
  <Medal id="fish" from="#2c5d8f" to="#0a1730">
    <circle cx="31" cy="26" r="8" fill="#fbe9a8" />
    <g transform="rotate(-28 45 47)">
      <path d="M22 47 C30 33 52 33 64 47 C52 61 30 61 22 47 Z" fill="#ff9a4d" stroke="#ffe2b0" strokeWidth="1.2" />
      <path d="M62 47 L76 35 Q71 47 76 59 Z" fill="#ffc266" />
      <path d="M40 37 Q47 26 54 38 Z" fill="#ffc266" />
      <circle cx="31" cy="44" r="2.6" fill="#14213d" />
      <path d="M39 41 Q43 47 39 53 M47 41 Q51 47 47 53" fill="none" stroke="#fff0d0" strokeWidth="1.2" />
    </g>
    <path d="M15 69 q8 -7 16.500 0 t16.500 0 t16.500 0 t16.500 0" fill="none" stroke="#8fd6ff" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M27 78 q7 -5 14 0 t14 0 t14 0" fill="none" stroke="#8fd6ff" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
  </Medal>
);
// Hai thẻ bài: một úp, một lật để lộ dấu chân linh thú
export const CardsEmblem = () => (
  <Medal id="cards" from="#6a4590" to="#1c0f33">
    <g transform="rotate(-14 37 50)">
      <rect x="23" y="29" width="28" height="42" rx="5" fill="#2a1a4a" stroke={RIM} strokeWidth="1.8" />
      <path d="M37 40 L44 50 L37 60 L30 50 Z" fill="none" stroke={RIM} strokeWidth="1.6" />
    </g>
    <g transform="rotate(11 59 48)">
      <rect x="44" y="25" width="30" height="45" rx="5" fill="#fdf1d2" stroke={RIM} strokeWidth="1.8" />
      <g fill="#7a3f9d"><ellipse cx="59" cy="54" rx="8" ry="6.500" /><circle cx="50.500" cy="45" r="3.200" /><circle cx="56" cy="39.500" r="3.200" /><circle cx="63" cy="39.500" r="3.200" /><circle cx="68" cy="45" r="3.200" /></g>
    </g>
    <path d="M22 18 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" fill="#fbe9a8" />
  </Medal>
);
// Bức tranh núi trăng cắt thành chín mảnh, thiếu một mảnh đang được đẩy vào
export const ScrollEmblem = () => (
  <Medal id="scroll" from="#8a4a3c" to="#2a0f16">
    <defs><clipPath id="em-scroll-cut">{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={24 + (i % 3) * 16.5} y={24 + Math.floor(i / 3) * 16.5} width="15" height="15" rx="2.5" />)}</clipPath></defs>
    <rect x="21" y="21" width="54" height="54" rx="5" fill="#1a0a10" stroke={RIM} strokeWidth="1.8" />
    <g clipPath="url(#em-scroll-cut)">
      <rect x="22" y="22" width="52" height="52" fill="#fbe3b4" />
      <circle cx="60" cy="35" r="7" fill="#e8604a" />
      <path d="M22 62 L37 38 L47 54 L55 45 L74 66 V74 H22 Z" fill="#3c7a78" />
      <path d="M22 70 Q34 59 48 67 T74 64 V74 H22 Z" fill="#1f4a55" />
    </g>
    <path d="M71 64.500 H61 M65 60.500 L61 64.500 L65 68.500" fill="none" stroke="#fbe9a8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </Medal>
);
// Mầm linh thảo trên luống đất, vẽ bằng ô vuông như chính trò chơi
const SPROUT = ['.....yy.....', '....yYYy....', '.....yy.....', '.gg...g..gg.', 'gGGg..g.gGGg', '.gGGg.ggGGg.', '..gggggggg..', '......g.....', '......g.....', '.bbbbbbbbbb.', 'bBBbBBbBBbBB', 'bbbbbbbbbbbb'];
const INKS: Record<string, string> = { y: '#f2b632', Y: '#fff2b0', g: '#3f9145', G: '#a4e07a', b: '#6b4234', B: '#a8704a' };
export const FarmEmblem = () => (
  <Medal id="farm" from="#4a9fc8" to="#153a4a">
    <g shapeRendering="crispEdges">{SPROUT.flatMap((r, y) => [...r].map((c, x) => INKS[c] && <rect key={`${x}-${y}`} x={21 + x * 4.5} y={20 + y * 4.5} width="4.6" height="4.6" fill={INKS[c]} />))}</g>
  </Medal>
);
