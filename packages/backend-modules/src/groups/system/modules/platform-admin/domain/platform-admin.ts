import type { PackageTier } from "../../../../../module-catalog";

/**
 * Platform administration domain (CORE-01 + CORE-06). This module is
 * the platform operator's surface: it lives OUTSIDE any tenant scope —
 * tenants are its objects, not its caller context. A tenant record is
 * the registry entry every org-scoped route resolves to: the tenant id
 * is the orgId of the `/orgs/:orgId/...` surface, the slug is the
 * human-facing unique handle the CORE-01 card asks for.
 */

/** Permission strings of the platform surface, distinct from tenant roles. */
export const PLATFORM_PERMISSIONS = {
	/** Read tenants and their branding from the platform console. */
	tenantsRead: "platform.tenants.read",
	/** Provision, suspend, activate tenants; change branding. */
	tenantsManage: "platform.tenants.manage",
	/** Tenant-side read of the tenant's own branding (theming). */
	brandingRead: "platform-admin.branding.read",
	/** PADM-UP26: request/start/end a consented support session. */
	supportManage: "platform.support.manage",
	/** PADM-UP26: tenant-side grant/decline/revoke of support consent. */
	supportConsent: "platform-admin.support.consent",
} as const;

export type PlatformTenantStatus = "active" | "suspended";

export interface PlatformTenant {
	/** Org id used by every org-scoped route (UUID). */
	id: string;
	/** Unique human-facing handle, e.g. "cua-hang-abc". */
	slug: string;
	name: string;
	status: PlatformTenantStatus;
	packageTier: PackageTier;
	/** First owner account (user-accounts id) created at provisioning. */
	ownerAccountId: string;
	ownerEmail: string;
	/** Idempotency key of the provisioning call that created the tenant. */
	provisioningKey: string;
	createdAt: number;
	updatedAt: number;
}

/**
 * Per-tenant branding (CORE-06): the limited token set a tenant may
 * theme with — logo, display name and two colours — plus the locale
 * basics (timezone, language) and an optional industry template
 * reference. Branding is data only: it never forks code per tenant.
 * `version` starts at 1 and increases on every accepted change.
 */
export interface TenantBranding {
	tenantId: string;
	appName: string;
	logoUrl?: string;
	/** Normalized #RRGGBB, uppercase. */
	primaryColor: string;
	/** Normalized #RRGGBB, uppercase. */
	accentColor: string;
	timezone: string;
	locale: string;
	/** Industry template the tenant was provisioned with (ID reference). */
	industryTemplateId?: string;
	version: number;
	updatedAt: number;
}

/** MER defaults a tenant starts with before anyone themes it. */
export const DEFAULT_BRANDING = {
	primaryColor: "#6F4E37",
	accentColor: "#E4572E",
	timezone: "Asia/Ho_Chi_Minh",
	locale: "vi-VN",
} as const;

/** Same shape the platform TenantContext accepts for tenant ids/slugs. */
export const TENANT_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;

const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function isHexColor(value: unknown): value is string {
	return typeof value === "string" && HEX_COLOR_PATTERN.test(value.trim());
}

/** Expands #RGB to #RRGGBB and uppercases; input must satisfy isHexColor. */
export function normalizeHexColor(value: string): string {
	const hex = value.trim().slice(1).toUpperCase();
	if (hex.length === 3)
		return `#${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`;
	return `#${hex}`;
}

/** A logo must be an absolute http(s) URL — never a relative path or data URI. */
export function isValidLogoUrl(value: unknown): value is string {
	if (typeof value !== "string" || value.trim().length === 0) return false;
	try {
		const url = new URL(value.trim());
		return url.protocol === "http:" || url.protocol === "https:";
	} catch {
		return false;
	}
}

const LOCALE_PATTERN = /^[a-z]{2,3}(?:-[A-Z]{2})?$/;

export function isValidLocale(value: unknown): value is string {
	return typeof value === "string" && LOCALE_PATTERN.test(value.trim());
}

export function isValidTimezone(value: unknown): value is string {
	if (typeof value !== "string" || value.trim().length === 0) return false;
	try {
		new Intl.DateTimeFormat("en-US", { timeZone: value.trim() });
		return true;
	} catch {
		return false;
	}
}

// ── PADM-UP26: industry sample-store templates ────────────────────────

/**
 * PADM-UP26: one industry sample-store template. Provisioning from a
 * template creates the tenant + first owner through the existing
 * CORE-01 flow and applies the template branding in the same call, so
 * a sample store is usable within minutes. Seeding sample catalogue /
 * orders into the owning modules is NOT done here (that data belongs
 * to catalog/POS and their seeders) — those steps stay explicit
 * `pending` checklist items instead of fabricated data.
 */
export interface IndustryTemplate {
	id: string;
	/** Vietnamese display name shown in the platform console. */
	name: string;
	/** Locale key (mer.system.industryTemplate.*) for `name`. */
	nameKey: string;
	description: string;
	/** Locale key (mer.system.industryTemplate.*) for `description`. */
	descriptionKey: string;
	recommendedPackageTier: PackageTier;
	branding: { primaryColor: string; accentColor: string };
	/** Setup steps after provisioning; `moduleHint` is advisory only. */
	setupChecklist: readonly {
		key: string;
		label: string;
		/** Locale key (mer.system.setupChecklist.*) for `label`. */
		labelKey: string;
		moduleHint?: string;
	}[];
}

const COMMON_CHECKLIST = [
	{
		key: "sample-catalog",
		label: "Nhập danh mục hàng mẫu theo ngành",
		labelKey: "mer.system.setupChecklist.sampleCatalog",
		moduleHint: "catalog-inventory",
	},
	{
		key: "payment-setup",
		label: "Cấu hình phương thức thanh toán",
		labelKey: "mer.system.setupChecklist.paymentSetup",
		moduleHint: "pos-sales",
	},
	{
		key: "staff-invites",
		label: "Mời nhân viên vào gian hàng",
		labelKey: "mer.system.setupChecklist.staffInvites",
		moduleHint: "user-accounts",
	},
] as const;

export const INDUSTRY_TEMPLATES: readonly IndustryTemplate[] = [
	{
		id: "retail-general",
		name: "Bán lẻ tổng hợp",
		nameKey: "mer.system.industryTemplate.retailGeneral",
		description:
			"Cửa hàng bán lẻ đa ngành: POS, kho, khách hàng thân thiết.",
		descriptionKey: "mer.system.industryTemplate.retailGeneralDescription",
		recommendedPackageTier: "starter",
		branding: { primaryColor: "#6F4E37", accentColor: "#E4572E" },
		setupChecklist: COMMON_CHECKLIST,
	},
	{
		id: "fashion",
		name: "Thời trang",
		nameKey: "mer.system.industryTemplate.fashion",
		description:
			"Shop thời trang: biến thể size/màu, đổi trả, khuyến mãi theo mùa.",
		descriptionKey: "mer.system.industryTemplate.fashionDescription",
		recommendedPackageTier: "growth",
		branding: { primaryColor: "#1F2430", accentColor: "#C9A227" },
		setupChecklist: [
			{
				key: "size-color-variants",
				label: "Tạo biến thể size/màu cho sản phẩm mẫu",
				labelKey: "mer.system.setupChecklist.sizeColorVariants",
				moduleHint: "catalog-inventory",
			},
			...COMMON_CHECKLIST,
		],
	},
	{
		id: "grocery-convenience",
		name: "Tạp hóa / tiện lợi",
		nameKey: "mer.system.industryTemplate.groceryConvenience",
		description:
			"Tạp hóa và cửa hàng tiện lợi: mã vạch, hạn dùng, bán nhanh tại quầy.",
		descriptionKey:
			"mer.system.industryTemplate.groceryConvenienceDescription",
		recommendedPackageTier: "starter",
		branding: { primaryColor: "#1B7A43", accentColor: "#F2B705" },
		setupChecklist: [
			{
				key: "barcode-labels",
				label: "In tem mã vạch cho hàng mẫu",
				labelKey: "mer.system.setupChecklist.barcodeLabels",
				moduleHint: "catalog-inventory",
			},
			...COMMON_CHECKLIST,
		],
	},
	{
		id: "cafe-fnb",
		name: "Cà phê / F&B",
		nameKey: "mer.system.industryTemplate.cafeFnb",
		description: "Quán cà phê, nhà hàng nhỏ: thực đơn, bàn, trạm bếp.",
		descriptionKey: "mer.system.industryTemplate.cafeFnbDescription",
		recommendedPackageTier: "growth",
		branding: { primaryColor: "#4B2E2B", accentColor: "#D98E4A" },
		setupChecklist: [
			{
				key: "menu-tables",
				label: "Dựng thực đơn và sơ đồ bàn mẫu",
				labelKey: "mer.system.setupChecklist.menuTables",
				moduleHint: "fnb-kitchen",
			},
			...COMMON_CHECKLIST,
		],
	},
	{
		id: "cosmetics",
		name: "Mỹ phẩm",
		nameKey: "mer.system.industryTemplate.cosmetics",
		description: "Shop mỹ phẩm: tư vấn theo loại da, combo, tích điểm.",
		descriptionKey: "mer.system.industryTemplate.cosmeticsDescription",
		recommendedPackageTier: "growth",
		branding: { primaryColor: "#8E4A6B", accentColor: "#E8B4C8" },
		setupChecklist: COMMON_CHECKLIST,
	},
	{
		id: "electronics",
		name: "Điện máy / điện tử",
		nameKey: "mer.system.industryTemplate.electronics",
		description: "Cửa hàng điện tử: seri/IMEI, bảo hành, trả góp.",
		descriptionKey: "mer.system.industryTemplate.electronicsDescription",
		recommendedPackageTier: "business",
		branding: { primaryColor: "#123A6D", accentColor: "#1FA2C9" },
		setupChecklist: [
			{
				key: "warranty-policy",
				label: "Khai báo chính sách bảo hành mẫu",
				labelKey: "mer.system.setupChecklist.warrantyPolicy",
				moduleHint: "catalog-inventory",
			},
			...COMMON_CHECKLIST,
		],
	},
	{
		id: "home-living",
		name: "Gia dụng / nội thất",
		nameKey: "mer.system.industryTemplate.homeLiving",
		description: "Đồ gia dụng và nội thất: giao lắp, báo giá theo phòng.",
		descriptionKey: "mer.system.industryTemplate.homeLivingDescription",
		recommendedPackageTier: "growth",
		branding: { primaryColor: "#33544D", accentColor: "#C97B4A" },
		setupChecklist: COMMON_CHECKLIST,
	},
] as const;

export function findIndustryTemplate(
	templateId: string,
): IndustryTemplate | undefined {
	return INDUSTRY_TEMPLATES.find((template) => template.id === templateId);
}

// ── PADM-UP26: per-tenant usage + health ──────────────────────────────

/**
 * PADM-UP26: one usage snapshot for a tenant, ingested from the
 * platform's internal collectors (the collector job itself lives
 * outside this module — this registry only stores what it is given,
 * never invents numbers). All metrics are optional individually but a
 * snapshot must carry at least one.
 */
export interface TenantUsageSnapshot {
	id: string;
	tenantId: string;
	/** Collector/source identifier, e.g. "nightly-usage-collector". */
	source: string;
	/** When the metrics were measured (epoch ms). */
	capturedAt: number;
	activeUsers?: number;
	/** Orders in the trailing 30 days at capture time. */
	orders30d?: number;
	/** Revenue in the trailing 30 days at capture time (VND). */
	revenue30dVnd?: number;
	products?: number;
	storageMb?: number;
	apiCalls30d?: number;
	/** Last tenant activity observed by the collector (epoch ms). */
	lastActiveAt?: number;
	createdAt: number;
}

/** PADM-UP26: soft usage ceilings per package tier (null = unbounded). */
export interface TierUsageLimits {
	activeUsers: number | null;
	orders30d: number | null;
	products: number | null;
	storageMb: number | null;
}

export const TIER_USAGE_LIMITS: Record<PackageTier, TierUsageLimits> = {
	starter: {
		activeUsers: 5,
		orders30d: 1_000,
		products: 500,
		storageMb: 1_024,
	},
	growth: {
		activeUsers: 20,
		orders30d: 10_000,
		products: 5_000,
		storageMb: 10_240,
	},
	business: {
		activeUsers: 100,
		orders30d: 100_000,
		products: 50_000,
		storageMb: 102_400,
	},
	enterprise: {
		activeUsers: null,
		orders30d: null,
		products: null,
		storageMb: null,
	},
};

export type TenantHealthStatus =
	"healthy" | "attention" | "critical" | "unknown";

export interface TenantHealthSignal {
	code: string;
	severity: "info" | "warning" | "critical";
	message: string;
	/** Locale key (mer.system.platformHealth.*) for `message`; the raw
	 *  usage field / package tier travel as messageFieldKey /
	 *  messageTierKey so clients never interpolate camelCase/enum text. */
	messageKey?: string;
	messageParams?: Record<string, string | number>;
	messageFieldKey?: string;
	messageTierKey?: string;
	metric?: string;
	value?: number;
	limit?: number;
	/** value/limit rounded to 3 decimals, when both are known. */
	ratio?: number;
}

/** PADM-UP26: computed health view of one tenant (read-only). */
export interface TenantHealth {
	tenantId: string;
	slug: string;
	name: string;
	status: PlatformTenantStatus;
	packageTier: PackageTier;
	industryTemplateId?: string;
	healthStatus: TenantHealthStatus;
	/** 0..100, 100 minus documented deductions; null when no usage data. */
	healthScore: number | null;
	signals: TenantHealthSignal[];
	latestUsage: TenantUsageSnapshot | null;
	limits: TierUsageLimits;
	computedAt: number;
}

// ── PADM-UP26: consented support screen-view sessions ─────────────────

export type SupportSessionStatus =
	| "pending-consent"
	| "consented-awaiting-provider"
	| "declined"
	| "revoked"
	| "ended"
	| "expired";

/**
 * PADM-UP26 seam state of the actual screen view. There is no
 * screen-sharing provider wired yet: after consent the session waits
 * at `provider-not-configured` and no join URL is ever fabricated.
 * When a real provider lands it fills `provider`/`joinUrl` here.
 */
export interface SupportScreenView {
	status: "awaiting-consent" | "provider-not-configured" | "closed";
	provider: string | null;
	joinUrl: string | null;
	note: string;
}

export interface SupportSessionEvent {
	at: number;
	actorId: string;
	action: string;
	note?: string;
}

/**
 * PADM-UP26: a support session that may only proceed with explicit
 * tenant consent. Every transition is appended to `events` (the
 * in-record audit trail) and mirrored to the shared AuditStore.
 */
export interface SupportSession {
	id: string;
	tenantId: string;
	/** Platform operator who requested the session. */
	requestedBy: string;
	reason: string;
	scope: "screen-view";
	status: SupportSessionStatus;
	/** Consent must be granted before this instant (epoch ms). */
	consentExpiresAt: number;
	consentedBy?: string;
	consentedAt?: number;
	declinedBy?: string;
	declinedAt?: number;
	endedBy?: string;
	endedAt?: number;
	screenView: SupportScreenView;
	events: SupportSessionEvent[];
	createdAt: number;
	updatedAt: number;
}
