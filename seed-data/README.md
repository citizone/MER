# Seed Data — Dữ liệu mẫu bán lẻ điện tử (ARCH-25)

Thư mục này chứa dữ liệu mẫu gốc do nhóm MER-ERP tự soạn, dùng để nạp thử
và kiểm thử các luồng xử lý của hệ thống (catalog → tồn kho → bán hàng đa
kênh → giao hàng/COD → công nợ → chăm sóc khách hàng).

## Nguồn tham chiếu

Cấu trúc dữ liệu và các cơ chế vận hành được mô phỏng theo nghiên cứu công
khai ngày 2026-12-03 trên website bán lẻ điện tử `cellphones.com.vn`
(trang chủ, trang danh mục, trang sản phẩm, các trang chính sách giao
hàng / đổi trả / bảo hành, chương trình khách hàng thân thiết, thu cũ đổi
mới, trả góp). Chỉ lấy **cấu trúc và dữ kiện**: cây danh mục, tên hãng,
tên model sản phẩm thật, mặt bằng giá tham chiếu (đã làm tròn), và các cơ
chế (biến thể dung lượng/màu, hạng thành viên theo chi tiêu tích lũy, trợ
giá thu cũ theo model, dải khoảng cách giao hàng...).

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

| File | Nội dung | Module MER tiêu thụ chính |
| --- | --- | --- |
| `categories.json` | Cây danh mục 33 nút (điện thoại, laptop, tablet, âm thanh, đồng hồ, phụ kiện, gia dụng, PC/màn hình, tivi, điện máy, hàng cũ...) kèm ghi chú facet lọc | catalog, product-seo |
| `brands.json` | 28 hãng (Apple, Samsung, Xiaomi, OPPO, ASUS, JBL...) | catalog, product-seo |
| `products.json` | 50 model, 67 SKU biến thể: giá bán + giá gốc, thuộc tính (chip, RAM, màn hình, pin...), số tháng bảo hành, điều kiện trả góp, tình trạng mới/cũ | catalog, product-pim (tương lai), product-seo |
| `customers.json` | 10 khách mẫu; hạng `standard / silver / gold / diamond` mô phỏng cơ chế hạng theo tổng chi tiêu tích lũy năm nay + năm trước (silver từ 3tr, gold từ 15tr, diamond từ 50tr), điểm tích lũy, cờ học sinh | customer-crm |
| `inventory.json` | 3 kho/cửa hàng (TP.HCM, Hà Nội, Đà Nẵng) × tồn theo SKU (`onHand` / `reserved`), gồm cả SKU hết hàng tại một số cửa hàng | catalog-inventory, advanced-warehouse, omnichannel |
| `orders.json` | 8 đơn đa kênh (POS, web, sàn TMĐT) với trạng thái: hoàn thành, đang giao COD, trả góp đang hoạt động, trả hàng, đổi hàng bù chênh, đặt trước có cọc + thu cũ, nhận tại cửa hàng | pos-sales, omnichannel, finance-receivables, delivery-cod |
| `promotions.json` | 11 cơ chế khuyến mãi dạng quy tắc: giảm %, voucher số tiền, ưu đãi theo phương thức thanh toán, quà tặng, trả góp 0%, trợ giá thu cũ theo model, giảm thêm theo hạng, ưu đãi học sinh/giáo viên, flash sale, đặt trước, cam kết thu lại | pos-sales, omnichannel, customer-crm, marketing-automation (tương lai) |
| `GAP-ANALYSIS.md` | Đối chiếu luồng thực tế với năng lực MER-ERP hiện tại và danh sách việc còn thiếu/sai (ARCH-26) | architecture-operations (theo dõi) |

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
