# Nguyên tắc giao diện admin MER

Chuẩn bắt buộc cho mọi màn hình admin (người dùng chốt 2026-12-10).

## Nguồn giao diện

1. Lấy view từ `template_admin/` (template Velzon bản quyền) kèm
   components, CSS, JS và thư viện hỗ trợ đi cùng view đó. Không viết
   mới/sáng chế hệ giao diện khác, không dùng input/text đơn giản thay
   cho view chuẩn của template.
2. Chọn view Velzon phù hợp từng module/chức năng (dashboard, bảng,
   form, chi tiết, lịch, kanban…), không cứng nhắc một view cho mọi nơi.

## Cấu trúc module

3. Mỗi module = một menu lớn; trong module nhiều submenu nghiệp vụ.
   Menu/submenu chỉ chứa chức năng nghiệp vụ chuyên nghiệp — không
   tài liệu, hướng dẫn, onboarding hay mục kỹ thuật trong menu.
4. Mỗi module bắt buộc có:
   - **Dashboard tổng quan**: số liệu, báo cáo, thống kê, đồ thị,
     tracking, logs — khách hàng nhìn vào nắm được tình trạng doanh
     nghiệp.
   - **List table**: bảng danh sách chuẩn Velzon, tìm kiếm tự động
     (auto-search khi gõ), sắp xếp mới → cũ mặc định, phân trang.
   - **Thêm / sửa / xoá / update**: chuyển trang chi tiết; popup/modal
     chỉ khi ít trường.
   - **Setting** theo module khi phù hợp.
5. Chuẩn SEO cho mọi trang (title/meta/canonical theo chuẩn Google).

## Dữ liệu & API

6. Không hiển thị API trong admin (không endpoint, method, permission,
   đường dẫn kỹ thuật). API chỉ ở Swagger cho dev.
7. Mọi chức năng đã lên phải chạy được thật với dữ liệu thật từ
   database qua API tương ứng hoạt động thật. Menu không có view thì
   loại bỏ ngay. Không dữ liệu giả/mock ở frontend; dữ liệu demo đi
   qua migrate/seeder vào DB.
8. Validate ngay khi nhập (ví dụ: trường số điện thoại nhập chữ bị
   chặn ngay), không chờ bấm lưu mới báo lỗi. Lỗi hiển thị tiếng
   Việt thân thiện, không lộ mã lỗi thô.

## Ngôn ngữ & kiểm chứng

9. Chỉ hai ngôn ngữ: tiếng Việt (mặc định) và English.
10. Test chức năng đầy đủ cho mỗi màn hình/luồng trước khi coi là
    xong: contract test cho menu/route/quyền, typecheck root +
    frontend, và kiểm chứng luồng CRUD thật.
