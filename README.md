# Việc cần làm · Hachi Studio

Ứng dụng Todo List tiếng Việt, giao diện thích ứng desktop và điện thoại. Thêm, đổi tên, xóa/hoàn tác, đánh dấu hoàn thành/mở lại và lọc công việc. Dữ liệu dùng `localStorage`; không cần tài khoản, API hay dịch vụ ngoài.

## Chạy thử

Tại thư mục repo, chạy `python -m http.server 4173` (Windows có thể dùng `py -m http.server 4173`). Mở **http://localhost:4173**. Ứng dụng không cần bước build hay cài gói. Giữ nguyên địa chỉ khi mở lại để thấy cùng dữ liệu.

## Kiểm thử

Dùng Node.js 20+ và Python 3. Chạy `npm install`, `npx playwright install chromium`, sau đó `npm test`. Playwright tự khởi động máy chủ thử nghiệm. Kịch bản không dùng dữ liệu thật. Kiểm tra hành vi mô phỏng không cần cài gói: `node tests/todo.behavior.cjs`. Xem [báo cáo QA](docs/QA.md).

## Giới hạn

Dữ liệu nằm trong trình duyệt và địa chỉ đang dùng, không đồng bộ sang thiết bị khác. Các thẻ cùng địa chỉ dùng khóa trình duyệt (Web Locks) để tránh ghi đè dữ liệu của nhau. Để lưu dữ liệu, dùng trình duyệt hỗ trợ Web Locks trên localhost hoặc HTTPS. Nếu không có khóa hoặc không ghi được dữ liệu, trang cảnh báo và giữ các thay đổi trong bộ nhớ đến khi tải lại. Xóa dữ liệu trang cũng xóa danh sách. Giới hạn tên: 200 ký tự. Hoàn tác áp dụng cho lần xóa gần nhất trong phiên hiện tại. Không có triển khai production.
