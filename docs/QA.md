# Báo cáo kiểm thử Todo List

## Kết quả xác nhận

Tester độc lập chạy mã giao diện bằng DOM và localStorage mô phỏng: **13/13 kiểm tra đạt**. Phạm vi: trạng thái trống, chặn đầu vào rỗng, bỏ khoảng trắng đầu/cuối, lưu và tải lại, sửa theo mục, hoàn thành và cập nhật tiến độ, lọc, xóa, hoàn tác và cảnh báo khi lưu thất bại.

**Lỗi đã sửa:** Thao tác với công việc khác trong lúc sửa có thể làm mất bản nháp. Kiểm tra hồi quy không đạt nếu bỏ phần khôi phục nội dung bản nháp. Với bản sửa, bản nháp được giữ khi đổi trạng thái hoặc xóa mục khác, khi đổi bộ lọc và sau khi quay lại; có thể lưu rồi tải lại để kiểm tra kết quả.

Chạy lại bộ mô phỏng bằng `node tests/todo.behavior.cjs`. Không cần cài gói.

## Phần cần trình duyệt thật

Bộ Playwright có 7 kịch bản Chromium, gồm thao tác bàn phím, lưu trữ thật, hiển thị văn bản người dùng, độ rộng 320 px và chụp ảnh desktop/mobile. Không tính là đạt nếu chưa có kết quả từ trình duyệt. Xem tab Checks của PR hoặc chạy theo README. Bộ mô phỏng không xác nhận bố cục, hành vi bàn phím thật, lưu trữ thật hoặc ảnh chụp.
