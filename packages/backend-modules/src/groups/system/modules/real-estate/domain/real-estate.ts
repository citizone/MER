/**
 * Real estate domain (RE-01/02/03/05/07): projects, properties,
 * sale/rent listings and interested-customer leads for real-estate
 * websites on the MER Platform Framework.
 *
 * A property is the physical asset (unique code per tenant); a listing
 * is one publication of that asset for sale or rent with its own price,
 * moderation state, featured package and expiry. Search (RE-03) only
 * ever returns approved, unexpired listings, featured first.
 *
 * Leads (RE-05) are stored in this module with a care workflow. The
 * `crmLeadId` field is the seam to customer-crm: when the CRM sync is
 * wired, the external lead id is linked here — this module never
 * writes into CRM tables directly.
 *
 * RE-07: REAL_ESTATE_BLUEPRINT is a WebsiteBlueprint (PACK-01 format)
 * so a real-estate site is provisioned like news/ecommerce — CORE
 * website + this module + customer-crm + platform-seo, CMS carrying
 * only marketing content. No admin is rebuilt per customer.
 */
import {
	CORE_WEBSITE_MODULES,
	type WebsiteBlueprint,
} from "../../website-packs/domain/website-packs";

// ── RE-01: projects & properties ───────────────────────────────────

export type ProjectStatus =
	"sap-mo-ban" | "dang-mo-ban" | "dang-xay-dung" | "da-ban-giao" | "tam-dung";

export const PROJECT_STATUSES: readonly ProjectStatus[] = [
	"sap-mo-ban",
	"dang-mo-ban",
	"dang-xay-dung",
	"da-ban-giao",
	"tam-dung",
];

export interface RealEstateProject {
	id: string;
	tenantId: string;
	/** Unique within the tenant. */
	code: string;
	name: string;
	developer?: string;
	province: string;
	district: string;
	status: ProjectStatus;
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

export type PropertyType =
	"can-ho" | "nha-pho" | "dat-nen" | "biet-thu" | "van-phong" | "mat-bang";

export const PROPERTY_TYPES: readonly PropertyType[] = [
	"can-ho",
	"nha-pho",
	"dat-nen",
	"biet-thu",
	"van-phong",
	"mat-bang",
];

export type LegalStatus =
	"so-do" | "so-hong" | "hop-dong" | "dang-cho-so" | "khac";

export const LEGAL_STATUSES: readonly LegalStatus[] = [
	"so-do",
	"so-hong",
	"hop-dong",
	"dang-cho-so",
	"khac",
];

export type PropertyDirection =
	| "dong"
	| "tay"
	| "nam"
	| "bac"
	| "dong-nam"
	| "dong-bac"
	| "tay-nam"
	| "tay-bac";

export const PROPERTY_DIRECTIONS: readonly PropertyDirection[] = [
	"dong",
	"tay",
	"nam",
	"bac",
	"dong-nam",
	"dong-bac",
	"tay-nam",
	"tay-bac",
];

export interface Property {
	id: string;
	tenantId: string;
	/** Unique within the tenant. */
	code: string;
	title: string;
	/** Optional project this property belongs to (project code). */
	projectCode?: string;
	type: PropertyType;
	province: string;
	district: string;
	ward?: string;
	address?: string;
	lat?: number;
	lng?: number;
	areaM2: number;
	bedrooms?: number;
	bathrooms?: number;
	legalStatus: LegalStatus;
	direction?: PropertyDirection;
	/** Media URLs (http/https). */
	media: string[];
	/** Reference price in VND, >= 0. */
	priceVnd: number;
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

// ── RE-02: listings ────────────────────────────────────────────────

export type ListingKind = "ban" | "cho-thue";

export const LISTING_KINDS: readonly ListingKind[] = ["ban", "cho-thue"];

export type ListingStatus =
	"draft" | "pending" | "approved" | "rejected" | "expired" | "hidden";

export const LISTING_STATUSES: readonly ListingStatus[] = [
	"draft",
	"pending",
	"approved",
	"rejected",
	"expired",
	"hidden",
];

export interface PropertyListing {
	id: string;
	tenantId: string;
	propertyCode: string;
	kind: ListingKind;
	/** Listing price in VND, >= 0 (defaults to the property price). */
	priceVnd: number;
	status: ListingStatus;
	/** Featured package: featured while this is in the future. */
	featuredUntil?: number;
	/** Past this instant an approved/pending listing reads as expired. */
	expiresAt: number;
	rejectReason?: string;
	approvedAt?: number;
	approvedBy?: string;
	/** Status held before lazy expiry, restored on renewal. */
	statusBeforeExpiry?: ListingStatus;
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

/** RE-03 search row: the listing plus its property, featured flagged. */
export interface ListingSearchItem extends PropertyListing {
	featured: boolean;
	property: Property;
}

// ── RE-05: interested-customer leads ───────────────────────────────

export type LeadStatus =
	"new" | "contacted" | "viewing" | "negotiating" | "closed" | "lost";

export const LEAD_STATUSES: readonly LeadStatus[] = [
	"new",
	"contacted",
	"viewing",
	"negotiating",
	"closed",
	"lost",
];

/** Allowed care-workflow transitions; anything else is refused. */
export const LEAD_TRANSITIONS: Readonly<
	Record<LeadStatus, readonly LeadStatus[]>
> = {
	new: ["contacted", "lost"],
	contacted: ["viewing", "negotiating", "lost"],
	viewing: ["negotiating", "contacted", "lost"],
	negotiating: ["closed", "viewing", "lost"],
	closed: [],
	lost: ["new"],
};

export interface RealEstateLead {
	id: string;
	tenantId: string;
	listingId?: string;
	propertyCode?: string;
	name: string;
	/** Normalized Vietnamese mobile (0xxxxxxxxx). */
	phone: string;
	email?: string;
	message?: string;
	status: LeadStatus;
	/**
	 * Seam to customer-crm: id of the mirrored CRM lead once the sync
	 * is wired. Stored here only; CRM itself is not modified.
	 */
	crmLeadId?: string;
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

/** Project/property code: letters, digits, dash, underscore. */
export const REAL_ESTATE_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

// ── RE-07: real-estate website blueprint ───────────────────────────

/**
 * Blueprint 'real-estate' in the PACK-01 WebsiteBlueprint format:
 * CORE website + real-estate + customer-crm + platform-seo. Listings
 * and leads live in this module / CRM; the CMS only carries marketing
 * content (static pages, articles, featured projects).
 */
export const REAL_ESTATE_BLUEPRINT: WebsiteBlueprint = {
	code: "real-estate",
	name: "Website bất động sản",
	version: "1.0.0",
	description:
		"Website bất động sản trên MER Platform: dự án, bất động sản, tin đăng bán/cho thuê có duyệt và gói nổi bật, tìm kiếm theo khu vực/giá/diện tích, khách quan tâm nối CRM. CMS chỉ chứa trang tĩnh, bài viết và dự án nổi bật; frontend dựng theo Figma của khách, admin dùng chung.",
	modules: [
		...CORE_WEBSITE_MODULES,
		"real-estate",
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
		{
			code: "du-an-noi-bat",
			name: "Dự án nổi bật",
			fields: [
				{
					key: "ma-du-an",
					label: "Mã dự án",
					type: "text",
					required: true,
				},
				{
					key: "mo-ta",
					label: "Mô tả ngắn",
					type: "text",
					required: true,
				},
				{
					key: "anh",
					label: "Ảnh đại diện",
					type: "media",
					required: false,
				},
				{
					key: "thu-tu",
					label: "Thứ tự hiển thị",
					type: "number",
					required: false,
				},
			],
		},
	],
	theme: {
		colors: {
			primary: "#0f766e",
			accent: "#b45309",
			background: "#ffffff",
			text: "#111827",
		},
		fontFamily: "Be Vietnam Pro, Inter, system-ui, sans-serif",
		fontSizeBase: 16,
		radius: 8,
		spacingUnit: 8,
	},
	sampleEntries: [
		{
			typeCode: "trang-tinh",
			slug: "gioi-thieu",
			title: "Giới thiệu",
			fields: {
				"mo-ta": "Giới thiệu về sàn giao dịch bất động sản.",
				"noi-dung":
					"<p>Chúng tôi kết nối người mua, người bán và chủ đầu tư với thông tin minh bạch. Trang này là nội dung mẫu từ blueprint bất động sản.</p>",
			},
		},
		{
			typeCode: "bai-viet",
			slug: "kinh-nghiem-mua-can-ho",
			title: "Kinh nghiệm mua căn hộ cho người lần đầu",
			fields: {
				"mo-ta":
					"Bài viết mẫu về pháp lý, tài chính và vị trí khi mua căn hộ.",
				"noi-dung":
					"<p>Kiểm tra pháp lý, khả năng tài chính và hạ tầng xung quanh trước khi đặt cọc. Nội dung mẫu này có thể sửa hoặc xóa trong admin dùng chung.</p>",
				"tac-gia": "Đội ngũ tư vấn",
			},
		},
		{
			typeCode: "du-an-noi-bat",
			slug: "du-an-mau",
			title: "Dự án mẫu",
			fields: {
				"ma-du-an": "DU-AN-MAU",
				"mo-ta": "Dự án nổi bật mẫu, thay bằng dự án thật của khách.",
				"thu-tu": 1,
			},
		},
	],
	roles: [
		{
			code: "moi-gioi",
			name: "Môi giới",
			permissions: [
				"real-estate.read",
				"real-estate.manage",
				"customer-crm.read",
				"customer-crm.manage",
				"content-cms.read",
			],
		},
		{
			code: "quan-ly-san",
			name: "Quản lý sàn",
			permissions: [
				"real-estate.read",
				"real-estate.manage",
				"customer-crm.read",
				"customer-crm.manage",
				"content-cms.read",
				"content-cms.manage",
				"site-builder.read",
				"website-packs.read",
			],
		},
	],
	menu: [
		{ label: "Trang chủ", path: "/" },
		{ label: "Mua bán", path: "/mua-ban" },
		{ label: "Cho thuê", path: "/cho-thue" },
		{ label: "Dự án", path: "/du-an" },
		{ label: "Tin tức", path: "/tin-tuc" },
		{ label: "Liên hệ", path: "/lien-he" },
	],
};
