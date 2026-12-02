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
