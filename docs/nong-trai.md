# Nông Trại Tu Tiên (`/tro-choi/nong-trai`)

Trò nông trại pixel thong thả, kèm một biển mây mười vùng đất để bay tới và những chuyến lên Vân Đài luyện phi kiếm. Hình, bản đồ và luật đều là của Tiên Kiếm. Chơi một mình, lưu trong trình duyệt (`tutien-nt-save`). Vàng ở đây là tiền riêng, **không đổi ra Linh Thạch** và không đụng tới lưu của game chính.

## Nông trại: thả lỏng, không cày
Nguyên tắc: **đã mắt, đã tai, không bắt chờ, không bắt làm lại**. Không có thể lực, không phải cuốc hay tưới.
- **Đi lại một tay:** kéo để đi, hoặc chạm vào chỗ muốn tới (tự tìm đường; chạm nhà, hòm, tiệm, cổng thì tới nơi tự mở).
- **Trồng:** chọn hạt trong Túi rồi đi trên ruộng. Đi qua là hái cây chín, gieo và tưới luôn một lần. Hết hạt thì tự mua bằng vàng. Không có cây nào tàn vì hết mùa.
- **Cây lớn theo thời gian thật:** một bước lớn (`STEP`) là 2 phút chơi. Ngủ, tọa thiền (một ngày trôi trong nửa phút), dọn xong một đài hay lúc đóng máy (nửa giờ một bước, tối đa một ngày) đều tính vào. Nửa đêm tự sang ngày mới.
- **Bán:** đi ngang Hòm Giao là linh thảo tự bay vào, vàng về ngay.
- **Bày trí:** nút Bày, 19 món, tối đa 60 món trên vườn. Mỗi món cộng linh khí, 1 điểm làm cây lớn nhanh hơn 1% (tối đa 50%), thêm bướm và hạc. Dời hay cất không mất tiền. Ba món mở khi vượt vùng của Vân Đài.
- **Linh thú** ở nhà luôn trong chuồng, đi ngang là được vuốt ve. Con được chọn chỉ đi theo khi lên Vân Đài.
- Mỗi mùa 7 ngày. Trong nhà thay được 4 bộ áo.

## Ruộng ngũ hành (`grove.ts`, `Garden.tsx`)
Người chơi chỉ cần **đi dạo**: đi qua là hái và gieo. Mọi thứ khác là tùy thích.
- **Năm màu:** Kim vàng, Mộc lục, Thủy lam, Hỏa đỏ, Thổ nâu. Năm loại cơ bản không bao giờ hết hạt; ruộng tự gieo sao cho hai ô cạnh nhau luôn khác màu (`natural`). Cấp 1 có ba màu, cấp 2 thêm Thổ, cấp 3 thêm Kim. Màu của mùa lớn nhanh hơn 30%.
- **Pha màu:** hái một cây khi cây khác màu đứng cạnh thì ô đó có thể mọc cây mang cả hai màu (`blend`, `pick`). Mỗi tổ hợp hai, ba, bốn màu là một giống; đủ năm màu thì mỗi mùa một giống, ban đêm thêm một: tổng 30. Lần đầu chắc chắn ra, sau đó luôn có ngưỡng bảo đảm (`done.dry`). Máy tự đi dạo: giống đầu sau hơn một phút, khoảng 17 giống sau 10 phút.
- **Vẽ:** nút Ruộng, tô cây lên ô. Ô đã vẽ luôn mọc đúng cây đó, không pha màu. Cây chưa gieo được thì mờ đi kèm lý do (`lacks`).
- **Sang mùa:** cây chưa chín rụng, cây chín ở lại. Cây Thế Giới tuổi thứ hai giữ cả cây non.
- **Cuốc mở đất:** ruộng 12 × 8, 13 × 10, 13 × 12 (`LANDS`).
- **Trận pháp:** 8 hình, biết trận nào thì bấm Bày là ruộng tự trồng. Chỉ tính ô đã vẽ.
- **Cây Thế Giới:** hai thanh, số giống đã pha và báu vật Vân Hải bất kỳ. Lại gần là cây tự nhận.
- **Âm thanh:** mỗi hành một giọng (chuông, đàn tranh, giọt nước, tỳ bà, mõ). Hái cây là chơi tiếp bài nhạc của nông trại, mỗi cây một nốt. Tọa thiền thì gió lướt từng cột, ngũ hành thành ngũ âm.

## Vân Hải: thế giới quanh nông trại (`lib/world.ts`, `roam.ts`)
Một bản đồ liền mạch 300 × 284 ô trên biển mây, không màn hình chờ. **Bước khỏi rìa đảo là tự lên phi kiếm, chạm đất liền là tự xuống đi bộ.**
- **Mười vùng đất**, mỗi nơi một sắc, một khúc nhạc, một báu vật: Linh Điền Đảo (nhà), Vân Tập Trấn (chợ), Thanh Loan Sơn Thành (núi thành ba tầng, tháp, chuông), Trúc Hải, Tuyết Phong (suối nóng), Hỏa Diệm Đảo (núi lửa), Nguyệt Hồ (luôn là đêm), Vạn Kiếm Trủng, Bàn Đào Viên, Thiên Cung Cổ Tích. Thêm 16 đảo nhỏ.
- **Đường bay:** đốm sáng nối các vùng, mỗi đốm một nốt cao dần và đẩy nhanh một đoạn. Có cá Côn bơi dưới mây, đạo hữu bay ngang.
- **Làm mới mỗi sáng:** 12 báu vật mỗi vùng (đi qua là nhặt), 18 rương, một việc nhờ của mỗi người trong 15 cư dân. Ba tim được quà, tối đa năm tim.
- **Sưu tầm:** 8 thứ để cưỡi, 22 tiên tích (đọc đủ được Thanh Long), gặp linh thú hoang để mở tên trong đồ giám. Không có gì bắt buộc, không có gì mất đi nếu bỏ lỡ.
- **Bản đồ** (nút Bản đồ hoặc phím M): vùng đã tới thì bay thẳng tới được. Thiên Cung có Gương Trời để về nhà.
- `buildWorld()` dựng thế giới từ số cố định nên ai cũng thấy như nhau. Dời hay thêm gì thì chạy `tests/world.test.ts`: kiểm tra mọi người, bia, rương, chỗ ngồi đều tới được.
- **Đảo trôi** (`drift` trong `world.ts`): mỗi sáng khoảng 17 đảo nhỏ ở chỗ mới, mười kiểu (rương, bia, vườn quả, linh tinh, sạp hàng, suối ấm, hạt giống, phế viên có nội thất, linh thú, cổng trăng). Không có trên bản đồ. `buildWorld(day)` ghép chúng lên mười vùng đất cố định.
- **Sự kiện khi bay** (`flight.ts`): đèn trời chở quà, mưa sao băng, đàn hạc, vòng linh quang, Kim Long, cá chép nhảy mây, thương thuyền. Mỗi lúc một sự kiện, bỏ qua cũng không sao.
- Đất được vẽ sẵn theo mảnh 16 × 16 ô, giữ 60 mảnh gần nhất.

## Trang trí đảo (`lib/decor.ts`, `lib/bazaar.ts`, `Deco.tsx`)
- **Danh mục** (`decor.ts`): 8 bộ × 8 món (`<bộ>_<dáng>`: ghe, den, ban, co, chau, binh, lon1, lon2), 19 món cây cảnh cũ, 8 nền (`nen:`), 5 hàng rào (`rao:`). Nền và rào mua một lần, vẽ không giới hạn. `w`, `h` là số ô món chiếm; `gap` là đi xuyên được; `sit` là ngồi được.
- **Giá** (`bazaar.ts`, `rate`): một ngày bốn buổi, mỗi bộ có sóng riêng, từ 0,55 đến 1,7 lần giá gốc, tính từ hạt giống nên hỏi lại không đổi. Bán lại được 60% giá lúc đó.
- **Kệ hàng** đổi mỗi sáng: tiệm nhà 6 món, Kỳ Trân Các ở trấn 9, sạp trên mây 4 (rẻ 30%), thương thuyền 3 món lớn (rẻ 20%). **Hộp lạ**: 3 hộp một ngày, luôn ra món chưa có.
- **Cảnh đảo** 1 đến 5 sao (`scenery`), mỗi sao một quà và một vị khách dạo chơi biết khen và cho vàng. 4 món khác nhau cùng bộ thì hiện linh cảnh.
- **Bát Cảnh Viên** (`lib/plots.ts`, đất dựng trong `lands()` của `lib/world.ts`): khu vườn phía nam đảo nhà. Đại lộ ba ô, trục x = 8; tám sân 13 × 9 ô cùng một khuôn xếp bốn hàng hai bên, rào kín, cổng quay ra đại lộ; cuối đường là quảng trường tròn cho đồ sân vườn cũ.
- **Khuôn một sân** (`COURTS`): món lớn giữa phía sau, hai cánh hai bên, bàn trên trục, đèn, đôn, cờ, chậu đứng thành đôi. Có một món là món sinh đôi (`t`, không tính vào kho) tự đứng đối xứng. Món chưa có thì cây, bụi, hoa đứng thay (`stand`).
- **Tự về chỗ** (`settle`): chạy khi ở nhà và kho có món mới. Nền, rào (`dress`) lấy mẫu đẹp nhất đang có, sân trống dùng đá cuội và rào trúc.
- **Ngắm** (nút ở nhà): ống kính tự lướt qua tám sân. `Đổi kiểu` đổi chỗ các sân, lật cánh, đổi nền. Món đặt tay (`h`) và ô vẽ tay (`hand`) được giữ nguyên; món cất bằng tay (`rest`) ở lại kho tới lần Đổi kiểu sau.
- **Bản lưu trước khu vườn** (không có `yard`): đồ không đặt tay được nhấc hết và tự về vườn, cây dại trên đảo nhà mọc lại.
- **Tự tay** (trong Ngắm): đặt ngón lên món rồi kéo, thả là đặt (tự nhích vào chỗ trống gần nhất), thả xuống khay là cất, kéo đất trống để ngắm. `Hoàn tác` nhớ 40 bước, `Cất hết` dọn sạch đảo. Nền, rào, dọn cây dại thì kéo ngón tay. Thoát bằng nút Xong hoặc Esc; món đang cầm về chỗ cũ.

## Vượt vật cản (`vault` trong `game.ts`)
Đẩy thẳng vào vật cản là tự qua: thấp thì nhảy (có lúc lộn vòng), thân cây thì lướt, nước thì đạp nước, nhà và vách núi thì bay kiếm; lách qua góc thì nép người. Chỉ ở ngoài trận.

## Nhạc (`music.ts`)
Sáu khúc soạn riêng, ngũ cung Rê trưởng, máy tự chơi bằng Web Audio (đàn tranh, sáo trúc, dàn dây, trầm, trống): nhà, phố chợ, núi cao, nơi tĩnh lặng, bay, Vân Đài. Đổi vùng thì khúc cũ nhỏ dần, khúc mới vào. Nhạc của trang web tự ngừng khi vào đây và chơi tiếp khi rời đi (`getAudio().hold`), không đổi cài đặt của người chơi. Tắt bật riêng trong Giúp (`tutien-nt-music`).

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
- `python3 scripts/gen-pixel-decor.py`: nội thất, nền, hàng rào, đèn trời, hộp lạ. Dùng lại cọ vẽ của `gen-pixel-scene.py`.
- `python3 scripts/gen-pixel-hero.py`: nhân vật 32 × 40, 8 bộ áo, mỗi bộ 56 khung (thở, đi 6 khung, làm việc, xuất kiếm, tọa thiền, giơ tay, vui).
- `python3 scripts/gen-pixel-scene.py`: đất, cây theo bốn mùa và năm vùng, nhà, thác, đình, cầu, trời mây và đài đá, cá koi, bướm, chim, hạc, phi kiếm, 20 hình thần thông. Chạy sau `gen-pixel-hero.py` cũng được, hai bộ không phụ thuộc nhau.
- `python3 scripts/gen-pixel-beasts.py <isnet-general-use.onnx> [id ...]`: linh thú từ `public/art/monsters`, mỗi con 8 khung, sáu kiểu thân (`KIND`). Con mới mà quay mặt sang trái thì thêm vào `LEFT`.
- Chữ: VT323 (SIL Open Font License), chỉ dùng ở trang này.
