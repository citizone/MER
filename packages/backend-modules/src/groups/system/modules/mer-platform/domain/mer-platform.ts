/**
 * MER Platform site administration domain.
 *
 * One module owns everything the public MER frontend (apps/web) and the
 * admin shell render but that used to be hard-coded in source: theme
 * (colours, logo, banner, hero image), home/static-page copy, articles,
 * projects, pricing plans, FAQs, menu/footer links, per-page SEO meta,
 * contact channels (Zalo/Messenger/Facebook/email) and the operational
 * switches that affect the running site (demo mode, announcement
 * banner, maintenance notice).
 *
 * Model: a per-tenant settings document with a draft and a published
 * snapshot (publishing copies draft -> published, so the public site
 * never sees half-edited settings), plus typed content items that move
 * draft -> published -> archived. The public read API only ever returns
 * the published snapshot and published items, addressed by the site key
 * the tenant claimed in its settings (unique across tenants), so the
 * public frontend needs no org id and no session.
 */

export type MerPlatformLocale = "vi" | "en";
export const MER_PLATFORM_LOCALES: readonly MerPlatformLocale[] = ["vi", "en"];

export type MerPlatformItemKind =
	| "page"
	| "article"
	| "project"
	| "pricing-plan"
	| "faq"
	| "menu-item"
	| "industry"
	| "seo"
	// The three-pillar structure: MER Tech catalogue, MER Ăn Vặt menu
	// and MER Rao Vặt classified listings — real records an admin
	// creates/publishes, never seeded with invented prices or stock.
	| "tech-product"
	| "food-item"
	| "classified-listing";

export const MER_PLATFORM_ITEM_KINDS: readonly MerPlatformItemKind[] = [
	"page",
	"article",
	"project",
	"pricing-plan",
	"faq",
	"menu-item",
	"industry",
	"seo",
	"tech-product",
	"food-item",
	"classified-listing",
];

/** Category vocabularies for the three commerce kinds (data.category). */
export const MER_PLATFORM_TECH_CATEGORIES: readonly string[] = [
	"linh-kien",
	"laptop",
	"pc-may-ban",
	"dien-thoai",
	"may-tinh-bang",
	"phu-kien",
];
export const MER_PLATFORM_FOOD_CATEGORIES: readonly string[] = [
	"an-vat",
	"do-an",
	"hai-san",
	"dac-san",
	"do-uong",
];
export const MER_PLATFORM_CLASSIFIED_CATEGORIES: readonly string[] = [
	"dien-tu",
	"xe-co",
	"nha-dat",
	"do-gia-dung",
	"thoi-trang",
	"viec-lam",
	"dich-vu",
	"khac",
];
export const MER_PLATFORM_STOCK_STATUSES: readonly string[] = [
	"in-stock",
	"low-stock",
	"out-of-stock",
	"preorder",
];
export const MER_PLATFORM_CONDITIONS: readonly string[] = [
	"new",
	"used",
	"refurbished",
];

export type MerPlatformItemStatus = "draft" | "published" | "archived";
export const MER_PLATFORM_ITEM_STATUSES: readonly MerPlatformItemStatus[] = [
	"draft",
	"published",
	"archived",
];

/** Allowed editorial transitions; anything else is INVALID_TRANSITION. */
export const MER_PLATFORM_ITEM_TRANSITIONS: Readonly<
	Record<MerPlatformItemStatus, readonly MerPlatformItemStatus[]>
> = {
	draft: ["published", "archived"],
	published: ["draft", "archived"],
	archived: ["draft"],
};

/**
 * Per-kind extra fields stored in item.data. Every key is validated at
 * the service boundary; unknown keys are rejected so a typo can never
 * silently persist dead configuration.
 */
export const MER_PLATFORM_ITEM_DATA_FIELDS: Readonly<
	Record<MerPlatformItemKind, readonly string[]>
> = {
	page: ["heroImageUrl", "ctaLabel", "ctaHref"],
	article: ["category", "coverImageUrl", "authorLabel", "tags"],
	project: ["clientLabel", "industry", "coverImageUrl", "liveUrl", "year"],
	"pricing-plan": [
		"priceLabel",
		"budgetMinMillionVnd",
		"budgetMaxMillionVnd",
		"weeksMin",
		"weeksMax",
		"popular",
		"features",
		"ctaLabel",
		"ctaHref",
	],
	faq: ["group"],
	"menu-item": ["href", "location", "parentSlug"],
	industry: [
		"variant",
		"tool",
		"heroNote",
		"benefits",
		"pains",
		"solutions",
		"checklist",
		"sideTitle",
		"coverImageUrl",
	],
	seo: ["path", "ogImageUrl", "canonicalUrl", "noIndex"],
	"tech-product": [
		"category",
		"brand",
		"priceVnd",
		"compareAtPriceVnd",
		"stockStatus",
		"condition",
		"warranty",
		"coverImageUrl",
		"tags",
		"featured",
	],
	"food-item": [
		"category",
		"priceVnd",
		"unit",
		"coverImageUrl",
		"tags",
		"featured",
		"available",
	],
	"classified-listing": [
		"category",
		"priceVnd",
		"area",
		"condition",
		"coverImageUrl",
		"tags",
		"featured",
		"sellerLabel",
		"contactPhone",
	],
};

export interface MerPlatformItem {
	id: string;
	tenantId: string;
	kind: MerPlatformItemKind;
	/** Unique within tenant + kind + locale. */
	slug: string;
	locale: MerPlatformLocale;
	title: string;
	summary: string;
	body: string;
	data: Record<string, unknown>;
	status: MerPlatformItemStatus;
	sortOrder: number;
	version: number;
	publishedAt?: number;
	createdBy?: string;
	updatedBy?: string;
	createdAt: number;
	updatedAt: number;
}

export interface MerPlatformTheme {
	primaryColor: string;
	accentColor: string;
	backgroundColor: string;
	logoUrl: string;
	bannerUrl: string;
	heroImageUrl: string;
}

export interface MerPlatformContact {
	zaloPhone: string;
	zaloUrl: string;
	messengerUrl: string;
	facebookUrl: string;
	email: string;
	hotline: string;
	addressVi: string;
	addressEn: string;
}

export interface MerPlatformHomeCopy {
	heroKickerVi: string;
	heroKickerEn: string;
	heroTitleVi: string;
	heroTitleEn: string;
	heroLeadVi: string;
	heroLeadEn: string;
	ctaLabelVi: string;
	ctaLabelEn: string;
	ctaHref: string;
}

export interface MerPlatformFooterCopy {
	textVi: string;
	textEn: string;
	copyrightVi: string;
	copyrightEn: string;
}

export interface MerPlatformOperations {
	demoEnabled: boolean;
	announcementEnabled: boolean;
	announcementVi: string;
	announcementEn: string;
	announcementHref: string;
	maintenanceEnabled: boolean;
	maintenanceVi: string;
	maintenanceEn: string;
}

export interface MerPlatformSeoDefaults {
	titleVi: string;
	titleEn: string;
	descriptionVi: string;
	descriptionEn: string;
	ogImageUrl: string;
}

/** The editable site document (one draft + one published snapshot). */
export interface MerPlatformSettingsDocument {
	/** Public site key claimed by this tenant, e.g. "mercms". */
	siteKey: string;
	domain: string;
	siteName: string;
	theme: MerPlatformTheme;
	contact: MerPlatformContact;
	home: MerPlatformHomeCopy;
	footer: MerPlatformFooterCopy;
	operations: MerPlatformOperations;
	seo: MerPlatformSeoDefaults;
}

export interface MerPlatformSettings {
	tenantId: string;
	draft: MerPlatformSettingsDocument;
	published?: MerPlatformSettingsDocument;
	/** Monotonic publish counter; 0 until first publish. */
	publishedVersion: number;
	publishedAt?: number;
	updatedBy?: string;
	createdAt: number;
	updatedAt: number;
}

export interface MerPlatformHistoryEntry {
	id: string;
	tenantId: string;
	action: string;
	objectType: "settings" | "item" | "submission" | "media";
	objectId: string;
	summary: string;
	actorId?: string;
	createdAt: number;
}

/**
 * Customer submissions inbox: what the public site's booking / contact /
 * cost-estimate / order / listing forms POST to the public API. One record per enquiry,
 * worked by the admin through new -> contacted -> closed (or cancelled).
 * `payload` carries the form-specific extras (estimate answers, chosen
 * package, branch count, ...) as a small validated object so new form
 * fields never need a schema change.
 */
export type MerPlatformSubmissionKind =
	| "booking"
	| "contact"
	| "estimate"
	// MER Tech / MER Ăn Vặt orders and MER Rao Vặt listing requests,
	// worked from the same admin inbox as the other enquiries.
	| "order"
	| "listing";
export const MER_PLATFORM_SUBMISSION_KINDS: readonly MerPlatformSubmissionKind[] =
	["booking", "contact", "estimate", "order", "listing"];

export type MerPlatformSubmissionStatus =
	| "new"
	| "contacted"
	| "closed"
	| "cancelled";
export const MER_PLATFORM_SUBMISSION_STATUSES: readonly MerPlatformSubmissionStatus[] =
	["new", "contacted", "closed", "cancelled"];

/** Allowed inbox transitions; anything else is INVALID_TRANSITION. */
export const MER_PLATFORM_SUBMISSION_TRANSITIONS: Readonly<
	Record<MerPlatformSubmissionStatus, readonly MerPlatformSubmissionStatus[]>
> = {
	new: ["contacted", "closed", "cancelled"],
	contacted: ["new", "closed", "cancelled"],
	closed: ["contacted"],
	cancelled: ["new"],
};

export type MerPlatformSubmissionChannel =
	| "web"
	| "zalo"
	| "messenger"
	| "facebook"
	| "phone"
	| "email"
	| "other";
export const MER_PLATFORM_SUBMISSION_CHANNELS: readonly MerPlatformSubmissionChannel[] =
	["web", "zalo", "messenger", "facebook", "phone", "email", "other"];

/**
 * P0-3MANG: which MER business line a submission belongs to —
 * platform (website systems), tech (MER Tech) or market (MER Ăn Vặt /
 * Rao Vặt). Derived server-side from kind + sourcePath + payload,
 * never trusted from the client beyond those validated fields.
 */
export type MerPlatformPillar = "platform" | "tech" | "market";
export const MER_PLATFORM_PILLARS: readonly MerPlatformPillar[] = [
	"platform",
	"tech",
	"market",
];

export interface MerPlatformSubmissionHistoryEntry {
	at: number;
	action: "created" | "status" | "note";
	from?: MerPlatformSubmissionStatus;
	to?: MerPlatformSubmissionStatus;
	note?: string;
	actorId?: string;
}

export interface MerPlatformSubmission {
	id: string;
	tenantId: string;
	kind: MerPlatformSubmissionKind;
	name: string;
	/** Normalised Vietnamese mobile, e.g. 0938788091. */
	phone: string;
	email: string;
	subject: string;
	message: string;
	/** YYYY-MM-DD the customer prefers (booking), "" when not given. */
	preferredDate: string;
	/** HH:MM the customer prefers (booking), "" when not given. */
	preferredTime: string;
	channel: MerPlatformSubmissionChannel;
	/** Site path the form was submitted from, e.g. /dat-lich-tu-van. */
	sourcePath: string;
	locale: MerPlatformLocale;
	payload: Record<string, unknown>;
	/** Business line derived at intake (absent on legacy rows). */
	pillar?: MerPlatformPillar;
	/** CRM lead captured from this submission, when capture succeeded. */
	crmLeadId?: string;
	/** CRM customer the lead belongs to (phone-deduped). */
	crmCustomerId?: string;
	/** Classifieds listing created from a listing submission (pending). */
	classifiedListingId?: string;
	classifiedListingSlug?: string;
	status: MerPlatformSubmissionStatus;
	/** Internal admin note; never exposed on the public API. */
	note: string;
	history: MerPlatformSubmissionHistoryEntry[];
	createdAt: number;
	updatedAt: number;
}

/**
 * Uploaded media assets (article/project covers, banners). Bytes live in
 * the same persistent snapshot store as the rest of the module, as a
 * base64 data URL, so no object-storage dependency is introduced; sizes
 * and counts are bounded in the service to keep the snapshot sane.
 * Public delivery is raw bytes at
 * GET /public/mer-platform/:siteKey/media/:id, which item
 * coverImageUrl / heroImageUrl / ogImageUrl fields can point at.
 */
export type MerPlatformMediaMime =
	| "image/png"
	| "image/jpeg"
	| "image/webp"
	| "image/svg+xml";
export const MER_PLATFORM_MEDIA_MIMES: readonly MerPlatformMediaMime[] = [
	"image/png",
	"image/jpeg",
	"image/webp",
	"image/svg+xml",
];

export interface MerPlatformMediaAsset {
	id: string;
	tenantId: string;
	filename: string;
	mime: MerPlatformMediaMime;
	/** Decoded byte size. */
	size: number;
	/** data:<mime>;base64,... — the stored bytes. */
	dataUrl: string;
	altVi: string;
	altEn: string;
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

export const MER_PLATFORM_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MER_PLATFORM_SITE_KEY_PATTERN = /^[a-z0-9][a-z0-9-]{1,62}$/;
export const MER_PLATFORM_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

/**
 * Default document mirroring the public site as shipped in apps/web, so
 * seeding a tenant changes nothing visually until an admin edits it.
 * Contact channels are the public ones the owner supplied for the site.
 */
export function defaultMerPlatformSettings(): MerPlatformSettingsDocument {
	return {
		siteKey: "mercms",
		domain: "mercms.shop",
		siteName: "MER Platform",
		theme: {
			primaryColor: "#3b2416",
			accentColor: "#d6b36a",
			backgroundColor: "#f7f1e6",
			logoUrl: "/images/mer-badge.svg",
			bannerUrl: "",
			heroImageUrl: "/images/mer-poster-backend.svg",
		},
		contact: {
			zaloPhone: "0938788091",
			zaloUrl: "https://zalo.me/0938788091",
			messengerUrl: "https://m.me/subin.subin.90",
			facebookUrl: "https://www.facebook.com/subin.subin.90",
			email: "",
			hotline: "093.878.8091",
			addressVi: "Sài Gòn — gặp trực tiếp tại đây",
			addressEn: "Saigon — meet in person here",
		},
		home: {
			heroKickerVi: "MER Platform 2.0 — một nền tảng, hai mục tiêu",
			heroKickerEn: "MER Platform 2.0 — one platform, two goals",
			heroTitleVi: "Backend chắc, website nhanh",
			heroTitleEn: "Strong backend, fast website",
			heroLeadVi:
				"MER là nền tảng để dựng mọi loại website cho khách — tin tức, thương mại điện tử, bất động sản, đăng tin, mỹ phẩm, bán lẻ & ERP — trên cùng một lõi CORE, không xây lại admin cho từng dự án.",
			heroLeadEn:
				"MER is the platform for building every kind of customer website — news, e-commerce, real estate, classifieds, beauty, retail & ERP — on one CORE, without rebuilding the admin for each project.",
			ctaLabelVi: "Ước tính chi phí",
			ctaLabelEn: "Estimate the cost",
			ctaHref: "/uoc-tinh-chi-phi",
		},
		footer: {
			textVi: "Backend chắc · Website nhanh · Code tay theo Figma",
			textEn: "Strong backend · Fast website · Hand-coded from Figma",
			copyrightVi: "MER Platform — Leader team dev MER",
			copyrightEn: "MER Platform — MER dev team Leader",
		},
		operations: {
			demoEnabled: true,
			announcementEnabled: false,
			announcementVi: "",
			announcementEn: "",
			announcementHref: "",
			maintenanceEnabled: false,
			maintenanceVi: "",
			maintenanceEn: "",
		},
		seo: {
			titleVi: "MER Platform — Backend chắc, website nhanh",
			titleEn: "MER Platform — Strong backend, fast website",
			descriptionVi:
				"MER Platform: một nền tảng dựng mọi loại website cho khách — CORE bắt buộc, pack ngành, module chọn thêm và frontend riêng theo Figma. Backend chắc, website nhanh, không WordPress, code tay 100%.",
			descriptionEn:
				"MER Platform: one platform for every customer website — mandatory CORE, industry packs, optional modules and a bespoke Figma frontend. Strong backend, fast website, no WordPress, 100% hand-coded.",
			ogImageUrl: "https://mercms.shop/images/mer-poster-backend.svg",
		},
	};
}
