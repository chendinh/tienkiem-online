# Chữ giải thích trên giao diện

Quy tắc từ 2026-11-30. Người chơi cũ đã biết luật, nên màn chơi không nhắc lại luật.

| Loại chữ | Đặt ở đâu |
| --- | --- |
| Số liệu, trạng thái, tên nút | Trên màn |
| Cảnh báo mất đồ hoặc không hoàn lại được | Trên màn, một câu ngắn |
| Luật chơi, tỷ lệ, cách vận hành | Sau nút ⓘ, nội dung trong `components/Help.tsx` |
| Điều tự hiểu (bấm để xem, thả vào đây) | Bỏ |

- Mỗi màn một nút ⓘ, đặt cạnh tiêu đề. Không rải nhiều nút trong cùng một màn.
- Cửa sổ dùng `Window` thì truyền `info={HELP.x()}`; chỗ khác dùng `<InfoTip {...HELP.x()} />`.
- Trạng thái trống chỉ cần một câu ("Hòm thư trống.").
- Màn vốn là trang đọc (Cẩm nang, Xác suất, Thiên Thư, phần giới thiệu cho người mới) giữ nguyên chữ.
