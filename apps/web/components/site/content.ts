// Nội dung song ngữ cho website giới thiệu MER Platform 2.0.
// Mọi ví dụ dưới đây là mẫu giải pháp (blueprint), không phải khách hàng thật.

export type Localized = { vi: string; en: string };

export interface SiteCategory {
	slug: string;
	icon: string;
	name: Localized;
	tagline: Localized;
	description: Localized;
	highlights: { vi: string[]; en: string[] };
}

export const POSTER_BACKEND = "/images/mer-poster-backend.svg";
export const POSTER_LAUNCH = "/images/mer-poster-launch.svg";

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
				"59 module và 1.371 route API sẵn sàng để lắp ráp",
			],
			en: [
				"CORE + industry pack + optional modules + custom layer",
				"A bespoke Figma frontend over a shared backend and admin",
				"Enable, disable and upgrade modules per site, no core fork",
				"59 modules and 1,371 API routes ready to assemble",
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
];

export interface ArticleCategory {
	slug: string;
	name: Localized;
	description: Localized;
}

export const ARTICLE_CATEGORIES: ArticleCategory[] = [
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
	readingMinutes: number;
	blocks: ArticleBlock[];
}

export const ARTICLES: SiteArticle[] = [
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
					vi: "Một backend kỷ luật tự nhiên sinh ra tốc độ: dữ liệu được tổ chức gọn nên truy vấn ít và trúng, module tái sử dụng service chung nên không có đoạn mã vòng vo, và mỗi route API đều được kiểm thử hiệu năng trong bộ test hợp đồng. MER hiện có 59 module và 1.371 route API cùng tuân một chuẩn như vậy.",
					en: "A disciplined backend naturally produces speed: tidy data means fewer, more precise queries; modules reuse shared services so there is no convoluted code; and every API route is exercised by contract tests. MER currently runs 59 modules and 1,371 API routes held to that same standard.",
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
					vi: "Code tay không có nghĩa là làm lại từ đầu cho mỗi khách. Nền tảng MER đã có sẵn lõi CORE, các pack ngành và 59 module được kiểm chứng; phần viết riêng chỉ là frontend theo Figma và lớp tùy biến nghiệp vụ của từng doanh nghiệp. Nhờ vậy dự án vẫn nhanh, mà chất lượng và bảo mật nằm trong tay một đội duy nhất.",
					en: "Hand-coding does not mean starting from scratch for each client. The MER platform already provides the CORE, industry packs and 59 proven modules; what is written bespoke is the Figma frontend and each business's custom workflow layer. Projects stay fast, while quality and security remain in one team's hands.",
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
			vi: "Ra mắt chỉ là điểm bắt đầu. MER Platform hiện có 59 module và 1.371 route API, và mỗi website khách hàng được bảo trì, nâng cấp theo đợt.",
			en: "Launch is only the starting point. MER Platform now has 59 modules and 1,371 API routes, and every client website is maintained and upgraded in waves.",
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
					vi: "MER Platform hiện gồm 59 module và 1.371 route API, bao phủ bán lẻ, thương mại điện tử, nội dung, bất động sản, đăng tin, F&B, thanh toán và vận hành nền tảng. Mỗi đợt phát triển của MER — module mới, cải tiến bảo mật, tối ưu tốc độ — được đóng gói thành đợt nâng cấp để các website khách hàng nhận về, thay vì chỉ phục vụ dự án mới.",
					en: "MER Platform currently comprises 59 modules and 1,371 API routes, covering retail, e-commerce, content, real estate, classifieds, F&B, payments and platform operations. Each round of MER development — new modules, security improvements, speed optimisation — is packaged as an upgrade wave that client websites receive, instead of only serving new projects.",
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
];
