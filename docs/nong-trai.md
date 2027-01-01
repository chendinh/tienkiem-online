# Nông Trại Tu Tiên (`/tro-choi/nong-trai`)

Trò nông trại pixel thong thả, kèm những chuyến lên Vân Đài luyện phi kiếm. Hình, bản đồ và luật đều là của Tiên Kiếm. Chơi một mình, lưu trong trình duyệt (`tutien-nt-save`). Vàng ở đây là tiền riêng, **không đổi ra Linh Thạch** và không đụng tới lưu của game chính.

## Nông trại: thả lỏng, không cày
Nguyên tắc: **đã mắt, đã tai, không bắt chờ, không bắt làm lại**. Không có thể lực, không phải cuốc hay tưới.
- **Đi lại một tay:** kéo để đi, hoặc chạm vào chỗ muốn tới (tự tìm đường; chạm nhà, hòm, tiệm, cổng thì tới nơi tự mở).
- **Trồng:** chọn hạt trong Túi rồi đi trên ruộng. Đi qua là hái cây chín, gieo và tưới luôn một lần. Hết hạt thì tự mua bằng vàng. Không có cây nào tàn vì hết mùa.
- **Cây lớn theo thời gian thật:** một bước lớn (`STEP`) là 2 phút chơi. Ngủ, tọa thiền (một ngày trôi trong nửa phút), dọn xong một đài hay lúc đóng máy (nửa giờ một bước, tối đa một ngày) đều tính vào. Nửa đêm tự sang ngày mới.
- **Bán:** đi ngang Hòm Giao là linh thảo tự bay vào, vàng về ngay.
- **Bày trí:** nút Bày, 19 món, tối đa 60 món trên vườn. Mỗi món cộng linh khí, 1 điểm làm cây lớn nhanh hơn 1% (tối đa 50%), thêm bướm và hạc. Dời hay cất không mất tiền. Ba món mở khi vượt vùng của Vân Đài.
- **Linh thú** ở nhà luôn trong chuồng, đi ngang là được vuốt ve. Con được chọn chỉ đi theo khi lên Vân Đài.
- Mỗi mùa 7 ngày. Trong nhà thay được 4 bộ áo.

## Âm thanh (`sound.ts`)
Tổng hợp bằng Web Audio, không có tệp: đàn tranh (Karplus-Strong) cho mỗi cây hái được, hái liền tay thì giai điệu leo dần; tiếng nước, thác theo khoảng cách, chim ban ngày, dế ban đêm, mưa. Tất cả theo thang ngũ cung Rê trưởng như nhạc của game. Theo công tắc âm thanh chung, và có nút riêng trong Giúp.

## Vân Đài: một ngón tay
Nhìn xa gấp đôi ở nhà (người và thú nhỏ bằng một nửa), đài rộng 22 × 26 đến 38 ô. Kéo để đi, **phi kiếm tự bắn cả khi đang đi**, đứng yên thì nhanh hơn khoảng 30%. Năm vùng, mỗi vùng 10 đài: đài 5 nghỉ chân, đài 10 có chúa tể. Hết năm vùng thì quay lại, mạnh hơn.
- Mỗi đài 11 đến 42 yêu thú, ra thành 2 đến 3 đợt.
- Lên đường được chọn một thần thông (vùng sau được chọn sẵn 2 đến 4); dọn đài thì tích cảm ngộ, đủ thì chọn 1 trong 3. 20 thần thông, quên khi hết chuyến. Đồ nhặt được luôn giữ lại.
- Kiểu thân quyết định cách đánh: bốn chân lao thẳng, chim bắn nhắm, rồng rắn bắn lượn, nhiều chân bắn quạt, cá bơi dội vách, loài nhảy thì nhảy tới. Đòn nặng có vệt đỏ báo trước.
- Thu phục: 7% yêu thú hạ xong thì quỳ lại (60% khi chưa có con nào, chúa tể 50%). Đứng trong vòng sáng một nhịp, tốn một lá phù. Con đầu tiên luôn thành công.
- Cân bằng bằng máy tự chơi có phản xạ 0,25 đến 0,5 giây: nhân vật mới hay gục ở đài 8 đến 10 vùng đầu; vùng sau cần nâng kiếm và cấp mới qua được. Mỗi vùng khoảng 4 đến 6 phút.

## Mã
- `lib/farm.ts`: luật, không có màn hình. `tests/farm.test.ts`. Lưu cũ được đổi khi đọc (`readFarm`): `sky` đổi 5 tầng thành 10 đài, `map` dời cây sang ruộng nhỏ hơn, cây không đủ chỗ trả lại thành hạt.
- `components/minigames/farm/game.ts`: canvas, nông trại, vẽ chung. `sky.ts`: Vân Đài. `Farm.tsx`: nút và bảng. `art.ts`: cắt hình; **vẽ lại hình thì tăng số `V`** vì trình duyệt giữ ảnh một tuần.
- Dừng hẳn khi mở bảng hoặc ẩn trang.

## Hình
- `python3 scripts/gen-pixel-hero.py`: nhân vật 32 × 40, 8 bộ áo, mỗi bộ 56 khung (thở, đi 6 khung, làm việc, xuất kiếm, tọa thiền, giơ tay, vui).
- `python3 scripts/gen-pixel-scene.py`: đất, cây theo bốn mùa và năm vùng, nhà, thác, đình, cầu, trời mây và đài đá, cá koi, bướm, chim, hạc, phi kiếm, 20 hình thần thông. Chạy sau `gen-pixel-hero.py` cũng được, hai bộ không phụ thuộc nhau.
- `python3 scripts/gen-pixel-beasts.py <isnet-general-use.onnx> [id ...]`: linh thú từ `public/art/monsters`, mỗi con 8 khung, sáu kiểu thân (`KIND`). Con mới mà quay mặt sang trái thì thêm vào `LEFT`.
- Chữ: VT323 (SIL Open Font License), chỉ dùng ở trang này.
