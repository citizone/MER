# MER-CMS · Đợt cải tiến trải nghiệm

Baseline: `5756f6c02`, repository `citizone/MER`. Ngày rà soát: 2026-11-19.

Website trước đây giới thiệu hạ tầng và subdomain, trong khi đặc tả định vị MER-CMS là sản phẩm bán hàng và vận hành. Đợt này đưa nhu cầu kinh doanh lên trước, bổ sung tìm giải pháp theo ngành, làm rõ trạng thái gửi liên hệ và giảm mật độ điều hướng quản trị.

## Phạm vi đã rà

Đã truy vết trang chính, các trang con, liên kết nội bộ và toàn bộ dòng của các nguồn dữ liệu liên quan: **973 mục duy nhất** trước khi bổ sung tài liệu/FR/task của đợt này, gồm 875 trang, 95 database block và 3 block. Trong đó có 64 hồ sơ thư viện, 63 FR, 382 task kế hoạch, 3 dòng nhật ký thực hiện, 95 hồ sơ bảng và 249 hồ sơ cột. Các database block là nhiều góc nhìn dùng chung nguồn, không phải 95 bộ dữ liệu độc lập.

Đây là kiểm kê toàn văn/thuộc tính và kiểm tra cấu trúc, sau đó đối chiếu sâu các phần UI, route và luồng được sửa. Không phải nghiệm thu toàn bộ API hoặc mọi quy tắc kế toán/kho. Sáu hình thiết kế nền đã được xem lại. Các hồ sơ bảng/cột phần lớn chỉ chứa thuộc tính; thân trống không có nghĩa mất dữ liệu.

Nguồn gốc: [MER-CMS](https://app.notion.com/p/f1b2827f1f444d358d2c2cefd4aba8c5). Báo cáo làm việc: [Đợt cải tiến UI/UX & đối chiếu mã nguồn](https://app.notion.com/p/41d11185fe86812e8d61ec31a66af573).

## Đã triển khai

| Phạm vi | Kết quả |
| --- | --- |
| Website `/` | Nội dung theo công việc; nhận diện xanh/kem/đất nung; minh họa có nhãn dữ liệu mẫu; CTA về giải pháp và tư vấn |
| `/services` | Bộ chọn ngành theo URL, tìm không dấu, trạng thái rỗng, truyền phân hệ sang chủ đề liên hệ |
| `/contact` | Nhãn form/autocomplete/giới hạn độ dài; chỉ xác nhận khi upstream trả thành công; giữ nội dung khi lỗi |
| Public API adapter | Fixed server routes gọi `GET /api/v2/posts` và `POST /api/v2/contacts`, không serialize API key; không mở proxy tùy ý |
| `/blog` | SSR, đọc đúng collection phân trang, phân biệt lỗi với danh sách rỗng, tải lại khi lỗi |
| `/experience` | Prototype FR-60: đủ/thiếu/thừa, UNKNOWN, hết hạn, hủy, giao dịch trễ/lặp; nhật ký và ngoại lệ; không kết nối ngân hàng |
| Admin | Menu theo công việc, nhóm mặc định theo trang, Ctrl/Cmd K, tìm không dấu, ↑↓/Enter/Esc và trả focus; dịch Việt/Anh; loại route rỗng |
| SEO/accessibility | Canonical không query, lang vi, tiêu đề riêng, noindex prototype, menu mobile, skip link, focus và reduced motion |
| Notion | Chỉnh từng khối trang chủ; giữ nguyên trang con; thu gọn các view nhật ký; chỉnh ba bảng chính; gắn mốc lịch sử và đối chiếu stack |

FR-64 mới mô tả tìm nhanh màn hình. Hai task MER-UX nằm trong backlog hiện có. Task prototype FR-59/60 được tái sử dụng; FR-59 còn tiếp tục. Chưa chọn trạng thái Đã nghiệm thu vì chưa có reviewer và kiểm tra môi trường triển khai.

## Kiểm chứng

- Nuxt production build: đạt.
- `vue-tsc --noEmit`: đạt.
- 7 ca unit về thanh toán mẫu và validation liên hệ: đạt.
- 9 ca website trên desktop/mobile: đạt; một ca mobile-menu được bỏ qua có chủ đích ở desktop.
- 2 ca điều hướng admin trên desktop/mobile: đạt sau khi bổ sung tên truy cập cho nút icon ở mobile.
- Plugin MER production bundle: build đạt; CSS mới được nạp qua `MerShellController`.
- `git diff --check`: đạt.

Kiểm thử trình duyệt dùng Chromium và upstream HTTP fixture cục bộ, không gửi liên hệ hoặc tiền thật. Admin được kiểm bằng component thật trong fixture; không giả lập rằng Botble/PHP/database đã chạy. Môi trường làm việc không có PHP runtime nên chưa chạy PHPUnit hoặc kiểm thử toàn bộ backend.

## Chạy lại và triển khai

```sh
cd frontend
pnpm install --frozen-lockfile
pnpm --filter mer-frontend-main build
cd main
pnpm typecheck
pnpm test:unit
pnpm test:browser
```

Browser tests cần Chromium tại `/usr/bin/chromium`, hoặc đặt `PLAYWRIGHT_CHROMIUM_PATH`. Fixture điều hướng dùng Vite/Vue plugin trong dependencies backend:

```sh
cd backend
npm install
npm run build:mer
php artisan cms:plugin:assets:publish mer
```

Lệnh cuối cần runtime Botble có dependencies và quyền ghi assets. Publish cả `mer-app.js` và `mer-app.css` cùng bản phát hành. Script `prod` cũ trỏ tới `vite-build.mjs` không có trong checkout; `build:mer` là đường build riêng cho plugin, không thay pipeline toàn bộ Botble.

Website dùng `NUXT_UPSTREAM_API_BASE` (mặc định `https://api.mercms.shop/api/v2`), được thêm vào environment service frontend. Hai endpoint này là public theo `ApiAccessPolicy`; không cấp key admin cho website. Xác nhận API global toggle/contact module trên staging trước phát hành. Frontend affiliate/controller nằm ngoài thay đổi cấu hình này.

## Ưu tiên cạnh tranh tiếp theo

1. **FR-59, chuyển dữ liệu có đối chiếu:** dry-run, mapping/conflict, kiểm tổng tồn/công nợ, chống trùng và rollback theo lô. Giảm chi phí chuyển đổi hệ thống.
2. **FR-60 và hàng chờ ngoại lệ:** tiếp tục từ prototype sang provider sandbox, xác thực webhook, chống trùng và nghiệm thu UNKNOWN/retry. Đo số lần thu trùng và thời gian đối soát.
3. **API và ownership:** mapping thiết kế `/api/v1`/PostgreSQL sang repo `/api/v2`/MySQL; contract tests trước khi sinh client hoặc thêm module ngành.

Không tạo lại FR-59…63 hoặc MER-EXT-CASE. Các hướng Zalo, hóa đơn, AI, offline và đa kênh đã có backlog; phạm vi provider, pháp lý và pilot cần được xác minh trước khi quảng bá.

Đối chiếu nguồn chính thức: [KiotViet Public API](https://www.kiotviet.vn/huong-dan-su-dung-kiotviet/retail-ket-noi-api/public-api/), [Sapo Webhook](https://support.sapo.vn/sapo-webhook), [MISA AMIS](https://amis.misa.vn/). Các nguồn cho thấy tích hợp, đa kênh và nhiều phân hệ là mức cạnh tranh hiện có; chưa có dữ liệu để kết luận MER-CMS vượt đối thủ. Khác biệt cần chứng minh bằng thời gian hoàn thành và sai sót trong một luồng pilot thực tế.
