# UX-08 — Accessibility & QA (checklist grounded vào template thật)

*English summary: Accessibility baseline measured against the real MER
palette (contrast ratios computed from the shipped hex values), the
template's focus/keyboard properties, and a per-release regression
checklist. No automated a11y audit has been run yet — stated honestly.*

## 1. Tương phản — ĐO THẬT từ palette đang chạy

Tỷ lệ tương phản WCAG 2.x tính từ đúng mã hex trong
`frontend/src/assets/scss/_variables-custom.scss` / `custom.scss`
(công thức luminance chuẩn; ngưỡng AA: chữ thường ≥ 4.5, chữ lớn/UI ≥ 3.0):

| Cặp màu | Tỷ lệ | Kết luận |
|---|---|---|
| Ink `#2A211C` trên cream `#F5EFE4` (chữ chính/nền chính) | **13.77** | Đạt AAA |
| Primary `#6B3F2D` trên cream (link, chữ nhấn) | **7.73** | Đạt AAA |
| Trắng trên primary `#6B3F2D` (nút chính) | **8.85** | Đạt AAA |
| Trắng trên secondary `#8C5E41` | **5.54** | Đạt AA |
| Trắng trên success `#2E7D4F` | **5.05** | Đạt AA |
| Trắng trên info `#4F7FA8` | **4.26** | Chỉ đạt AA chữ lớn — không dùng cho chữ nhỏ |
| Trắng trên danger `#E4572E` | **3.68** | Chỉ đạt AA chữ lớn/thành phần UI — nút danger phải kèm nhãn chữ rõ, không dùng cho đoạn text nhỏ |
| Danger `#E4572E` trên cream (chữ lỗi) | **3.22** | Chỉ chữ lớn — thông điệp lỗi nên kèm chữ ink/đậm, không chỉ dựa vào màu đỏ-cam |
| Trắng trên warning `#D9930D` | **2.58** | **Không đạt** — bề mặt warning phải dùng chữ ink `#2A211C`, không dùng chữ trắng |
| Warning `#D9930D` trên cream | **2.26** | **Không đạt cho chữ** — chỉ dùng làm nền/viền kèm chữ ink |
| Xám phụ `#878A99` (gray-600, chữ muted của template) trên trắng | **3.43** | Chỉ chữ lớn — chữ phụ thiết yếu không dùng màu này ở cỡ nhỏ (kế thừa từ template, đã ghi nhận) |

Quy tắc rút ra (bắt buộc cho màn hình mới): (1) text thường chỉ dùng ink
trên cream/trắng hoặc trắng trên primary/secondary/success; (2) warning =
nền `#D9930D` + chữ ink; (3) danger/info chỉ cho chữ lớn, badge, viền —
thông tin không bao giờ truyền bằng màu đơn độc (luôn kèm nhãn chữ/icon).

## 2. Bàn phím & focus — thuộc tính thật của template

- Vòng focus: `$focus-ring-width: 0.25rem`, màu primary ở opacity 0.25
  (`_variables.scss`) — focus luôn nhìn thấy; **cấm** `outline: none` trong
  component MER.
- Modal/dropdown của Bootstrap 5.3 + reactstrap có sẵn: Esc đóng, focus
  trap trong modal, `aria-expanded`/`aria-haspopup` trên dropdown.
- `<html lang="vi">` đã đặt ở layout gốc — screen reader đọc đúng ngôn ngữ.
- Kịch bản bắt buộc của thẻ (hoàn tất biểu mẫu bằng bàn phím khi có lỗi)
  được cụ thể hóa thành ca regression R-03 ở mục 4: thứ tự focus theo luồng
  nhập → gửi thiếu trường bắt buộc → focus tới đúng trường lỗi, thông báo
  lỗi liên kết với trường, dữ liệu hợp lệ được giữ → sửa bằng bàn phím →
  gửi lại thành công. Pattern giữ dữ liệu + `ErrorNotice` đã có ở
  `components/mer/shared.tsx`; việc **chuyển focus tới trường lỗi** là
  việc từng màn hình phải làm khi xây — chưa đồng đều, nằm trong checklist.

## 3. Label & lỗi đọc được

- Form dùng `FormGroup` + `Label htmlFor` + `Input id` (primitive
  reactstrap) — cặp label/trường là quy tắc bắt buộc; lỗi theo trường đặt
  cạnh trường và liên kết `aria-describedby` khi xây màn hình mới.
- Lỗi đọc được: mọi lỗi API về qua envelope `{error:{code,message}}`,
  hiện nguyên văn `message` (tiếng Việt từ backend) qua `ErrorNotice`;
  mất mạng hiện mã `NETWORK_ERROR` với thông điệp dự phòng của API client
  (`lib/mer/api.ts`) — không hiện stack trace/lỗi kỹ thuật thô.

## 4. Checklist regression mỗi release (đầu ra vận hành của thẻ)

Chạy cho mọi release frontend; tick vào bản ghi phát hành:

| # | Hạng mục | Cách kiểm |
|---|---|---|
| R-01 | Điều hướng toàn bằng bàn phím qua sidebar → màn hình → form chính | Tab/Shift+Tab/Enter/Esc, không kẹt focus |
| R-02 | Focus luôn nhìn thấy (vòng primary 0.25rem) | Tab qua input/button/link ở 3 màn hình mẫu |
| R-03 | Ca lỗi biểu mẫu của thẻ (mục 2) | Bỏ trống trường bắt buộc → focus đúng trường lỗi → sửa bằng bàn phím → gửi lại, không nhập lại dữ liệu hợp lệ |
| R-04 | Tương phản điểm kiểm | Đối chiếu bảng mục 1; cảnh giác warning/danger/info và chữ muted cỡ nhỏ |
| R-05 | Label của mọi input mới | Quét form mới thêm trong release: đủ cặp Label/Input |
| R-06 | Lỗi đọc được | Gây 1 lỗi API + 1 lần mất mạng: thông điệp vi-VN, không stack trace |
| R-07 | Responsive 4 cỡ | xs (≤576), md (768), lg (1024 — POS), xl (≥1200): không vỡ layout, bảng cuộn trong card |
| R-08 | Trạng thái empty/loading | Màn hình mới: đủ pattern ở [04](04-component-library.md) mục 5 |
| R-09 | Kiểm tra tĩnh | `npm run type-check`, `npm run lint`, `npm run format:check` đạt (script có sẵn trong `frontend/package.json`) |
| R-10 | Test component (khi đã có runner) | Hiện **chưa có** test runner cho frontend — bổ sung runner + visual test là follow-up đã ghi ở [04](04-component-library.md) |

## 5. Trạng thái trung thực

Đã có: số đo tương phản thật + quy tắc (mục 1), thuộc tính focus/bàn phím
của template (mục 2), pattern label/lỗi (mục 3), checklist regression
(mục 4 — đầu ra tài liệu của thẻ). **Chưa có**: một lượt audit a11y đã
chạy (thủ công hay axe/Lighthouse — chưa công cụ nào được nối), và
checklist chưa được vận hành qua một release thật. Vì vậy UX-08 ở mức
**phủ một phần**, giữ Backlog; lần chạy checklist đầu tiên trên release
frontend kế tiếp là bằng chứng để đóng thẻ.
