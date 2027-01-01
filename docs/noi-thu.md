# Nối Linh Thú (`/tro-choi/noi-thu`)

Trò nối hai hình giống nhau kiểu cổ điển, dùng linh thú của Tiên Kiếm. Hai ô nối được khi đường đi chỉ qua ô trống và rẽ nhiều nhất hai lần; đường đi được vòng ra ngoài bàn.

## Luật
- **12 ải, 12 cảnh** (`SCENES` trong `lib/link.ts`): mỗi ải một bức nền, một màu ô, một kiểu hạt bay và một **thế trận**, tức là hướng các ô trôi sau mỗi lần nối: Tĩnh, Rơi, Tả, Thăng, Hữu, Tụ, Phân, Hợp, Ly, Lượn, Xoắn, Luân. Qua ải 12 thì sang vòng mới, nhiều loài hơn, ít giờ hơn, tối đa 9 vòng.
- **Nền sáng dần** theo số ô đã dọn; phá trận xong thì hiện trọn bức tranh.
- **Dị Biến** (ô vàng, từ ải 2): nối được thì linh thú ấy nối giúp thêm một cặp. Nối liền tay 5 cặp, mỗi cặp cách nhau dưới 6 giây, cũng được giúp.
- **Băng** (từ ải 5): chưa chọn được; nối một cặp sát bên thì vỡ.
- Hết đường nối thì bàn tự đảo, không mất gì. Nếu chỉ còn ô băng thì băng tan hết.
- Pháp bảo mỗi ải: 3 Gợi ý, 2 Đảo trận, 1 Phi Kiếm (chạm một con, chém nó và một con cùng loài, không cần đường nối).
- **Tính giờ** hoặc **Thư thả**. Sao: dùng tới 60% giờ được 3, tới 85% được 2, còn lại 1.
- **Thú Phổ**: số cặp đã nối của từng loài; khung đồng, bạc, vàng ở 3, 12, 40 cặp. Chạm để xem tranh lớn.
- Vòng đầu không xếp chung các loài dễ nhầm khi thu nhỏ (`TWINS`), trừ khi thiếu loài.

## Linh Thạch
`linkPay` (lib/minipay.ts): ải n trả 100 + 30n (tối đa tính tới ải 24) khi xong trong 60% giờ, nhanh hơn được tới gấp đôi, chậm hơn còn ít nhất một nửa. Dùng chung trần ngày với các trò khác.

## Mã
- `lib/link.ts`: luật, không có màn hình. `tests/link.test.ts` chơi hết 30 ải đầu bằng máy, mỗi ải 4 bàn.
- `components/minigames/LinkGame.tsx`, `app/tro-choi/noi-thu/link.css`: DOM thuần, chỉ đổi transform và opacity. Hạt bay tắt khi hiệu ứng ở mức Nhẹ hoặc máy bật giảm chuyển động.
- Lưu trong trình duyệt: `tutien-link` (ván đang chơi), `tutien-link-p` (sao, kỷ lục, Thú Phổ).

## Hình
`python3 scripts/gen-link-tiles.py <isnet-general-use.onnx>` tách linh thú khỏi nền và xếp vào `public/art/link/beasts.webp` theo thứ tự `SPECIES`. **Thêm loài mới thì chạy lại**, và sửa `SHEET` nếu đổi số hàng. Không tốn credit vẽ ảnh.
