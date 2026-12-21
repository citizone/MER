# Seed Data — Dữ liệu mẫu bán lẻ điện tử (ARCH-25, mở rộng ARCH-27)

Thư mục này chứa dữ liệu mẫu gốc do nhóm MER-ERP tự soạn, dùng để nạp thử
và kiểm thử các luồng xử lý của hệ thống (catalog → tồn kho → bán hàng đa
kênh → giao hàng/COD → công nợ → chăm sóc khách hàng).

## Nguồn tham chiếu

Cấu trúc dữ liệu và các cơ chế vận hành được mô phỏng theo nghiên cứu công
khai ngày 2026-12-03 trên **ba** website bán lẻ điện tử lớn của Việt Nam:
`cellphones.com.vn`, `phongvu.vn` và `thegioididong.com` (trang chủ, trang
danh mục, trang sản phẩm, các trang chính sách giao hàng / đổi trả / bảo
hành, chương trình khách hàng thân thiết, thu cũ đổi mới, trả góp, và
thông tin tuyển dụng / giới thiệu doanh nghiệp công khai). Điểm chung của
3 nguồn được coi là chuẩn vận hành ngành; điểm riêng từng bên (ví dụ cửa
sổ đổi trả 10 ngày vs 30 ngày, ngưỡng miễn phí giao hàng 300.000đ vs
5.000.000đ, mô hình nhân viên chuyên trách vs đa nhiệm, hạng thành viên
theo tier vs điểm đổi tiền xuyên chuỗi) được ghi nhận như biến thể mà hệ
thống cần cấu hình linh hoạt — xem `GAP-ANALYSIS.md`. Chỉ lấy **cấu trúc
và dữ kiện**: cây danh mục, tên hãng, tên model sản phẩm thật, mặt bằng
giá tham chiếu (đã làm tròn), và các cơ chế (biến thể dung lượng/màu,
hạng thành viên theo chi tiêu tích lũy, trợ giá thu cũ theo model, dải
khoảng cách giao hàng...).

Không sao chép văn bản marketing hay mô tả sản phẩm của bên tham chiếu,
không dùng hình ảnh, và không dùng thương hiệu của nhà bán lẻ đó trong dữ
liệu. Tên khách hàng, số điện thoại, email, mã đơn và SKU đều là giả lập /
tự sinh theo quy ước MER.

## Quy ước SKU

`SKU = <MODEL-VIẾT-HOA-BỎ-DẤU-GẠCH>[-<DUNG-LƯỢNG>][-<MÀU>]`
(ví dụ `IPHONE17PROMAX-256G-BAC`, `XIAOMIBUDS5-DEN`). Mỗi biến thể
(dung lượng × màu) là một SKU riêng — đúng cách các module tồn kho/bán
hàng của MER tham chiếu hàng hóa theo SKU.

## Các file và module tiêu thụ

| File              | Nội dung                                                                                                                                                                                                                                                                                      | Module MER tiêu thụ chính                                              |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `categories.json` | Cây danh mục 33 nút (điện thoại, laptop, tablet, âm thanh, đồng hồ, phụ kiện, gia dụng, PC/màn hình, tivi, điện máy, hàng cũ...) kèm ghi chú facet lọc                                                                                                                                        | catalog, product-seo                                                   |
| `brands.json`     | 28 hãng (Apple, Samsung, Xiaomi, OPPO, ASUS, JBL...)                                                                                                                                                                                                                                          | catalog, product-seo                                                   |
| `products.json`   | 50 model, 67 SKU biến thể: giá bán + giá gốc, thuộc tính (chip, RAM, màn hình, pin...), số tháng bảo hành, điều kiện trả góp, tình trạng mới/cũ                                                                                                                                               | catalog, product-pim (tương lai), product-seo                          |
| `customers.json`  | 10 khách mẫu; hạng `standard / silver / gold / diamond` mô phỏng cơ chế hạng theo tổng chi tiêu tích lũy năm nay + năm trước (silver từ 3tr, gold từ 15tr, diamond từ 50tr), điểm tích lũy, cờ học sinh                                                                                       | customer-crm                                                           |
| `inventory.json`  | 3 kho/cửa hàng (TP.HCM, Hà Nội, Đà Nẵng) × tồn theo SKU (`onHand` / `reserved`), gồm cả SKU hết hàng tại một số cửa hàng                                                                                                                                                                      | catalog-inventory, advanced-warehouse, omnichannel                     |
| `orders.json`     | 8 đơn đa kênh (POS, web, sàn TMĐT) với trạng thái: hoàn thành, đang giao COD, trả góp đang hoạt động, trả hàng, đổi hàng bù chênh, đặt trước có cọc + thu cũ, nhận tại cửa hàng                                                                                                               | pos-sales, omnichannel, finance-receivables, delivery-cod              |
| `promotions.json` | 11 cơ chế khuyến mãi dạng quy tắc: giảm %, voucher số tiền, ưu đãi theo phương thức thanh toán, quà tặng, trả góp 0%, trợ giá thu cũ theo model, giảm thêm theo hạng, ưu đãi học sinh/giáo viên, flash sale, đặt trước, cam kết thu lại                                                       | pos-sales, omnichannel, customer-crm, marketing-automation (tương lai) |
| `employees.json`  | 8 phòng ban / 9 chức danh / 14 nhân viên mẫu theo cơ cấu cửa hàng bán lẻ (cửa hàng trưởng, tư vấn bán hàng, thu ngân, kỹ thuật, kho, giao nhận, kỹ thuật viên trung tâm bảo hành, kế toán, mua hàng); lương cơ bản + phụ cấp cơm + thưởng KPI; hai mô hình staffing (chuyên trách / đa nhiệm) | hrm-payroll, performance                                               |
| `cashflow.json`   | 16 dòng tiền điển hình của cửa hàng/chuỗi (bán tiền mặt/điện tử, VAT đầu ra, giải ngân trả góp & BNPL, nộp COD, cọc đặt trước, thu hộ tiện ích, phí dịch vụ, hoàn tiền, trả nhà cung cấp, lương, bảo hiểm/thuế, chi phí vận hành, phí kênh) ánh xạ tài khoản kế toán MER                      | accounting, finance-receivables                                        |
| `company.json`    | Doanh nghiệp mẫu: hội sở + kho trung tâm, 3 cửa hàng, 1 trung tâm bảo hành/dịch vụ, văn phòng; 3 dòng liên đơn vị (điều chuyển hàng, định tuyến bảo hành, điểm xuyên cửa hàng)                                                                                                                | multi-company                                                          |
| `GAP-ANALYSIS.md` | Đối chiếu luồng thực tế với năng lực MER-ERP hiện tại và danh sách việc còn thiếu/sai (ARCH-26)                                                                                                                                                                                               | architecture-operations (theo dõi)                                     |

## Cách dùng để kiểm thử luồng

1. Nạp `categories.json`, `brands.json`, `products.json` vào catalog /
   product-seo: kiểm tra cây danh mục, slug tiếng Việt, trang sản phẩm có
   biến thể và giá gốc/giá bán.
2. Nạp `inventory.json` vào catalog-inventory: kiểm tra số dư theo kho,
   `available = onHand - reserved`, cảnh báo sắp hết hàng.
3. Chạy thử các đơn trong `orders.json` qua POS / omnichannel /
   delivery-cod / finance-receivables: mỗi đơn được chọn để chạm một
   luồng riêng (COD, trả góp, trả hàng, đổi hàng, đặt trước, nhận tại
   cửa hàng).
4. Đối chiếu kết quả với `GAP-ANALYSIS.md`: các luồng chưa chạy được
   chính là các gap cần bổ sung task.

## Rich seed generated dataset

The dashboard rich seed is **not** stored as JSON in this directory.
It is generated deterministically by
`apps/api/src/seed/generator.ts` and seeded through domain services
by `apps/api/src/seed/seed-demo-data.ts` when
`MER_SEED_PROFILE=small|large` is used (CLI default: `small`).

- `small`: 212 products / 467 variants, 216 customers, 540 orders,
  4 companies and 4 warehouses.
- `large`: 590 products / 1,315 variants, 1,262 customers, 3,180
  orders, 7 companies and 8 warehouses.
- Both profiles use the same 202-category, 10-industry taxonomy
  (bán lẻ, thời trang, điện máy, mỹ phẩm, nội thất, F&B, bất động
  sản, dịch vụ, ô tô/xe máy, xây dựng) and 60 brand identifiers,
  with original generated product names, descriptions, customers
  and transactions. The industry demo pack (78/156 products,
  140/420 orders) is labelled demo (`[Demo]`, `MER-DEMO-*`,
  `seed-demo-*`) and additive: re-seeding an existing org only adds
  the new industries. No copied retailer text, reviews or hotlinked
  images are used, and demo data is never presented as real
  customers or achievements.
- Real-market pack (additive, both profiles): 54 products / 94
  variants actually sold in Vietnam — điện thoại, laptop, máy tính
  bảng, phụ kiện âm thanh/sạc, gia dụng — with real model names,
  colour/storage/RAM/size/capacity variants and observed VND prices,
  plus 120 (small) / 360 (large) orders over that catalogue only
  (`MER-REAL-*` SKUs, `seed-real-*` orders, `seed-real-po-*`
  purchase orders, multi-warehouse stock). Curated 2026-12-13 from
  public listings of `thegioididong.com` (phones, home appliances),
  `phongvu.vn` (laptops) and `cellphones.com.vn` (tablets,
  accessories): factual names/attributes/prices only, descriptions
  written by MER, no copied marketing text or images. Provenance is
  stamped into each product's `attributeValues`
  (`seedSource`, `seedSourceCapturedAt`) and recorded in
  `real-seed-metadata.json` next to this file; the source of truth
  is `apps/api/src/seed/real-catalog.ts`.
- Construction / real-estate articles (additive): 13 articles in
  content-cms (type `seed-xay-dung-bai-viet`, slugs
  `seed-xay-dung-*`) whose topics/categories come from
  `wecons.vn/tin-tuc` (Cẩm nang xây dựng, Xu hướng thiết kế, Thi
  công công trình Thương mại & Dịch vụ, bất động sản cho thuê);
  bodies are rewritten by MER, not copied. Seeded by
  `apps/api/src/seed/seed-extended.ts` with the same
  draft/in-review/published lifecycle mix as other CMS entries.
- The legacy JSON files above remain the small hand-authored demo
  dataset and reference taxonomy; they are seeded first, then the
  rich generated dataset is added on top.

See `docs/runbooks/database-seed.md` for profile commands,
idempotency keys, report output, inventory/finance reconciliation
and service seams.
