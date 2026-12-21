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
   - **Thêm / sửa / xoá / update**: trang thực thể riêng (entity
     page) theo chuẩn không popup ở mục dưới — kể cả form ít trường.
   - **Setting** theo module khi phù hợp.
5. Chuẩn SEO cho mọi trang (title/meta/canonical theo chuẩn Google).

## Chuẩn không popup — trang thực thể (entity page)

Người dùng chốt 2026-12-21: admin MER **không popup**. Mọi thao tác
thêm / xem / sửa / xoá / nhân bản và mọi hành động nghiệp vụ (duyệt,
từ chối, thanh toán, nhập/xuất kho, chọn media/sản phẩm…) đều là một
**trang riêng** trong layout admin, không phải modal, offcanvas/drawer
hay hộp thoại trình duyệt (`window.confirm` / `prompt` / `alert`).
Kiểm kê hiện trạng trước khi chuyển đổi:
`docs/no-popup-admin-audit-2112.md`. Guard tự động:
`tests/contract/no-popup-admin.test.ts`.

### Route thực thể

Trang danh sách giữ nguyên (`/modules/<module>/<section>`, hoặc
`/mer/<section>`); thao tác trên bản ghi là route con của chính danh
sách đó, phục vụ bởi catch-all `[...entity]` render lại đúng section:

| Thao tác | Route |
|---|---|
| Thêm mới | `<danh-sách>/new` |
| Xem chi tiết | `<danh-sách>/<id>` |
| Sửa | `<danh-sách>/<id>/edit` |
| Xoá (trang xác nhận) | `<danh-sách>/<id>/delete` |
| Nhân bản | `<danh-sách>/<id>/duplicate` |
| Hành động nghiệp vụ | `<danh-sách>/<id>/action` |

- Shell dùng chung là `EntityPage`
  (`frontend/src/components/mer/shared/EntityPage.tsx`): breadcrumb +
  nút quay lại + tiêu đề + card nội dung + footer hành động; khi mở,
  danh sách bên dưới ẩn đi và URL phản ánh đúng route thực thể ở trên,
  nên reload trong cùng tab, nút Back của trình duyệt và chia sẻ link
  đều mở lại đúng trang thao tác.
- CRUD dùng chung (`CrudFormModal`, `DeleteConfirmModal` — giữ tên
  component để không vỡ call site) phải render `EntityPage` bên trong,
  không render `Modal`. Component mới đặt tên theo trang
  (`*Page`), không đặt tên `*Modal`/`*Popup`/`*Drawer`.
- Xác nhận xoá và mọi xác nhận nghiệp vụ là trang `/delete` (hoặc
  `/action`) nêu rõ bản ghi, hệ quả và dữ liệu liên quan sẽ bị ảnh
  hưởng, kèm nút Huỷ quay về danh sách/chi tiết. Không
  `window.confirm` cho bất kỳ xác nhận nào, kể cả "đóng form chưa
  lưu" — thay bằng trạng thái ngay trong trang (cảnh báo inline +
  nút ở lại / rời trang).

### Dữ liệu module liên quan nằm trong trang

- Trang chi tiết/sửa của một bản ghi hiển thị ngay trong trang dữ
  liệu của các module liên quan (ví dụ: đơn hàng kèm khách hàng,
  dòng hàng, thanh toán, giao vận, lịch sử trạng thái; sản phẩm kèm
  biến thể, tồn kho theo kho, giá, khuyến mãi, đánh giá) theo
  section/tab trong trang, lấy từ API thật của module liên quan —
  không mở popup để xem dữ liệu liên quan, không bắt người dùng rời
  trang đi tìm ở module khác.
- Thêm bản ghi liên quan (ví dụ thêm thanh toán cho đơn) đi tới trang
  thực thể của module liên quan với dữ liệu điền sẵn (prefill khoá
  liên kết) và quay về trang chi tiết gốc sau khi lưu.
- Picker (chọn sản phẩm/media/khách hàng…) là khối chọn ngay trong
  trang form (tìm kiếm + bảng chọn inline, hoặc section chọn riêng
  trong cùng trang), không phải modal chồng lên form.

### Ngoại lệ duy nhất: điều hướng

- Dropdown menu (menu thao tác trên dòng bảng, menu header, menu ngôn
  ngữ/thông báo/hồ sơ) là điều hướng, được giữ — nhưng mỗi mục menu
  phải dẫn tới trang thực thể, không mở popup.
- Drawer điều hướng của layout (sidebar mobile) được giữ nếu có; nó
  chỉ chứa điều hướng, không chứa form/xác nhận nghiệp vụ. Mọi ngoại
  lệ phải khai báo trong allowlist của guard kèm lý do.
- Toast thông báo kết quả (lưu thành công/lỗi) được giữ; toast không
  chứa form hay nút xác nhận nghiệp vụ.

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
    frontend, và kiểm chứng luồng CRUD thật. Chuẩn không popup được
    canh bởi `tests/contract/no-popup-admin.test.ts` (cấm
    Modal/Offcanvas/`window.confirm` trong
    `frontend/src/components/mer` + `frontend/src/layouts` trừ
    allowlist điều hướng; route `[...entity]` và `EntityPage` trong
    CRUD dùng chung bắt buộc tồn tại).
