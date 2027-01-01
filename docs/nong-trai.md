# Nông Trại Tu Tiên (`/tro-choi/nong-trai`)

Trò nông trại pixel có chiến đấu, lấy cảm hứng từ dòng game nông trại cổ điển (ngày, mùa, cuốc, gieo, tưới, hòm giao hàng). Hình, bản đồ và luật đều là của Tiên Kiếm. Chơi một mình, lưu trong trình duyệt (`tutien-nt-save`). Vàng ở đây là tiền riêng, **không đổi ra Linh Thạch** và không đụng tới lưu của game chính.

## Một ngày
Một ngày từ 6:00 tới 24:00 dài khoảng 3,5 phút ở nông trại, trong rừng trôi chậm bằng một nửa. Cuốc, tưới, dọn tốn thể lực; ngủ hồi đầy. Nửa đêm chưa ngủ, hoặc gục trong rừng, thì hôm sau chỉ còn nửa thể lực, không mất đồ. Mỗi mùa 7 ngày; cây trái mùa sẽ tàn. Linh thảo lớn thêm một ngày nếu đã tưới trước khi ngủ; 7% cây chín thành bản Dị Biến, bán gấp 5.

## Yêu Lâm
Năm vùng, mỗi vùng năm tầng, tầng thứ năm có chúa tể; hết năm vùng thì quay lại, mạnh hơn. Mỗi vùng chỉ có linh thú thuộc hệ của nó, gộp lại đủ 72 loài. Con dưới nửa máu thì ném phù được; con đầu tiên luôn thành công. 5% là Dị Biến. Một linh thú đi theo đánh cùng; con ở chuồng được vuốt ve thì sáng mai tặng Tinh theo hệ, dùng để nâng cấp.

## Mã
- `lib/farm.ts`: luật, không có màn hình. `tests/farm.test.ts`.
- `components/minigames/farm/game.ts`: đất, rừng, đánh nhau trên một canvas nhỏ (rộng khoảng 196 điểm trên điện thoại) phóng to đúng số nguyên lần. Dừng hẳn khi mở bảng hoặc ẩn trang.
- `components/minigames/farm/Farm.tsx`: nút bấm và các bảng. `art.ts`: cắt hình từ các tấm.

## Hình
- `python3 scripts/gen-pixel-beasts.py <isnet-general-use.onnx> [id ...]`: tách nền ảnh linh thú trong `public/art/monsters`, hạ xuống 20–62 điểm, mỗi con 8 khung (thở 2, đi 4, lấy đà 1, đánh 1). Sáu kiểu thân: bốn chân, bay, trườn, bơi, nhiều chân, nhảy (`KIND`). Con mới mà quay mặt sang trái thì thêm vào `LEFT`. 13 ảnh Dị Biến tách không sạch (`BAD_MUT`) được đổi màu từ bản thường.
- `python3 scripts/gen-pixel-scene.py`: đất, cây bốn mùa và năm vùng, nhà, nhân vật, linh thảo, vật phẩm vẽ bằng mã; hiệu ứng đánh nhau thu nhỏ từ `public/art/fx`.
- Chữ: VT323 (SIL Open Font License), chỉ dùng ở trang này.
