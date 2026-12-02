// What the character does while the journey waits for the next news from the server (the page asks less often when nobody touches the screen, see Game.tsx).
// Only a mood for the wait: nothing here changes the game, and the countdown beside it is the real time until the next ask.
export const REST_LINES = [
  'Ngồi nghỉ dưới gốc cổ thụ, ngắm lá rơi.',
  'Dạo bên bờ sông, thả vài hòn đá nhỏ.',
  'Ghé chợ nhỏ ven đường, ngắm hàng thuốc lạ.',
  'Dừng chân ở quán trà, nhấp ngụm trà nóng.',
  'Tìm chỗ ăn bữa cơm nhẹ, kể chuyện cho Linh Thú nghe.',
  'Tựa vào phiến đá, thở đều lấy lại sức.',
  'Lên đồi gần đó ngắm mây trôi.',
  'Rửa mặt ở con suối trong, mát lành.',
  'Nằm trên bãi cỏ, nghe gió qua rừng trúc.',
  'Ngồi bên đống lửa nhỏ, hong khô áo.',
  'Xem người ta câu cá bên bến nước.',
  'Mua nắm cơm nếp ở sạp đầu ngõ.',
];
/** A line for this spell of rest; the same `seed` (the newest journey row) always gives the same line, so it does not change while the countdown runs. */
export const restLine = (seed: number) => REST_LINES[Math.abs(Math.trunc(seed) * 2654435761 % REST_LINES.length)];

// The beat before a fight is replayed: the character walks on, slows, and meets the foe. `{f}` is the foe's name. Only a mood, like the rest lines.
const LEAD_BEAST = [
  'Men theo lối mòn, ngươi chợt khựng lại: {f} đang chắn đường.',
  'Gió ngưng thổi. Trong bụi cây, {f} lộ ra đôi mắt sáng.',
  'Ngươi bước chậm lại, tay đặt lên chuôi kiếm. Phía trước là {f}.',
  'Tiếng động lạ vọng ra từ rặng cây, {f} bước ra.',
  'Mùi thú lạ phảng phất. Ngươi ngẩng lên: {f} đã đứng đó.',
  'Đi qua khúc quanh, ngươi bắt gặp {f} giữa đường.',
  'Ngươi dừng chân, hít sâu một hơi. {f} đã phát hiện ra ngươi.',
  'Lá khô xào xạc dưới chân. {f} quay đầu nhìn ngươi.',
];
const LEAD_NPC = [
  'Trên đường mòn, một bóng người bước ra: {f}.',
  'Ngươi chậm bước. {f} đã đứng đó từ bao giờ.',
  'Gió mang theo sát khí. {f} chắn lối ngươi.',
  'Hai bên chạm mặt giữa đường. {f} chắp tay, rồi rút binh khí.',
];
export const leadLine = (seed: number, foe: string, npc: boolean) => { const L = npc ? LEAD_NPC : LEAD_BEAST; return L[Math.abs(Math.trunc(seed) * 2654435761 % L.length)].replace('{f}', foe); };
