/**
 * Website Packs domain (PACK-01/02/03): industry blueprints for the
 * MER Platform Framework.
 *
 * A blueprint is the recipe for one kind of customer website — news,
 * ecommerce, real estate, classifieds, cosmetics… — expressed purely
 * as configuration over the shared CORE: which MER modules to enable,
 * which CMS content types to create, the default theme tokens, sample
 * entries, sample roles and a sample menu. Provisioning a site from a
 * blueprint (PACK-06) never forks the core and never rebuilds the
 * admin; only the per-customer frontend (built from Figma) differs.
 *
 * Commerce blueprints deliberately REUSE the existing catalog / POS /
 * CRM / inventory modules instead of declaring parallel ones: a shop
 * site is CORE website + the commerce modules MER already runs.
 */
import type { ContentFieldDefinition } from "../../content-cms/domain/content-cms";
import type { ThemeTokens } from "../../site-builder/domain/site-builder";

/** CMS content type declared by a blueprint (created on provision). */
export interface BlueprintContentType {
	/** Slug code, unique within the blueprint (and the tenant). */
	code: string;
	name: string;
	fields: ContentFieldDefinition[];
}

/** Sample entry seeded on provision when withSampleData is on. */
export interface BlueprintSampleEntry {
	/** Must match a contentType declared in the same blueprint. */
	typeCode: string;
	slug: string;
	title: string;
	locale?: string;
	fields: Record<string, unknown>;
}

/** Sample role a site team can start from. */
export interface BlueprintRole {
	code: string;
	name: string;
	permissions: string[];
}

/** Sample frontend menu item. */
export interface BlueprintMenuItem {
	label: string;
	/** Frontend path, always starting with "/". */
	path: string;
}

/** PACK-01: the blueprint format every pack (built-in or custom) follows. */
export interface WebsiteBlueprint {
	/** Slug code, unique in the blueprint registry. */
	code: string;
	name: string;
	/** Semver, e.g. "1.0.0". */
	version: string;
	description: string;
	/** MER module slugs to enable for the site (must exist in registry). */
	modules: string[];
	contentTypes: BlueprintContentType[];
	/** Default theme tokens the Figma frontend starts from. */
	theme: ThemeTokens;
	sampleEntries: BlueprintSampleEntry[];
	roles: BlueprintRole[];
	menu: BlueprintMenuItem[];
}

/** CORE website floor every blueprint builds on (PLAT-01). */
export const CORE_WEBSITE_MODULES: readonly string[] = [
	"platform-core",
	"site-builder",
	"content-cms",
	"headless-api",
];

/**
 * PACK-02: news website blueprint — editorial content types on the
 * shared CMS, press-style theme, editor/reporter sample roles.
 */
export const NEWS_BLUEPRINT: WebsiteBlueprint = {
	code: "news",
	name: "Website tin tức",
	version: "1.0.0",
	description:
		"Trang tin tức/báo điện tử trên MER Platform: bài viết theo chuyên mục, trang tĩnh, quy trình biên tập của CMS và SEO nền tảng. Frontend dựng theo Figma của khách, admin dùng chung.",
	modules: [...CORE_WEBSITE_MODULES, "platform-seo"],
	contentTypes: [
		{
			code: "bai-viet",
			name: "Bài viết",
			fields: [
				{ key: "tieu-de-phu", label: "Tiêu đề phụ", type: "text", required: false },
				{ key: "mo-ta", label: "Mô tả ngắn", type: "text", required: true },
				{ key: "noi-dung", label: "Nội dung", type: "richtext", required: true },
				{ key: "anh-bia", label: "Ảnh bìa", type: "media", required: false },
				{ key: "tac-gia", label: "Tác giả", type: "text", required: false },
				{
					key: "chuyen-muc",
					label: "Chuyên mục",
					type: "select",
					required: true,
					options: ["thoi-su", "kinh-te", "van-hoa", "the-thao", "cong-nghe"],
				},
				{ key: "noi-bat", label: "Bài nổi bật", type: "boolean", required: false },
			],
		},
		{
			code: "chuyen-muc",
			name: "Chuyên mục",
			fields: [
				{ key: "mo-ta", label: "Mô tả", type: "text", required: false },
				{ key: "thu-tu", label: "Thứ tự hiển thị", type: "number", required: false },
				{ key: "hien-thi", label: "Hiển thị trên menu", type: "boolean", required: false },
			],
		},
		{
			code: "trang-tinh",
			name: "Trang tĩnh",
			fields: [
				{ key: "mo-ta", label: "Mô tả ngắn", type: "text", required: false },
				{ key: "noi-dung", label: "Nội dung", type: "richtext", required: true },
			],
		},
	],
	theme: {
		colors: {
			primary: "#b91c1c",
			accent: "#1d4ed8",
			background: "#ffffff",
			text: "#111827",
		},
		fontFamily: "Noto Serif, Georgia, serif",
		fontSizeBase: 17,
		radius: 4,
		spacingUnit: 8,
	},
	sampleEntries: [
		{
			typeCode: "chuyen-muc",
			slug: "thoi-su",
			title: "Thời sự",
			fields: {
				"mo-ta": "Tin thời sự trong nước và quốc tế cập nhật liên tục.",
				"thu-tu": 1,
				"hien-thi": true,
			},
		},
		{
			typeCode: "chuyen-muc",
			slug: "kinh-te",
			title: "Kinh tế",
			fields: {
				"mo-ta": "Thị trường, doanh nghiệp và chính sách kinh tế.",
				"thu-tu": 2,
				"hien-thi": true,
			},
		},
		{
			typeCode: "bai-viet",
			slug: "chao-mung-den-voi-trang-tin",
			title: "Chào mừng đến với trang tin của chúng tôi",
			fields: {
				"tieu-de-phu": "Bài viết mẫu đầu tiên trên nền tảng MER",
				"mo-ta": "Đây là bài viết mẫu được tạo tự động khi dựng site từ blueprint tin tức.",
				"noi-dung":
					"<p>Chào mừng bạn đến với trang tin. Nội dung này được seed từ blueprint <strong>news</strong> của MER Platform; biên tập viên có thể sửa hoặc xóa trong admin dùng chung.</p>",
				"anh-bia": "https://mercms.shop/images/mer-wide-img-newsroom.svg",
				"tac-gia": "Ban biên tập",
				"chuyen-muc": "thoi-su",
				"noi-bat": true,
			},
		},
		{
			typeCode: "bai-viet",
			slug: "kinh-te-so-tang-truong",
			title: "Kinh tế số tiếp tục tăng trưởng hai con số",
			fields: {
				"mo-ta": "Bài mẫu thuộc chuyên mục Kinh tế để kiểm tra danh sách và trang chi tiết.",
				"noi-dung":
					"<p>Bài viết mẫu thứ hai, dùng để nghiệm thu trang danh sách theo chuyên mục và bài liên quan trên frontend.</p>",
				"tac-gia": "Phóng viên kinh tế",
				"chuyen-muc": "kinh-te",
				"noi-bat": false,
			},
		},
		{
			typeCode: "trang-tinh",
			slug: "gioi-thieu",
			title: "Giới thiệu",
			fields: {
				"mo-ta": "Giới thiệu về tòa soạn và tôn chỉ hoạt động.",
				"noi-dung":
					"<p>Chúng tôi là đội ngũ báo chí độc lập, đưa tin nhanh và chính xác. Trang này là nội dung mẫu từ blueprint tin tức.</p>",
			},
		},
	],
	roles: [
		{
			code: "bien-tap",
			name: "Biên tập viên",
			permissions: [
				"content-cms.read",
				"content-cms.manage",
				"site-builder.read",
				"headless-api.read",
				"website-packs.read",
			],
		},
		{
			code: "phong-vien",
			name: "Phóng viên",
			permissions: ["content-cms.read", "content-cms.manage"],
		},
	],
	menu: [
		{ label: "Trang chủ", path: "/" },
		{ label: "Thời sự", path: "/chuyen-muc/thoi-su" },
		{ label: "Kinh tế", path: "/chuyen-muc/kinh-te" },
		{ label: "Văn hóa", path: "/chuyen-muc/van-hoa" },
		{ label: "Thể thao", path: "/chuyen-muc/the-thao" },
		{ label: "Công nghệ", path: "/chuyen-muc/cong-nghe" },
		{ label: "Giới thiệu", path: "/trang/gioi-thieu" },
	],
};

/**
 * PACK-03: ecommerce blueprint (bán hàng / mỹ phẩm). Commerce runs on
 * the EXISTING catalog-inventory, pos-sales, customer-crm, product-seo
 * and marketing-automation modules — no parallel shop modules are
 * created; the CMS only carries marketing content (banner, blog,
 * static pages, content categories).
 */
export const ECOMMERCE_BLUEPRINT: WebsiteBlueprint = {
	code: "ecommerce",
	name: "Website bán hàng / mỹ phẩm",
	version: "1.0.0",
	description:
		"Website thương mại điện tử trên MER Platform: tái dùng catalog/kho, POS bán hàng, CRM khách hàng, SEO sản phẩm và marketing automation hiện có của MER (không tạo module bán hàng trùng); CMS chỉ chứa nội dung marketing như banner, blog và trang tĩnh. Frontend dựng theo Figma của khách, admin dùng chung.",
	modules: [
		...CORE_WEBSITE_MODULES,
		"catalog-inventory",
		"pos-sales",
		"customer-crm",
		"product-seo",
		"marketing-automation",
	],
	contentTypes: [
		{
			code: "trang-tinh",
			name: "Trang tĩnh",
			fields: [
				{ key: "mo-ta", label: "Mô tả ngắn", type: "text", required: false },
				{ key: "noi-dung", label: "Nội dung", type: "richtext", required: true },
			],
		},
		{
			code: "banner",
			name: "Banner",
			fields: [
				{ key: "anh", label: "Ảnh banner", type: "media", required: true },
				{ key: "lien-ket", label: "Liên kết đích", type: "text", required: false },
				{ key: "thu-tu", label: "Thứ tự hiển thị", type: "number", required: false },
				{ key: "hien-thi", label: "Đang hiển thị", type: "boolean", required: false },
			],
		},
		{
			code: "bai-viet",
			name: "Bài viết blog",
			fields: [
				{ key: "mo-ta", label: "Mô tả ngắn", type: "text", required: true },
				{ key: "noi-dung", label: "Nội dung", type: "richtext", required: true },
				{ key: "anh-bia", label: "Ảnh bìa", type: "media", required: false },
				{ key: "tac-gia", label: "Tác giả", type: "text", required: false },
			],
		},
		{
			code: "danh-muc-noi-dung",
			name: "Danh mục nội dung",
			fields: [
				{ key: "mo-ta", label: "Mô tả", type: "text", required: false },
				{ key: "anh", label: "Ảnh đại diện", type: "media", required: false },
				{ key: "thu-tu", label: "Thứ tự hiển thị", type: "number", required: false },
			],
		},
	],
	theme: {
		colors: {
			primary: "#db2777",
			accent: "#f59e0b",
			background: "#fffafc",
			text: "#1f2937",
		},
		fontFamily: "Be Vietnam Pro, Inter, system-ui, sans-serif",
		fontSizeBase: 16,
		radius: 12,
		spacingUnit: 8,
	},
	sampleEntries: [
		{
			typeCode: "banner",
			slug: "khuyen-mai-ra-mat",
			title: "Khuyến mãi ra mắt — giảm đến 30%",
			fields: {
				anh: "https://mercms.shop/images/mer-wide-img-ecommerce-packing.svg",
				"lien-ket": "/san-pham",
				"thu-tu": 1,
				"hien-thi": true,
			},
		},
		{
			typeCode: "danh-muc-noi-dung",
			slug: "cham-soc-da",
			title: "Chăm sóc da",
			fields: {
				"mo-ta": "Kiến thức và sản phẩm chăm sóc da mỗi ngày.",
				anh: "https://mercms.shop/images/mer-img-cosmetics.svg",
				"thu-tu": 1,
			},
		},
		{
			typeCode: "bai-viet",
			slug: "quy-trinh-cham-soc-da-co-ban",
			title: "Quy trình chăm sóc da cơ bản cho người mới",
			fields: {
				"mo-ta": "Bài blog mẫu được seed từ blueprint ecommerce để nghiệm thu trang blog.",
				"noi-dung":
					"<p>Làm sạch, dưỡng ẩm và chống nắng là ba bước nền tảng. Nội dung mẫu này có thể sửa hoặc xóa trong admin dùng chung.</p>",
				"anh-bia": "https://mercms.shop/images/mer-wide-img-cosmetics.svg",
				"tac-gia": "Đội ngũ nội dung",
			},
		},
		{
			typeCode: "trang-tinh",
			slug: "chinh-sach-doi-tra",
			title: "Chính sách đổi trả",
			fields: {
				"mo-ta": "Điều kiện và quy trình đổi trả sản phẩm.",
				"noi-dung":
					"<p>Khách hàng được đổi trả trong 7 ngày nếu sản phẩm còn nguyên tem mác. Đây là trang mẫu từ blueprint ecommerce.</p>",
			},
		},
	],
	roles: [
		{
			code: "quan-ly-ban-hang",
			name: "Quản lý bán hàng",
			permissions: [
				"catalog-inventory.read",
				"catalog-inventory.manage",
				"pos-sales.read",
				"pos-sales.manage",
				"customer-crm.read",
				"content-cms.read",
				"content-cms.manage",
				"site-builder.read",
				"website-packs.read",
			],
		},
		{
			code: "cham-soc-khach-hang",
			name: "Chăm sóc khách hàng",
			permissions: [
				"customer-crm.read",
				"customer-crm.manage",
				"pos-sales.read",
				"content-cms.read",
			],
		},
	],
	menu: [
		{ label: "Trang chủ", path: "/" },
		{ label: "Sản phẩm", path: "/san-pham" },
		{ label: "Khuyến mãi", path: "/khuyen-mai" },
		{ label: "Blog", path: "/blog" },
		{ label: "Chính sách đổi trả", path: "/trang/chinh-sach-doi-tra" },
		{ label: "Liên hệ", path: "/lien-he" },
	],
};

/** Blueprints shipped with MER; custom ones register via the service. */
export const BUILT_IN_BLUEPRINTS: readonly WebsiteBlueprint[] = [
	NEWS_BLUEPRINT,
	ECOMMERCE_BLUEPRINT,
];
