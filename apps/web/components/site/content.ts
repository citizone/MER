// Nội dung song ngữ cho website giới thiệu MER Platform 2.0.
// Mọi ví dụ dưới đây là mẫu giải pháp (blueprint), không phải khách hàng thật.
import { MODULE_COUNT, formatRouteCount } from "./platform-stats";

export type Localized = { vi: string; en: string };

import { PAIN_ARTICLES_1, PAIN_CATEGORIES_1 } from "./pain-articles-1";
import { PAIN_ARTICLES_2, PAIN_CATEGORIES_2 } from "./pain-articles-2";
import { PAIN_ARTICLES_3, PAIN_CATEGORIES_3 } from "./pain-articles-3";
import { PAIN_ARTICLES_4 } from "./pain-articles-4";
import { PAIN_ARTICLES_5 } from "./pain-articles-5";
import { PAIN_ARTICLES_6, PAIN_CATEGORIES_6 } from "./pain-articles-6";
import { PAIN_ARTICLES_7 } from "./pain-articles-7";
import type { PainArticle } from "./pain-types";
import { INDUSTRY_HUBS_A } from "./industry-content-a";
import { INDUSTRY_HUBS_B } from "./industry-content-b";
import { INDUSTRY_HUBS_C } from "./industry-content-c";

export interface SiteCategory {
	slug: string;
	icon: string;
	name: Localized;
	tagline: Localized;
	description: Localized;
	highlights: { vi: string[]; en: string[] };
}


export const CATEGORIES: SiteCategory[] = [
	{
		slug: "ban-le-erp",
		icon: "M4 10v10h16V10M3 6l1.5-3h15L21 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM9 20v-6h6v6",
		name: { vi: "Bán lẻ & ERP", en: "Retail & ERP" },
		tagline: {
			vi: "Một hệ thống cho cửa hàng, kho, nhân sự và sổ sách",
			en: "One system for stores, stock, staff and the books",
		},
		description: {
			vi: "MER Production là sản phẩm bán lẻ mang thương hiệu MER: bán hàng tại quầy, quản lý kho nhiều chi nhánh, khách hàng, mua hàng và kế toán chạy trên cùng một lõi dữ liệu. Số liệu ở quầy, trong kho và trên báo cáo luôn khớp nhau vì chúng đọc từ một nguồn duy nhất, không đồng bộ chắp vá giữa nhiều phần mềm rời.",
			en: "MER Production is our own retail product: point of sale, multi-branch inventory, customers, purchasing and accounting all run on one data core. Figures at the till, in the warehouse and on reports always agree because they read from a single source, with no patchwork syncing between disconnected tools.",
		},
		highlights: {
			vi: [
				"POS, kho, mua hàng và kế toán dùng chung một lõi dữ liệu",
				"Nhiều chi nhánh, nhiều kho, phân quyền theo vai trò",
				"Báo cáo doanh thu, tồn kho và công nợ theo thời gian thực",
				"Mở thêm chi nhánh hay kênh bán mà không đổi hệ thống",
			],
			en: [
				"POS, inventory, purchasing and accounting on one data core",
				"Multiple branches and warehouses with role-based access",
				"Real-time revenue, stock and receivables reporting",
				"Add branches or sales channels without replacing the system",
			],
		},
	},
	{
		slug: "thuong-mai-dien-tu",
		icon: "M3 4h2l2.4 12.2a1 1 0 0 0 1 .8h9.9a1 1 0 0 0 1-.8L21 8H6M9 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm10 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
		name: { vi: "Thương mại điện tử", en: "E-commerce" },
		tagline: {
			vi: "Cửa hàng trực tuyến nhanh, thanh toán và giao hàng khép kín",
			en: "A fast online store with payments and delivery built in",
		},
		description: {
			vi: "Website bán hàng được dựng frontend riêng theo Figma của từng thương hiệu, còn giỏ hàng, thanh toán, vận chuyển và quản trị sản phẩm dùng chung lõi MER qua REST API. Frontend nhẹ nên trang tải nhanh, trong khi backend xử lý đơn, tồn kho và đối soát một cách chặt chẽ phía sau.",
			en: "Each store gets its own frontend built from its brand's Figma design, while cart, checkout, shipping and product management run on the shared MER core through a REST API. A light frontend keeps pages fast, and the backend handles orders, stock and reconciliation rigorously behind the scenes.",
		},
		highlights: {
			vi: [
				"Frontend riêng theo Figma, không dùng theme có sẵn",
				"Thanh toán ví điện tử, QR ngân hàng, COD và đối soát",
				"Tồn kho, giá và khuyến mãi đồng bộ với bán tại quầy",
				"SEO chuẩn Google, tìm kiếm không dấu tiếng Việt",
			],
			en: [
				"A bespoke frontend from Figma, never an off-the-shelf theme",
				"E-wallets, bank QR, COD and payment reconciliation",
				"Stock, pricing and promotions in sync with in-store sales",
				"Google-ready SEO and accent-insensitive Vietnamese search",
			],
		},
	},
	{
		slug: "tin-tuc-noi-dung",
		icon: "M5 3h14v18H5zM8 7h8M8 11h8M8 15h5",
		name: { vi: "Tin tức & Nội dung", en: "News & Content" },
		tagline: {
			vi: "Tòa soạn số: đăng bài nhanh, đọc nhanh, lên Google tốt",
			en: "A digital newsroom: publish fast, read fast, rank well",
		},
		description: {
			vi: "Pack nội dung của MER gồm quản trị bài viết, chuyên mục, media và quy trình duyệt bài cho đội biên tập, kết nối với frontend đọc tin được thiết kế riêng. Bài viết, hình ảnh và metadata SEO được quản lý tập trung, còn trang đọc tin chỉ việc hiển thị thật nhanh trên mọi thiết bị.",
			en: "MER's content pack covers articles, sections, media and an editorial approval workflow, connected to a purpose-built reading frontend. Stories, images and SEO metadata are managed centrally, while the reader-facing pages simply render fast on every device.",
		},
		highlights: {
			vi: [
				"Quy trình soạn, duyệt và hẹn giờ đăng bài cho tòa soạn",
				"Chuyên mục, thẻ, bài nổi bật và trang tác giả",
				"Tối ưu SEO, chia sẻ mạng xã hội và tốc độ tải trang",
				"Song ngữ Việt – Anh cho cùng một hệ nội dung",
			],
			en: [
				"Draft, review and scheduled publishing for editorial teams",
				"Sections, tags, featured stories and author pages",
				"SEO, social sharing and page-speed optimisation",
				"Vietnamese and English from one content system",
			],
		},
	},
	{
		slug: "bat-dong-san",
		icon: "M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M15 9h4v12M3 21h18M8 7h3M8 11h3M8 15h3",
		name: { vi: "Bất động sản", en: "Real Estate" },
		tagline: {
			vi: "Danh mục dự án, căn hộ và khách hàng tiềm năng trong một nơi",
			en: "Projects, listings and leads in one place",
		},
		description: {
			vi: "Website bất động sản trên MER trình bày dự án, mặt bằng, bảng giá và tiện ích bằng frontend thiết kế riêng, trong khi dữ liệu căn hộ, trạng thái mở bán và khách đăng ký tư vấn được quản lý ở backend. Đội kinh doanh theo dõi khách tiềm năng ngay trong admin thay vì gom từ nhiều file rời.",
			en: "A real-estate site on MER presents projects, floor plans, price lists and amenities through a bespoke frontend, while units, sales status and consultation requests are managed in the backend. Sales teams follow up leads inside the admin instead of collecting them from scattered files.",
		},
		highlights: {
			vi: [
				"Trang dự án, mặt bằng, tiện ích và bảng giá cập nhật thật",
				"Lọc căn theo diện tích, hướng, tầng và khoảng giá",
				"Form đăng ký tư vấn đổ thẳng về CRM cho đội kinh doanh",
				"Bản đồ, thư viện ảnh và tài liệu dự án quản lý tập trung",
			],
			en: [
				"Project pages, floor plans, amenities and live price lists",
				"Filter units by area, orientation, floor and price range",
				"Consultation forms feeding straight into the sales CRM",
				"Maps, photo galleries and project documents managed centrally",
			],
		},
	},
	{
		slug: "dang-tin-rao-vat",
		icon: "M4 4h7l9 9-7 7-9-9zM8.5 8.5h.01",
		name: { vi: "Đăng tin & Rao vặt", en: "Classifieds" },
		tagline: {
			vi: "Chợ tin đăng có kiểm duyệt, tài khoản và thanh toán gói tin",
			en: "A listings marketplace with moderation, accounts and paid plans",
		},
		description: {
			vi: "Pack đăng tin biến MER thành một chợ rao vặt hoàn chỉnh: người dùng đăng tin, quản trị viên kiểm duyệt, tin được đẩy nổi bật theo gói trả phí. Tìm kiếm và lọc theo khu vực, danh mục, khoảng giá chạy trên backend chắc chắn nên chợ vẫn nhanh khi số tin tăng lên.",
			en: "The classifieds pack turns MER into a complete listings marketplace: users post ads, moderators review them, and featured placement is sold as paid plans. Search and filtering by area, category and price run on a solid backend, so the marketplace stays fast as listings grow.",
		},
		highlights: {
			vi: [
				"Đăng tin, kiểm duyệt và quản lý vòng đời tin đăng",
				"Tài khoản người bán, gói tin nổi bật và thanh toán trực tuyến",
				"Tìm kiếm không dấu, lọc theo khu vực và danh mục",
				"Chống spam và báo cáo tin vi phạm ngay trong admin",
			],
			en: [
				"Posting, moderation and full listing lifecycle management",
				"Seller accounts, featured plans and online payment",
				"Accent-insensitive search with area and category filters",
				"Spam control and abuse reports handled in the admin",
			],
		},
	},
	{
		slug: "my-pham-lam-dep",
		icon: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z",
		name: { vi: "Mỹ phẩm & Làm đẹp", en: "Beauty & Cosmetics" },
		tagline: {
			vi: "Thương hiệu đẹp ở mặt tiền, vận hành gọn ở phía sau",
			en: "A beautiful storefront with tidy operations behind it",
		},
		description: {
			vi: "Ngành làm đẹp cần hình ảnh chỉn chu và tư vấn đúng nhu cầu da, tóc, mùi hương. MER kết hợp frontend thương hiệu thiết kế riêng với quản trị sản phẩm nhiều biến thể, khách hàng thân thiết, livestream bán hàng và bảo hành, đổi trả trong cùng một admin.",
			en: "Beauty brands need polished imagery and advice matched to skin, hair and fragrance needs. MER pairs a bespoke brand frontend with multi-variant product management, loyalty customers, live-selling and returns or warranty handling in a single admin.",
		},
		highlights: {
			vi: [
				"Sản phẩm nhiều biến thể: dung tích, màu, mùi, tông da",
				"Tư vấn theo nhu cầu và chương trình khách hàng thân thiết",
				"Bán hàng qua livestream, mạng xã hội và tại quầy",
				"Đổi trả, bảo hành và chăm sóc sau bán có theo dõi",
			],
			en: [
				"Multi-variant products: size, shade, scent and skin tone",
				"Needs-based advice and loyalty programmes",
				"Selling via livestream, social channels and in store",
				"Tracked returns, warranty and after-sales care",
			],
		},
	},
	{
		slug: "fnb-dich-vu",
		icon: "M4 18h16M5 18a7 7 0 0 1 14 0M12 11V9M9.5 6.5h5M3 21h18",
		name: { vi: "F&B & Dịch vụ", en: "F&B & Services" },
		tagline: {
			vi: "Đặt bàn, gọi món, bếp và thanh toán nối liền một mạch",
			en: "Bookings, ordering, kitchen and payment in one flow",
		},
		description: {
			vi: "Cho nhà hàng, quán cà phê và doanh nghiệp dịch vụ, MER nối đặt bàn, thực đơn, màn hình bếp, kho nguyên liệu và thanh toán thành một quy trình. Khách thấy một website đặt chỗ đẹp và nhanh; đội vận hành thấy đơn, bàn và tồn kho nguyên liệu cập nhật theo thời gian thực.",
			en: "For restaurants, cafés and service businesses, MER connects reservations, menus, the kitchen display, ingredient stock and payment into one workflow. Guests see a beautiful, fast booking site; operators see orders, tables and ingredient levels updating in real time.",
		},
		highlights: {
			vi: [
				"Đặt bàn, đặt lịch dịch vụ và nhắc hẹn tự động",
				"Thực đơn, gọi món tại bàn và màn hình bếp",
				"Kho nguyên liệu trừ theo định lượng từng món",
				"Thanh toán QR, ví điện tử và báo cáo theo ca",
			],
			en: [
				"Table reservations, service bookings and automatic reminders",
				"Menus, at-table ordering and a kitchen display",
				"Ingredient stock deducted by recipe quantities",
				"QR and e-wallet payment with per-shift reporting",
			],
		},
	},
	{
		slug: "nen-tang-tuy-bien",
		icon: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5",
		name: { vi: "Nền tảng tùy biến", en: "Custom Platform" },
		tagline: {
			vi: "CORE bắt buộc, pack ngành và lớp tùy biến riêng của bạn",
			en: "A mandatory core, industry packs and your own custom layer",
		},
		description: {
			vi: "Đây là cách MER Platform 2.0 dựng mọi loại website: lõi CORE bắt buộc giữ nền tảng ổn định, pack ngành mang sẵn nghiệp vụ của từng lĩnh vực, module chọn thêm mở rộng theo nhu cầu và lớp tùy biến cao nhất chứa những gì riêng của từng khách. Thêm, cập nhật hay gỡ module đều không phải xây lại backend, admin hay fork lõi.",
			en: "This is how MER Platform 2.0 builds any kind of website: a mandatory CORE keeps the foundation stable, industry packs bring ready-made domain workflows, optional modules extend as needed, and the top custom layer holds what is unique to each client. Adding, updating or removing modules never means rebuilding the backend or admin, and never forks the core.",
		},
		highlights: {
			vi: [
				"CORE + pack ngành + module chọn thêm + tùy biến riêng",
				"Frontend riêng theo Figma, backend và admin dùng chung",
				"Bật, tắt, nâng cấp module theo từng website, không fork lõi",
				`${MODULE_COUNT} module và ${formatRouteCount("vi")} route API sẵn sàng để lắp ráp`,
			],
			en: [
				"CORE + industry pack + optional modules + custom layer",
				"A bespoke Figma frontend over a shared backend and admin",
				"Enable, disable and upgrade modules per site, no core fork",
				`${MODULE_COUNT} modules and ${formatRouteCount("en")} API routes ready to assemble`,
			],
		},
	},
	{
		slug: "thoi-trang",
		icon: "M9 4 4 7l2 4 2-1v10h8V10l2 1 2-4-5-3a3 3 0 0 1-6 0Z",
		name: { vi: "Thời trang", en: "Fashion" },
		tagline: {
			vi: "Size, màu và mùa vụ rõ ràng từ quầy đến kho",
			en: "Sizes, colours and seasons, clear from till to warehouse",
		},
		description: {
			vi: "Thời trang sống theo biến thể: một mẫu áo có nhiều size, nhiều màu và chỉ bán tốt trong một mùa ngắn. MER quản lý tồn kho theo từng tổ hợp size – màu tại từng cửa hàng, để nhân viên biết ngay chi nhánh nào còn đúng size khách cần, còn quản lý thấy mẫu nào đang chậm để xử lý trước khi hết mùa.",
			en: "Fashion lives on variants: one design comes in many sizes and colours and sells well only within a short season. MER tracks stock by every size–colour combination at each store, so staff know instantly which branch still has the size a customer needs, and managers spot slow styles early enough to act before the season ends.",
		},
		highlights: {
			vi: [
				"Tồn kho theo size, màu và từng cửa hàng",
				"Bộ sưu tập theo mùa, giá và khuyến mãi theo đợt",
				"Đổi size, đổi màu và hoàn hàng có theo dõi",
				"Bán tại quầy, online và livestream trừ chung một kho",
			],
			en: [
				"Stock by size, colour and individual store",
				"Seasonal collections with campaign pricing and promotions",
				"Tracked size and colour exchanges and returns",
				"In-store, online and livestream sales on one stock pool",
			],
		},
	},
	{
		slug: "tap-hoa-sieu-thi-mini",
		icon: "M5 9h14l-1.5 10h-11zM8 9l3-5M16 9l-3-5M9 13v4M12 13v4M15 13v4",
		name: { vi: "Tạp hóa & Siêu thị mini", en: "Grocery & Mini Supermarkets" },
		tagline: {
			vi: "Hàng nghìn mặt hàng nhỏ, quét mã vạch là xong",
			en: "Thousands of small items, sold with a barcode scan",
		},
		description: {
			vi: "Tạp hóa và siêu thị mini bán rất nhiều mặt hàng nhỏ, giá trị thấp nhưng quay vòng nhanh, từ đồ khô, nước uống đến hàng tươi có hạn dùng ngắn. MER giúp nhập hàng theo mã vạch, theo dõi hạn dùng từng lô và cảnh báo hàng sắp hết, để quầy thu ngân luôn nhanh mà kệ hàng không bị trống hay tồn đồ quá hạn.",
			en: "Grocery stores and mini supermarkets sell a great many small, low-value, fast-moving items, from dry goods and drinks to fresh products with short shelf lives. MER supports barcode-based receiving, expiry tracking by batch and low-stock alerts, keeping checkouts fast while shelves stay full and free of expired goods.",
		},
		highlights: {
			vi: [
				"Quét mã vạch bán hàng, nhập hàng và kiểm kê",
				"Hạn dùng theo lô, cảnh báo hàng sắp quá hạn",
				"Giá bán lẻ, giá sỉ và khuyến mãi theo mặt hàng",
				"Đặt hàng nhà cung cấp dựa trên tốc độ bán thật",
			],
			en: [
				"Barcode scanning for sales, receiving and stock counts",
				"Expiry dates by batch with near-expiry alerts",
				"Retail, wholesale and promotional pricing per item",
				"Supplier ordering based on real sales velocity",
			],
		},
	},
	{
		slug: "nha-thuoc",
		icon: "M7 17a4.2 4.2 0 0 1 0-6l6-6a4.2 4.2 0 1 1 6 6l-6 6a4.2 4.2 0 0 1-6 0ZM8.5 8.5l7 7",
		name: { vi: "Nhà thuốc", en: "Pharmacies" },
		tagline: {
			vi: "Lô hàng và hạn dùng chặt chẽ trong từng lần bán",
			en: "Batches and expiry dates controlled in every sale",
		},
		description: {
			vi: "Nhà thuốc không được phép mơ hồ về lô hàng và hạn dùng: mỗi hộp thuốc nhập vào thuộc một lô cụ thể và phải bán theo nguyên tắc hết hạn trước, xuất trước. MER ghi nhận số lô, hạn dùng ngay từ khâu nhập, cảnh báo thuốc sắp hết hạn và truy vết được từng lần bán, giúp dược sĩ yên tâm về an toàn và sổ sách luôn sẵn sàng khi cần kiểm tra.",
			en: "A pharmacy cannot afford ambiguity about batches and expiry dates: every box received belongs to a specific batch and should be sold first-expiry, first-out. MER records batch numbers and expiry dates at receiving, warns about medicines nearing expiry and traces every sale, so pharmacists can trust safety while the records stay ready for inspection.",
		},
		highlights: {
			vi: [
				"Quản lý số lô, hạn dùng và xuất hàng hết hạn trước",
				"Cảnh báo thuốc sắp hết hạn và sắp hết tồn",
				"Bán theo hộp, vỉ hoặc viên với quy đổi rõ ràng",
				"Lịch sử mua của khách và nhắc tái khám, mua lại",
			],
			en: [
				"Batch and expiry management with first-expiry, first-out",
				"Alerts for medicines nearing expiry or running low",
				"Sell by box, blister or tablet with clear conversions",
				"Customer purchase history with refill reminders",
			],
		},
	},
	{
		slug: "dien-thoai-dien-may",
		icon: "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM11 18h2",
		name: { vi: "Điện thoại & Điện máy", en: "Phones & Consumer Electronics" },
		tagline: {
			vi: "Seri máy, bảo hành và trả góp theo dõi đến nơi",
			en: "Serial numbers, warranty and instalments tracked end to end",
		},
		description: {
			vi: "Điện thoại và điện máy là hàng giá trị cao, mỗi máy có số seri riêng, thời hạn bảo hành riêng và thường đi kèm trả góp hoặc thu cũ đổi mới. MER theo dõi từng seri từ lúc nhập kho đến khi bán, kích hoạt bảo hành và các lần sửa chữa sau đó, đồng thời quản lý lịch trả góp và công nợ để cửa hàng không thất thoát ở khâu hậu mãi.",
			en: "Phones and appliances are high-value goods: each unit has its own serial number and warranty period, and sales often involve instalments or trade-ins. MER follows every serial from receiving to sale, warranty activation and later repairs, while managing instalment schedules and balances so nothing leaks in after-sales service.",
		},
		highlights: {
			vi: [
				"Quản lý số seri, IMEI từng máy từ kho đến khách",
				"Bảo hành, sửa chữa và lịch sử xử lý theo từng máy",
				"Trả góp, thu cũ đổi mới và công nợ rõ ràng",
				"Giá theo chương trình, quà tặng kèm và phụ kiện",
			],
			en: [
				"Serial and IMEI tracking for every unit, warehouse to customer",
				"Warranty, repairs and service history per device",
				"Instalments, trade-ins and balances kept clear",
				"Campaign pricing, bundled gifts and accessories",
			],
		},
	},
	{
		slug: "vat-lieu-xay-dung",
		icon: "M5 3h14v18H5zM3 9h18M3 15h18M12 3v6M8 9v6M16 9v6M12 15v6",
		name: { vi: "Vật liệu xây dựng", en: "Building Materials" },
		tagline: {
			vi: "Đơn vị quy đổi và công nợ nhà thầu không còn rối",
			en: "Unit conversions and contractor credit, finally tidy",
		},
		description: {
			vi: "Vật liệu xây dựng bán theo nhiều đơn vị chồng chéo: xi măng theo bao và tấn, thép theo cây, mét và ký, gạch theo viên, hộp và mét vuông. MER quy đổi đơn vị nhất quán giữa nhập, tồn và bán, đồng thời quản lý báo giá theo công trình, giao hàng nhiều đợt và công nợ nhà thầu theo hạn mức, để đại lý biết chính xác mỗi công trình đang nợ bao nhiêu.",
			en: "Building materials trade in overlapping units: cement by bag and tonne, steel by bar, metre and kilogram, tiles by piece, box and square metre. MER converts units consistently across purchasing, stock and sales, while handling project quotations, multi-trip deliveries and contractor credit limits, so dealers know exactly what each project owes.",
		},
		highlights: {
			vi: [
				"Quy đổi đơn vị tính giữa nhập, tồn kho và bán hàng",
				"Báo giá và đơn hàng theo từng công trình",
				"Công nợ nhà thầu theo hạn mức và kỳ hạn",
				"Giao hàng nhiều đợt, đối chiếu khối lượng tại công trường",
			],
			en: [
				"Unit conversion across purchasing, stock and sales",
				"Quotations and orders organised by project",
				"Contractor credit by limit and payment term",
				"Multi-trip delivery with on-site quantity reconciliation",
			],
		},
	},
	{
		slug: "noi-that-gia-dung",
		icon: "M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3M3 13a2 2 0 0 1 4 0v1h10v-1a2 2 0 0 1 4 0v4H3zM6 20v-3M18 20v-3",
		name: { vi: "Nội thất & Gia dụng", en: "Furniture & Homeware" },
		tagline: {
			vi: "Đặt theo kích thước, giao và lắp đặt đúng hẹn",
			en: "Made to measure, delivered and installed on schedule",
		},
		description: {
			vi: "Nội thất và gia dụng kết hợp hàng có sẵn với hàng đặt theo kích thước, màu vải và chất liệu riêng của từng nhà. MER quản lý đơn đặt hàng kèm thông số chi tiết, tiến độ sản xuất hoặc chờ hàng, lịch giao và lắp đặt tại nhà khách, để showroom không hứa một đằng, kho và đội lắp đặt làm một nẻo.",
			en: "Furniture and homeware combine ready stock with pieces made to each home's dimensions, fabric and materials. MER manages orders with their detailed specifications, production or waiting progress, and delivery and installation schedules at the customer's home, so the showroom never promises one thing while the warehouse and fitting team do another.",
		},
		highlights: {
			vi: [
				"Đơn đặt theo kích thước, chất liệu và màu sắc",
				"Lịch giao hàng, lắp đặt và đội thi công rõ ràng",
				"Tiền cọc, thanh toán theo đợt và công nợ khách",
				"Bảo hành, bảo trì sản phẩm sau lắp đặt",
			],
			en: [
				"Orders by dimension, material and colour",
				"Clear delivery, installation and fitting-team schedules",
				"Deposits, staged payments and customer balances",
				"Warranty and maintenance after installation",
			],
		},
	},
	{
		slug: "salon-spa",
		icon: "M7 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM7 23a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM9.5 5.5 20 20M9.5 18.5 20 4",
		name: { vi: "Salon, Spa & Barber", en: "Salons, Spas & Barbers" },
		tagline: {
			vi: "Đặt lịch, kỹ thuật viên và gói liệu trình một mạch",
			en: "Bookings, therapists and treatment packages in one flow",
		},
		description: {
			vi: "Salon, spa và barber bán thời gian của kỹ thuật viên: lịch hẹn trùng nhau là mất khách, gói liệu trình bán trước mà không theo dõi buổi còn lại là mất uy tín. MER quản lý đặt lịch theo kỹ thuật viên và giường, ghế, trừ buổi trong gói liệu trình sau mỗi lần dùng và nhắc hẹn tự động, để quầy lễ tân rảnh tay chăm khách thay vì giữ sổ lịch.",
			en: "Salons, spas and barbers sell their specialists' time: double bookings lose customers, and prepaid treatment packages lose trust when remaining sessions are not tracked. MER manages bookings by therapist, bed and chair, deducts sessions from packages after each visit and sends automatic reminders, freeing the front desk to care for guests instead of guarding a paper diary.",
		},
		highlights: {
			vi: [
				"Đặt lịch theo kỹ thuật viên, giường và khung giờ",
				"Gói liệu trình, thẻ thành viên và số buổi còn lại",
				"Nhắc hẹn tự động, giảm khách đặt rồi không đến",
				"Hoa hồng kỹ thuật viên và doanh thu theo dịch vụ",
			],
			en: [
				"Bookings by therapist, bed and time slot",
				"Treatment packages, memberships and remaining sessions",
				"Automatic reminders that cut no-shows",
				"Therapist commissions and revenue by service",
			],
		},
	},
	{
		slug: "gara-o-to-xe-may",
		icon: "M4 16l1.5-6A2 2 0 0 1 7.4 8.5h9.2a2 2 0 0 1 1.9 1.5L20 16M4 16h16M4 16v4h2v-2h12v2h2v-4M7.5 13h.01M16.5 13h.01",
		name: { vi: "Gara ô tô & Xe máy", en: "Auto & Motorbike Garages" },
		tagline: {
			vi: "Lịch hẹn, phụ tùng và bảo dưỡng theo từng xe",
			en: "Appointments, parts and maintenance for every vehicle",
		},
		description: {
			vi: "Mỗi chiếc xe vào gara mang theo một lịch sử riêng: đã thay gì, bảo dưỡng lần cuối khi nào, phụ tùng nào còn bảo hành. MER quản lý lịch hẹn và khoang sửa, phiếu công việc gắn với biển số, xuất phụ tùng trừ thẳng vào tồn kho và nhắc khách đến kỳ bảo dưỡng tiếp theo, để gara giữ khách bằng sự chu đáo có hệ thống.",
			en: "Every vehicle entering a garage carries its own history: what was replaced, when it was last serviced, which parts are still under warranty. MER manages appointments and service bays, job cards tied to number plates, parts issued straight from stock and reminders for the next service, helping garages keep customers through systematic care.",
		},
		highlights: {
			vi: [
				"Lịch hẹn, khoang sửa và phiếu công việc theo biển số",
				"Phụ tùng xuất kho gắn thẳng vào từng lệnh sửa chữa",
				"Lịch sử bảo dưỡng và nhắc kỳ bảo dưỡng tiếp theo",
				"Báo giá sửa chữa, duyệt chi phí trước khi làm",
			],
			en: [
				"Appointments, service bays and job cards by number plate",
				"Parts issued directly against each repair order",
				"Service history with next-maintenance reminders",
				"Repair quotations approved before work begins",
			],
		},
	},
	{
		slug: "me-va-be",
		icon: "M10 3h4M10 3v3l-1.5 2v11a2 2 0 0 0 2 2h3a2 2 0 0 0 2-2V8L14 6V3M9 13h6",
		name: { vi: "Mẹ và bé", en: "Mother & Baby" },
		tagline: {
			vi: "Đúng size, đúng độ tuổi, đúng giai đoạn của bé",
			en: "The right size and stage for every child's age",
		},
		description: {
			vi: "Đồ mẹ và bé thay đổi theo từng tháng tuổi: tã theo cân nặng, quần áo theo chiều cao, sữa và đồ ăn dặm theo giai đoạn phát triển. MER tổ chức sản phẩm theo size và độ tuổi, lưu thông tin bé trong hồ sơ khách hàng để gợi ý đúng món ở đúng thời điểm, đồng thời theo dõi hạn dùng của sữa và thực phẩm chặt chẽ như hàng thiết yếu.",
			en: "Mother-and-baby goods change month by month: nappies by weight, clothing by height, formula and weaning food by developmental stage. MER organises products by size and age range, keeps each child's details in the customer profile to suggest the right item at the right time, and tracks expiry dates for formula and food with essential-goods rigour.",
		},
		highlights: {
			vi: [
				"Sản phẩm theo size, cân nặng và độ tuổi của bé",
				"Hồ sơ bé gắn với khách hàng, gợi ý theo giai đoạn",
				"Hạn dùng sữa, thực phẩm và cảnh báo sắp hết hạn",
				"Combo đi sinh, quà tặng và chương trình thành viên",
			],
			en: [
				"Products by size, weight and child's age",
				"Child profiles linked to customers, stage-based suggestions",
				"Formula and food expiry dates with near-expiry alerts",
				"Hospital-bag bundles, gifts and membership programmes",
			],
		},
	},
	{
		slug: "sach-van-phong-pham",
		icon: "M12 6c-2-1.5-4.5-2-8-2v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4c-3.5 0-6 .5-8 2ZM12 6v14",
		name: { vi: "Sách & Văn phòng phẩm", en: "Books & Stationery" },
		tagline: {
			vi: "ISBN rõ ràng, combo văn phòng phẩm bán nhanh",
			en: "Clear ISBNs and stationery bundles that sell fast",
		},
		description: {
			vi: "Nhà sách và cửa hàng văn phòng phẩm quản lý hàng chục nghìn đầu mục: sách theo ISBN, tác giả, nhà xuất bản, còn văn phòng phẩm theo combo cho học sinh, văn phòng và mùa tựu trường. MER giúp tra cứu và nhập hàng theo ISBN, đóng combo từ hàng lẻ mà tồn kho vẫn đúng, và bán sỉ cho trường học, doanh nghiệp với công nợ rõ ràng.",
			en: "Bookshops and stationery stores manage tens of thousands of lines: books by ISBN, author and publisher, stationery in bundles for students, offices and the back-to-school season. MER supports ISBN-based lookup and receiving, bundles built from individual items with stock kept accurate, and wholesale sales to schools and businesses with clear credit terms.",
		},
		highlights: {
			vi: [
				"Quản lý sách theo ISBN, tác giả và nhà xuất bản",
				"Combo văn phòng phẩm trừ tồn từng món thành phần",
				"Bán lẻ tại quầy và bán sỉ cho trường học, văn phòng",
				"Mùa tựu trường: giá, quà tặng và tồn kho theo đợt",
			],
			en: [
				"Books managed by ISBN, author and publisher",
				"Stationery bundles deducting each component's stock",
				"Retail at the till and wholesale to schools and offices",
				"Back-to-school pricing, gifts and seasonal stock",
			],
		},
	},

];

export interface SiteExample {
	slug: string;
	categorySlug: string;
	name: Localized;
	summary: Localized;
	pack: Localized;
	modules: string[];
	highlights: { vi: string[]; en: string[] };
	body: { vi: string[]; en: string[] };
}

// Các ví dụ dưới đây là mẫu giải pháp (blueprint) minh họa cách lắp ráp MER,
// không phải tên khách hàng hay dự án đã bàn giao.
export const EXAMPLES: SiteExample[] = [
	{
		slug: "he-thong-ban-le-erp-da-chi-nhanh",
		categorySlug: "ban-le-erp",
		name: {
			vi: "Hệ thống bán lẻ ERP đa chi nhánh",
			en: "Multi-branch retail ERP system",
		},
		summary: {
			vi: "Mẫu giải pháp cho chuỗi cửa hàng cần POS, kho, mua hàng và kế toán khớp số trên một hệ thống duy nhất.",
			en: "A blueprint for retail chains that need POS, inventory, purchasing and accounting to agree on one system.",
		},
		pack: {
			vi: "Pack bán lẻ MER Production",
			en: "MER Production retail pack",
		},
		modules: [
			"pos-sales",
			"catalog-inventory",
			"customer-crm",
			"purchasing",
			"accounting",
			"reporting-alerts",
			"omnichannel",
		],
		highlights: {
			vi: [
				"Bán tại quầy và bán online trừ chung một tồn kho",
				"Chuyển kho, kiểm kê và cảnh báo hàng sắp hết",
				"Công nợ nhà cung cấp và khách hàng theo dõi rõ ràng",
				"Báo cáo doanh thu theo chi nhánh, nhân viên và mặt hàng",
			],
			en: [
				"In-store and online sales deduct from the same stock",
				"Stock transfers, counts and low-stock alerts",
				"Supplier and customer balances tracked clearly",
				"Revenue reports by branch, staff member and product",
			],
		},
		body: {
			vi: [
				"Frontend của mẫu giải pháp này gồm trang giới thiệu chuỗi cửa hàng và kênh bán online được thiết kế riêng theo Figma, trong khi toàn bộ nghiệp vụ quầy, kho và sổ sách chạy trong admin MER. Nhân viên bán hàng làm việc trên giao diện POS quen thuộc, quản lý xem cùng một số liệu ở bất kỳ chi nhánh nào.",
				"Pack bán lẻ lắp các module POS, tồn kho, CRM, mua hàng, kế toán, báo cáo và bán đa kênh lên lõi CORE. Giá, khuyến mãi và tồn kho chỉ khai báo một lần rồi áp dụng cho mọi kênh, nên không còn cảnh website báo còn hàng trong khi quầy đã bán hết.",
				"Khi mở thêm chi nhánh, đội vận hành chỉ tạo thêm điểm bán và phân quyền nhân viên, không cài đặt lại hệ thống. MER bảo trì dài hạn theo đợt nâng cấp lõi: cửa hàng nhận tính năng mới qua cập nhật module, dữ liệu bán hàng lịch sử được giữ nguyên.",
			],
			en: [
				"The frontend of this blueprint pairs a chain showcase site and online sales channel, designed from Figma, with all till, warehouse and bookkeeping work inside the MER admin. Sales staff use a familiar POS interface, and managers see the same figures at every branch.",
				"The retail pack assembles POS, inventory, CRM, purchasing, accounting, reporting and omnichannel modules on the CORE. Prices, promotions and stock are declared once and applied everywhere, ending the familiar mismatch where the website shows stock the till has already sold.",
				"Opening a new branch means creating a sales location and assigning staff permissions, not reinstalling a system. MER maintains the platform through core upgrade waves: stores receive new features as module updates while historical sales data stays intact.",
			],
		},
	},
	{
		slug: "cua-hang-thuong-mai-dien-tu",
		categorySlug: "thuong-mai-dien-tu",
		name: { vi: "Cửa hàng thương mại điện tử", en: "E-commerce store" },
		summary: {
			vi: "Mẫu giải pháp cửa hàng trực tuyến với frontend thương hiệu riêng, thanh toán đa kênh và giao hàng COD.",
			en: "A blueprint online store with a bespoke brand frontend, multi-channel payment and COD delivery.",
		},
		pack: { vi: "Pack thương mại điện tử", en: "E-commerce pack" },
		modules: [
			"catalog",
			"product-pim",
			"payment-gateways",
			"wallet-payments",
			"bank-qr-payments",
			"delivery-cod",
			"platform-seo",
		],
		highlights: {
			vi: [
				"Trang sản phẩm tải nhanh, ảnh và biến thể rõ ràng",
				"Thanh toán ví điện tử, QR ngân hàng hoặc COD",
				"Đơn hàng, vận chuyển và đối soát trong một admin",
				"Tìm kiếm không dấu, lọc theo nhu cầu và khoảng giá",
			],
			en: [
				"Fast product pages with clear imagery and variants",
				"Pay by e-wallet, bank QR or cash on delivery",
				"Orders, shipping and reconciliation in one admin",
				"Accent-insensitive search with need and price filters",
			],
		},
		body: {
			vi: [
				"Frontend cửa hàng được dựng tay theo bản Figma của thương hiệu: trang chủ, danh mục, trang sản phẩm và thanh toán đều mang dấu ấn riêng, không giống bất kỳ theme bán sẵn nào. Frontend chỉ gọi REST API của MER nên nhẹ, nhanh và dễ thay đổi giao diện theo mùa mà không đụng vào nghiệp vụ bán hàng.",
				"Phía sau, pack thương mại điện tử dùng module danh mục và PIM cho dữ liệu sản phẩm, cổng thanh toán cùng ví điện tử và QR ngân hàng cho thu tiền, module giao hàng COD cho vận chuyển và thu hộ. Chỉ giao dịch đã xác thực chữ ký và khớp số tiền mới được chốt đã thanh toán, tránh thất thoát đối soát.",
				"Vận hành hằng ngày nằm trong một admin duy nhất: đăng sản phẩm, xử lý đơn, in nhãn, đối soát tiền về. Khi cửa hàng lớn lên, bật thêm module CRM hay marketing tự động là xong, không phải chuyển nền tảng hay xây lại website.",
			],
			en: [
				"The storefront is hand-built from the brand's Figma design: home, category, product and checkout pages all carry their own identity, unlike any ready-made theme. The frontend only calls MER's REST API, so it stays light and fast, and seasonal redesigns never touch sales logic.",
				"Behind it, the e-commerce pack uses catalog and PIM modules for product data, payment gateways with e-wallets and bank QR for collecting money, and a COD delivery module for shipping and cash collection. Only signature-verified transactions that match the amount are marked paid, preventing reconciliation losses.",
				"Daily operations live in a single admin: publishing products, processing orders, printing labels and reconciling payouts. As the store grows, enabling CRM or marketing automation modules is enough — no platform migration, no website rebuild.",
			],
		},
	},
	{
		slug: "website-tin-tuc-toa-soan",
		categorySlug: "tin-tuc-noi-dung",
		name: { vi: "Website tin tức tòa soạn", en: "Newsroom website" },
		summary: {
			vi: "Mẫu giải pháp trang tin với quy trình biên tập, chuyên mục, bài nổi bật và tối ưu tốc độ đọc.",
			en: "A blueprint news site with an editorial workflow, sections, featured stories and fast reading pages.",
		},
		pack: { vi: "Pack tin tức & nội dung", en: "News & content pack" },
		modules: [
			"content-cms",
			"media-publishing",
			"platform-seo",
			"site-builder",
			"headless-api",
			"notifications",
		],
		highlights: {
			vi: [
				"Soạn, duyệt, hẹn giờ đăng bài theo vai trò biên tập",
				"Bài nổi bật, đọc nhiều và chuyên mục cập nhật liên tục",
				"Trang đọc tin nhẹ, SEO và chia sẻ mạng xã hội chuẩn",
				"Thông báo bài mới cho độc giả đăng ký theo dõi",
			],
			en: [
				"Draft, review and schedule stories by editorial role",
				"Featured and most-read stories with live sections",
				"Light reading pages with solid SEO and social sharing",
				"New-story notifications for subscribed readers",
			],
		},
		body: {
			vi: [
				"Frontend đọc tin được thiết kế riêng theo phong cách tòa soạn: trang chủ nhiều tầng tin, trang bài viết tập trung vào trải nghiệm đọc, tối ưu cho điện thoại vì phần lớn độc giả đến từ thiết bị di động. Frontend tách hẳn khỏi backend nên trang bài viết tải nhanh ngay cả khi lượng truy cập tăng đột biến.",
				"Pack nội dung gồm CMS cho bài viết và chuyên mục, module media cho ảnh và video, SEO nền tảng cho metadata và sitemap, cùng API headless để cùng một nội dung có thể nuôi thêm ứng dụng di động sau này. Biên tập viên chỉ làm việc trong một admin quen thuộc, phân quyền rõ giữa phóng viên, biên tập và thư ký tòa soạn.",
				"Vận hành dài hạn tập trung vào tốc độ và độ ổn định: ảnh được tối ưu tự động, bài cũ vẫn giữ nguyên đường dẫn để không mất thứ hạng tìm kiếm. Khi tòa soạn muốn thêm bản tin email hay chuyên trang sự kiện, module mới được bật thêm trên cùng nền tảng.",
			],
			en: [
				"The reading frontend is designed around the newsroom's identity: a layered home page, article pages focused on reading, and mobile-first layouts because most readers arrive on phones. Fully separated from the backend, article pages stay fast even during traffic spikes.",
				"The content pack combines a CMS for stories and sections, media management for photos and video, platform SEO for metadata and sitemaps, and a headless API so the same content can later feed a mobile app. Editors work in one familiar admin with clear roles for reporters, editors and the news desk.",
				"Long-term operation focuses on speed and stability: images are optimised automatically and older stories keep their URLs so search rankings are preserved. When the newsroom wants newsletters or event microsites, new modules are switched on over the same platform.",
			],
		},
	},
	{
		slug: "website-du-an-bat-dong-san",
		categorySlug: "bat-dong-san",
		name: {
			vi: "Website dự án bất động sản",
			en: "Real-estate project website",
		},
		summary: {
			vi: "Mẫu giải pháp giới thiệu dự án, bảng giá căn hộ và thu khách đăng ký tư vấn về CRM.",
			en: "A blueprint for presenting projects and unit price lists while capturing consultation leads into a CRM.",
		},
		pack: { vi: "Pack bất động sản", en: "Real-estate pack" },
		modules: [
			"real-estate",
			"content-cms",
			"customer-crm",
			"media-publishing",
			"platform-seo",
			"services-booking",
		],
		highlights: {
			vi: [
				"Trang dự án với mặt bằng, tiện ích và tiến độ",
				"Bảng giá và trạng thái căn cập nhật từ backend",
				"Đặt lịch tham quan nhà mẫu ngay trên website",
				"Khách đăng ký tư vấn vào CRM, chia cho đội kinh doanh",
			],
			en: [
				"Project pages with floor plans, amenities and progress",
				"Price lists and unit status updated from the backend",
				"Show-flat visit booking directly on the website",
				"Consultation leads into the CRM, assigned to sales staff",
			],
		},
		body: {
			vi: [
				"Frontend dự án được thiết kế riêng theo bộ nhận diện của chủ đầu tư hoặc sàn giao dịch: hình ảnh lớn, mặt bằng tương tác và bảng giá dễ đọc trên điện thoại. Mỗi dự án là một trang đích hoàn chỉnh cho quảng cáo, nhưng tất cả dùng chung một backend và một admin.",
				"Module bất động sản quản lý dự án, tòa, căn, diện tích, hướng và trạng thái mở bán; CMS lo tin tức và chính sách bán hàng; CRM nhận khách đăng ký tư vấn và đặt lịch tham quan. Khi một căn được giữ chỗ, bảng giá trên website cập nhật ngay, đội kinh doanh không phải sửa tay từng trang.",
				"Sau khi dự án bán xong, website không bị bỏ phí: thêm dự án mới vào cùng hệ thống, giữ nguyên dữ liệu khách hàng và thứ hạng tìm kiếm đã tích lũy. Bảo trì dài hạn gồm cập nhật nội dung, sao lưu và nâng cấp module theo đợt của MER.",
			],
			en: [
				"The project frontend is designed around the developer's or agency's brand: large imagery, interactive floor plans and price lists that read well on phones. Each project is a complete landing page for advertising, yet all of them share one backend and one admin.",
				"The real-estate module manages projects, towers, units, areas, orientations and sales status; the CMS handles news and sales policies; the CRM receives consultation requests and visit bookings. When a unit is reserved, the website price list updates immediately — no hand-editing pages.",
				"After a project sells out, the website is not wasted: new projects join the same system, keeping customer data and accumulated search rankings. Long-term maintenance covers content updates, backups and MER's module upgrade waves.",
			],
		},
	},
	{
		slug: "cho-dang-tin-rao-vat",
		categorySlug: "dang-tin-rao-vat",
		name: { vi: "Chợ đăng tin rao vặt", en: "Classifieds marketplace" },
		summary: {
			vi: "Mẫu giải pháp chợ tin đăng có kiểm duyệt, gói tin nổi bật và tìm kiếm theo khu vực.",
			en: "A blueprint listings marketplace with moderation, featured plans and area-based search.",
		},
		pack: { vi: "Pack đăng tin & rao vặt", en: "Classifieds pack" },
		modules: [
			"classifieds",
			"user-accounts",
			"content-cms",
			"payment-gateways",
			"notifications",
			"platform-seo",
		],
		highlights: {
			vi: [
				"Đăng tin nhanh, kiểm duyệt trước khi hiển thị",
				"Gói đẩy tin, tin nổi bật và thanh toán trực tuyến",
				"Tìm kiếm không dấu theo khu vực, danh mục, giá",
				"Thông báo cho người bán khi có khách liên hệ",
			],
			en: [
				"Fast posting with review before listings go live",
				"Boost and featured plans with online payment",
				"Accent-insensitive search by area, category and price",
				"Seller notifications when buyers get in touch",
			],
		},
		body: {
			vi: [
				"Frontend chợ tin được thiết kế riêng cho thói quen người dùng Việt: tìm kiếm nổi bật ngay trang chủ, lọc theo tỉnh thành và danh mục, trang tin đăng gọn nhẹ để xem nhanh trên điện thoại. Người bán đăng tin trong vài bước, ảnh được nén tự động để chợ không bị chậm vì ảnh nặng.",
				"Module đăng tin quản lý vòng đời tin từ chờ duyệt, đang hiển thị đến hết hạn; tài khoản người dùng, cổng thanh toán cho gói nổi bật và thông báo giữ cho chợ vận hành trơn tru. Kiểm duyệt viên xử lý tin vi phạm và báo cáo spam ngay trong admin, có lịch sử rõ ràng.",
				"Khi số lượng tin tăng, backend MER vẫn giữ tốc độ tìm kiếm nhờ chỉ mục và chuẩn hoá tiếng Việt không dấu. Chủ chợ mở thêm danh mục ngành mới bằng cấu hình và module bổ sung, không phải viết lại chợ từ đầu.",
			],
			en: [
				"The marketplace frontend is designed for Vietnamese user habits: prominent search on the home page, filters by province and category, and lightweight listing pages for quick mobile browsing. Sellers post in a few steps, and photos are compressed automatically so heavy images never slow the marketplace down.",
				"The classifieds module manages each listing's lifecycle from pending review to live to expired; user accounts, payment gateways for featured plans and notifications keep the marketplace running smoothly. Moderators handle violations and spam reports inside the admin, with a clear audit trail.",
				"As listings grow, the MER backend keeps search fast through indexing and accent-insensitive Vietnamese normalisation. The owner can open new category verticals through configuration and extra modules instead of rebuilding the marketplace.",
			],
		},
	},
	{
		slug: "thuong-hieu-my-pham-lam-dep",
		categorySlug: "my-pham-lam-dep",
		name: {
			vi: "Thương hiệu mỹ phẩm & làm đẹp",
			en: "Beauty & cosmetics brand",
		},
		summary: {
			vi: "Mẫu giải pháp website thương hiệu làm đẹp kết hợp bán hàng, tư vấn và chăm sóc khách thân thiết.",
			en: "A blueprint beauty brand site combining commerce, advice and loyalty care.",
		},
		pack: { vi: "Pack mỹ phẩm & làm đẹp", en: "Beauty & cosmetics pack" },
		modules: [
			"catalog",
			"product-pim",
			"customer-crm",
			"marketing-automation",
			"wallet-payments",
			"social-live-commerce",
			"support-warranty",
		],
		highlights: {
			vi: [
				"Trang thương hiệu và sản phẩm theo chuẩn hình ảnh làm đẹp",
				"Lọc sản phẩm theo loại da, nhu cầu và thành phần",
				"Khách thân thiết, điểm thưởng và chăm sóc sau bán",
				"Bán qua livestream và mạng xã hội, đơn về một nơi",
			],
			en: [
				"Brand and product pages held to beauty imagery standards",
				"Filter products by skin type, need and ingredients",
				"Loyalty members, reward points and after-sales care",
				"Livestream and social selling with orders in one place",
			],
		},
		body: {
			vi: [
				"Frontend thương hiệu được dựng theo Figma riêng với tông màu, typography và hình ảnh đúng chất làm đẹp; trang sản phẩm trình bày thành phần, cách dùng và đánh giá rõ ràng để khách yên tâm mua. Tốc độ tải vẫn nhanh vì frontend nhẹ và chỉ gọi API lấy dữ liệu cần hiển thị.",
				"Phía sau, danh mục và PIM quản lý sản phẩm nhiều biến thể dung tích, màu và mùi; CRM lưu lịch sử mua và nhu cầu da của khách; marketing tự động gửi ưu đãi đúng dịp; ví điện tử và bán hàng livestream nối đơn từ mọi kênh về một admin. Đổi trả và bảo hành được theo dõi đến nơi đến chốn.",
				"Thương hiệu ra mắt dòng sản phẩm mới chỉ cần thêm danh mục và trang đích trên cùng nền tảng, giữ nguyên tệp khách hàng thân thiết. MER bảo trì và nâng cấp module theo đợt, thương hiệu tập trung vào sản phẩm và nội dung thay vì lo kỹ thuật.",
			],
			en: [
				"The brand frontend is built from its own Figma design, with colour, typography and imagery true to beauty standards; product pages present ingredients, usage and reviews clearly so shoppers buy with confidence. Pages stay fast because the frontend is light and only calls the API for the data it displays.",
				"Behind it, catalog and PIM modules manage multi-variant products by size, shade and scent; the CRM stores purchase history and skin needs; marketing automation sends offers at the right moment; e-wallets and live commerce bring orders from every channel into one admin. Returns and warranty are tracked to completion.",
				"Launching a new product line only means adding categories and landing pages on the same platform, keeping the loyalty customer base intact. MER maintains and upgrades modules in waves, so the brand can focus on products and content instead of technology.",
			],
		},
	},
	{
		slug: "nha-hang-fnb-dat-ban-goi-mon",
		categorySlug: "fnb-dich-vu",
		name: {
			vi: "Nhà hàng F&B đặt bàn & gọi món",
			en: "F&B restaurant booking & ordering",
		},
		summary: {
			vi: "Mẫu giải pháp nhà hàng, quán cà phê với đặt bàn, thực đơn, bếp và kho nguyên liệu liền mạch.",
			en: "A blueprint for restaurants and cafés with reservations, menus, kitchen and ingredient stock in one flow.",
		},
		pack: { vi: "Pack F&B & dịch vụ", en: "F&B & services pack" },
		modules: [
			"fnb-kitchen",
			"pos-sales",
			"services-booking",
			"catalog-inventory",
			"customer-crm",
			"wallet-payments",
		],
		highlights: {
			vi: [
				"Đặt bàn trực tuyến, nhắc hẹn và quản lý sơ đồ bàn",
				"Thực đơn cập nhật giá và món hết ngay lập tức",
				"Đơn gọi món chuyển thẳng xuống màn hình bếp",
				"Kho nguyên liệu trừ theo định lượng, báo cáo theo ca",
			],
			en: [
				"Online reservations, reminders and a table floor plan",
				"Menus with instant price and sold-out updates",
				"Orders sent straight to the kitchen display",
				"Ingredient stock by recipe, reporting by shift",
			],
		},
		body: {
			vi: [
				"Frontend nhà hàng được thiết kế riêng theo phong cách thương hiệu: thực đơn đẹp, hình món ăn lớn, đặt bàn trong vài chạm trên điện thoại. Khách xem món, chọn giờ và nhận xác nhận nhanh; nhà hàng nhận lịch đặt ngay trong admin, không sót khách vì tin nhắn rời rạc.",
				"Module bếp F&B nhận đơn gọi món và sắp xếp thứ tự chế biến; POS tính tiền tại quầy và tại bàn; đặt lịch quản lý bàn và khung giờ; tồn kho trừ nguyên liệu theo định lượng từng món để bếp biết còn nấu được bao nhiêu phần. Thanh toán QR và ví điện tử giúp khách ra về nhanh, sổ sách cuối ca khớp số.",
				"Mở thêm chi nhánh hay thêm dịch vụ giao món chỉ là bật thêm cấu hình và module trên cùng hệ thống. Dữ liệu khách quen, món bán chạy và chi phí nguyên liệu tích lũy qua thời gian giúp chủ quán ra quyết định dựa trên số thật.",
			],
			en: [
				"The restaurant frontend follows the brand's own style: a beautiful menu, large food photography and table booking in a few taps on a phone. Guests browse dishes, pick a time and get quick confirmation; the restaurant receives bookings inside the admin, losing no one to scattered messages.",
				"The F&B kitchen module receives orders and sequences preparation; the POS bills at the counter and at tables; booking manages tables and time slots; inventory deducts ingredients by recipe so the kitchen knows how many portions remain. QR and e-wallet payment speeds checkout, and end-of-shift books balance.",
				"Adding a branch or a delivery service is a matter of configuration and extra modules on the same system. Regular-guest data, best-selling dishes and ingredient costs accumulate over time, helping owners decide from real numbers.",
			],
		},
	},
	{
		slug: "nen-tang-website-tuy-bien-theo-figma",
		categorySlug: "nen-tang-tuy-bien",
		name: {
			vi: "Nền tảng website tùy biến theo Figma",
			en: "Figma-driven custom website platform",
		},
		summary: {
			vi: "Mẫu giải pháp cho dự án đặc thù: lõi CORE, pack ngành gần nhất và lớp tùy biến riêng theo yêu cầu.",
			en: "A blueprint for bespoke projects: the CORE, the closest industry pack and a custom layer built to requirements.",
		},
		pack: { vi: "MER Platform Framework", en: "MER Platform Framework" },
		modules: [
			"platform-core",
			"site-builder",
			"customization-engine",
			"extension-sdk",
			"headless-api",
			"website-packs",
			"site-operations",
		],
		highlights: {
			vi: [
				"Frontend riêng 100% theo Figma, code tay không theme",
				"Nghiệp vụ đặc thù nằm ở lớp tùy biến, lõi giữ nguyên",
				"Bật, tắt và nâng cấp module theo từng website",
				"Vận hành, sao lưu và cập nhật theo quy trình MER",
			],
			en: [
				"A fully bespoke Figma frontend, hand-coded, no themes",
				"Unique workflows live in the custom layer, core untouched",
				"Modules enabled, disabled and upgraded per website",
				"Operations, backups and updates under MER processes",
			],
		},
		body: {
			vi: [
				"Khi dự án không khớp hẳn một ngành nào, MER bắt đầu từ bản Figma và yêu cầu nghiệp vụ thật của khách: frontend được dựng riêng từng trang, còn backend lắp từ lõi CORE cộng pack ngành gần nhất. Cách làm này cho website mang dấu ấn riêng mà vẫn thừa hưởng admin, phân quyền, bảo mật và API đã được kiểm chứng của nền tảng.",
				"Những nghiệp vụ đặc thù được đặt ở lớp tùy biến cao nhất hoặc extension qua SDK, tách khỏi lõi nên khi MER nâng cấp nền tảng, phần riêng của khách không bị ghi đè. Module có thể bật, tắt, cập nhật theo từng website; gỡ một module không làm mất dữ liệu của các module còn lại.",
				"Sau ra mắt, website được vận hành theo quy trình site operations: sao lưu, giám sát, cập nhật bảo mật và nâng cấp theo đợt. Khách gặp trực tiếp đội MER tại Sài Gòn để bàn yêu cầu mới, và mỗi yêu cầu được triển khai như một module hay tùy biến có kiểm thử, thay vì sửa chắp vá vào lõi.",
			],
			en: [
				"When a project does not fit one industry neatly, MER starts from the Figma design and the client's real workflows: the frontend is built page by page, while the backend assembles the CORE plus the closest industry pack. The site keeps its own identity while inheriting the platform's proven admin, permissions, security and API.",
				"Unique workflows sit in the top custom layer or in SDK extensions, separated from the core so platform upgrades never overwrite what is specific to the client. Modules can be enabled, disabled and updated per website; removing one does not destroy the data of the rest.",
				"After launch, the site runs under MER's site-operations process: backups, monitoring, security updates and upgrade waves. Clients meet the MER team in person in Saigon to discuss new needs, and each need ships as a tested module or customisation instead of a patch into the core.",
			],
		},
	},
	{
		slug: "chuoi-cua-hang-thoi-trang",
		categorySlug: "thoi-trang",
		name: {
			vi: "Chuỗi cửa hàng thời trang theo mùa",
			en: "Seasonal fashion store chain",
		},
		summary: {
			vi: "Mẫu giải pháp cho chuỗi thời trang quản lý size, màu và bộ sưu tập theo mùa trên nhiều cửa hàng và kênh online.",
			en: "A blueprint for fashion chains managing sizes, colours and seasonal collections across stores and online channels.",
		},
		pack: { vi: "Pack thời trang", en: "Fashion pack" },
		modules: [
			"pos-sales",
			"catalog-inventory",
			"product-pim",
			"omnichannel",
			"customer-crm",
			"marketing-automation",
			"social-live-commerce",
			"reporting-alerts",
		],
		highlights: {
			vi: [
				"Tồn kho từng size, màu tại từng cửa hàng theo thời gian thực",
				"Chuyển hàng giữa các chi nhánh khi một nơi hết size",
				"Khuyến mãi cuối mùa theo bộ sưu tập và nhóm hàng",
				"Khách thân thiết, điểm thưởng và ưu đãi sinh nhật",
			],
			en: [
				"Real-time stock per size and colour at every store",
				"Transfers between branches when one runs out of a size",
				"End-of-season promotions by collection and category",
				"Loyalty members, reward points and birthday offers",
			],
		},
		body: {
			vi: [
				"Frontend của mẫu giải pháp này là website thương hiệu thiết kế riêng theo Figma, nơi bộ sưu tập mới được trình bày như một lookbook và khách lọc sản phẩm theo size, màu, khoảng giá. Trang sản phẩm chỉ hiện những size còn hàng thật vì dữ liệu tồn kho đọc trực tiếp từ backend MER, tránh cảnh khách đặt mua rồi mới biết hết size.",
				"Pack thời trang lắp POS, tồn kho, PIM, bán đa kênh, CRM, marketing tự động, bán qua livestream và báo cáo lên lõi CORE. Mỗi mẫu hàng khai báo biến thể size – màu một lần, giá và khuyến mãi theo mùa áp dụng đồng loạt cho quầy, website và phiên livestream, nên mọi kênh luôn bán cùng một giá.",
				"Cuối mùa, báo cáo chỉ rõ mẫu nào còn tồn nhiều theo từng size để đội hàng hóa quyết định giảm giá hay chuyển chi nhánh, thay vì đoán mò. Mở thêm cửa hàng mới chỉ là thêm điểm bán và phân quyền nhân viên trên cùng hệ thống, dữ liệu khách thân thiết dùng chung toàn chuỗi.",
			],
			en: [
				"The frontend of this blueprint is a bespoke brand website built from Figma, where each new collection reads like a lookbook and shoppers filter by size, colour and price range. Product pages show only sizes genuinely in stock because availability is read directly from the MER backend, avoiding orders placed for sizes that have already sold out.",
				"The fashion pack assembles POS, inventory, PIM, omnichannel sales, CRM, marketing automation, live commerce and reporting on the CORE. Each design declares its size–colour variants once, and seasonal pricing and promotions apply simultaneously to tills, website and livestream sessions, so every channel always sells at the same price.",
				"At season's end, reports show exactly which styles remain overstocked in which sizes, letting merchandisers decide on markdowns or branch transfers instead of guessing. A new store is simply another sales location with staff permissions on the same system, sharing one loyalty customer base across the chain.",
			],
		},
	},
	{
		slug: "sieu-thi-mini-tap-hoa",
		categorySlug: "tap-hoa-sieu-thi-mini",
		name: {
			vi: "Siêu thị mini & cửa hàng tạp hóa",
			en: "Mini supermarket & grocery store",
		},
		summary: {
			vi: "Mẫu giải pháp cho siêu thị mini nhiều mặt hàng nhỏ, bán nhanh bằng mã vạch và kiểm soát hạn dùng theo lô.",
			en: "A blueprint for mini supermarkets with many small items, fast barcode checkout and batch-level expiry control.",
		},
		pack: { vi: "Pack tạp hóa & siêu thị mini", en: "Grocery & mini supermarket pack" },
		modules: [
			"pos-sales",
			"catalog-inventory",
			"purchasing",
			"advanced-warehouse",
			"bank-qr-payments",
			"accounting",
			"notifications",
		],
		highlights: {
			vi: [
				"Thu ngân quét mã vạch, thanh toán QR và tiền mặt",
				"Hạn dùng theo lô, danh sách hàng cần xử lý mỗi ngày",
				"Cảnh báo mặt hàng sắp hết để đặt hàng kịp thời",
				"Giá bán lẻ, giá cho khách sỉ nhỏ và khuyến mãi theo tuần",
			],
			en: [
				"Barcode checkout with QR and cash payment",
				"Batch expiry dates with a daily action list",
				"Low-stock alerts so reordering happens in time",
				"Retail, small-wholesale and weekly promotional pricing",
			],
		},
		body: {
			vi: [
				"Mẫu giải pháp này tập trung vào quầy thu ngân và kệ hàng: nhân viên quét mã vạch để bán, giá và khuyến mãi hiện đúng ngay lập tức, khách thanh toán bằng QR ngân hàng hoặc tiền mặt. Website giới thiệu cửa hàng và chương trình khuyến mãi tuần được dựng riêng, còn toàn bộ vận hành nằm trong admin MER.",
				"Pack tạp hóa gồm POS, tồn kho, mua hàng, kho nâng cao, QR ngân hàng, kế toán và thông báo. Hàng nhập vào ghi nhận lô và hạn dùng, hệ thống ưu tiên xuất lô hết hạn trước và mỗi sáng lập danh sách hàng sắp quá hạn để nhân viên xử lý, giảm hao hụt do hàng hỏng phải bỏ đi.",
				"Khi mở thêm điểm bán, danh mục hàng hóa và nhà cung cấp dùng chung, mỗi cửa hàng giữ tồn kho riêng nhưng chủ chuỗi xem báo cáo gộp. Đặt hàng dựa trên tốc độ bán thật của từng mặt hàng giúp vốn không bị chôn vào hàng chậm quay.",
			],
			en: [
				"This blueprint focuses on the checkout and the shelves: staff scan barcodes to sell, prices and promotions appear correctly at once, and customers pay by bank QR or cash. A bespoke website presents the store and its weekly promotions, while all operations live inside the MER admin.",
				"The grocery pack combines POS, inventory, purchasing, advanced warehouse, bank QR payments, accounting and notifications. Incoming goods record batch and expiry date, the system issues earliest-expiry batches first, and each morning it lists items nearing expiry for staff to act on, cutting losses from spoiled stock.",
				"When a new outlet opens, the product catalogue and suppliers are shared while each store keeps its own stock and the owner sees consolidated reports. Ordering based on each item's real sales velocity keeps capital from being buried in slow-moving goods.",
			],
		},
	},
	{
		slug: "chuoi-nha-thuoc-lo-han-dung",
		categorySlug: "nha-thuoc",
		name: {
			vi: "Chuỗi nhà thuốc quản lý lô & hạn dùng",
			en: "Pharmacy chain with batch & expiry control",
		},
		summary: {
			vi: "Mẫu giải pháp cho nhà thuốc kiểm soát số lô, hạn dùng, bán theo hộp, vỉ, viên và chăm sóc khách mua thuốc định kỳ.",
			en: "A blueprint for pharmacies controlling batch numbers and expiry dates, selling by box, blister or tablet, and caring for repeat customers.",
		},
		pack: { vi: "Pack nhà thuốc", en: "Pharmacy pack" },
		modules: [
			"pos-sales",
			"catalog-inventory",
			"advanced-warehouse",
			"purchasing",
			"customer-crm",
			"accounting",
			"reporting-alerts",
		],
		highlights: {
			vi: [
				"Nhập thuốc theo số lô, hạn dùng và nhà cung cấp",
				"Xuất bán ưu tiên lô hết hạn trước, truy vết từng lần bán",
				"Quy đổi hộp, vỉ, viên nhất quán trong tồn kho",
				"Nhắc khách mua lại thuốc dùng định kỳ đúng hẹn",
			],
			en: [
				"Medicines received by batch number, expiry date and supplier",
				"Earliest-expiry batches sold first, every sale traceable",
				"Consistent box, blister and tablet conversion in stock",
				"Reminders for customers on regular medication",
			],
		},
		body: {
			vi: [
				"Frontend của mẫu giải pháp này giới thiệu chuỗi nhà thuốc, dịch vụ tư vấn và cho khách tra cứu thông tin sản phẩm chăm sóc sức khỏe; việc bán thuốc và tư vấn diễn ra tại quầy bởi dược sĩ. Mọi dữ liệu thuốc, lô hàng và hạn dùng nằm trong backend MER với phân quyền chặt chẽ theo vai trò.",
				"Pack nhà thuốc lắp POS, tồn kho, kho nâng cao, mua hàng, CRM, kế toán và báo cáo cảnh báo. Khi nhập hàng, số lô và hạn dùng được ghi nhận bắt buộc; khi bán, hệ thống gợi ý lô hết hạn trước và trừ tồn đúng lô đó, kể cả khi bán lẻ theo vỉ hay viên. Thuốc sắp hết hạn hiện trong báo cáo để xử lý hoặc trả nhà cung cấp kịp thời.",
				"Khách mua thuốc định kỳ được nhắc hẹn mua lại dựa trên lịch sử mua, giúp chuỗi giữ khách bằng sự quan tâm đúng lúc. Khi mở thêm nhà thuốc, danh mục và quy trình lô, hạn dùng được áp dụng đồng nhất, quản lý xem tồn kho và cảnh báo của toàn chuỗi trong một admin.",
			],
			en: [
				"The frontend of this blueprint presents the pharmacy chain and its consultation services and lets customers look up health-care products; medicine sales and advice happen at the counter with pharmacists. All medicine, batch and expiry data lives in the MER backend with strict role-based permissions.",
				"The pharmacy pack assembles POS, inventory, advanced warehouse, purchasing, CRM, accounting and reporting with alerts. Batch numbers and expiry dates are mandatory at receiving; at sale, the system suggests the earliest-expiry batch and deducts from exactly that batch, even when selling single blisters or tablets. Medicines nearing expiry surface in reports for timely handling or supplier returns.",
				"Customers on regular medication receive refill reminders based on purchase history, helping the chain retain them through well-timed care. New pharmacies inherit the same catalogue and batch-and-expiry process, and managers see stock and alerts for the whole chain in one admin.",
			],
		},
	},
	{
		slug: "cua-hang-dien-thoai-dien-may",
		categorySlug: "dien-thoai-dien-may",
		name: {
			vi: "Cửa hàng điện thoại & điện máy",
			en: "Phone & consumer electronics store",
		},
		summary: {
			vi: "Mẫu giải pháp cho cửa hàng điện máy quản lý seri máy, bảo hành, trả góp và thu cũ đổi mới trong một hệ thống.",
			en: "A blueprint for electronics stores managing device serials, warranty, instalments and trade-ins in one system.",
		},
		pack: { vi: "Pack điện thoại & điện máy", en: "Phones & electronics pack" },
		modules: [
			"pos-sales",
			"catalog-inventory",
			"support-warranty",
			"trade-in",
			"finance-receivables",
			"customer-crm",
			"payment-gateways",
		],
		highlights: {
			vi: [
				"Mỗi máy một seri, tra cứu bảo hành trong vài giây",
				"Trả góp theo kỳ, nhắc đóng tiền và theo dõi nợ quá hạn",
				"Thu cũ đổi mới: định giá, nhập máy cũ vào kho riêng",
				"Phụ kiện, quà tặng kèm và chương trình giá theo đợt",
			],
			en: [
				"One serial per device, warranty lookup in seconds",
				"Instalment schedules with payment reminders and overdue tracking",
				"Trade-ins: valuation and used devices into a separate stock pool",
				"Accessories, bundled gifts and campaign pricing",
			],
		},
		body: {
			vi: [
				"Frontend cửa hàng được thiết kế riêng theo nhận diện thương hiệu, trình bày điện thoại và điện máy với thông số, giá trả góp và chương trình thu cũ rõ ràng để khách so sánh trước khi đến quầy. Dữ liệu giá và tồn kho đọc từ backend nên thông tin trên website luôn khớp với hàng thật tại cửa hàng.",
				"Pack điện máy gồm POS, tồn kho, bảo hành và hỗ trợ, thu cũ đổi mới, công nợ tài chính, CRM và cổng thanh toán. Mỗi máy nhập kho mang số seri riêng; khi bán, seri gắn với khách hàng và thời hạn bảo hành, các lần sửa chữa sau đó ghi tiếp vào cùng hồ sơ. Hợp đồng trả góp sinh lịch đóng tiền và nhắc hẹn tự động, máy thu cũ được định giá và nhập vào kho hàng cũ tách biệt.",
				"Chủ cửa hàng xem doanh thu, công nợ trả góp và tình trạng bảo hành trong một báo cáo, không phải gom từ nhiều sổ. Thêm chi nhánh hay mở bán online chỉ là bật thêm kênh trên cùng dữ liệu seri và khách hàng, giữ nguyên lịch sử bảo hành toàn hệ thống.",
			],
			en: [
				"The store frontend follows the brand's own identity, presenting phones and appliances with specifications, instalment pricing and trade-in offers clearly enough for customers to compare before visiting. Prices and stock read from the backend, so the website always matches the goods actually in store.",
				"The electronics pack combines POS, inventory, support and warranty, trade-ins, finance receivables, CRM and payment gateways. Every unit received carries its own serial; at sale, the serial is linked to the customer and warranty period, and later repairs append to the same record. Instalment contracts generate payment schedules with automatic reminders, and traded-in devices are valued into a separate used-goods stock pool.",
				"Owners see revenue, instalment balances and warranty status in one report instead of gathering figures from many ledgers. Adding a branch or opening online sales simply enables another channel over the same serial and customer data, preserving warranty history across the system.",
			],
		},
	},
	{
		slug: "dai-ly-vat-lieu-xay-dung",
		categorySlug: "vat-lieu-xay-dung",
		name: {
			vi: "Đại lý vật liệu xây dựng & công nợ nhà thầu",
			en: "Building-materials dealer & contractor credit",
		},
		summary: {
			vi: "Mẫu giải pháp cho đại lý vật liệu xây dựng với quy đổi đơn vị, báo giá theo công trình và công nợ nhà thầu theo hạn mức.",
			en: "A blueprint for building-materials dealers with unit conversion, project quotations and contractor credit limits.",
		},
		pack: { vi: "Pack vật liệu xây dựng", en: "Building materials pack" },
		modules: [
			"b2b-sales",
			"catalog-inventory",
			"advanced-warehouse",
			"purchasing",
			"finance-receivables",
			"logistics-fulfilment",
			"accounting",
		],
		highlights: {
			vi: [
				"Quy đổi bao, tấn, cây, mét, ký và mét vuông nhất quán",
				"Báo giá theo công trình, giữ giá trong thời hạn cam kết",
				"Giao nhiều đợt, ký nhận khối lượng tại công trường",
				"Hạn mức tín dụng và tuổi nợ của từng nhà thầu",
			],
			en: [
				"Consistent conversion between bags, tonnes, bars, metres, kilos and square metres",
				"Project quotations with prices held for an agreed period",
				"Multi-trip delivery with quantities signed off on site",
				"Credit limits and debt ageing for every contractor",
			],
		},
		body: {
			vi: [
				"Frontend của mẫu giải pháp này giới thiệu đại lý, danh mục vật liệu và nhận yêu cầu báo giá từ nhà thầu, chủ nhà; phần nghiệp vụ nặng nằm trong admin MER. Khách gửi nhu cầu theo công trình, đội kinh doanh lập báo giá ngay trên hệ thống thay vì gửi file rời rồi mất dấu phiên bản.",
				"Pack vật liệu xây dựng lắp bán hàng B2B, tồn kho, kho nâng cao, mua hàng, công nợ, giao hàng và kế toán. Đơn vị tính được quy đổi tự động giữa nhập, tồn và bán nên thép nhập theo tấn, bán theo cây vẫn trừ kho đúng; đơn hàng công trình giao nhiều đợt, mỗi đợt ký nhận khối lượng và cộng vào công nợ nhà thầu theo hạn mức đã duyệt.",
				"Cuối kỳ, đại lý đối chiếu công nợ từng công trình, từng nhà thầu trong vài phút và biết đơn nào sắp chạm hạn mức tín dụng. Mở thêm kho bãi hay chi nhánh chỉ là thêm điểm kho trên cùng danh mục và bảng giá, số liệu toàn hệ thống vẫn thống nhất.",
			],
			en: [
				"The frontend of this blueprint presents the dealer and its material catalogue and receives quotation requests from contractors and homeowners; the heavy operations live in the MER admin. Customers submit needs by project, and the sales team builds quotations inside the system instead of sending loose files and losing track of versions.",
				"The building-materials pack assembles B2B sales, inventory, advanced warehouse, purchasing, receivables, logistics and accounting. Units convert automatically across purchasing, stock and sales, so steel bought by the tonne and sold by the bar still deducts correctly; project orders deliver in multiple trips, each signed off on site and added to the contractor's balance within the approved credit limit.",
				"At period end, the dealer reconciles balances per project and per contractor in minutes and sees which orders are approaching credit limits. A new yard or branch is simply another warehouse location over the same catalogue and price lists, with figures consistent across the system.",
			],
		},
	},
	{
		slug: "showroom-noi-that-gia-dung",
		categorySlug: "noi-that-gia-dung",
		name: {
			vi: "Showroom nội thất & gia dụng",
			en: "Furniture & homeware showroom",
		},
		summary: {
			vi: "Mẫu giải pháp cho showroom nội thất kết hợp hàng có sẵn, hàng đặt theo kích thước và lịch giao lắp tại nhà khách.",
			en: "A blueprint for furniture showrooms combining ready stock, made-to-measure orders and home delivery and installation schedules.",
		},
		pack: { vi: "Pack nội thất & gia dụng", en: "Furniture & homeware pack" },
		modules: [
			"catalog",
			"product-pim",
			"projects-tasks",
			"logistics-fulfilment",
			"customer-crm",
			"support-warranty",
			"payment-gateways",
		],
		highlights: {
			vi: [
				"Sản phẩm nhiều chất liệu, màu vải và kích thước đặt riêng",
				"Tiến độ đơn đặt hàng từ xác nhận đến ngày giao lắp",
				"Lịch đội giao hàng và lắp đặt theo khu vực",
				"Cọc, thanh toán theo đợt và bảo hành sau lắp đặt",
			],
			en: [
				"Products in many materials, fabrics and made-to-measure sizes",
				"Order progress from confirmation to installation day",
				"Delivery and fitting-team schedules by area",
				"Deposits, staged payments and post-installation warranty",
			],
		},
		body: {
			vi: [
				"Frontend showroom được thiết kế riêng với hình ảnh không gian sống lớn, bộ sưu tập theo phong cách phòng và thông tin chất liệu, kích thước rõ ràng. Khách xem mẫu, chọn màu vải, gửi yêu cầu tư vấn; đội bán hàng tiếp nhận và lập đơn ngay trong admin MER, không sót khách vì tin nhắn rời rạc.",
				"Pack nội thất gồm danh mục, PIM, dự án và công việc, giao hàng, CRM, bảo hành và cổng thanh toán. Đơn hàng đặt theo kích thước ghi đầy đủ thông số, tiền cọc và ngày hẹn giao; tiến độ sản xuất hoặc chờ hàng cập nhật theo từng đơn, lịch lắp đặt phân cho đội thi công theo khu vực và khung giờ.",
				"Sau lắp đặt, hồ sơ bảo hành gắn với từng sản phẩm tại nhà khách, nhắc bảo trì định kỳ giúp showroom giữ mối quan hệ lâu dài. Thêm bộ sưu tập mới hay mở showroom thứ hai đều dùng chung danh mục, khách hàng và quy trình giao lắp trên một nền tảng.",
			],
			en: [
				"The showroom frontend is bespoke, with large living-space imagery, collections by room style and clear material and dimension information. Customers browse designs, choose fabrics and send consultation requests; the sales team receives them and creates orders inside the MER admin, losing no one to scattered messages.",
				"The furniture pack combines catalog, PIM, projects and tasks, logistics, CRM, warranty support and payment gateways. Made-to-measure orders record full specifications, deposits and promised delivery dates; production or waiting progress updates per order, and installation schedules assign fitting teams by area and time slot.",
				"After installation, warranty records attach to each product in the customer's home, and periodic maintenance reminders keep the relationship alive. New collections or a second showroom share the same catalogue, customers and delivery process on one platform.",
			],
		},
	},
	{
		slug: "salon-spa-dat-lich-lien-trinh",
		categorySlug: "salon-spa",
		name: {
			vi: "Salon, spa & barber đặt lịch liệu trình",
			en: "Salon, spa & barber booking and packages",
		},
		summary: {
			vi: "Mẫu giải pháp cho salon và spa quản lý đặt lịch theo kỹ thuật viên, gói liệu trình và hoa hồng trong một hệ thống.",
			en: "A blueprint for salons and spas managing bookings by therapist, treatment packages and commissions in one system.",
		},
		pack: { vi: "Pack salon, spa & barber", en: "Salon, spa & barber pack" },
		modules: [
			"services-booking",
			"customer-crm",
			"pos-sales",
			"hrm-payroll",
			"marketing-automation",
			"notifications",
			"wallet-payments",
		],
		highlights: {
			vi: [
				"Lịch hẹn theo kỹ thuật viên, giường, ghế và khung giờ",
				"Gói liệu trình trừ buổi tự động sau mỗi lần dùng",
				"Nhắc hẹn và nhắc khách quay lại khi đến chu kỳ",
				"Hoa hồng kỹ thuật viên tính theo dịch vụ đã làm",
			],
			en: [
				"Appointments by therapist, bed, chair and time slot",
				"Treatment packages deducting sessions automatically",
				"Appointment reminders and come-back nudges on cycle",
				"Therapist commissions calculated from services performed",
			],
		},
		body: {
			vi: [
				"Frontend của mẫu giải pháp này là website thương hiệu thiết kế riêng, nơi khách xem dịch vụ, bảng giá, đội kỹ thuật viên và đặt lịch trực tuyến trong vài chạm. Lịch trống hiển thị theo thời gian thực từ backend, khách chọn đúng kỹ thuật viên quen thuộc và nhận xác nhận ngay, không phải chờ lễ tân trả lời tin nhắn.",
				"Pack salon, spa gồm đặt lịch dịch vụ, CRM, POS, nhân sự và lương, marketing tự động, thông báo và ví điện tử. Mỗi lịch hẹn giữ chỗ kỹ thuật viên cùng giường hoặc ghế tương ứng nên không trùng lịch; gói liệu trình bán trước trừ dần số buổi sau mỗi lần khách đến, số buổi còn lại luôn rõ cho cả khách và lễ tân.",
				"Chủ cơ sở xem doanh thu theo dịch vụ, theo kỹ thuật viên và tỷ lệ khách quay lại để quyết định chương trình ưu đãi. Mở thêm chi nhánh dùng chung tệp khách và gói liệu trình, khách mua gói ở một nơi vẫn dùng được ở nơi khác trong cùng hệ thống.",
			],
			en: [
				"The frontend of this blueprint is a bespoke brand website where customers browse services, price lists and the therapist team, then book online in a few taps. Availability shows in real time from the backend, customers pick their preferred therapist and receive instant confirmation instead of waiting for the front desk to answer messages.",
				"The salon and spa pack combines service booking, CRM, POS, HR and payroll, marketing automation, notifications and e-wallets. Each appointment reserves the therapist together with the matching bed or chair, so double bookings cannot happen; prepaid treatment packages deduct sessions after every visit, with the remaining balance always clear to customer and front desk alike.",
				"Owners see revenue by service and by therapist, plus repeat-visit rates, to decide on promotions. A new branch shares the customer base and treatment packages, so a package bought at one location can be used at another within the same system.",
			],
		},
	},
	{
		slug: "gara-o-to-xe-may-bao-duong",
		categorySlug: "gara-o-to-xe-may",
		name: {
			vi: "Gara ô tô & xe máy bảo dưỡng định kỳ",
			en: "Auto & motorbike garage with scheduled maintenance",
		},
		summary: {
			vi: "Mẫu giải pháp cho gara quản lý lịch hẹn, phiếu công việc theo biển số, kho phụ tùng và nhắc bảo dưỡng định kỳ.",
			en: "A blueprint for garages managing appointments, job cards by number plate, parts stock and periodic maintenance reminders.",
		},
		pack: { vi: "Pack gara ô tô & xe máy", en: "Auto & motorbike garage pack" },
		modules: [
			"services-booking",
			"catalog-inventory",
			"purchasing",
			"customer-crm",
			"support-warranty",
			"finance-receivables",
			"notifications",
		],
		highlights: {
			vi: [
				"Đặt lịch sửa chữa, giữ khoang và kỹ thuật viên phụ trách",
				"Phiếu công việc theo biển số, báo giá duyệt trước khi sửa",
				"Phụ tùng xuất kho trừ tồn, gắn với từng lệnh sửa chữa",
				"Nhắc bảo dưỡng theo thời gian và số kilomet",
			],
			en: [
				"Repair bookings reserving bays and assigned technicians",
				"Job cards by number plate, quotations approved before repair",
				"Parts issued from stock against each repair order",
				"Maintenance reminders by time and mileage",
			],
		},
		body: {
			vi: [
				"Frontend của mẫu giải pháp này giới thiệu gara, dịch vụ sửa chữa, bảo dưỡng và cho khách đặt lịch hẹn trực tuyến, chọn khung giờ còn trống. Khách đến đúng giờ đã hẹn, gara chuẩn bị sẵn khoang sửa và kỹ thuật viên, giảm cảnh xe chờ dài trong sân vào giờ cao điểm.",
				"Pack gara gồm đặt lịch dịch vụ, tồn kho phụ tùng, mua hàng, CRM, bảo hành, công nợ và thông báo. Mỗi xe có hồ sơ theo biển số: phiếu công việc ghi hạng mục sửa, báo giá được khách duyệt trước khi làm, phụ tùng xuất kho trừ tồn và tính thẳng vào hóa đơn. Phụ tùng còn bảo hành tra cứu được ngay khi xe quay lại.",
				"Hệ thống nhắc khách đến kỳ bảo dưỡng theo thời gian hoặc số kilomet đã ghi nhận, giúp gara giữ khách quen thay vì chờ xe hỏng mới gặp lại. Thêm khoang sửa hay mở chi nhánh mới dùng chung hồ sơ xe và kho phụ tùng, lịch sử bảo dưỡng đi theo khách trên toàn hệ thống.",
			],
			en: [
				"The frontend of this blueprint presents the garage and its repair and maintenance services, letting customers book appointments online and choose an available time slot. Customers arrive at their booked time to a prepared bay and technician, reducing queues of waiting vehicles at peak hours.",
				"The garage pack combines service booking, parts inventory, purchasing, CRM, warranty support, receivables and notifications. Each vehicle has a record by number plate: job cards list the work, quotations are approved before repairs begin, and parts issued from stock deduct inventory and flow straight onto the invoice. Parts still under warranty are found instantly when a vehicle returns.",
				"The system reminds customers when maintenance is due, by time or recorded mileage, helping the garage keep regulars instead of meeting them again only when something breaks. Extra bays or a new branch share vehicle records and parts stock, with service history following the customer across the system.",
			],
		},
	},
	{
		slug: "cua-hang-me-va-be-theo-do-tuoi",
		categorySlug: "me-va-be",
		name: {
			vi: "Cửa hàng mẹ và bé theo độ tuổi",
			en: "Mother & baby store organised by age",
		},
		summary: {
			vi: "Mẫu giải pháp cho cửa hàng mẹ và bé bán theo size, độ tuổi, theo dõi hạn dùng sữa và chăm sóc khách theo giai đoạn của bé.",
			en: "A blueprint for mother-and-baby stores selling by size and age, tracking formula expiry and caring for customers by each child's stage.",
		},
		pack: { vi: "Pack mẹ và bé", en: "Mother & baby pack" },
		modules: [
			"catalog",
			"product-pim",
			"pos-sales",
			"omnichannel",
			"customer-crm",
			"marketing-automation",
			"delivery-cod",
		],
		highlights: {
			vi: [
				"Lọc sản phẩm theo độ tuổi, cân nặng và size của bé",
				"Hồ sơ bé để gợi ý đúng món ở đúng giai đoạn",
				"Hạn dùng sữa, đồ ăn dặm và cảnh báo sắp hết hạn",
				"Combo đi sinh, quà tặng và giao hàng COD tận nhà",
			],
			en: [
				"Filter products by child's age, weight and size",
				"Child profiles suggesting the right item at the right stage",
				"Formula and weaning-food expiry dates with alerts",
				"Hospital-bag bundles, gifts and COD home delivery",
			],
		},
		body: {
			vi: [
				"Frontend cửa hàng được thiết kế riêng với tông màu dịu nhẹ, sản phẩm sắp xếp theo giai đoạn của bé để mẹ bầu và mẹ bỉm tìm nhanh món cần mua. Trang sản phẩm ghi rõ độ tuổi phù hợp, size theo cân nặng và hạn dùng, giúp khách yên tâm đặt hàng online hoặc đến trực tiếp cửa hàng.",
				"Pack mẹ và bé gồm danh mục, PIM, POS, bán đa kênh, CRM, marketing tự động và giao hàng COD. Sản phẩm khai báo size và độ tuổi nhất quán cho cả quầy và website; hồ sơ khách lưu ngày sinh của bé để hệ thống gợi ý tã size lớn hơn, đồ ăn dặm hay quần áo theo mùa đúng thời điểm. Sữa và thực phẩm theo dõi hạn dùng theo lô như hàng thiết yếu.",
				"Chương trình thành viên và combo đi sinh, combo theo tháng tuổi giúp cửa hàng đồng hành cùng khách từ lúc mang thai đến khi bé lớn. Mở thêm chi nhánh hay bán online đều dùng chung tồn kho và hồ sơ khách, mẹ mua ở kênh nào cũng được chăm sóc như nhau.",
			],
			en: [
				"The store frontend is bespoke, in gentle tones, with products arranged by the child's stage so expectant and new mothers find what they need quickly. Product pages state suitable ages, sizes by weight and expiry dates clearly, giving customers confidence to order online or visit the store.",
				"The mother-and-baby pack combines catalog, PIM, POS, omnichannel sales, CRM, marketing automation and COD delivery. Products declare size and age range consistently for till and website; customer profiles store each child's birth date so the system can suggest the next nappy size, weaning food or seasonal clothing at the right moment. Formula and food track expiry by batch like essential goods.",
				"Membership programmes and bundles — hospital bags, monthly age-based sets — let the store accompany customers from pregnancy through toddlerhood. New branches and online sales share the same stock and customer profiles, so mothers receive the same care whichever channel they buy through.",
			],
		},
	},
	{
		slug: "nha-sach-van-phong-pham",
		categorySlug: "sach-van-phong-pham",
		name: {
			vi: "Nhà sách & văn phòng phẩm",
			en: "Bookshop & stationery store",
		},
		summary: {
			vi: "Mẫu giải pháp cho nhà sách quản lý đầu sách theo ISBN, combo văn phòng phẩm và bán sỉ cho trường học, văn phòng.",
			en: "A blueprint for bookshops managing titles by ISBN, stationery bundles and wholesale sales to schools and offices.",
		},
		pack: { vi: "Pack sách & văn phòng phẩm", en: "Books & stationery pack" },
		modules: [
			"catalog",
			"product-pim",
			"pos-sales",
			"purchasing",
			"omnichannel",
			"b2b-sales",
			"accounting",
		],
		highlights: {
			vi: [
				"Tra cứu và nhập sách theo ISBN, tác giả, nhà xuất bản",
				"Combo học sinh, văn phòng trừ tồn từng món thành phần",
				"Đơn sỉ cho trường học, doanh nghiệp với công nợ rõ ràng",
				"Mùa tựu trường: tồn kho, giá và quà tặng theo đợt",
			],
			en: [
				"Book lookup and receiving by ISBN, author and publisher",
				"Student and office bundles deducting each component",
				"Wholesale orders for schools and businesses with clear credit",
				"Back-to-school stock, pricing and gifts by campaign",
			],
		},
		body: {
			vi: [
				"Frontend của mẫu giải pháp này là website nhà sách thiết kế riêng, nơi độc giả tìm sách theo tên, tác giả hoặc ISBN, xem sách mới và đặt mua trực tuyến. Tìm kiếm không dấu tiếng Việt giúp khách gõ không dấu vẫn ra đúng đầu sách, tồn kho hiển thị theo chi nhánh để khách biết nơi nào còn sách.",
				"Pack sách và văn phòng phẩm gồm danh mục, PIM, POS, mua hàng, bán đa kênh, bán hàng B2B và kế toán. Sách nhập kho theo ISBN nên không trùng đầu mục; combo văn phòng phẩm đóng từ hàng lẻ và khi bán sẽ trừ tồn từng món thành phần, số liệu kho luôn đúng. Đơn sỉ cho trường học và văn phòng có bảng giá riêng, giao hàng và công nợ theo kỳ hạn thỏa thuận.",
				"Vào mùa tựu trường, cửa hàng chuẩn bị tồn kho và chương trình quà tặng theo đợt trên cùng hệ thống, báo cáo cho biết nhóm hàng nào bán chạy để nhập bổ sung kịp thời. Thêm chi nhánh dùng chung danh mục đầu sách và khách hàng, độc giả thân thiết được chăm sóc đồng nhất mọi nơi.",
			],
			en: [
				"The frontend of this blueprint is a bespoke bookshop website where readers search by title, author or ISBN, browse new releases and order online. Accent-insensitive Vietnamese search means queries typed without diacritics still find the right title, and stock shows by branch so customers know where a book is available.",
				"The books and stationery pack combines catalog, PIM, POS, purchasing, omnichannel sales, B2B sales and accounting. Books are received by ISBN so titles never duplicate; stationery bundles are built from individual items and deduct each component's stock when sold, keeping inventory accurate. Wholesale orders for schools and offices use their own price lists, delivery and agreed credit terms.",
				"For the back-to-school season, the store prepares stock and gift campaigns on the same system, with reports showing which categories sell fast so replenishment arrives in time. New branches share the title catalogue and customer base, and loyal readers receive consistent care everywhere.",
			],
		},
	},

];

export interface ArticleCategory {
	slug: string;
	name: Localized;
	description: Localized;
	image?: string;
	imageAlt?: Localized;
}

const BASE_ARTICLE_CATEGORIES: ArticleCategory[] = [
	{
		slug: "nen-tang",
		name: { vi: "Nền tảng", en: "Platform" },
		description: {
			vi: "Cách MER Platform 2.0 lắp ráp CORE, pack ngành và module để dựng mọi loại website mà không xây lại từ đầu.",
			en: "How MER Platform 2.0 assembles the CORE, industry packs and modules to build any website without starting over.",
		},
	},
	{
		slug: "ky-thuat-backend",
		name: { vi: "Kỹ thuật backend", en: "Backend engineering" },
		description: {
			vi: "Backend chắc, API rõ ràng, bảo mật và hiệu năng: những quyết định kỹ thuật phía sau mỗi website MER.",
			en: "A solid backend, a clear API, security and performance: the engineering decisions behind every MER website.",
		},
	},
	{
		slug: "thiet-ke-figma",
		name: { vi: "Thiết kế & Figma", en: "Design & Figma" },
		description: {
			vi: "Từ bản thiết kế Figma đến frontend thật: quy trình Design, Frontend, Backend và QA đưa website ra mắt đúng hẹn.",
			en: "From Figma design to a real frontend: the Design, Frontend, Backend and QA process that ships websites on time.",
		},
	},
	{
		slug: "van-hanh",
		name: { vi: "Vận hành", en: "Operations" },
		description: {
			vi: "Vận hành website hằng ngày: thanh toán, đối soát, song ngữ, tìm kiếm và những việc giữ cho hệ thống chạy êm.",
			en: "Running a website day to day: payments, reconciliation, bilingual content, search and keeping systems smooth.",
		},
	},
	{
		slug: "cap-nhat-mer",
		name: { vi: "Cập nhật MER", en: "MER updates" },
		description: {
			vi: "Tin cập nhật về MER Platform: module mới, đợt nâng cấp và cam kết bảo trì dài hạn sau ngày ra mắt.",
			en: "News about MER Platform: new modules, upgrade waves and our long-term maintenance commitment after launch.",
		},
	},
	{
		slug: "nganh-nghe",
		name: { vi: "Ngành nghề", en: "Industries" },
		description: {
			vi: "Cách MER Platform phục vụ từng ngành nghề cụ thể: nhà thuốc, vật liệu xây dựng, gara, mẹ và bé, salon, điện máy — mỗi ngành một quy trình riêng trên cùng một nền tảng.",
			en: "How MER Platform serves specific industries: pharmacies, building materials, garages, mother and baby, salons and electronics — each with its own workflow on one platform.",
		},
	}

];

export type ArticleBlock =
	| { type: "paragraph" | "heading" | "quote"; text: Localized }
	| { type: "list"; items: { vi: string[]; en: string[] } };

export interface SiteArticle {
	slug: string;
	categorySlug: string;
	title: Localized;
	excerpt: Localized;
	date: string;
	updatedDate?: string;
	readingMinutes: number;
	blocks: ArticleBlock[];
	image?: string;
	imageAlt?: Localized;
	faq?: { question: Localized; answer: Localized }[];
	moduleSlugs?: string[];
	industrySlugs?: string[];
	tagSlugs?: string[];
}

const BASE_ARTICLES: SiteArticle[] = [
	{
		slug: "backend-chac-website-nhanh-nghia-la-gi",
		categorySlug: "ky-thuat-backend",
		title: {
			vi: "Backend chắc, website nhanh nghĩa là gì?",
			en: "What does “solid backend, fast website” actually mean?",
		},
		excerpt: {
			vi: "Tốc độ website không chỉ là chuyện giao diện nhẹ. Đằng sau mỗi trang tải nhanh là một backend kỷ luật: dữ liệu đúng, API rõ và kiểm thử đầy đủ.",
			en: "Website speed is not just a light interface. Behind every fast page sits a disciplined backend: correct data, a clear API and thorough testing.",
		},
		date: "2026-12-02",
		readingMinutes: 5,
		blocks: [
			{
				type: "paragraph",
				text: {
					vi: "Khi một website chậm, phản xạ đầu tiên thường là nén ảnh, đổi theme hay thêm plugin tăng tốc. Nhưng phần lớn độ chậm thật sự nằm ở phía sau: truy vấn dữ liệu vòng vo, logic nghiệp vụ chồng chéo và những lần gọi API thừa mà người dùng không nhìn thấy. MER chọn đi từ gốc: backend chắc trước, website nhanh theo sau.",
					en: "When a website is slow, the first reflex is usually to compress images, change the theme or add a speed plugin. But most real slowness lives behind the scenes: convoluted data queries, tangled business logic and redundant API calls the user never sees. MER starts at the root: a solid backend first, a fast website as the result.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Frontend và backend riêng rõ ràng qua REST API",
					en: "Frontend and backend, cleanly separated by a REST API",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Ở MER, frontend chỉ làm một việc là hiển thị và tương tác; mọi nghiệp vụ, dữ liệu và kiểm tra quyền nằm ở backend, hai bên nói chuyện qua REST API có hợp đồng rõ ràng. Nhờ tách bạch như vậy, trang khách hàng xem được giữ nhẹ tối đa, còn backend tập trung xử lý đúng và nhanh những gì thật sự cần thiết.",
					en: "At MER, the frontend does one job — display and interaction — while all business logic, data and permission checks live in the backend, and the two sides talk through a REST API with a clear contract. With that separation, customer-facing pages stay as light as possible, and the backend focuses on handling exactly what is needed, correctly and quickly.",
				},
			},
			{
				type: "list",
				items: {
					vi: [
						"Mỗi module có API riêng, đầu vào và đầu ra được rào kiểm tra chặt chẽ",
						"Lỗi được báo đầy đủ một lần thay vì sửa từng lỗi một",
						"Phân quyền và xác thực nằm ở backend, không tin dữ liệu từ trình duyệt",
						"Kiểm thử tự động bao phủ cả trường hợp tấn công và dữ liệu bất thường",
					],
					en: [
						"Every module has its own API with strictly guarded inputs and outputs",
						"Errors are reported all at once instead of one fix at a time",
						"Permissions and authentication live in the backend, never trusting the browser",
						"Automated tests cover attack cases and abnormal data, not just happy paths",
					],
				},
			},
			{
				type: "heading",
				text: {
					vi: "Nhanh là hệ quả của đúng",
					en: "Fast is a consequence of correct",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: `Một backend kỷ luật tự nhiên sinh ra tốc độ: dữ liệu được tổ chức gọn nên truy vấn ít và trúng, module tái sử dụng service chung nên không có đoạn mã vòng vo, và mỗi route API đều được kiểm thử hiệu năng trong bộ test hợp đồng. MER hiện có ${MODULE_COUNT} module và ${formatRouteCount("vi")} route API cùng tuân một chuẩn như vậy.`,
					en: `A disciplined backend naturally produces speed: tidy data means fewer, more precise queries; modules reuse shared services so there is no convoluted code; and every API route is exercised by contract tests. MER currently runs ${MODULE_COUNT} modules and ${formatRouteCount("en")} API routes held to that same standard.`,
				},
			},
			{
				type: "quote",
				text: {
					vi: "Backend chắc thì website nhanh — không phải nhờ mẹo tăng tốc, mà vì không có gì thừa để làm nó chậm.",
					en: "A solid backend makes a fast website — not through speed tricks, but because there is nothing redundant left to slow it down.",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Với khách hàng, điều này có nghĩa là website ra mắt đã nhanh và vẫn nhanh khi dữ liệu lớn lên: thêm sản phẩm, thêm đơn hàng, thêm chi nhánh không làm hệ thống ì đi. Và khi cần mở rộng, đội kỹ thuật biết chính xác phải chạm vào đâu, thay vì dò dẫm trong một mớ mã chắp vá.",
					en: "For clients, this means the website launches fast and stays fast as data grows: more products, more orders and more branches do not bog the system down. And when it is time to extend, engineers know exactly where to touch, instead of feeling their way through patchwork code.",
				},
			},
		],
	},
	{
		slug: "vi-sao-mer-khong-dung-wordpress",
		categorySlug: "nen-tang",
		title: {
			vi: "Vì sao MER không dùng WordPress, code tay 100%?",
			en: "Why MER does not use WordPress, and hand-codes everything",
		},
		excerpt: {
			vi: "WordPress tiện cho blog, nhưng khi website cần nghiệp vụ thật — bán hàng, kho, thanh toán, phân quyền — MER chọn code tay trên nền tảng riêng.",
			en: "WordPress is handy for blogs, but when a website needs real operations — sales, stock, payments, permissions — MER hand-codes on its own platform.",
		},
		date: "2026-12-03",
		readingMinutes: 5,
		blocks: [
			{
				type: "paragraph",
				text: {
					vi: "WordPress là một công cụ tốt cho việc nó sinh ra: xuất bản nội dung đơn giản. Vấn đề bắt đầu khi website phải gánh nghiệp vụ thật như bán hàng nhiều chi nhánh, tồn kho, thanh toán và đối soát. Lúc đó, mỗi tính năng là một plugin của một tác giả khác nhau, và website trở thành một chồng phụ thuộc không ai kiểm soát trọn vẹn.",
					en: "WordPress is a good tool for what it was born to do: simple content publishing. Trouble starts when a website must carry real operations such as multi-branch sales, inventory, payments and reconciliation. Then every feature is a plugin by a different author, and the site becomes a stack of dependencies nobody fully controls.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Cái giá của sự tiện lợi ban đầu",
					en: "The price of initial convenience",
				},
			},
			{
				type: "list",
				items: {
					vi: [
						"Plugin xung đột nhau sau mỗi lần cập nhật, website lỗi vào lúc đông khách nhất",
						"Lỗ hổng bảo mật đến từ plugin ít được bảo trì mà chủ website không hay biết",
						"Tốc độ giảm dần vì mỗi plugin nạp thêm mã cho mọi trang, dù có dùng hay không",
						"Nghiệp vụ đặc thù phải uốn theo plugin có sẵn, thay vì đúng quy trình của doanh nghiệp",
					],
					en: [
						"Plugins conflict after updates, breaking the site at the busiest moment",
						"Security holes arrive through rarely maintained plugins the owner never hears about",
						"Speed decays as every plugin loads code on every page, used or not",
						"Unique workflows must bend to fit available plugins instead of the business process",
					],
				},
			},
			{
				type: "heading",
				text: {
					vi: "Code tay 100% trên nền tảng MER",
					en: "Hand-coded, end to end, on the MER platform",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "MER viết mã nguồn của chính mình cho cả frontend lẫn backend: frontend dựng riêng theo Figma của từng khách, backend là hệ module có kiểm thử và hợp đồng API rõ ràng. Không theme bán sẵn, không plugin lạ, không đoạn mã nào trong hệ thống mà đội MER không hiểu và không chịu trách nhiệm.",
					en: "MER writes its own source code for both frontend and backend: the frontend is built from each client's Figma design, and the backend is a tested module system with clear API contracts. No ready-made themes, no third-party plugins, and no code in the system that the MER team does not understand and stand behind.",
				},
			},
			{
				type: "quote",
				text: {
					vi: "No WordPress, code tay 100% — để mỗi dòng mã trong website của bạn đều có người chịu trách nhiệm.",
					en: "No WordPress, hand-coded 100% — so every line of code in your website has someone accountable for it.",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: `Code tay không có nghĩa là làm lại từ đầu cho mỗi khách. Nền tảng MER đã có sẵn lõi CORE, các pack ngành và ${MODULE_COUNT} module được kiểm chứng; phần viết riêng chỉ là frontend theo Figma và lớp tùy biến nghiệp vụ của từng doanh nghiệp. Nhờ vậy dự án vẫn nhanh, mà chất lượng và bảo mật nằm trong tay một đội duy nhất.`,
					en: `Hand-coding does not mean starting from scratch for each client. The MER platform already provides the CORE, industry packs and ${MODULE_COUNT} proven modules; what is written bespoke is the Figma frontend and each business's custom workflow layer. Projects stay fast, while quality and security remain in one team's hands.`,
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Kết quả là một website nhẹ, nhanh, an toàn và lớn lên cùng doanh nghiệp mà không phải đập đi xây lại khi vượt quá giới hạn của plugin. Đó là lý do MER giữ nguyên tắc này từ ngày đầu và sẽ tiếp tục giữ.",
					en: "The result is a website that is light, fast, secure and able to grow with the business, without being torn down when it outgrows plugin limits. That is why MER has held this principle from day one, and will keep holding it.",
				},
			},
		],
	},
	{
		slug: "core-pack-nganh-dung-website-khong-xay-lai-admin",
		categorySlug: "nen-tang",
		title: {
			vi: "CORE + pack ngành: dựng website mới không xây lại admin",
			en: "CORE + industry packs: new websites without rebuilding the admin",
		},
		excerpt: {
			vi: "Công thức của MER Platform 2.0: lõi CORE bắt buộc, pack ngành mang sẵn nghiệp vụ, module chọn thêm và frontend riêng theo Figma.",
			en: "The MER Platform 2.0 formula: a mandatory CORE, industry packs with ready workflows, optional modules and a bespoke Figma frontend.",
		},
		date: "2026-12-04",
		readingMinutes: 6,
		blocks: [
			{
				type: "paragraph",
				text: {
					vi: "Dựng website cho khách theo cách truyền thống thường lặp lại cùng một vòng: viết lại đăng nhập, phân quyền, quản trị nội dung, tải ảnh, rồi mới đến nghiệp vụ thật. MER Platform 2.0 cắt bỏ vòng lặp đó bằng một công thức rõ ràng, áp dụng cho mọi loại website từ tin tức, thương mại điện tử đến bất động sản và đăng tin.",
					en: "Building client websites the traditional way repeats the same loop: rewriting login, permissions, content management and uploads before reaching the real business logic. MER Platform 2.0 removes that loop with a clear formula, applied to every kind of website from news and e-commerce to real estate and classifieds.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Bốn lớp của một website MER",
					en: "The four layers of a MER website",
				},
			},
			{
				type: "list",
				items: {
					vi: [
						"CORE bắt buộc: tài khoản, phân quyền, bảo mật, API và vận hành nền tảng",
						"Pack ngành: nghiệp vụ sẵn có của bán lẻ, F&B, bất động sản, nội dung…",
						"Module chọn thêm: thanh toán, CRM, marketing, báo cáo theo nhu cầu từng khách",
						"Lớp tùy biến cao nhất: quy trình riêng của doanh nghiệp và frontend theo Figma",
					],
					en: [
						"Mandatory CORE: accounts, permissions, security, API and platform operations",
						"Industry pack: ready workflows for retail, F&B, real estate, content and more",
						"Optional modules: payments, CRM, marketing and reporting as each client needs",
						"Top custom layer: the business's own processes and its Figma frontend",
					],
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Điểm quan trọng là admin không bao giờ bị xây lại. Mọi website MER dùng chung một admin chuyên nghiệp, nơi module nào được bật thì menu và màn hình của module đó xuất hiện, đầy đủ dashboard, danh sách và chi tiết. Khách hàng học một lần, đội MER bảo trì một nơi, và tính năng mới của nền tảng đến với mọi website qua các đợt nâng cấp.",
					en: "The key point is that the admin is never rebuilt. Every MER website shares one professional admin where enabling a module makes its menus and screens appear, complete with dashboards, lists and detail pages. Clients learn once, the MER team maintains in one place, and new platform features reach every website through upgrade waves.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Frontend riêng, không đánh đổi",
					en: "A bespoke frontend, with no trade-off",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Dùng chung backend không có nghĩa là website nào cũng giống nhau. Mặt tiền của mỗi khách được thiết kế và dựng riêng theo Figma, nối vào nền tảng qua REST API. Thương hiệu giữ trọn dấu ấn riêng, trong khi phần khó và tốn kém nhất — nghiệp vụ, dữ liệu, bảo mật — đã được nền tảng giải quyết sẵn.",
					en: "Sharing a backend does not mean every website looks alike. Each client's storefront is designed and built from its own Figma files, connected to the platform through a REST API. The brand keeps its full identity, while the hardest, most expensive part — workflows, data and security — is already solved by the platform.",
				},
			},
			{
				type: "quote",
				text: {
					vi: "Không xây lại admin, không fork lõi: mỗi dự án mới bắt đầu từ vai của những dự án trước.",
					en: "No rebuilding the admin, no forking the core: every new project starts on the shoulders of the ones before it.",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Nhờ công thức này, thời gian dự án tập trung vào những gì tạo khác biệt cho khách: thiết kế, nội dung và quy trình riêng. Và khi doanh nghiệp lớn lên, website lớn theo bằng cách bật thêm module, thay vì phải chuyển nhà sang một hệ thống khác.",
					en: "Thanks to this formula, project time focuses on what differentiates the client: design, content and unique processes. And as the business grows, the website grows with it by enabling more modules, instead of moving house to another system.",
				},
			},
		],
	},
	{
		slug: "tu-figma-den-ngay-ra-mat",
		categorySlug: "thiet-ke-figma",
		title: {
			vi: "Từ Figma đến ngày ra mắt: quy trình Design – Frontend – Backend – QA",
			en: "From Figma to launch day: the Design – Frontend – Backend – QA process",
		},
		excerpt: {
			vi: "Một website MER đi qua bốn chặng rõ ràng, mỗi chặng có đầu ra kiểm chứng được, để ngày ra mắt không còn là ngày hồi hộp.",
			en: "A MER website passes through four clear stages, each with a verifiable output, so launch day stops being a day of nerves.",
		},
		date: "2026-12-05",
		readingMinutes: 5,
		blocks: [
			{
				type: "paragraph",
				text: {
					vi: "Nhiều dự án website trễ hẹn không phải vì đội ngũ chậm, mà vì quy trình mờ: thiết kế chưa chốt đã code, code xong mới phát hiện nghiệp vụ thiếu, kiểm thử dồn vào cuối. MER tổ chức dự án thành bốn chặng nối tiếp nhau, mỗi chặng kết thúc bằng một đầu ra mà khách hàng nhìn thấy và xác nhận được.",
					en: "Many website projects run late not because the team is slow, but because the process is blurry: coding starts before design is settled, missing workflows surface after coding, and testing is squeezed at the end. MER organises projects into four connected stages, each ending with an output the client can see and approve.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Bốn chặng, bốn đầu ra rõ ràng",
					en: "Four stages, four clear outputs",
				},
			},
			{
				type: "list",
				items: {
					vi: [
						"Design: bản Figma đầy đủ trang, trạng thái và bản mobile để khách duyệt",
						"Frontend: giao diện thật dựng đúng Figma, chạy được trên dữ liệu mẫu của API",
						"Backend: pack ngành, module và tùy biến nghiệp vụ lắp vào nền tảng MER",
						"QA: kiểm thử chức năng, tốc độ, bảo mật và nghiệm thu cùng khách trước ra mắt",
					],
					en: [
						"Design: complete Figma files with pages, states and mobile layouts for approval",
						"Frontend: the real interface built true to Figma, running on API sample data",
						"Backend: industry pack, modules and custom workflows assembled on MER",
						"QA: functional, speed and security testing, with client acceptance before launch",
					],
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Vì frontend và backend tách rõ qua REST API, hai chặng này có thể chạy song song: đội frontend dựng giao diện theo Figma trong khi đội backend lắp module và tùy biến nghiệp vụ. Khi hai bên gặp nhau, hợp đồng API đã định sẵn nên việc nối ghép là kiểm chứng, không phải sửa chữa.",
					en: "Because frontend and backend are cleanly separated by a REST API, those two stages can run in parallel: the frontend team builds the interface from Figma while the backend team assembles modules and custom workflows. When the two sides meet, the API contract is already defined, so integration is verification, not repair.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "QA không phải chặng cuối cho có",
					en: "QA is not a token final stage",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Kiểm thử ở MER bắt đầu từ backend: mỗi module có bộ test hợp đồng bao phủ trường hợp đúng, trường hợp sai và cả tấn công. Chặng QA cuối dự án tập trung vào trải nghiệm thật: luồng mua hàng, đăng bài, đặt bàn chạy trọn vẹn trên dữ liệu thật, trên điện thoại thật, trước khi tên miền chính thức trỏ về.",
					en: "Testing at MER starts in the backend: every module has contract tests covering correct cases, error cases and attacks. The final QA stage focuses on the real experience: buying, publishing and booking flows running end to end on real data, on real phones, before the official domain points over.",
				},
			},
			{
				type: "quote",
				text: {
					vi: "From Figma to Launch — mỗi chặng một đầu ra, ngày ra mắt chỉ là bước cuối của một quy trình đã rõ.",
					en: "From Figma to Launch — one output per stage, so launch day is simply the last step of a clear process.",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Khách hàng theo dõi tiến độ qua từng đầu ra cụ thể thay vì những báo cáo phần trăm mơ hồ. Và vì đội MER gặp trực tiếp tại Sài Gòn, những điểm cần bàn — một luồng nghiệp vụ, một màn hình khó — được giải quyết mặt đối mặt, nhanh hơn nhiều vòng email.",
					en: "Clients follow progress through concrete outputs instead of vague percentage reports. And because the MER team meets in person in Saigon, points that need discussion — a workflow, a tricky screen — are resolved face to face, faster than many rounds of email.",
				},
			},
		],
	},
	{
		slug: "them-go-module-khong-fork-loi",
		categorySlug: "ky-thuat-backend",
		title: {
			vi: "Thêm và gỡ module mà không fork lõi",
			en: "Adding and removing modules without forking the core",
		},
		excerpt: {
			vi: "Nhu cầu thay đổi là chuyện bình thường. Kiến trúc module của MER cho phép bật, tắt, nâng cấp từng phần mà lõi nền tảng vẫn nguyên vẹn.",
			en: "Changing needs are normal. MER's module architecture lets you enable, disable and upgrade parts while the platform core stays intact.",
		},
		date: "2026-12-06",
		readingMinutes: 5,
		blocks: [
			{
				type: "paragraph",
				text: {
					vi: "Hôm nay doanh nghiệp chỉ cần bán hàng, sáu tháng sau cần thêm chăm sóc khách thân thiết, một năm sau muốn bán qua livestream. Nếu mỗi nhu cầu mới đều phải sửa vào lõi hệ thống, website sẽ dần thành một bản fork riêng không ai dám nâng cấp. MER thiết kế kiến trúc module để chuyện đó không xảy ra.",
					en: "Today the business only needs to sell; six months later it needs loyalty care; a year later, livestream selling. If every new need means editing the system core, the website gradually becomes a private fork nobody dares to upgrade. MER designed its module architecture so that never happens.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Module có vòng đời rõ ràng",
					en: "Modules have a clear lifecycle",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Mỗi module trong MER khai báo rõ nó cần gì, cung cấp gì và phụ thuộc vào module nào. Hệ thống kiểm tra các phụ thuộc này trước khi bật một module, và chặn việc tắt một module mà module khác đang dựa vào. Cài đặt, nâng cấp hay gỡ bỏ đều được ghi vết, và nếu một bước nâng cấp gặp lỗi, phiên bản cũ vẫn nguyên vẹn thay vì dở dang.",
					en: "Every MER module declares what it needs, what it provides and what it depends on. The system checks those dependencies before enabling a module, and blocks disabling one that others rely on. Installs, upgrades and removals are all recorded, and if an upgrade step fails, the previous version stays intact instead of half-applied.",
				},
			},
			{
				type: "list",
				items: {
					vi: [
						"Bật hoặc tắt module theo từng website, không cần triển khai lại toàn hệ thống",
						"Module lõi CORE được khóa, không thể tắt nhầm làm sập nền tảng",
						"Cấu hình hợp nhất theo lớp: mặc định, gói dịch vụ, rồi riêng từng khách",
						"Tính năng mới có thể mở dần theo tỉ lệ người dùng để kiểm chứng an toàn",
					],
					en: [
						"Enable or disable modules per website, without redeploying the whole system",
						"CORE modules are locked, so the foundation cannot be switched off by mistake",
						"Configuration merges in layers: defaults, service package, then each client",
						"New features can roll out gradually to a share of users for safe verification",
					],
				},
			},
			{
				type: "heading",
				text: {
					vi: "Tùy biến nằm ở lớp trên cùng",
					en: "Customisation lives in the top layer",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Nghiệp vụ riêng của từng khách được đặt ở lớp tùy biến hoặc extension qua SDK, với các điểm mở rộng chuẩn cho menu, màn hình và hành động trong admin. Nhờ vậy, khi MER phát hành đợt nâng cấp lõi, phần riêng của khách không bị ghi đè, và khách nhận được cải tiến chung của nền tảng mà không phải trả chi phí hợp nhất mã nguồn.",
					en: "Each client's unique workflows sit in the custom layer or in SDK extensions, with standard extension points for admin menus, screens and actions. So when MER ships a core upgrade wave, the client's own layer is never overwritten, and they receive the platform's shared improvements without paying for a code merge.",
				},
			},
			{
				type: "quote",
				text: {
					vi: "Không fork lõi nghĩa là website của bạn luôn đi cùng nền tảng, thay vì bị bỏ lại phía sau.",
					en: "No core fork means your website always moves with the platform, instead of being left behind.",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Đây là khác biệt giữa một website làm một lần rồi cũ dần, và một nền tảng sống: nhu cầu mới được đáp ứng bằng module mới, phần không còn dùng được gỡ xuống gọn gàng, và hệ thống sau nhiều năm vẫn sạch như ngày đầu.",
					en: "This is the difference between a website built once and slowly ageing, and a living platform: new needs are met with new modules, unused parts are removed cleanly, and after many years the system is still as tidy as day one.",
				},
			},
		],
	},
	{
		slug: "song-ngu-viet-anh-va-tim-kiem-khong-dau",
		categorySlug: "van-hanh",
		title: {
			vi: "Song ngữ Việt – Anh và tìm kiếm không dấu",
			en: "Vietnamese–English bilingual sites and accent-insensitive search",
		},
		excerpt: {
			vi: "MER chỉ dùng hai ngôn ngữ, tiếng Việt và English, và tìm kiếm hiểu cả khi người dùng gõ không dấu, thừa khoảng trắng hay sai hoa thường.",
			en: "MER uses exactly two languages, Vietnamese and English, and search understands queries typed without accents, with extra spaces or wrong casing.",
		},
		date: "2026-12-07",
		readingMinutes: 4,
		blocks: [
			{
				type: "paragraph",
				text: {
					vi: "Người Việt tìm kiếm trên điện thoại thường gõ không dấu cho nhanh: “dien thoai”, “my pham”, “bat dong san”. Nếu website chỉ khớp khi gõ đúng dấu, phần lớn khách hàng sẽ thấy trang trống và rời đi. MER coi đây là yêu cầu nền tảng, không phải tính năng phụ.",
					en: "Vietnamese shoppers on phones often type without accents for speed: “dien thoai”, “my pham”, “bat dong san”. If a website only matches correctly accented queries, most customers see an empty page and leave. MER treats this as a platform requirement, not an extra feature.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Chuẩn hoá trước khi so khớp",
					en: "Normalise before matching",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Mọi tìm kiếm và bộ lọc trong MER đều chuẩn hoá cả từ khoá lẫn dữ liệu trước khi so khớp: cắt khoảng trắng thừa, gộp khoảng trắng giữa các từ, hạ chữ thường và bỏ dấu tiếng Việt. Nhờ vậy “dien thoai”, “Điện thoại” hay “  DIEN   THOAI ” đều cho cùng một kết quả đúng, ở mọi module từ sản phẩm, bài viết đến khách hàng và đơn hàng.",
					en: "Every search and filter in MER normalises both the query and the data before matching: trimming extra spaces, collapsing gaps between words, lower-casing and stripping Vietnamese diacritics. So “dien thoai”, “Điện thoại” and “  DIEN   THOAI ” all return the same correct results, across every module from products and articles to customers and orders.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Hai ngôn ngữ, làm cho trọn",
					en: "Two languages, done properly",
				},
			},
			{
				type: "list",
				items: {
					vi: [
						"Chỉ tiếng Việt và English, không ngôn ngữ thừa làm loãng chất lượng dịch",
						"Chuyển ngôn ngữ ngay trong phiên, không cần tải lại trang",
						"Chữ hệ thống song ngữ đầy đủ, dữ liệu người dùng nhập giữ nguyên như đã nhập",
						"Mã nguồn dùng tiếng Anh chuẩn, chữ hiển thị trỏ về hai file ngôn ngữ en và vi",
					],
					en: [
						"Only Vietnamese and English, no extra locales diluting translation quality",
						"Switch language mid-session without reloading the page",
						"System text fully bilingual, while user-entered data stays exactly as typed",
						"Source code in standard English, display text pointing to the en and vi language files",
					],
				},
			},
			{
				type: "quote",
				text: {
					vi: "Khách gõ thế nào cũng ra đúng thứ họ cần — đó là tôn trọng thói quen thật của người dùng Việt.",
					en: "However customers type, they find what they need — that is respecting how Vietnamese users actually behave.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Một hệ thống cho cả hai thị trường",
					en: "One system for both markets",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Với doanh nghiệp hướng tới khách quốc tế, song ngữ Việt – Anh trên cùng một hệ thống giúp một đội vận hành phục vụ cả hai thị trường, một kho dữ liệu và một quy trình duy nhất. Nội dung dịch được quản lý tập trung, không còn cảnh hai website hai nơi dữ liệu lệch nhau.",
					en: "For businesses serving international customers, Vietnamese–English bilingual operation on one system lets a single team serve both markets with one data store and one workflow. Translations are managed centrally, ending the drift between two websites with diverging data.",
				},
			},
		],
	},
	{
		slug: "thanh-toan-vi-dien-tu-qr-ngan-hang-doi-soat",
		categorySlug: "van-hanh",
		title: {
			vi: "Thanh toán ví điện tử, QR ngân hàng và đối soát",
			en: "E-wallet and bank-QR payments, with reconciliation",
		},
		excerpt: {
			vi: "Thu tiền trực tuyến chỉ đáng tin khi đối soát chặt: MER chỉ chốt đã thanh toán khi giao dịch được xác thực và khớp số tiền.",
			en: "Online payment is only trustworthy with strict reconciliation: MER marks an order paid only when the transaction is verified and the amount matches.",
		},
		date: "2026-12-08",
		readingMinutes: 5,
		blocks: [
			{
				type: "paragraph",
				text: {
					vi: "Khách hàng Việt thanh toán bằng nhiều cách: ví điện tử, quét QR ngân hàng, thẻ, hoặc tiền mặt khi nhận hàng. Với doanh nghiệp, thách thức không nằm ở nút thanh toán, mà ở việc biết chắc khoản tiền nào đã về, cho đơn nào, và xử lý thế nào khi có hoàn tiền hay sai lệch.",
					en: "Vietnamese customers pay in many ways: e-wallets, bank QR scans, cards, or cash on delivery. For the business, the challenge is not the payment button — it is knowing for certain which money arrived, for which order, and what to do about refunds or discrepancies.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Chỉ chốt khi đã xác thực",
					en: "Only settled when verified",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Nguyên tắc của MER rất rõ: trang cảm ơn sau thanh toán không tự chốt đơn. Chỉ thông báo giao dịch từ cổng thanh toán — đã kiểm tra chữ ký và khớp đúng cửa hàng, nhà cung cấp, số tiền và mã tham chiếu — mới được ghi nhận là đã thanh toán. Cách làm này chặn được các trường hợp giả mạo kết quả thanh toán và sai lệch số tiền.",
					en: "MER's principle is clear: the thank-you page after checkout never settles an order by itself. Only a transaction notification from the payment gateway — signature-checked and matching the store, provider, amount and reference — is recorded as paid. This blocks forged payment results and amount mismatches.",
				},
			},
			{
				type: "list",
				items: {
					vi: [
						"Ví điện tử và cổng thanh toán phổ biến tại Việt Nam trong một module chung",
						"QR ngân hàng theo chuẩn VietQR, khách quét bằng ứng dụng ngân hàng quen thuộc",
						"Hoàn tiền, truy vấn trạng thái và đối soát cuối ngày ngay trong admin",
						"Thông tin kết nối thanh toán được mã hoá, không lưu dạng chữ thường",
					],
					en: [
						"Popular Vietnamese e-wallets and payment gateways in one shared module",
						"Bank QR following the VietQR standard, scanned with familiar banking apps",
						"Refunds, status queries and end-of-day reconciliation inside the admin",
						"Payment credentials stored encrypted, never as plain text",
					],
				},
			},
			{
				type: "heading",
				text: {
					vi: "Đối soát là việc của hệ thống, không phải của bảng tính",
					en: "Reconciliation is the system's job, not a spreadsheet's",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Khi mọi giao dịch đều đi qua một module thanh toán chung, đối soát trở thành báo cáo tự động thay vì công việc thủ công cuối tháng. Kế toán thấy rõ tiền về theo ngày, theo kênh, theo đơn; khoản nào lệch được đánh dấu để xử lý, thay vì âm thầm tích tụ thành thất thoát.",
					en: "When every transaction flows through one shared payment module, reconciliation becomes an automatic report instead of manual month-end work. Accountants see money arriving by day, channel and order; anything that does not match is flagged for handling instead of quietly accumulating into losses.",
				},
			},
			{
				type: "quote",
				text: {
					vi: "Nút thanh toán ai cũng gắn được; đối soát chặt mới là thứ giữ tiền cho doanh nghiệp.",
					en: "Anyone can attach a payment button; strict reconciliation is what protects the business's money.",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Và vì thanh toán là module của nền tảng, mọi loại website MER — cửa hàng, chợ đăng tin, nhà hàng — đều dùng chung một chuẩn thu tiền và đối soát, thay vì mỗi dự án tự chế một cách riêng.",
					en: "And because payments are a platform module, every kind of MER website — store, classifieds marketplace, restaurant — shares one standard for collecting and reconciling money, instead of each project inventing its own.",
				},
			},
		],
	},
	{
		slug: "bao-tri-dai-han-va-cap-nhat-mer-platform",
		categorySlug: "cap-nhat-mer",
		title: {
			vi: "Bảo trì dài hạn sau ra mắt và cập nhật MER Platform",
			en: "Long-term maintenance after launch, and MER Platform updates",
		},
		excerpt: {
			vi: `Ra mắt chỉ là điểm bắt đầu. MER Platform hiện có ${MODULE_COUNT} module và ${formatRouteCount("vi")} route API, và mỗi website khách hàng được bảo trì, nâng cấp theo đợt.`,
			en: `Launch is only the starting point. MER Platform now has ${MODULE_COUNT} modules and ${formatRouteCount("en")} API routes, and every client website is maintained and upgraded in waves.`,
		},
		date: "2026-12-10",
		readingMinutes: 5,
		blocks: [
			{
				type: "paragraph",
				text: {
					vi: "Nhiều website đẹp ngày ra mắt rồi cũ dần: không ai cập nhật bảo mật, tính năng mới không thêm được, và sau vài năm doanh nghiệp phải làm lại từ đầu. MER coi bảo trì dài hạn là một phần của sản phẩm, không phải dịch vụ bán kèm cho có.",
					en: "Many websites look great at launch and then slowly age: nobody applies security updates, new features cannot be added, and after a few years the business must start over. MER treats long-term maintenance as part of the product, not an optional add-on.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Nền tảng lớn lên, website khách lớn theo",
					en: "As the platform grows, client websites grow with it",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: `MER Platform hiện gồm ${MODULE_COUNT} module và ${formatRouteCount("vi")} route API, bao phủ bán lẻ, thương mại điện tử, nội dung, bất động sản, đăng tin, F&B, thanh toán và vận hành nền tảng. Mỗi đợt phát triển của MER — module mới, cải tiến bảo mật, tối ưu tốc độ — được đóng gói thành đợt nâng cấp để các website khách hàng nhận về, thay vì chỉ phục vụ dự án mới.`,
					en: `MER Platform currently comprises ${MODULE_COUNT} modules and ${formatRouteCount("en")} API routes, covering retail, e-commerce, content, real estate, classifieds, F&B, payments and platform operations. Each round of MER development — new modules, security improvements, speed optimisation — is packaged as an upgrade wave that client websites receive, instead of only serving new projects.`,
				},
			},
			{
				type: "list",
				items: {
					vi: [
						"Sao lưu định kỳ và kiểm tra tính nguyên vẹn của từng website",
						"Cập nhật bảo mật và nâng cấp module theo đợt, có ghi vết rõ ràng",
						"Phần tùy biến riêng của khách được giữ nguyên qua mỗi đợt nâng cấp",
						"Gặp trực tiếp tại Sài Gòn để bàn nhu cầu mới và lộ trình phát triển",
					],
					en: [
						"Regular backups and integrity checks for each website",
						"Security updates and module upgrades in waves, fully recorded",
						"Each client's custom layer preserved through every upgrade",
						"In-person meetings in Saigon to plan new needs and roadmaps",
					],
				},
			},
			{
				type: "heading",
				text: {
					vi: "Hai mục tiêu, một nền tảng",
					en: "Two goals, one platform",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "MER theo đuổi hai mục tiêu cùng lúc: sản phẩm MER Production cạnh tranh sòng phẳng trong thị trường bán lẻ, và nền tảng MER Platform phục vụ mọi dự án khách hàng ở mọi quy mô. Hai mục tiêu nuôi nhau: nghiệp vụ thật của sản phẩm bán lẻ làm nền tảng chắc hơn, và mỗi dự án khách hàng lại mở rộng thư viện module cho tất cả.",
					en: "MER pursues two goals at once: the MER Production product competing head-on in the retail market, and the MER Platform serving client projects of every size. The two goals feed each other: real retail operations make the platform stronger, and every client project expands the module library for everyone.",
				},
			},
			{
				type: "quote",
				text: {
					vi: "Website tốt không phải website mới nhất, mà là website được chăm sóc đều đặn qua nhiều năm.",
					en: "A good website is not the newest one, but one that is cared for steadily over many years.",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Nếu doanh nghiệp của bạn đang cân nhắc một website mới, hãy nghĩ xa hơn ngày ra mắt: ai sẽ bảo trì, nâng cấp và đồng hành khi nhu cầu thay đổi? Với MER, câu trả lời đã nằm sẵn trong cách nền tảng được xây dựng.",
					en: "If your business is considering a new website, think beyond launch day: who will maintain it, upgrade it and stand beside you as needs change? With MER, the answer is built into how the platform itself is made.",
				},
			},
		],
	},
	{
		slug: "quan-ly-nha-thuoc-lo-han-dung",
		categorySlug: "nganh-nghe",
		title: {
			vi: "Nhà thuốc quản lý lô và hạn dùng: hết cảnh thuốc hết hạn nằm trên kệ",
			en: "Pharmacy batch and expiry management: no more expired stock on the shelf",
		},
		excerpt: {
			vi: "Với nhà thuốc, tồn kho không chỉ là số lượng mà còn là lô sản xuất và hạn dùng của từng hộp thuốc. MER theo dõi cả hai ngay từ lúc nhập kho đến lúc bán ra.",
			en: "For a pharmacy, stock is not just a quantity — it is the batch and expiry date of every box. MER tracks both from goods-in to the moment of sale.",
		},
		date: "2026-12-05",
		readingMinutes: 5,
		blocks: [
			{
				type: "paragraph",
				text: {
					vi: "Một nhà thuốc có thể có hàng nghìn mặt hàng, mỗi mặt hàng lại nhập nhiều đợt từ nhiều nhà cung cấp. Nếu hệ thống chỉ ghi tổng số lượng, dược sĩ sẽ không biết hộp nào sắp hết hạn, lô nào cần bán trước, và khi nhà cung cấp thông báo thu hồi một lô thì những hộp thuộc lô đó đang nằm ở chi nhánh nào. Đó là lý do MER quản lý tồn kho nhà thuốc theo lô và hạn dùng, không chỉ theo sản phẩm.",
					en: "A pharmacy may stock thousands of items, each received in many deliveries from many suppliers. If the system records only a total quantity, the pharmacist cannot tell which boxes expire soon, which batch should be sold first, or — when a supplier recalls a batch — which branches still hold boxes from it. That is why MER manages pharmacy stock by batch and expiry date, not just by product.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Nhập kho theo lô, xuất bán theo hạn dùng gần nhất",
					en: "Receive by batch, sell by nearest expiry",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Khi nhập hàng, nhân viên ghi số lô, hạn dùng và nhà cung cấp cho từng dòng phiếu nhập; module kho lưu các thông tin này gắn với từng đơn vị tồn. Khi bán tại POS, hệ thống tự gợi ý xuất lô có hạn dùng gần nhất trước, để hàng cũ được bán trước hàng mới mà dược sĩ không phải nhớ hay kiểm tra thủ công từng hộp. Nếu một lô đã hết hạn, hệ thống chặn bán và tách riêng khỏi tồn khả dụng.",
					en: "At goods-in, staff record the batch number, expiry date and supplier on every receipt line; the inventory module keeps that information attached to each unit in stock. At the POS, the system automatically suggests issuing the batch with the nearest expiry first, so older stock sells before newer stock without the pharmacist checking every box by hand. If a batch has expired, the system blocks its sale and excludes it from available stock.",
				},
			},
			{
				type: "list",
				items: {
					vi: [
						"Cảnh báo sắp hết hạn theo mốc ngày nhà thuốc tự cấu hình, gửi tới người phụ trách kho",
						"Tồn kho xem được theo sản phẩm, theo lô, theo hạn dùng và theo từng chi nhánh",
						"Truy xuất nhanh một lô đã bán cho ai, còn tồn ở đâu khi có thông báo thu hồi",
						"Báo cáo hàng chậm luân chuyển để chủ nhà thuốc quyết định nhập thêm hay dừng nhập",
					],
					en: [
						"Near-expiry alerts at thresholds the pharmacy configures, sent to whoever owns the stockroom",
						"Stock visible by product, by batch, by expiry date and by branch",
						"Fast trace of a batch — who bought it and where the rest sits — when a recall is announced",
						"Slow-moving stock reports so the owner can decide what to reorder and what to stop",
					],
				},
			},
			{
				type: "heading",
				text: {
					vi: "Từ quầy bán đến sổ sách cuối ngày",
					en: "From the counter to the end-of-day books",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Mỗi lần bán, POS trừ đúng lô đã xuất, ghi nhận thanh toán tiền mặt, QR hay ví điện tử và cập nhật lịch sử mua của khách trong CRM khi khách là thành viên. Cuối ngày, báo cáo doanh thu, tồn kho theo lô và các cảnh báo hạn dùng nằm cùng một nơi, giúp chủ nhà thuốc đối soát ca bán và lên kế hoạch nhập hàng mà không phải tổng hợp từ nhiều sổ tay.",
					en: "Every sale deducts the exact batch issued at the POS, records cash, QR or e-wallet payment, and updates the customer's purchase history in the CRM when they are a member. At day's end, revenue reports, stock by batch and expiry alerts sit in one place, so the owner can reconcile shifts and plan purchasing without compiling figures from several notebooks.",
				},
			},
			{
				type: "quote",
				text: {
					vi: "Quản lý đúng lô và hạn dùng không chỉ tránh thất thoát — đó là cách nhà thuốc bảo vệ khách hàng và uy tín của chính mình.",
					en: "Managing batches and expiry dates well is not just about avoiding loss — it is how a pharmacy protects its customers and its own reputation.",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Khi mở thêm chi nhánh, cùng một danh mục thuốc, nhà cung cấp và quy tắc hạn dùng được dùng chung trên MER Platform, còn tồn kho và cảnh báo tách theo từng điểm bán. Nhà thuốc lớn lên mà quy trình kiểm soát lô vẫn giữ nguyên một chuẩn, thay vì mỗi chi nhánh một cách làm.",
					en: "When a new branch opens, the same medicine catalogue, suppliers and expiry rules are shared across MER Platform, while stock and alerts stay separated per store. The pharmacy grows while batch control keeps one standard, instead of every branch inventing its own way.",
				},
			},
		],
	},
	{
		slug: "ban-vat-lieu-xay-dung-cong-no-nha-thau",
		categorySlug: "nganh-nghe",
		title: {
			vi: "Bán vật liệu xây dựng: quy đổi đơn vị, giao theo công trình, quản công nợ nhà thầu",
			en: "Selling building materials: unit conversion, site delivery and contractor credit",
		},
		excerpt: {
			vi: "Xi măng tính bao, cát đá tính khối, thép tính cây rồi tính ký. MER quy đổi đơn vị tự động, giao hàng theo từng công trình và theo dõi công nợ nhà thầu rõ ràng từng đồng.",
			en: "Cement by the bag, sand by the cubic metre, steel by the bar and by the kilo. MER converts units automatically, delivers per construction site and tracks contractor debt to the last dong.",
		},
		date: "2026-12-06",
		readingMinutes: 5,
		blocks: [
			{
				type: "paragraph",
				text: {
					vi: "Ngành vật liệu xây dựng có một đặc thù mà phần mềm bán lẻ thông thường hay bỏ qua: cùng một mặt hàng được mua, trữ và bán bằng nhiều đơn vị khác nhau. Thép nhập theo tấn, bán theo cây hoặc theo ký; gạch nhập theo viên, bán theo mét vuông; sơn bán theo thùng nhưng báo giá theo lít. Nếu nhân viên phải tự quy đổi bằng máy tính tay, sai số sẽ nằm ngay trong hóa đơn và tồn kho.",
					en: "Building materials have a quirk generic retail software often ignores: the same item is bought, stored and sold in different units. Steel is purchased by the tonne and sold by the bar or the kilo; tiles arrive per piece and sell per square metre; paint sells by the bucket but is quoted by the litre. If staff convert by hand calculator, errors land straight in the invoice and the stock count.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Một mặt hàng, nhiều đơn vị, một hệ số quy đổi",
					en: "One item, many units, one conversion factor",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Trong MER, mỗi sản phẩm khai báo đơn vị gốc và các đơn vị bán kèm hệ số quy đổi; POS và báo giá hiển thị đúng đơn vị khách quen dùng, còn kho trừ theo đơn vị gốc. Giá bán có thể đặt riêng theo từng đơn vị và từng nhóm khách, nên nhà thầu mua số lượng lớn có bảng giá riêng mà nhân viên không phải nhớ hay thương lượng lại từ đầu mỗi lần.",
					en: "In MER, each product declares a base unit plus selling units with conversion factors; the POS and quotations show the unit the customer is used to, while inventory deducts in the base unit. Prices can be set per unit and per customer group, so contractors buying in volume get their own price list without staff memorising or renegotiating it every time.",
				},
			},
			{
				type: "list",
				items: {
					vi: [
						"Đơn hàng ghi rõ công trình nhận hàng, người nhận và lịch giao theo từng đợt",
						"Giao một phần, giao bổ sung và hàng trả về đều cập nhật vào cùng một đơn",
						"Hạn mức công nợ theo từng nhà thầu, cảnh báo khi đơn mới vượt hạn mức",
						"Sao kê công nợ theo công trình, đối chiếu được với từng phiếu giao và phiếu thu",
					],
					en: [
						"Orders name the receiving site, the receiver and the delivery schedule for each drop",
						"Partial deliveries, top-up deliveries and returns all update the same order",
						"Credit limits per contractor, with a warning when a new order would exceed the limit",
						"Debt statements per construction site, reconcilable against every delivery note and receipt",
					],
				},
			},
			{
				type: "heading",
				text: {
					vi: "Công nợ nhà thầu: rõ từng công trình, từng đợt giao",
					en: "Contractor debt: clear per site, per delivery",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Nhà thầu thường mua chịu và thanh toán theo tiến độ công trình, nên câu hỏi quan trọng không chỉ là khách còn nợ bao nhiêu mà là nợ của công trình nào, từ đợt giao nào. MER tách công nợ theo khách hàng và theo công trình, ghi nhận từng lần thu tiền mặt, chuyển khoản hay QR, và báo cáo tuổi nợ để chủ cửa hàng biết khoản nào đến hạn cần nhắc, khoản nào đã quá hạn lâu.",
					en: "Contractors usually buy on credit and pay by project milestones, so the key question is not only how much a customer owes but for which site and which delivery. MER splits debt by customer and by site, records every cash, transfer or QR payment, and reports debt ageing so the owner knows which amounts are due for a reminder and which are long overdue.",
				},
			},
			{
				type: "quote",
				text: {
					vi: "Bán vật liệu xây dựng là bán niềm tin giao đúng, đủ và đúng hẹn — hệ thống tốt giúp niềm tin đó có số liệu đi kèm.",
					en: "Selling building materials is selling the trust that goods arrive right, complete and on time — a good system backs that trust with numbers.",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Từ báo giá, đơn hàng, phiếu giao đến thu nợ và báo cáo lợi nhuận theo mặt hàng, mọi bước nằm trên cùng một nền tảng MER. Chủ cửa hàng nhìn thấy tồn kho thật ở từng kho bãi, công nợ thật của từng nhà thầu và doanh thu thật theo từng công trình, thay vì ghép nối từ sổ tay, bảng tính và trí nhớ của nhân viên lâu năm.",
					en: "From quotation, order and delivery note to debt collection and profit-by-item reports, every step sits on the same MER platform. The owner sees real stock at each yard, real debt per contractor and real revenue per site, instead of stitching together notebooks, spreadsheets and a veteran employee's memory.",
				},
			},
		],
	},
	{
		slug: "gara-hen-lich-bao-duong-phu-tung",
		categorySlug: "nganh-nghe",
		title: {
			vi: "Gara ô tô: đặt lịch sửa chữa, lịch sử từng xe và phụ tùng không bao giờ thiếu hụt bất ngờ",
			en: "Auto garages: service booking, per-vehicle history and parts that never run out by surprise",
		},
		excerpt: {
			vi: "Khách đặt lịch trước, gara chuẩn bị cầu nâng, kỹ thuật viên và phụ tùng. Mỗi chiếc xe có một hồ sơ riêng để lần sửa sau không phải hỏi lại từ đầu.",
			en: "Customers book ahead; the garage prepares the lift, the technician and the parts. Every vehicle keeps its own record so the next visit never starts from zero.",
		},
		date: "2026-12-07",
		readingMinutes: 5,
		blocks: [
			{
				type: "paragraph",
				text: {
					vi: "Một gara bận rộn thường mất khách không phải vì tay nghề, mà vì lịch hẹn chồng chéo: hai xe cùng đến một giờ, cầu nâng đã kín, phụ tùng cần thay lại hết hàng. MER đưa đặt lịch, hồ sơ xe và kho phụ tùng vào cùng một hệ thống, để mỗi ca sửa chữa được chuẩn bị trước khi xe vào xưởng.",
					en: "A busy garage usually loses customers not over workmanship but over clashing schedules: two cars arriving at the same hour, every lift occupied, and the part that needs replacing out of stock. MER brings booking, vehicle records and the parts inventory into one system, so each repair job is prepared before the car rolls in.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Đặt lịch theo cầu nâng và kỹ thuật viên",
					en: "Booking by lift and by technician",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Module đặt lịch của MER quản lý khung giờ theo từng cầu nâng hoặc khoang sửa và theo kỹ thuật viên phụ trách, tránh trùng lịch ngay từ lúc nhận hẹn. Khách có thể đặt lịch qua website hoặc nhân viên tiếp nhận tạo lịch tại quầy; khi xe đến, phiếu sửa chữa mở sẵn với thông tin khách, biển số và nội dung đã hẹn, không phải ghi chép lại.",
					en: "MER's booking module manages time slots per lift or service bay and per assigned technician, preventing clashes from the moment the appointment is taken. Customers can book through the website, or reception can create the booking at the counter; when the car arrives, the repair order opens with the customer, plate number and booked work already filled in — no re-typing.",
				},
			},
			{
				type: "list",
				items: {
					vi: [
						"Hồ sơ từng xe: biển số, đời xe, số km và toàn bộ lịch sử sửa chữa, thay phụ tùng",
						"Báo giá sửa chữa tách rõ tiền công và phụ tùng, khách duyệt rồi mới thi công",
						"Phụ tùng giữ chỗ theo phiếu sửa, kho trừ khi xuất và cảnh báo khi sắp hết",
						"Nhắc bảo dưỡng định kỳ theo thời gian hoặc số km, gửi tới khách qua kênh đã đăng ký",
					],
					en: [
						"A record per vehicle: plate, model year, odometer and the full repair and parts history",
						"Repair estimates split labour and parts clearly, approved by the customer before work starts",
						"Parts reserved against the repair order, deducted on issue, with low-stock alerts",
						"Periodic maintenance reminders by time or kilometres, sent through the customer's chosen channel",
					],
				},
			},
			{
				type: "heading",
				text: {
					vi: "Lịch sử xe giúp tư vấn đúng và bán thêm đúng lúc",
					en: "Vehicle history makes advice accurate and timely",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Khi biết lần trước xe đã thay dầu ở mốc km nào, lốp đã chạy bao lâu, má phanh còn bao nhiêu phần trăm, cố vấn dịch vụ tư vấn dựa trên dữ liệu thật thay vì cảm tính. CRM lưu thông tin chủ xe và lịch sử chi tiêu, còn báo cáo cho chủ gara thấy doanh thu theo dịch vụ, theo kỹ thuật viên và nhóm phụ tùng bán chạy để quyết định nhập kho hợp lý.",
					en: "Knowing at what mileage the oil was last changed, how long the tyres have run and how much brake pad remains lets service advisors advise from real data instead of gut feeling. The CRM holds owner details and spending history, while reports show revenue by service, by technician and by best-selling parts groups, guiding sensible purchasing.",
				},
			},
			{
				type: "quote",
				text: {
					vi: "Khách quay lại gara không chỉ vì sửa tốt, mà vì gara nhớ chiếc xe của họ rõ hơn chính họ.",
					en: "Customers return to a garage not only because the repair was good, but because the garage remembers their car better than they do.",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Thanh toán tại quầy bằng tiền mặt, QR hay ví điện tử đều khớp với phiếu sửa chữa; phụ tùng có bảo hành được ghi nhận theo từng xe để xử lý khiếu nại nhanh và rõ ràng. Khi gara mở thêm cơ sở, hồ sơ xe và lịch sử khách dùng chung, nên khách sửa ở cơ sở nào cũng được phục vụ như nhau.",
					en: "Counter payment by cash, QR or e-wallet reconciles against the repair order; warrantied parts are recorded against the vehicle so claims are handled quickly and clearly. When the garage opens another site, vehicle records and customer history are shared, so service feels the same wherever the customer goes.",
				},
			},
		],
	},
	{
		slug: "me-va-be-giu-khach-theo-do-tuoi",
		categorySlug: "nganh-nghe",
		title: {
			vi: "Cửa hàng mẹ và bé: giữ khách theo độ tuổi của bé, từ sơ sinh đến khi vào lớp một",
			en: "Mother-and-baby stores: keeping customers by the child's age, from newborn to first grade",
		},
		excerpt: {
			vi: "Bé lớn lên từng tháng, nhu cầu mua sắm thay đổi theo từng giai đoạn. MER giúp cửa hàng mẹ và bé chăm sóc đúng lúc, đúng size và đúng sản phẩm.",
			en: "Babies grow month by month and shopping needs change with every stage. MER helps mother-and-baby stores care at the right time, with the right size and product.",
		},
		date: "2026-12-08",
		readingMinutes: 4,
		blocks: [
			{
				type: "paragraph",
				text: {
					vi: "Khách hàng của cửa hàng mẹ và bé có một đặc điểm rất riêng: nhu cầu thay đổi theo độ tuổi của bé gần như theo lịch. Tháng này cần tã size S và sữa cho trẻ sơ sinh, vài tháng sau đã chuyển size M, bắt đầu ăn dặm và cần ghế ăn, đồ chơi vận động. Cửa hàng nào nhớ được bé đang ở giai đoạn nào sẽ luôn có lý do chính đáng để liên hệ đúng lúc.",
					en: "Mother-and-baby customers have a distinctive trait: their needs change with the child's age almost on a schedule. This month it is size-S diapers and newborn formula; a few months later the baby moves to size M, starts solids and needs a high chair and activity toys. A store that remembers which stage each baby is at always has a legitimate reason to reach out at the right moment.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Sản phẩm gắn size và độ tuổi, tìm là thấy",
					en: "Products tagged by size and age, found in seconds",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Trong MER, danh mục sản phẩm mẹ và bé được tổ chức theo nhóm hàng, độ tuổi và size, kèm biến thể màu sắc, dung tích hay số miếng trong gói. Nhân viên tại POS và khách trên website đều lọc nhanh theo độ tuổi của bé để thấy đúng sản phẩm phù hợp, còn kho theo dõi tồn theo từng biến thể để không hết size đang bán chạy mà vẫn còn size khác.",
					en: "In MER, the mother-and-baby catalogue is organised by product group, age range and size, with variants for colour, volume or pieces per pack. Staff at the POS and customers on the website filter quickly by the baby's age to see exactly what fits, while inventory tracks stock per variant so the fast-selling size never runs out unnoticed behind other sizes.",
				},
			},
			{
				type: "list",
				items: {
					vi: [
						"Hồ sơ thành viên ghi ngày sinh của bé để chăm sóc theo từng giai đoạn phát triển",
						"Nhắc mua lại các mặt hàng tiêu hao như tã, sữa theo chu kỳ mua của từng khách",
						"Tích điểm thành viên, hạng khách và ưu đãi sinh nhật cho bé",
						"Báo cáo bán chạy theo độ tuổi và size để nhập hàng đúng cơ cấu",
					],
					en: [
						"Member profiles record the baby's birth date for stage-by-stage care",
						"Reorder reminders for consumables such as diapers and formula, based on each customer's cycle",
						"Member points, customer tiers and birthday treats for the child",
						"Best-seller reports by age range and size, so purchasing matches the real mix",
					],
				},
			},
			{
				type: "heading",
				text: {
					vi: "Chăm sóc theo giai đoạn, không làm phiền khách",
					en: "Stage-based care that never spams",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "CRM của MER cho phép cửa hàng gửi thông tin đúng giai đoạn: bé sắp ăn dặm thì gợi ý bột và dụng cụ ăn dặm, bé sắp đi học thì giới thiệu balo và bình nước. Nội dung hữu ích, đúng thời điểm sẽ được khách đón nhận khác hẳn tin nhắn quảng cáo đại trà. Mọi liên hệ đều tôn trọng lựa chọn nhận tin của khách và lịch sử mua hàng thật của họ.",
					en: "MER's CRM lets the store send stage-appropriate information: when a baby approaches weaning, suggest cereals and feeding tools; when school approaches, introduce backpacks and water bottles. Useful content at the right moment is received very differently from mass advertising. Every contact respects the customer's messaging preferences and their real purchase history.",
				},
			},
			{
				type: "quote",
				text: {
					vi: "Bán hàng mẹ và bé là đồng hành cùng một gia đình trong nhiều năm — dữ liệu tốt giúp cửa hàng không bỏ lỡ giai đoạn nào.",
					en: "Selling mother-and-baby goods means accompanying a family for years — good data helps the store miss no stage along the way.",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Từ POS tại cửa hàng, website bán hàng đến thanh toán QR và ví điện tử, mọi đơn hàng đều cập nhật vào cùng hồ sơ thành viên và tồn kho. Chủ cửa hàng nhìn báo cáo để biết nhóm tuổi nào đang tăng trưởng, size nào cần nhập thêm và chương trình thành viên có thật sự giữ được khách quay lại hay không.",
					en: "From the in-store POS and the online shop to QR and e-wallet payment, every order updates the same member profile and stock levels. Owners read reports to see which age group is growing, which sizes need restocking and whether the membership programme truly brings customers back.",
				},
			},
		],
	},
	{
		slug: "salon-dat-lich-goi-lieu-trinh",
		categorySlug: "nganh-nghe",
		title: {
			vi: "Salon và spa: đặt lịch theo kỹ thuật viên, quản lý gói liệu trình không sót buổi nào",
			en: "Salons and spas: booking by therapist and treatment packages tracked to the last session",
		},
		excerpt: {
			vi: "Lịch hẹn rõ ràng theo từng kỹ thuật viên, gói liệu trình trừ buổi tự động và nhắc hẹn đúng lúc — MER giúp salon, spa vận hành nhẹ nhàng mà chặt chẽ.",
			en: "Clear schedules per therapist, treatment packages that deduct sessions automatically and timely reminders — MER keeps salons and spas running smoothly and tightly.",
		},
		date: "2026-12-10",
		readingMinutes: 4,
		blocks: [
			{
				type: "paragraph",
				text: {
					vi: "Ở salon và spa, tài sản quý nhất là thời gian của kỹ thuật viên và lòng tin của khách đã mua gói liệu trình. Lịch hẹn ghi trong sổ tay dễ trùng giờ, khách quen muốn đúng kỹ thuật viên cũ mà lễ tân không nhớ, gói mười buổi dùng đến buổi thứ mấy phải lật sổ kiểm tra. MER số hóa cả ba việc đó trên cùng một hệ thống.",
					en: "In a salon or spa, the most precious assets are therapist time and the trust of clients who prepaid for treatment packages. A paper appointment book invites double-bookings, reception may forget which therapist a regular prefers, and counting how many of ten sessions remain means flipping through pages. MER digitises all three in one system.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Lịch hẹn theo kỹ thuật viên, phòng và giường",
					en: "Schedules by therapist, room and bed",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Module đặt lịch hiển thị lịch làm việc của từng kỹ thuật viên, từng phòng hoặc giường trị liệu, và chặn đặt trùng ngay khi tạo hẹn. Khách đặt lịch qua website chọn dịch vụ, kỹ thuật viên yêu thích và khung giờ trống; lễ tân cũng tạo hẹn tại quầy trên cùng một lịch. Trước giờ hẹn, hệ thống nhắc khách qua kênh đã đăng ký để giảm tình trạng khách quên lịch.",
					en: "The booking module shows each therapist's calendar and each treatment room or bed, blocking clashes as appointments are created. Clients booking on the website choose a service, a preferred therapist and an open slot; reception creates walk-in bookings on the same calendar. Before the appointment, the system reminds the client through their registered channel, cutting down on forgotten visits.",
				},
			},
			{
				type: "list",
				items: {
					vi: [
						"Gói liệu trình ghi rõ số buổi, hạn sử dụng và tự trừ buổi sau mỗi lần khách đến",
						"Hồ sơ khách lưu tình trạng da, tóc, dị ứng và kỹ thuật viên thường phục vụ",
						"Hoa hồng kỹ thuật viên tính theo dịch vụ và gói đã bán, đối soát cuối kỳ rõ ràng",
						"Báo cáo lấp đầy lịch theo khung giờ để bố trí ca và chạy ưu đãi giờ thấp điểm",
					],
					en: [
						"Treatment packages record session counts and expiry, deducting automatically each visit",
						"Client profiles store skin and hair condition, allergies and the usual therapist",
						"Therapist commission calculated per service and package sold, reconciled cleanly each period",
						"Schedule-fill reports by time slot, guiding shift planning and off-peak promotions",
					],
				},
			},
			{
				type: "heading",
				text: {
					vi: "Gói liệu trình minh bạch, khách yên tâm quay lại",
					en: "Transparent packages bring clients back with confidence",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Khi khách mua gói, POS ghi nhận thanh toán tiền mặt, QR hay ví điện tử và tạo thẻ liệu trình điện tử gắn với hồ sơ khách. Mỗi buổi sử dụng được trừ ngay, số buổi còn lại và hạn dùng luôn tra cứu được tại quầy, tránh tranh cãi vì ghi chép thiếu. Gần hết hạn hoặc gần hết buổi, CRM nhắc lễ tân chăm sóc khách gia hạn đúng lúc.",
					en: "When a client buys a package, the POS records cash, QR or e-wallet payment and creates a digital treatment card tied to the client profile. Each session deducts immediately; remaining sessions and expiry are always visible at the counter, preventing disputes over missing notes. As expiry or the final sessions approach, the CRM prompts reception to invite renewal at the right time.",
				},
			},
			{
				type: "quote",
				text: {
					vi: "Khách mua gói liệu trình là mua sự yên tâm — hệ thống minh bạch từng buổi chính là cách giữ sự yên tâm đó.",
					en: "A treatment package is a purchase of peace of mind — a system transparent to the last session is how that peace is kept.",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Sản phẩm bán kèm như dầu gội, mỹ phẩm chăm sóc tại nhà được quản lý tồn kho như hàng hóa thông thường, còn báo cáo tổng hợp doanh thu dịch vụ, gói liệu trình và sản phẩm trong cùng một bảng. Chủ salon nhìn thấy kỹ thuật viên nào được khách yêu thích, khung giờ nào còn trống và gói nào bán tốt để điều chỉnh vận hành bằng số liệu thật.",
					en: "Retail products such as shampoo and home-care cosmetics are stock-managed like ordinary goods, while reports combine service, package and product revenue in one view. Owners see which therapists clients love, which slots sit empty and which packages sell, adjusting operations from real numbers.",
				},
			},
		],
	},
	{
		slug: "dien-may-bao-hanh-seri-tra-gop",
		categorySlug: "nganh-nghe",
		title: {
			vi: "Điện thoại, điện máy: quản lý seri, bảo hành, trả góp và thu cũ đổi mới trên một hệ thống",
			en: "Phones and electronics: serial numbers, warranty, instalments and trade-ins on one system",
		},
		excerpt: {
			vi: "Mỗi chiếc máy là một số seri duy nhất với lịch sử bảo hành riêng. MER theo dõi từ lúc nhập kho, bán trả góp đến khi khách quay lại bảo hành hay đổi máy mới.",
			en: "Every device is a unique serial number with its own warranty history. MER follows it from goods-in and instalment sale to warranty visits and trade-in.",
		},
		date: "2026-12-11",
		readingMinutes: 6,
		blocks: [
			{
				type: "paragraph",
				text: {
					vi: "Bán điện thoại và điện máy khác hẳn bán hàng tiêu dùng: hai chiếc máy cùng model, cùng màu nhưng khác số seri hoặc IMEI, khác thời điểm kích hoạt bảo hành và khác lịch sử sửa chữa. Nếu hệ thống chỉ quản lý theo số lượng, cửa hàng sẽ lúng túng ngay khi khách mang máy đến bảo hành hoặc khi cần truy xuất một máy đã bán cho ai.",
					en: "Selling phones and electronics is nothing like selling consumables: two devices of the same model and colour differ by serial number or IMEI, warranty activation date and repair history. If the system manages quantity alone, the store is stuck the moment a customer brings a device in for warranty or a sold unit needs tracing to its buyer.",
				},
			},
			{
				type: "heading",
				text: {
					vi: "Quản lý từng seri từ nhập kho đến tay khách",
					en: "Every serial tracked from warehouse to customer",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Khi nhập hàng, từng seri hoặc IMEI được ghi vào kho gắn với nhà cung cấp, giá nhập và thời hạn bảo hành của hãng. Khi bán, POS quét seri trên hộp để xuất đúng máy, đồng thời bắt đầu tính thời gian bảo hành của cửa hàng và lưu thông tin người mua trong CRM. Nhờ vậy, tra cứu một seri bất kỳ sẽ thấy ngay máy đang ở kho, đã bán cho ai, còn bảo hành đến ngày nào.",
					en: "At goods-in, each serial or IMEI enters inventory tied to its supplier, cost price and manufacturer warranty term. At sale, the POS scans the serial on the box to issue the exact unit, starts the store warranty clock and stores the buyer in the CRM. Looking up any serial then shows instantly whether the device is in stock, who bought it and until when it is covered.",
				},
			},
			{
				type: "list",
				items: {
					vi: [
						"Phiếu bảo hành điện tử theo seri, ghi nhận từng lần tiếp nhận và trả máy",
						"Bán trả góp với lịch thanh toán từng kỳ, nhắc khách trước hạn và ghi nhận từng lần thu",
						"Thu cũ đổi mới: định giá máy cũ, nhập kho hàng cũ tách riêng với hàng mới",
						"Báo cáo tồn kho theo model, màu, dung lượng và tuổi tồn của từng seri",
					],
					en: [
						"Digital warranty records per serial, logging every intake and return of the device",
						"Instalment sales with a payment schedule per period, reminders before due dates and each collection recorded",
						"Trade-ins: old devices valued and stocked separately from new goods",
						"Stock reports by model, colour, storage size and the age of each serial in inventory",
					],
				},
			},
			{
				type: "heading",
				text: {
					vi: "Trả góp và thu cũ đổi mới không còn là sổ riêng",
					en: "Instalments and trade-ins leave the side notebook behind",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Đơn trả góp trong MER có lịch thu tiền rõ ràng từng kỳ, số tiền trả trước, số tiền còn lại và trạng thái từng kỳ; khách thanh toán bằng tiền mặt, QR hay ví điện tử đều được ghi nhận và đối soát. Với thu cũ đổi mới, máy cũ được định giá, kiểm tra tình trạng và nhập vào kho hàng cũ với seri riêng, để bán lại minh bạch về nguồn gốc và tình trạng, không lẫn với hàng mới.",
					en: "An instalment order in MER carries a clear schedule for every period, the down payment, the remaining balance and each period's status; payments by cash, QR or e-wallet are all recorded and reconciled. For trade-ins, the old device is valued, condition-checked and stocked as used goods under its own serial, so resale is transparent about origin and condition and never mixes with new stock.",
				},
			},
			{
				type: "quote",
				text: {
					vi: "Với ngành điện máy, niềm tin nằm ở từng số seri: đúng máy, đúng bảo hành, đúng cam kết trả góp.",
					en: "In electronics retail, trust lives in each serial number: the right device, the right warranty, the right instalment promise.",
				},
			},
			{
				type: "paragraph",
				text: {
					vi: "Khi khách quay lại bảo hành, nhân viên chỉ cần tra seri để thấy toàn bộ lịch sử của máy và của khách, tiếp nhận nhanh mà không hỏi lại những gì hệ thống đã biết. Báo cáo doanh thu theo model, tỷ lệ trả góp, hàng cũ tồn kho và các ca bảo hành giúp chủ cửa hàng điều hành bằng dữ liệu thật, trên cùng nền tảng MER với POS, kho, CRM và thanh toán.",
					en: "When a customer returns for warranty service, staff look up the serial to see the device's and the customer's full history, checking it in quickly without re-asking what the system already knows. Reports on revenue by model, instalment share, used-stock levels and warranty cases let the owner run the store on real data, on the same MER platform as the POS, inventory, CRM and payments.",
				},
			},
		],
	},

];

/* ---------- Customer-pain articles (nỗi lo khách hàng) ---------- */

export const PAIN_CATEGORIES = [
	...PAIN_CATEGORIES_1,
	...PAIN_CATEGORIES_2,
	...PAIN_CATEGORIES_3,
	...PAIN_CATEGORIES_6,
];

export const PAIN_ARTICLES: PainArticle[] = [
	...PAIN_ARTICLES_1,
	...PAIN_ARTICLES_2,
	...PAIN_ARTICLES_3,
	...PAIN_ARTICLES_4,
	...PAIN_ARTICLES_5,
	...PAIN_ARTICLES_6,
	...PAIN_ARTICLES_7,
];

function painToSiteArticle(article: PainArticle): SiteArticle {
	const heading = (vi: string, en: string): ArticleBlock => ({
		type: "heading",
		text: { vi, en },
	});
	const paragraph = (text: Localized): ArticleBlock => ({
		type: "paragraph",
		text,
	});
	return {
		slug: article.slug,
		categorySlug: article.categorySlug,
		title: article.title,
		excerpt: article.excerpt,
		date: article.date,
		updatedDate: article.updatedDate,
		readingMinutes: article.readingMinutes,
		image: article.image,
		imageAlt: article.imageAlt,
		faq: article.faq,
		moduleSlugs: article.moduleSlugs,
		industrySlugs: article.industrySlugs,
		tagSlugs: article.tags,
		blocks: [
			heading("Nỗi lo thật của doanh nghiệp", "The real business pain"),
			paragraph(article.pain),
			heading("Nguyên nhân gốc rễ", "The root cause"),
			paragraph(article.rootCause),
			heading(
				"Xu hướng xử lý dứt điểm, không chạy theo trào lưu",
				"The lasting fix, not the passing trend",
			),
			paragraph(article.trend),
			heading(
				"Giải pháp trên MER Platform",
				"The solution on MER Platform",
			),
			paragraph(article.solution),
			heading(
				"Lợi ích đo được bằng chỉ số bạn tự theo dõi",
				"Benefits you can measure yourself",
			),
			{ type: "list", items: article.benefits },
			heading(
				"Bẫy giá rẻ và hệ quả dài hạn",
				"The cheap trap and its long-term fallout",
			),
			paragraph(article.cheapTrap),
			heading("Checklist hành động", "Action checklist"),
			{ type: "list", items: article.checklist },
			...(article.fanpageSection
				? [
						{
							type: "heading" as const,
							text: article.fanpageSection.heading,
						},
						...article.fanpageSection.paragraphs.map((text) => ({
							type: "paragraph" as const,
							text,
						})),
						{
							type: "list" as const,
							items: article.fanpageSection.bullets,
						},
					]
				: []),
		],
	};
}

export const ARTICLE_CATEGORIES: ArticleCategory[] = [
	...BASE_ARTICLE_CATEGORIES,
	...PAIN_CATEGORIES,
];

/**
 * Industry side articles (legal/market/know-how per industry) join the
 * shared article system so they get SEO, sitemap, related-article and
 * two-way internal linking with their industry hub page.
 */

/** Full-bleed 16:9 cover per industry side article (3 variants rotate). */
const INDUSTRY_ARTICLE_IMAGES: Record<string, string[]> = {
	"bat-dong-san": ["mer-wide-img-real-estate", "mer-wide-pain-branch-expansion", "mer-wide-img-handover"],
	"dang-tin-rao-vat": ["mer-wide-img-classifieds", "mer-wide-pain-omnichannel", "mer-wide-img-qr-payment"],
	"tin-tuc-noi-dung": ["mer-wide-img-newsroom", "mer-wide-pain-seo-growth", "mer-wide-img-backend-server"],
	"nen-tang-tuy-bien": ["mer-wide-img-design-figma", "mer-wide-pain-erp-command", "mer-wide-img-figma-code"],
	"ban-le-erp": ["mer-wide-img-retail-pos", "mer-wide-pain-warehouse-loss", "mer-wide-pain-control-dashboard"],
	"thuong-mai-dien-tu": ["mer-wide-img-ecommerce-packing", "mer-wide-pain-ecommerce-growth", "mer-wide-img-delivery"],
	"fnb-dich-vu": ["mer-wide-day13-nha-hang-gio-cao-diem", "mer-wide-img-cafe-fnb", "mer-wide-img-coffee"],
	"thoi-trang": ["mer-wide-day13-thoi-trang-ton-kho", "mer-wide-img-fashion-boutique", "mer-wide-pain-omnichannel"],
	"my-pham-lam-dep": ["mer-wide-day13-spa-my-pham", "mer-wide-img-cosmetics", "mer-wide-pain-crm-care"],
	"salon-spa": ["mer-wide-img-salon-spa", "mer-wide-img-nail", "mer-wide-pain-crm-care"],
	"me-va-be": ["mer-wide-img-mother-baby", "mer-wide-img-flower-gift", "mer-wide-pain-crm-care"],
	"sach-van-phong-pham": ["mer-wide-img-bookstore", "mer-wide-img-newsroom", "mer-wide-pain-scattered-data"],
	"tap-hoa-sieu-thi-mini": ["mer-wide-img-mini-supermarket", "mer-wide-pain-warehouse-loss", "mer-wide-img-retail-pos"],
	"nha-thuoc": ["mer-wide-img-pharmacy", "mer-wide-img-healthcare", "mer-wide-pain-crm-care"],
	"dien-thoai-dien-may": ["mer-wide-img-electronics", "mer-wide-img-wifi", "mer-wide-pain-maintenance"],
	"vat-lieu-xay-dung": ["mer-wide-img-building-materials", "mer-wide-pain-approval-flow", "mer-wide-img-delivery"],
	"noi-that-gia-dung": ["mer-wide-day13-noi-that-bao-gia", "mer-wide-img-furniture", "mer-wide-img-sofa"],
	"gara-o-to-xe-may": ["mer-wide-img-garage", "mer-wide-pain-maintenance", "mer-wide-pain-crm-care"],
};

const INDUSTRY_ARTICLES: SiteArticle[] = Object.entries({
	...INDUSTRY_HUBS_A,
	...INDUSTRY_HUBS_B,
	...INDUSTRY_HUBS_C,
}).flatMap(([industrySlug, hub]) =>
	hub.articles.map((article, articleIndex) => ({
		slug: article.slug,
		categorySlug: "nganh-nghe",
		title: article.title,
		excerpt: article.excerpt,
		date: article.updated ?? "2026-12-12",
		updatedDate: article.updated,
		readingMinutes: 5,
		industrySlugs: [industrySlug],
		image: `/images/${(INDUSTRY_ARTICLE_IMAGES[industrySlug] ?? ["mer-wide-pain-erp-command"])[articleIndex % 3]}.svg`,
		imageAlt: {
			vi: "Hình minh họa ngang đầy khung cho bài viết ngành",
			en: "Full-frame wide illustration for the industry article",
		},
		blocks: [
			...article.body.vi.map((_, index) => ({
				type: "paragraph" as const,
				text: {
					vi: article.body.vi[index] ?? "",
					en: article.body.en[index] ?? article.body.vi[index] ?? "",
				},
			})),
			...(article.source
				? [
						{
							type: "paragraph" as const,
							text: {
								vi: `Nguồn tham khảo: ${article.source.label} (${article.source.url}). Nội dung tóm tắt để tham khảo, không thay thế tư vấn chuyên môn cho trường hợp cụ thể.`,
								en: `Reference source: ${article.source.label} (${article.source.url}). This summary is for reference and does not replace professional advice for a specific case.`,
							},
						},
					]
				: []),
			{
				type: "heading" as const,
				text: {
					vi: "Xem giải pháp cho ngành của bạn",
					en: "See the solution for your industry",
				},
			},
			{
				type: "paragraph" as const,
				text: {
					vi: `Trang giải pháp ngành tại mercms.shop/giai-phap/${industrySlug} trình bày lợi ích, nỗi lo, cách xử lý và công cụ tính thử riêng cho ngành này, kèm demo admin xem thật trước khi quyết định.`,
					en: `The industry solution page at mercms.shop/giai-phap/${industrySlug} lays out benefits, pains, fixes and an interactive tool for this industry, with a real admin demo to try before deciding.`,
				},
			},
		],
	})),
);

export const ARTICLES: SiteArticle[] = [
	...INDUSTRY_ARTICLES,
	...PAIN_ARTICLES.map(painToSiteArticle),
	...BASE_ARTICLES,
];
