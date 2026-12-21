# UX design documentation — MER Admin

*Ghi chú tiếng Việt: Bộ tài liệu thiết kế UX của MER Admin — mọi nội dung đều
trích từ code thật trên `develop` (thư mục `frontend/`, chuẩn Velzon trong
`template_admin/`), không mô tả tính năng chưa tồn tại. Phần nào chưa có được
ghi rõ là "chưa triển khai" kèm thiết kế để đóng.*

Bộ tài liệu này là đầu ra của đợt rà soát UX ngày 08/12/2026, đối chiếu 14 thẻ
modules-ui-experience (UX-01…UX-08, UX-07-T1/T2, UX-NC01…NC04) với hiện trạng
`frontend/`. Nguyên tắc chung của dự án: **template_admin (Velzon) là chuẩn
UI/UX** — layout, component, theme và hành vi responsive lấy từ template,
không tự viết lại (xem thêm `docs/frontend-architecture.md`).

| Tài liệu | Thẻ | Nội dung |
|---|---|---|
| [01-user-journeys.md](01-user-journeys.md) | UX-01 | Sơ đồ hành trình theo 4 persona trên các module đã xây |
| [02-pos-wireframe.md](02-pos-wireframe.md) | UX-02 | Đặc tả wireframe POS: barcode/bàn phím, giỏ, thanh toán, lỗi mạng |
| [03-design-tokens.md](03-design-tokens.md) | UX-03 | Kiểm kê design token thật từ SCSS theme + quy tắc dùng |
| [04-component-library.md](04-component-library.md) | UX-04 | Kiểm kê component Velzon + pattern component của MER |
| [05-app-shell-navigation.md](05-app-shell-navigation.md) | UX-05 | Đặc tả app shell & điều hướng theo module như đã xây + phần thiếu |
| [06-responsive-pwa.md](06-responsive-pwa.md) | UX-06 | Breakpoint responsive kế thừa + trạng thái PWA trung thực |
| [07-onboarding-contextual-help.md](07-onboarding-contextual-help.md) | UX-07, UX-07-T1/T2, UX-NC01…NC04 | Thiết kế onboarding & hướng dẫn tại bước bị kẹt (dữ liệu/API, luồng, ngoại lệ, kiểm thử) |
| [08-accessibility-qa.md](08-accessibility-qa.md) | UX-08 | Tương phản đo thật, bàn phím/focus, label, checklist regression mỗi release |

Trạng thái nghiệm thu chi tiết của từng thẻ nằm trong ghi chú rà soát trên
Notion (gắn ngày 08/12/2026). Tóm tắt: UX-03, UX-04 và UX-NC01 đạt mức bằng
chứng để chuyển Review/QA sau đợt tài liệu này; các thẻ còn lại phủ một phần
hoặc chưa có — phần thiếu chính xác ghi trong từng tài liệu và trên thẻ.
