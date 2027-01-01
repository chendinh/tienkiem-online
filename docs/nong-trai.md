# Nông Trại Tu Tiên (`/tro-choi/nong-trai`)

Trò nông trại pixel thong thả, kèm những chuyến lên Vân Đài luyện phi kiếm. Hình, bản đồ và luật đều là của Tiên Kiếm. Chơi một mình, lưu trong trình duyệt (`tutien-nt-save`). Vàng ở đây là tiền riêng, **không đổi ra Linh Thạch** và không đụng tới lưu của game chính.

## Nông trại: chậm và yên
Một ngày từ 6:00 tới 24:00 dài 9 phút. Tới nửa đêm trăng đứng yên, không ngất, không phạt: ngủ lúc nào cũng được. Mỗi việc là một động tác trọn vẹn 0,74 giây, kết quả hiện lúc dụng cụ chạm đất. Đứng yên 7 giây (hoặc bấm Tọa thiền) thì nhân vật ngồi thiền, hồi thể lực; nhanh nhất ở cầu gỗ bên thác và dưới gốc đào già. Mỗi mùa 7 ngày; cây trái mùa sẽ tàn. 7% cây chín thành bản Dị Biến, bán gấp 5. Trong nhà thay được 4 bộ áo.

## Vân Đài: một ngón tay
Kéo để đi, **đứng yên thì phi kiếm tự bắn** con gần nhất không bị đá che. Năm vùng, mỗi vùng 10 đài: đài 5 nghỉ chân, đài 10 có chúa tể. Hết năm vùng thì quay lại, mạnh hơn.
- Lên đường được chọn một thần thông (vùng sau được chọn sẵn 2 đến 4); dọn đài thì tích cảm ngộ, đủ thì chọn 1 trong 3. 20 thần thông, quên khi hết chuyến. Đồ nhặt được luôn giữ lại.
- Kiểu thân quyết định cách đánh: bốn chân lao thẳng, chim bắn nhắm, rồng rắn bắn lượn, nhiều chân bắn quạt, cá bơi dội vách, loài nhảy thì nhảy tới. Đòn nặng luôn có vệt đỏ báo trước.
- Thu phục: 16% yêu thú hạ xong thì quỳ lại (60% khi chưa có con nào). Đứng trong vòng sáng một giây, tốn một lá phù. Con đầu tiên luôn thành công.
- Cân bằng bằng máy tự chơi: nhân vật mới qua được vùng đầu khoảng một nửa số lần, mỗi vùng mất 2 đến 4 phút.

## Mã
- `lib/farm.ts`: luật, không có màn hình. `tests/farm.test.ts`. Lưu bản đầu (5 tầng một vùng) được đổi sang 10 đài khi đọc, xem `sky` trong `readFarm`.
- `components/minigames/farm/game.ts`: canvas, nông trại, vẽ chung. `sky.ts`: Vân Đài. `Farm.tsx`: nút và bảng. `art.ts`: cắt hình; **vẽ lại hình thì tăng số `V`** vì trình duyệt giữ ảnh một tuần.
- Dừng hẳn khi mở bảng hoặc ẩn trang.

## Hình
- `python3 scripts/gen-pixel-hero.py`: nhân vật 32 × 40, 8 bộ áo, mỗi bộ 56 khung (thở, đi 6 khung, làm việc, xuất kiếm, tọa thiền, giơ tay, vui).
- `python3 scripts/gen-pixel-scene.py`: đất, cây theo bốn mùa và năm vùng, nhà, thác, đình, cầu, trời mây và đài đá, cá koi, bướm, chim, hạc, phi kiếm, 20 hình thần thông. Chạy sau `gen-pixel-hero.py` cũng được, hai bộ không phụ thuộc nhau.
- `python3 scripts/gen-pixel-beasts.py <isnet-general-use.onnx> [id ...]`: linh thú từ `public/art/monsters`, mỗi con 8 khung, sáu kiểu thân (`KIND`). Con mới mà quay mặt sang trái thì thêm vào `LEFT`.
- Chữ: VT323 (SIL Open Font License), chỉ dùng ở trang này.
