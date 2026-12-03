# Gap Analysis — Luồng bán lẻ thực tế vs MER-ERP (ARCH-26)

Ngày đối chiếu: 2026-12-03. Nguồn thực tế: nghiên cứu công khai trên
`cellphones.com.vn` (trang chủ, danh mục, sản phẩm, chính sách giao hàng /
đổi trả / bảo hành, chương trình thành viên, thu cũ đổi mới, trả góp —
xem `README.md` của thư mục này), mở rộng thêm `phongvu.vn` và
`thegioididong.com` ở mục "Bổ sung đối chiếu 3 nguồn (ARCH-27)" cuối
tài liệu này. Phía MER: `module-catalog` và tài liệu
`docs/modules/*.md` trên nhánh develop tại thời điểm đối chiếu (24 module
code, sau Batch 4 Wave A).

Mức độ: **thiếu hẳn** (chưa có năng lực), **có một phần** (có nền nhưng
chưa đủ/khác cơ chế thực tế).

## Điểm MER đã khớp thực tế (giữ nguyên)

- Tồn kho dạng sổ cái theo SKU × kho, `available = onHand - reserved`,
  trừ tồn toàn bộ hoặc không gì cả khi bán (catalog-inventory).
- Đơn đa kênh chống xử lý trùng theo (kênh, mã đơn ngoài) (omnichannel).
- Giao hàng + đối soát COD theo shipper: đã thu / đã nộp / còn cầm
  (delivery-cod).
- Trả hàng tại POS bắt buộc lý do, giới hạn số lượng theo đơn gốc
  (pos-sales).
- Tích điểm theo giá trị hóa đơn (1 điểm / 10.000đ) và hạng thành viên
  trong CRM — gần với cơ chế tích điểm thực tế, nhưng xem GAP-05.
- Bán chịu B2B qua sổ công nợ AR/AP có phân bổ thanh toán
  (finance-receivables) — đúng với mảng khách doanh nghiệp.

## Danh sách gap

### GAP-01 — Biến thể & thuộc tính sản phẩm trong catalog master
- **Mức độ:** thiếu hẳn (ở dữ liệu gốc).
- **Thực tế:** mỗi model có biến thể dung lượng × màu (mỗi biến thể một
  giá riêng), thuộc tính kỹ thuật có cấu trúc (chip, RAM, màn hình,
  camera, pin...), hãng và danh mục là dữ kiện lọc/tìm kiếm chính.
- **MER hiện tại:** `catalog` chỉ có SKU + tên + trạng thái; giá, hãng,
  thuộc tính chỉ tồn tại rời rạc trong profile của product-seo, không
  phải master data dùng chung. Chưa có module product-pim trong code.
- **Module liên quan:** catalog, product-pim (chưa xây), product-seo.
- **Đề xuất:** mở rộng catalog thành master data đầy đủ: brand,
  category, attributes (JSON có schema theo nhóm hàng), product →
  variant (SKU) với giá bán/giá gốc riêng; product-seo đọc từ master
  thay vì giữ profile riêng.

### GAP-02 — Trả góp tiêu dùng
- **Mức độ:** thiếu hẳn.
- **Thực tế:** 3 kênh trả góp (thẻ tín dụng 0%, công ty tài chính, ví
  trả sau/BNPL), kỳ hạn 3–18 tháng, trả trước 0–10%, duyệt hồ sơ tại
  quầy, lịch trả theo tháng; là nút mua chính trên trang sản phẩm.
- **MER hiện tại:** POS chỉ ghi nhận thanh toán (tiền mặt/chuyển
  khoản/thẻ); finance-receivables chỉ phục vụ bán chịu B2B. Không có
  hợp đồng trả góp tiêu dùng, đối tác tài chính, lịch kỳ trả.
- **Module liên quan:** pos-sales, finance-receivables (mở rộng) hoặc
  module installment mới.
- **Đề xuất:** model hợp đồng trả góp gắn đơn bán: nhà cung cấp
  (loại: thẻ / công ty tài chính / BNPL), số tiền trả trước, kỳ hạn,
  lãi suất, lịch kỳ trả; phần chưa trả vào AR theo khách; trạng thái
  duyệt hồ sơ.

### GAP-03 — Thu cũ đổi mới (trade-in)
- **Mức độ:** thiếu hẳn.
- **Thực tế:** định giá máy cũ theo 4 loại tình trạng, bảng trợ giá tối
  đa theo model đích, thành viên được cộng thêm 5% giá thu (có trần
  theo hạng), công thức `phải trả = giá bán − giá thu − trợ giá`, lựa
  chọn mua trước–thu sau trong 3 ngày, định giá trên 5tr thanh toán
  chuyển khoản.
- **MER hiện tại:** không có luồng trade-in ở bất kỳ module nào
  (purchasing là mua hàng từ nhà cung cấp).
- **Module liên quan:** module mới trade-in; liên kết pos-sales,
  customer-crm, catalog-inventory (máy cũ nhập kho hàng cũ).
- **Đề xuất:** phiếu định giá (model cũ, tình trạng, giá thu, trợ giá
  theo bảng, cộng hạng thành viên), gắn vào đơn bán mới, máy cũ vào
  kho hàng cũ với tình trạng đã phân loại.

### GAP-04 — Engine khuyến mãi & voucher
- **Mức độ:** thiếu hẳn.
- **Thực tế:** khuyến mãi xếp chồng có điều kiện: giảm %/số tiền có
  trần, ưu đãi theo phương thức thanh toán (ví/QR/thẻ), quà tặng kèm,
  mua kèm giá sốc, voucher sinh nhật theo hạng.
- **MER hiện tại:** POS chỉ giảm giá thủ công theo dòng; B2B có bảng
  giá theo phân khúc. Không có rule engine, không voucher/coupon.
- **Module liên quan:** marketing-automation (Batch 4 Wave B, chưa
  xây), pos-sales, omnichannel.
- **Đề xuất:** promotion engine dùng chung: loại rule (percent /
  fixed / gift / bundle / payment-method), điều kiện (nhóm hàng, giá
  trị đơn, kênh, hạng thành viên, cửa sổ thời gian), trần giảm, thứ tự
  xếp chồng; POS/OMNI gọi engine khi tính tiền.

### GAP-05 — Hạng thành viên theo chi tiêu tích lũy & quyền lợi tự động
- **Mức độ:** có một phần, khác cơ chế.
- **Thực tế:** hạng xét theo **tổng chi tiêu tích lũy năm nay + năm
  liền trước** (3tr / 15tr / 50tr), hạng tự động cho **giảm thêm % theo
  nhóm hàng** khi mua, voucher sinh nhật theo hạng, phân khúc học
  sinh/sinh viên/giáo viên có xác minh giấy tờ và giảm thêm tới
  700.000đ.
- **MER hiện tại:** CRM có hạng theo ngưỡng điểm (1k/5k/20k điểm) và
  phân khúc, nhưng: không xét hạng theo chi tiêu tích lũy 2 năm, không
  áp giảm tự động theo hạng tại điểm bán, không có voucher sinh nhật,
  không có xác minh phân khúc ưu đãi.
- **Module liên quan:** customer-crm, pos-sales.
- **Đề xuất:** thêm trường chi tiêu tích lũy theo cửa sổ 2 năm + job
  xét hạng lại; bảng quyền lợi theo hạng (nhóm hàng → %) để POS áp tự
  động; voucher sinh nhật phát tự động; cờ phân khúc có trạng thái xác
  minh.

### GAP-06 — Đổi (chi) điểm tích lũy
- **Mức độ:** thiếu hẳn.
- **Thực tế:** điểm tích lũy đổi được thành ưu đãi/voucher khi mua
  hàng tiếp theo; khách tra cứu điểm và hạng trong tài khoản/app.
- **MER hiện tại:** CRM chỉ ghi nhận tích điểm và lịch sử mua; không
  có giao dịch chi điểm.
- **Module liên quan:** customer-crm, pos-sales.
- **Đề xuất:** giao dịch điểm hai chiều (earn/spend) trong sổ điểm,
  quy tắc quy đổi và hạn dùng điểm, POS trừ điểm khi thanh toán.

### GAP-07 — Flash sale
- **Mức độ:** thiếu hẳn.
- **Thực tế:** đợt giá sốc theo khung giờ/sự kiện (vd Black Friday),
  giảm tới 50%, giới hạn số lượng từng SKU, hiển thị đếm ngược và số
  lượng còn lại.
- **MER hiện tại:** không có khái niệm chiến dịch giá theo cửa sổ thời
  gian + hạn mức số lượng ở catalog/omnichannel/product-seo.
- **Module liên quan:** marketing-automation / promotion engine
  (GAP-04), product-seo, omnichannel.
- **Đề xuất:** campaign có `startsAt/endsAt`, giá chiến dịch theo SKU,
  quota số lượng bán trong đợt, giữ chỗ tồn trong thời gian thanh
  toán.

### GAP-08 — Đặt trước (pre-order)
- **Mức độ:** thiếu hẳn.
- **Thực tế:** nhận đặt cọc trước ngày mở bán, hàng đợi ưu tiên theo
  thứ tự đặt, dự kiến ngày giao ngay khi đặt, ưu đãi đặt trước cộng
  dồn có điều kiện loại trừ (trợ giá thu cũ **hoặc** ưu đãi thanh
  toán).
- **MER hiện tại:** không có trạng thái đặt trước/cọc trong POS hay
  omnichannel; inventory có reserve nhưng không gắn với đơn đặt trước.
- **Module liên quan:** omnichannel, pos-sales, catalog-inventory.
- **Đề xuất:** loại đơn pre-order: tiền cọc, vị trí hàng đợi, ngày mở
  bán dự kiến, chuyển thành đơn thường khi hàng về (reserve tồn theo
  thứ tự hàng đợi).

### GAP-09 — Bảo hành theo serial/IMEI, 1 đổi 1, gói bảo hành mở rộng
- **Mức độ:** thiếu hẳn.
- **Thực tế:** bảo hành 12–24 tháng theo hãng; **1 đổi 1 trong 30
  ngày** nếu lỗi phần cứng nhà sản xuất; phụ kiện dưới 1tr bảo hành
  tới 1 năm; khách chọn **gói bảo hành mở rộng** ngay trên trang sản
  phẩm; tra cứu bảo hành theo serial/IMEI trong tài khoản thành viên.
- **MER hiện tại:** module support-warranty chưa có trong code (nằm ở
  Batch 4 Wave B); tài liệu catalog-inventory ghi rõ serial number là
  "việc còn lại". Không có liên kết đơn bán → serial → hạn bảo hành.
- **Module liên quan:** support-warranty (chưa xây), catalog-inventory
  (serial tracking), pos-sales (ghi serial khi bán, bán kèm gói mở
  rộng).
- **Đề xuất:** khi bán hàng có serial: ghi serial/IMEI vào dòng đơn;
  sinh bản ghi bảo hành (hạn, loại gói); luồng tiếp nhận bảo hành +
  đổi mới trong cửa sổ 30 ngày.

### GAP-10 — Phí giao hàng & SLA theo khoảng cách/khu vực
- **Mức độ:** thiếu hẳn (trong module giao hàng).
- **Thực tế:** miễn phí đơn từ 300.000đ; dưới ngưỡng 30.000đ; huyện
  ngoại thành 50.000đ + phụ phí cồng kềnh; giao 2 giờ ở một số khu vực
  nội thành; thời gian giao theo dải khoảng cách (<20km trong ngày;
  20–40km 1–3 ngày; >40km 3–5 ngày); điện máy giao + lắp đặt miễn phí
  toàn quốc.
- **MER hiện tại:** delivery-cod có vòng đời vận chuyển và COD nhưng
  không có tính phí ship, không có bảng SLA theo khoảng cách/khu vực,
  không phụ phí cồng kềnh, không dịch vụ lắp đặt.
- **Module liên quan:** delivery-cod, omnichannel (tính phí khi đặt
  đơn).
- **Đề xuất:** bảng phí theo (khu vực/khoảng cách, ngưỡng giá trị đơn,
  cờ cồng kềnh) + cửa sổ giao hứa hẹn theo dải khoảng cách; phí ship
  là một dòng của đơn và vào đối soát.

### GAP-11 — Nhận tại cửa hàng (click & collect)
- **Mức độ:** có một phần.
- **Thực tế:** khách chọn cửa hàng còn hàng để nhận ("Có N chi nhánh
  có hàng" hiển thị ngay trang sản phẩm), đặt online–nhận tại quầy là
  một trong hai lựa chọn mua chính.
- **MER hiện tại:** tồn theo kho đã có và omnichannel có tồn khả dụng
  theo kênh (trừ buffer), nhưng không có luồng giữ hàng cho đơn chờ
  nhận, trạng thái "sẵn sàng nhận", hay tra cứu tồn theo cửa hàng cho
  khách.
- **Module liên quan:** omnichannel, catalog-inventory.
- **Đề xuất:** fulfillment type `store-pickup` cho đơn kênh: reserve
  tại cửa hàng đã chọn, trạng thái chờ nhận/đã nhận, hết hạn giữ hàng
  tự nhả reserve.

### GAP-12 — Đổi hàng & nhập lại theo chính sách giá
- **Mức độ:** có một phần.
- **Thực tế:** trong 30 ngày đầu nhập lại máy trừ phí 20% (điện
  thoại/laptop) hoặc 30% (một số dòng đồng hồ) trên giá hiện tại/giá
  mua thấp hơn; sau 30 ngày theo giá thỏa thuận; đổi sang máy khác bù
  chênh lệch; có chương trình cam kết thu lại tối thiểu 65% giá trị
  trong 15 tháng.
- **MER hiện tại:** POS có trả hàng hoàn tiền theo lý do; không có
  đổi hàng bù chênh, không có nhập lại theo % phí theo thời gian,
  không có cam kết thu lại.
- **Module liên quan:** pos-sales, trade-in (GAP-03).
- **Đề xuất:** mở rộng luồng trả hàng: loại `exchange` (trừ giá trị
  máy trả vào đơn mới) và `buyback` (tính phí theo số ngày từ ngày
  mua và nhóm hàng), ghi nhận vào cùng sổ đổi/trả.

### GAP-13 — Hàng cũ như một dòng kinh doanh riêng
- **Mức độ:** thiếu hẳn.
- **Thực tế:** danh mục "Hàng cũ" riêng: máy qua sử dụng phân cấp tình
  trạng (like new 99%, đẹp, trầy xước), giá theo tình trạng, bảo hành
  rút gọn và cả 1 đổi 1 cho máy cũ, trả góp 0% áp dụng như máy mới.
- **MER hiện tại:** catalog/inventory không có khái niệm tình trạng
  máy cũ hay giá theo tình trạng; máy cũ thu từ trade-in (GAP-03)
  cũng chưa có nơi đi.
- **Module liên quan:** catalog (GAP-01), catalog-inventory,
  trade-in.
- **Đề xuất:** thuộc tính `condition` + `conditionGrade` trên sản
  phẩm/SKU, chính sách bảo hành riêng cho nhóm hàng cũ, nguồn hàng từ
  trade-in và nhập mua cũ.

### GAP-14 — Cổng thanh toán thật & hóa đơn điện tử
- **Mức độ:** có một phần (đã nằm trong kế hoạch nhưng chưa xây).
- **Thực tế:** thanh toán online qua cổng (VNPAY QR, ví điện tử, thẻ
  quốc tế, MPOS tại quầy), xuất hóa đơn VAT điện tử khi khách yêu
  cầu.
- **MER hiện tại:** POS ghi nhận phương thức thanh toán (không xử lý
  qua cổng); tài liệu POS ghi rõ e-invoice phụ thuộc
  modules-integrations-invoicing — module này thuộc Batch 4 Wave B,
  chưa có trong code.
- **Module liên quan:** integrations-invoicing (chưa xây), pos-sales,
  omnichannel.
- **Đề xuất:** giữ nguyên kế hoạch Wave B; khi xây, ưu tiên QR cổng
  thanh toán + phát hành hóa đơn điện tử gắn với đơn POS/OMNI.

### GAP-15 — Lọc thuộc tính (faceted search) trên storefront
- **Mức độ:** có một phần.
- **Thực tế:** trang danh mục lọc đa chiều: hãng, khoảng giá, RAM, bộ
  nhớ, kích thước màn hình, tần số quét, nhu cầu sử dụng; sắp xếp
  theo giá/bán chạy.
- **MER hiện tại:** product-seo mạnh về slug/metadata/sitemap/feed
  nhưng dữ liệu thuộc tính có cấu trúc để lọc chưa có ở catalog
  (xem GAP-01); list API của catalog chỉ có search text + lọc trạng
  thái.
- **Module liên quan:** catalog, product-seo.
- **Đề xuất:** sau GAP-01, bổ sung facet index theo thuộc tính của
  nhóm hàng và tham số lọc vào API danh mục công khai.

## Thứ tự ưu tiên đề xuất

1. GAP-01 (nền dữ liệu — mở khóa GAP-13, GAP-15).
2. GAP-04 + GAP-07 (promotion engine & flash sale — doanh thu trực
   tiếp), GAP-02 (trả góp — nút mua chính ở thực tế).
3. GAP-03 + GAP-12 (trade-in & đổi/nhập lại — đặc thù ngành điện tử).
4. GAP-09 (bảo hành serial — đã có kế hoạch ở Wave B, cần nối serial
   từ POS/INV), GAP-10 + GAP-11 (giao hàng & nhận tại cửa hàng).
5. GAP-05 + GAP-06 (hoàn thiện vòng đời điểm/hạng), GAP-08
   (pre-order), GAP-14 (theo Wave B).

---

## Bổ sung đối chiếu 3 nguồn (ARCH-27)

Bổ sung từ `phongvu.vn` (chuỗi thiên về PC/laptop/linh kiện, showroom
chuyên sâu) và `thegioididong.com` (tập đoàn đa chuỗi, hàng nghìn siêu
thị, nhân viên đa nhiệm). **Điểm chung 3 nguồn** — xác nhận các gap
GAP-01..15 là chuẩn ngành, không phải đặc thù một nhà bán lẻ: biến thể
dung lượng/màu + thuộc tính có cấu trúc; trả góp nhiều kênh là nút mua
chính; khuyến mãi xếp chồng (giảm giá + quà tặng + mã nhập + ưu đãi
thanh toán); bảo hành theo serial với cửa sổ đổi mới đầu kỳ; giao hàng
theo ngưỡng giá trị đơn; thu cũ ở cả 3 nhà.

**Điểm riêng từng bên = biến thể cần cấu hình, không hard-code:**
cửa sổ đổi trả 10 ngày (Phong Vũ) vs 30 ngày (CellphoneS); ngưỡng miễn
phí giao hàng 5.000.000đ + phí 25.000đ (Phong Vũ) vs 300.000đ
(CellphoneS); thành viên theo tier + % giảm theo hạng (CellphoneS) vs
điểm đổi tiền 1 điểm = 1đ dùng xuyên chuỗi + ví voucher (MWG); nhân
viên chuyên trách từng vai trò (Phong Vũ) vs đa nhiệm all-in-one
(MWG); PC lắp ráp theo cấu hình khách chọn (Phong Vũ).

### Cập nhật các gap đã có theo bằng chứng 3 nguồn

- **GAP-02 (trả góp):** bổ sung biến thể "ví trả sau / thẻ đồng thương
  hiệu do chính chuỗi phát hành cùng đối tác ngân hàng" (hạn mức công
  bố tới 60–200 triệu) và điều kiện tối thiểu theo kênh (vd trả góp
  thẻ chỉ áp đơn từ 3.000.000đ ở một nhà bán lẻ). Module: pos-sales,
  finance-receivables.
- **GAP-05/GAP-06 (thành viên & điểm):** phải hỗ trợ **cả hai mô
  hình** cấu hình được: (a) tier theo chi tiêu tích lũy + % giảm theo
  hạng; (b) điểm đổi tiền theo tỷ lệ cố định (1 điểm = 1đ), tích điểm
  bằng QR/mã định danh tại quầy, điểm tạm tính hiển thị ngay trên
  trang sản phẩm, và **ví voucher tập trung** ("quà của tôi"). Module:
  customer-crm, pos-sales, product-seo.
- **GAP-07 (flash sale):** bổ sung cơ chế hiển thị quota dạng
  "suất": tổng suất, đã bán, trạng thái "cháy suất", khung giờ bắt
  đầu/kết thúc có đếm ngược. Module: marketing-automation,
  product-seo.
- **GAP-08 (đặt trước):** mở rộng thành **đặt cọc & giữ hàng** nói
  chung (một nhà bán lẻ có quy định riêng cho giữ hàng tại cửa hàng,
  không chỉ pre-order sản phẩm sắp ra mắt). Module: omnichannel,
  pos-sales.
- **GAP-09 (bảo hành):** bổ sung: bảo hành **theo từng linh kiện**
  cho PC lắp ráp (thời hạn khác nhau theo linh kiện, tới 36 tháng);
  **gói dịch vụ bảo hành/sửa chữa tận nơi** bán thu phí; mô hình
  **trung tâm bảo hành chuyên trách riêng** tiếp nhận từ mọi cửa hàng
  (một tập đoàn có hẳn công ty dịch vụ riêng). Module:
  support-warranty, catalog-inventory.
- **GAP-10 (phí giao hàng):** khẳng định bảng phí phải **cấu hình
  theo tenant**: ngưỡng miễn phí và mức phí dưới ngưỡng khác nhau rõ
  rệt giữa các nhà bán lẻ. Module: delivery-cod.
- **GAP-12 (đổi trả):** cửa sổ và điều kiện đổi trả khác nhau theo
  nhà bán lẻ (10 vs 30 ngày) → chính sách đổi trả là **dữ liệu cấu
  hình theo tenant/nhóm hàng**, không phải hằng số trong code. Module:
  pos-sales.

### GAP-16 — PC cấu hình tùy chỉnh (build-to-order) & bảo hành theo linh kiện
- **Mức độ:** thiếu hẳn (ở kênh bán lẻ).
- **Thực tế:** khách tự chọn linh kiện (CPU/main/RAM/VGA/SSD...) tại
  công cụ "xây dựng cấu hình", cửa hàng lắp ráp miễn phí, bán như một
  sản phẩm hoàn chỉnh nhưng bảo hành tách theo từng linh kiện với
  thời hạn riêng; PC lắp ráp không đổi trả nguyên bộ, chỉ xử lý theo
  linh kiện.
- **MER hiện tại:** manufacturing-quality có BOM và lệnh sản xuất
  (góc độ sản xuất nội bộ) nhưng không có cấu hình bán lẻ cho khách,
  không gắn bảo hành theo linh kiện vào đơn bán.
- **Module liên quan:** catalog, manufacturing-quality,
  support-warranty, pos-sales.
- **Đề xuất:** product kiểu `configurable-build`: danh sách linh kiện
  (mỗi linh kiện là một SKU tồn kho), giá = tổng linh kiện + phí lắp
  (có thể 0), khi bán trừ tồn theo linh kiện và sinh bảo hành riêng
  cho từng linh kiện.

### GAP-17 — Điểm & voucher dùng xuyên chuỗi / đa thương hiệu
- **Mức độ:** thiếu hẳn.
- **Thực tế:** một tài khoản điểm dùng chung cho 7 hệ thống bán lẻ
  cùng tập đoàn; điểm tích ở chuỗi này đổi được ở chuỗi khác; voucher
  tập trung trong một ví điện tử của khách.
- **MER hiện tại:** điểm CRM nằm trong một tenant; multi-company chỉ
  hợp nhất báo cáo tài chính, không có sổ điểm liên công ty hay cơ
  chế quyết toán điểm nội bộ.
- **Module liên quan:** customer-crm, multi-company.
- **Đề xuất:** khi tenant thuộc một group (multi-company), cho phép
  cấu hình sổ điểm dùng chung cấp group + bút toán quyết toán điểm
  giữa các công ty con; ví voucher thuộc về khách, không thuộc cửa
  hàng.

### GAP-18 — Thu hộ dịch vụ tiện ích & sim/thẻ cào tại quầy
- **Mức độ:** thiếu hẳn.
- **Thực tế:** thu ngân thu hộ tiền điện/nước/internet, bán sim và
  thẻ cào ngay tại quầy siêu thị — là một phần mô tả công việc thu
  ngân và một dòng tiền giữ hộ có hoa hồng (xem `cashflow.json`:
  `cf-bill-collection`).
- **MER hiện tại:** POS chỉ bán hàng hóa của cửa hàng; không có loại
  giao dịch thu hộ (tiền của bên thứ ba) hay mặt hàng dịch vụ số
  (sim/thẻ cào không tồn kho vật lý theo SKU thông thường).
- **Module liên quan:** pos-sales, finance-receivables, accounting.
- **Đề xuất:** loại dòng đơn `agency-collection`: ghi Có phải trả đơn
  vị tiện ích, quyết toán định kỳ, hoa hồng ghi doanh thu dịch vụ;
  nhóm hàng dịch vụ số với tồn kho dạng mã thẻ/serial.

### GAP-19 — Doanh số theo nhân viên bán & hoa hồng/KPI cuốn vào lương
- **Mức độ:** có một phần.
- **Thực tế:** thu nhập nhân viên bán hàng = lương cơ bản + phụ cấp
  (cơm trưa) + thưởng KPI/hoa hồng theo doanh số cá nhân và cửa hàng
  + lương tháng 13; kỹ thuật viên thưởng theo số phiếu dịch vụ; một
  tập đoàn thăng tiến dựa trên dữ liệu hiệu suất sau 6 tháng. Ca làm
  việc xoay (2 ca/ngày) là chuẩn ở cả 3 nguồn.
- **MER hiện tại:** hrm-payroll có lương cơ bản/phụ cấp/kỳ lương và
  performance có KPI, nhưng: đơn POS không ghi người bán phụ trách,
  hoa hồng không tự cuốn từ doanh số vào kỳ lương, ca xoay chưa nối
  với chấm công theo ca bán hàng.
- **Module liên quan:** pos-sales, hrm-payroll, performance.
- **Đề xuất:** trường `salespersonId` trên đơn POS/dịch vụ; rule hoa
  hồng theo % doanh số hoặc theo nhóm hàng; tổng hợp KPI bán hàng
  vào performance và phụ cấp/thưởng vào kỳ lương tự động.

### GAP-20 — Mô hình nhân viên đa nhiệm (all-in-one) trong phân quyền & ca
- **Mức độ:** có một phần (khác thực tế ở chuỗi lớn).
- **Thực tế:** ở chuỗi siêu thị lớn, một nhân viên làm tất cả việc
  (tư vấn, thu ngân, cài đặt, dán máy, giao hàng) và tác nghiệp qua
  điện thoại; chuỗi chuyên sâu thì tách vai trò rõ (bán hàng / thu
  ngân / kỹ thuật / kho / kế toán cửa hàng) dưới cửa hàng trưởng.
- **MER hiện tại:** phân quyền theo vai trò cố định (platform-access /
  user-accounts) và chức danh HRM tách bạch — phù hợp mô hình chuyên
  trách, chưa có khái niệm nhân viên đa nhiệm với quyền gộp theo ca.
- **Module liên quan:** platform-access, user-accounts, hrm-payroll.
- **Đề xuất:** cho phép gán nhiều vai trò cho một nhân viên và quyền
  hiệu lực theo ca làm việc; mẫu tổ chức cửa hàng cấu hình được theo
  tenant (chuyên trách / đa nhiệm).

## Thứ tự ưu tiên bổ sung (ARCH-27)

1. GAP-19 (nối doanh số → lương: chạm trực tiếp vận hành cửa hàng,
   dữ liệu đã có ở POS + HRM).
2. GAP-16 (build PC theo cấu hình — nếu MER nhắm nhóm khách PC/gaming
   như nguồn Phong Vũ).
3. GAP-18 (thu hộ — dòng tiền & dịch vụ quầy), GAP-17 (điểm xuyên
   chuỗi — chỉ cần khi có khách đa thương hiệu), GAP-20 (mô hình đa
   nhiệm — mức cấu hình tổ chức).
