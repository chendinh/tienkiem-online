# Hôm Nay

Mục tiêu: mỗi ngày người chơi có thứ để **quyết định** và có thể **thua vì chọn sai**. Luật thuần ở `lib/today.ts`, nước đi trong `lib/game.ts`, giao diện ở `components/Today.tsx` và `app/ds/today.css`.

## Dãy ô Hôm Nay
Trên màn chính, dưới thanh Nhập Môn. Hiện khi đã thu phục con đầu tiên, đạt Lv3, hoặc có linh thú đang chờ. Luôn 6 ô (điện thoại: 2 hàng × 3): Kỳ ngộ, Tháp, Phó Bản, Nhiệm vụ, Rương tuần, Công việc. Thú chờ thu phục là một thanh riêng bên dưới, chỉ khi có. Viền vàng và chấm đỏ là đang đợi người chơi; Công việc là việc tùy chọn nên chỉ có chấm xanh lá.

## Chờ thu phục
Tắt “Tự thu phục” thì linh thú đáng chú ý vào hàng chờ `st.tames` (tối đa `BALANCE.tameQueueMax` = 5, con cũ nhất bỏ khi con mới tới). Hành trình không dừng, không đếm giờ. Con đầu tiên của Nhập Môn vẫn hỏi ngay (`st.decision`). Câu hỏi cũ đang treo trong bản lưu được chuyển vào hàng chờ ở tick kế tiếp.

## Tháp Thử Luyện
- Lần đầu vào tháp bắt đầu từ tầng (cấp − 6) + 1, các tầng dưới không trả thưởng.
- 100 tầng. Địch của tầng giống nhau cho mọi người (`towerFoe`), cấp = 1 + (tầng − 1) / 2, tối đa cấp trần; mỗi tầng mạnh thêm 1,2%, tầng 10, 20… mạnh thêm 30% và hai hệ.
- Mô phỏng đủ đồ, Linh Thú, chiêu: leo tới khoảng tầng gấp đôi cấp (Lv9: 22 đến 26, Lv28: khoảng 52).
- Luật xoay 7 ngày: Cấm một hệ, Tốc Chiến, Thiết Giáp, Độc Hành, Cuồng Nộ, Thú Vương, Tuyệt Linh.
- Mỗi ngày được thua 3 lần, vượt tối đa 10 tầng. Trận dùng dòng số riêng, không đụng hành trình, không đụng Sinh Lực.
- Thưởng một lần mỗi tầng: 30 + 15 × tầng Linh Thạch; mỗi 5 tầng thêm phù và đan; mỗi 10 tầng một pháp khí Địa.

### Màn Tháp (`components/Tower.tsx`, `app/ds/tower.css`)
Một cửa sổ (điện thoại: toàn màn hình), ba pha: đối đầu (hai bên, thanh so chỉ số, Linh Thú đi cùng), giao chiến khoảng 1,3 giây (đòn mạnh nhất của mỗi bên rồi phán quyết; hiệu ứng Tắt thì bỏ qua), kết quả (Sinh Lực còn lại, ai gây bao nhiêu sát thương, bảng từng hiệp mở được từng dòng). Chỉ một vùng cuộn.

## Kỳ Ngộ
120 kỳ ngộ (18 trong `lib/today.ts`, còn lại mỗi cái một dòng trong `lib/fates.ts`), mỗi ngày thêm 5, giữ tối đa 10, một cái chỉ quay lại sau ít nhất 100 cái khác (khoảng 20 ngày). Cửa sổ hiện từng cái, có nút “Xem cái khác”. Đường chắc chắn hoặc đường liều (tỷ lệ hiện trên nút; Linh Căn trùng hệ +20%). Kết quả do máy chủ quyết bằng hạt giống thế giới nên trình duyệt không đoán trước được. Thêm kỳ ngộ: thêm một dòng vào `ROWS` ở `lib/fates.ts`; test giữ tỷ lệ và phần thưởng trong khung.

## Điềm báo Phó Bản
Mỗi ngày một điềm (`OMENS`), đáp án là một trong ba thế: Cường Công, Cố Thủ, Phá Giáp. Đúng: sát thương ×1,25, chịu đòn ×0,8, Linh Thạch +25%. Sai hoặc không chọn: như cũ. **Máu Dị Thú được đo khi bỏ thế trận ra**, nên chọn đúng thật sự nghiêng được trận. Thế trận không gửi cho người khác (`unplanned`).

## Rương Tuần
Ngày được tính khi leo tháp, giải kỳ ngộ hoặc chọn thế trận. 5/7 ngày (tuần từ thứ Hai, 00:00 UTC) mở rương: pháp khí Địa, Linh Noãn (đang có trứng thì gấp đôi Linh Thạch), 200 × cấp Linh Thạch, 3 Khế Ước Phù Huyền. Rương đã đạt chưa mở được giữ lại.

## Nhật ký bớt vụn
Tự dùng đan không còn ghi một dòng mỗi lần (chỉ ghi khi phải tự mua). Bỏ qua linh thú không ghi dòng.
