/**
 * Classifieds domain (CLS-01/02/03/05/07): tin đăng / rao vặt trên
 * MER Platform Framework.
 *
 * A tenant (site) defines listing categories, each with its own
 * attribute schema (xe cộ có năm sản xuất, bất động sản có diện
 * tích…); posters submit listings validated against that schema,
 * moderators approve or reject them, and approved listings live for
 * 30 days with renew/refresh/hide lifecycle controls. Anti-spam
 * rules (duplicate detection, pending cap, poster blocks, violation
 * reports) keep the board usable without a separate moderation
 * system per customer.
 *
 * Listing lifecycle (CLS-03):
 *   pending  -> approved   (duyệt; expiresAt = duyệt + 30 ngày)
 *   pending  -> rejected   (từ chối, bắt buộc lý do)
 *   approved -> hidden     (ẩn)  -> approved (hiện lại)
 *   approved/hidden -> expired   (tự nhận diện khi qua expiresAt)
 *   expired/approved/hidden -> gia hạn +30 ngày
 */
import {
	CORE_WEBSITE_MODULES,
	type WebsiteBlueprint,
} from "../../website-packs/domain/website-packs";

/** Attribute types a category schema may declare (CLS-01). */
export type CategoryAttributeType = "text" | "number" | "select" | "boolean";

export const CATEGORY_ATTRIBUTE_TYPES: readonly CategoryAttributeType[] = [
	"text",
	"number",
	"select",
	"boolean",
];

export interface CategoryAttribute {
	/** Slug key used in listing.attributes, unique within the category. */
	key: string;
	label: string;
	type: CategoryAttributeType;
	required: boolean;
	/** Allowed values; mandatory and non-empty for select attributes. */
	options?: string[];
}

/** CLS-01: listing category with its own attribute schema. */
export interface ListingCategory {
	id: string;
	tenantId: string;
	/** Slug code, unique within the tenant. */
	code: string;
	name: string;
	/** Parent category code in the same tenant, when nested. */
	parentCode?: string;
	attributes: CategoryAttribute[];
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

export type ListingStatus =
	"pending" | "approved" | "rejected" | "expired" | "hidden";

export const LISTING_STATUSES: readonly ListingStatus[] = [
	"pending",
	"approved",
	"rejected",
	"expired",
	"hidden",
];

/** CLS-02: one classified listing. */
export interface Listing {
	id: string;
	tenantId: string;
	/**
	 * P0-3MANG: public permalink slug (slugified title + short id),
	 * assigned at creation. Legacy listings without one get the same
	 * deterministic slug derived on public read, so old rows keep a
	 * stable public URL without a data migration.
	 */
	slug?: string;
	categoryCode: string;
	title: string;
	description: string;
	/** Asking price in VND; absent means "liên hệ". */
	priceVnd?: number;
	province: string;
	images: string[];
	/** Values keyed by the category's attribute definitions. */
	attributes: Record<string, unknown>;
	posterId: string;
	/** Display name the poster gave on the public form, when known. */
	posterName?: string;
	/** Normalized Vietnamese mobile (0xxxxxxxxx). */
	posterPhone: string;
	/** Public submission that created this listing, when it came via the site form. */
	sourceSubmissionId?: string;
	status: ListingStatus;
	rejectReason?: string;
	approvedAt?: number;
	approvedBy?: string;
	rejectedAt?: number;
	rejectedBy?: string;
	/** Approved listings expire 30 days after approval/renewal. */
	expiresAt?: number;
	/** Last refresh (bump) time; refresh is capped at once per 24h. */
	refreshedAt?: number;
	hiddenAt?: number;
	createdAt: number;
	updatedAt: number;
}

export type ReportStatus = "open" | "resolved" | "dismissed";

export const REPORT_STATUSES: readonly ReportStatus[] = [
	"open",
	"resolved",
	"dismissed",
];

/** CLS-05: violation report against a listing. */
export interface ListingReport {
	id: string;
	tenantId: string;
	listingId: string;
	reporterId: string;
	reason: string;
	status: ReportStatus;
	resolvedAt?: number;
	resolvedBy?: string;
	resolutionNote?: string;
	createdAt: number;
	updatedAt: number;
}

/** CLS-05: poster block; a blocked poster cannot post new listings. */
export interface PosterBlock {
	tenantId: string;
	posterId: string;
	blocked: boolean;
	reason?: string;
	blockedAt?: number;
	blockedBy?: string;
	updatedAt: number;
}

/**
 * P0-3MANG: the MER Rao Vặt public category vocabulary (mirrors the
 * CMS classified-listing categories). Public posting ensures these
 * exist for the site tenant so the form works before an admin has
 * curated categories; existing tenant categories are never touched.
 */
export const PUBLIC_CLASSIFIED_CATEGORIES: readonly {
	code: string;
	name: string;
}[] = [
	{ code: "dien-tu", name: "Điện tử" },
	{ code: "xe-co", name: "Xe cộ" },
	{ code: "nha-dat", name: "Nhà đất" },
	{ code: "do-gia-dung", name: "Đồ gia dụng" },
	{ code: "thoi-trang", name: "Thời trang" },
	{ code: "viec-lam", name: "Việc làm" },
	{ code: "dich-vu", name: "Dịch vụ" },
	{ code: "khac", name: "Khác" },
];

/** Approved listing lifetime before it auto-expires (CLS-03). */
export const LISTING_TTL_DAYS = 30;
export const LISTING_TTL_MS = LISTING_TTL_DAYS * 24 * 60 * 60 * 1000;
/** Refresh (làm mới) is allowed at most once per 24 hours (CLS-03). */
export const REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000;
/** Duplicate window: same poster + normalized title + price (CLS-05). */
export const DUPLICATE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
/** Max listings one poster may have waiting for moderation (CLS-05). */
export const MAX_PENDING_PER_POSTER = 10;

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ATTRIBUTE_KEY_PATTERN = /^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/;

/**
 * CLS-07: classifieds website blueprint in the PACK-01 format — CORE
 * website floor + classifieds + customer-crm (poster/customer data)
 * + platform-seo; the CMS only carries marketing content (static
 * pages, banners, blog). Registered into WebsitePacksService by the
 * classifieds module when that service is injectable.
 */
export const CLASSIFIEDS_BLUEPRINT: WebsiteBlueprint = {
	code: "classifieds",
	name: "Website đăng tin / rao vặt",
	version: "1.0.0",
	description:
		"Trang đăng tin rao vặt trên MER Platform: danh mục tin với thuộc tính riêng theo ngành, kiểm duyệt tin, vòng đời hết hạn/gia hạn/làm mới và chống spam của module classifieds; khách hàng/người đăng quản lý qua CRM hiện có, SEO nền tảng cho trang tin. CMS chỉ chứa nội dung marketing như trang tĩnh, banner và bài viết. Frontend dựng theo Figma của khách, admin dùng chung.",
	modules: [
		...CORE_WEBSITE_MODULES,
		"classifieds",
		"customer-crm",
		"platform-seo",
	],
	contentTypes: [
		{
			code: "trang-tinh",
			name: "Trang tĩnh",
			fields: [
				{
					key: "mo-ta",
					label: "Mô tả ngắn",
					type: "text",
					required: false,
				},
				{
					key: "noi-dung",
					label: "Nội dung",
					type: "richtext",
					required: true,
				},
			],
		},
		{
			code: "banner",
			name: "Banner",
			fields: [
				{
					key: "anh",
					label: "Ảnh banner",
					type: "media",
					required: true,
				},
				{
					key: "lien-ket",
					label: "Liên kết đích",
					type: "text",
					required: false,
				},
				{
					key: "thu-tu",
					label: "Thứ tự hiển thị",
					type: "number",
					required: false,
				},
				{
					key: "hien-thi",
					label: "Đang hiển thị",
					type: "boolean",
					required: false,
				},
			],
		},
		{
			code: "bai-viet",
			name: "Bài viết",
			fields: [
				{
					key: "mo-ta",
					label: "Mô tả ngắn",
					type: "text",
					required: true,
				},
				{
					key: "noi-dung",
					label: "Nội dung",
					type: "richtext",
					required: true,
				},
				{
					key: "anh-bia",
					label: "Ảnh bìa",
					type: "media",
					required: false,
				},
				{
					key: "tac-gia",
					label: "Tác giả",
					type: "text",
					required: false,
				},
			],
		},
	],
	theme: {
		colors: {
			primary: "#ea580c",
			accent: "#0284c7",
			background: "#fffaf5",
			text: "#1f2937",
		},
		fontFamily: "Be Vietnam Pro, Inter, system-ui, sans-serif",
		fontSizeBase: 16,
		radius: 8,
		spacingUnit: 8,
	},
	sampleEntries: [
		{
			typeCode: "banner",
			slug: "dang-tin-mien-phi",
			title: "Đăng tin miễn phí — tiếp cận hàng nghìn người mua",
			fields: {
				anh: "https://mercms.shop/images/mer-wide-img-classifieds.svg",
				"lien-ket": "/dang-tin",
				"thu-tu": 1,
				"hien-thi": true,
			},
		},
		{
			typeCode: "bai-viet",
			slug: "meo-dang-tin-hieu-qua",
			title: "Mẹo đăng tin hiệu quả: ảnh rõ, giá thật, mô tả đủ",
			fields: {
				"mo-ta":
					"Bài viết mẫu được seed từ blueprint classifieds để nghiệm thu trang blog.",
				"noi-dung":
					"<p>Tin có ảnh rõ nét, giá minh bạch và mô tả đầy đủ luôn được duyệt nhanh và nhiều người xem hơn. Nội dung mẫu này có thể sửa hoặc xóa trong admin dùng chung.</p>",
				"anh-bia":
					"https://mercms.shop/images/mer-img-classifieds.svg",
				"tac-gia": "Đội ngũ vận hành",
			},
		},
		{
			typeCode: "trang-tinh",
			slug: "quy-dinh-dang-tin",
			title: "Quy định đăng tin",
			fields: {
				"mo-ta": "Quy định nội dung và kiểm duyệt tin đăng.",
				"noi-dung":
					"<p>Tin đăng phải đúng danh mục, không trùng lặp và không chứa nội dung vi phạm pháp luật. Đây là trang mẫu từ blueprint classifieds.</p>",
			},
		},
	],
	roles: [
		{
			code: "kiem-duyet",
			name: "Kiểm duyệt viên",
			permissions: [
				"classifieds.read",
				"classifieds.manage",
				"customer-crm.read",
				"content-cms.read",
			],
		},
		{
			code: "quan-tri-noi-dung",
			name: "Quản trị nội dung",
			permissions: [
				"classifieds.read",
				"classifieds.manage",
				"content-cms.read",
				"content-cms.manage",
				"site-builder.read",
				"website-packs.read",
			],
		},
	],
	menu: [
		{ label: "Trang chủ", path: "/" },
		{ label: "Danh mục tin", path: "/danh-muc" },
		{ label: "Đăng tin", path: "/dang-tin" },
		{ label: "Tin của tôi", path: "/tin-cua-toi" },
		{ label: "Bài viết", path: "/bai-viet" },
		{ label: "Quy định đăng tin", path: "/trang/quy-dinh-dang-tin" },
	],
};
