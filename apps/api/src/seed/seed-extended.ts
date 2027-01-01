import {
	AdvancedWarehouseService,
	AiCopilotService,
	AssetsMaintenanceService,
	AutomationApiService,
	B2bSalesService,
	BiBudgetingService,
	CatalogInventoryService,
	ClassifiedsService,
	CommerceCartService,
	CommerceCheckoutService,
	CommerceOrdersService,
	CommercePromotionsService,
	CommerceReviewsService,
	CommerceShippingTaxService,
	CommerceTransactionsService,
	ContentCmsService,
	CustomerCrmService,
	CustomerDeliveryService,
	DataMigrationService,
	FrontendDeliveryKitService,
	ProductInsightsService,
	CustomerSelfServiceService,
	CustomizationEngineService,
	DeliveryCodService,
	DocumentsApprovalsService,
	ExecutiveWorkspaceService,
	ExtensionSdkService,
	FnbKitchenService,
	GrowthAiService,
	HeadlessApiService,
	HrmPayrollService,
	IndustryPacksService,
	IntegrationsInvoicingService,
	LogisticsService,
	ManageProducts,
	ManufacturingQualityService,
	MarketingAutomationService,
	MediaPublishingService,
	MerPlatformService,
	MultiCompanyService,
	PaymentGatewaysService,
	NotificationsService,
	PerformanceService,
	PLATFORM_PERMISSIONS,
	PlatformAdminService,
	PlatformCoreService,
	PlatformSeoService,
	PosSalesService,
	ProductPimService,
	ProjectsTasksService,
	PurchasingService,
	RealEstateService,
	ReleaseProgressService,
	ReportingAlertsService,
	ServicesBookingService,
	SiteBuilderService,
	SiteOperationsService,
	SocialLiveCommerceService,
	StrategyOkrService,
	SupplierPortalService,
	SupportWarrantyService,
	TradeInService,
	UserAccountsService,
	WebsitePacksService,
} from "@mer/backend-modules";
// Services that are Nest providers but not re-exported from the
// @mer/backend-modules barrel; deep-import the class token so
// app.get(...) resolves the same provider instance.
import { ProductSeoService } from "../../../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/application/product-seo.service";
import { PurchasingPlanningService } from "../../../../packages/backend-modules/src/groups/supply/modules/purchasing/application/purchasing-planning.service";
import { Up26OperationsService } from "../../../../packages/backend-modules/src/groups/system/modules/architecture-operations/application/up26-operations.service";
import { Up26AuditService } from "../../../../packages/backend-modules/src/groups/system/modules/audit-activity/application/up26-audit.service";
import { PlatformSeoVisibilityService } from "../../../../packages/backend-modules/src/groups/system/modules/platform-seo/application/platform-seo-visibility.service";
import { OnboardingProgressService } from "../../../../packages/backend-modules/src/groups/system/modules/user-accounts/application/onboarding-progress.service";
import { SeedProgress } from "./progress";
import { REAL_ARTICLES, REAL_SEED_METADATA } from "./real-catalog";

/**
 * Extended demo-data seeder: every seedable module outside the core
 * catalog/sales/inventory/finance scope of seed-demo-data.ts.
 *
 * Contract with the coordinator (seed-demo-data.ts): call
 * seedExtendedModules(app, { orgId, profile, rng, report }) AFTER the
 * core seed, inside the same hydrated application context. This file
 * never edits seed-demo-data.ts and never hand-writes snapshot
 * internals: every record is created through the real domain service
 * resolved via app.get(ServiceClass), exactly like the REST API.
 *
 * Idempotent: each entity is existence-checked by a deterministic
 * natural key (SEED-EXT code / name / email / phone / domain /
 * source reference) and state transitions are only applied while the
 * record is still in an earlier state, so re-running creates nothing
 * twice and never rewinds a state. Prerequisites owned by core
 * modules (a warehouse, an open POS shift, a catalog SKU) are reused
 * when present and created minimally only when missing.
 *
 * report(module, counts) is called once per module in
 * SEED_MODULE_COVERAGE (all 72). For seeded modules, counts keys are
 * "<entity>:<state>" for seed-owned records present after the run,
 * plus "created" / "skipped" for this run and "error" when a module
 * section failed (the failure is contained so one broken module does
 * not abort the whole seed; set MER_SEED_EXT_DEBUG=1 to log it).
 * Core modules report { core: 1 }; not-seedable { notSeedable: 1 }.
 *
 * Secrets: invite tokens and raw API/headless keys returned by the
 * services are deliberately dropped — never printed, never stored.
 */

export type SeedModuleCoverageStatus = "seeded" | "core" | "not-seedable";

export interface SeedModuleCoverage {
	status: SeedModuleCoverageStatus;
	note: string;
}

/**
 * Coverage manifest for all 72 backend modules (inventory source:
 * packages/backend-modules/src/module-catalog.ts GROUP_FOLDERS /
 * MODULE_CATALOG). "core" = owned by the core seeder in
 * seed-demo-data.ts (catalog/sales/inventory/finance enrichment);
 * "seeded" = seeded here through the domain service;
 * "not-seedable" = no honest service surface, with the reason.
 */
export const SEED_MODULE_COVERAGE: Readonly<
	Record<string, SeedModuleCoverage>
> = {
	"architecture-operations": {
		status: "seeded",
		note: "backup schedules + offline operations (applied/failed/accepted); traces/metrics are derived from audit + runtime",
	},
	catalog: { status: "core", note: "core seeder: products/variants" },
	"product-seo": {
		status: "seeded",
		note: "storefront, categories/tags, published+draft products, brand landing, trade-in landing",
	},
	"audit-activity": {
		status: "seeded",
		note: "audit events are side effects of seeding through services; anomaly scan + sensitive feed run over them",
	},
	"user-accounts": {
		status: "seeded",
		note: "invited/active/suspended/closed staff invites, job roles, onboarding progress; no passwords set or printed",
	},
	"catalog-inventory": {
		status: "core",
		note: "core seeder: warehouses + opening balances (reused here as prerequisite)",
	},
	"customer-crm": {
		status: "seeded",
		note: "customers, segments, loyalty points earn/spend, winback campaign",
	},
	"pos-sales": {
		status: "core",
		note: "core seeder: shifts + POS orders (open shift reused for F&B)",
	},
	accounting: {
		status: "core",
		note: "core seeder: journals via checkout/payroll",
	},
	purchasing: {
		status: "seeded",
		note: "suppliers (active/inactive), PO draft/approved/received/cancelled, quotes, supplier invoice match",
	},
	"advanced-warehouse": {
		status: "seeded",
		note: "zones, bins, assignments, pick tasks, count sessions",
	},
	"logistics-fulfilment": {
		status: "seeded",
		note: "carriers/services/rates, shipments in every status, COD reconciliations",
	},
	"supplier-portal": {
		status: "seeded",
		note: "supplier accounts, PO confirmation, ASN, documents verified/rejected",
	},
	"finance-receivables": {
		status: "core",
		note: "core seeder: receivables/payables via orders and goods receipts",
	},
	omnichannel: {
		status: "core",
		note: "core seeder: channels + imported orders",
	},
	"b2b-sales": {
		status: "seeded",
		note: "dealer price list, quotations, orders, invoices, credit terms active/suspended",
	},
	"hrm-payroll": {
		status: "seeded",
		note: "departments/positions/employees, contracts active/ended, attendance, leave pending/approved/rejected, payroll draft/posted/paid, recruitment",
	},
	performance: {
		status: "seeded",
		note: "review cycles/goals/reviews, commission rules + accruals, improvement plans",
	},
	"projects-tasks": {
		status: "seeded",
		note: "projects, milestones, tasks todo/in-progress/done, time logs, template",
	},
	"documents-approvals": {
		status: "seeded",
		note: "documents + versions, approval workflows pending/approved/rejected",
	},
	"multi-company": {
		status: "seeded",
		note: "seed companies + intercompany transactions (companies also core-seeded)",
	},
	"services-booking": {
		status: "seeded",
		note: "offerings active/inactive, bookings pending/confirmed/completed/cancelled/no-show, reviews",
	},
	"fnb-kitchen": {
		status: "seeded",
		note: "areas/tables, recipes, kitchen orders + tickets queued/cooking/done/cancelled",
	},
	"manufacturing-quality": {
		status: "seeded",
		note: "BOMs, production orders planned/in-progress/completed/cancelled, QC pass/fail + quality hold",
	},
	"assets-maintenance": {
		status: "seeded",
		note: "assets active/retired, maintenance schedules, tickets open/in-progress/completed",
	},
	"delivery-cod": {
		status: "seeded",
		note: "deliveries created/picked/in-transit/delivered/failed/returned, COD remittance, fee/SLA tables",
	},
	"marketing-automation": {
		status: "seeded",
		note: "campaigns draft/active/paused/ended, vouchers active/disabled/redeemed, flash sale, carts",
	},
	"support-warranty": {
		status: "seeded",
		note: "centers, serials, claims in every state, support tickets, satisfaction survey",
	},
	"integrations-invoicing": {
		status: "seeded",
		note: "providers, payments pending/succeeded/failed/refunded, e-invoices draft/issued/cancelled, cash registers",
	},
	"product-pim": {
		status: "seeded",
		note: "attribute sets, profiles draft/submitted/approved/rejected, price lists, channel mappings, publish batch",
	},
	"industry-packs": {
		status: "seeded",
		note: "pack applications recorded for the tenant",
	},
	"automation-api": {
		status: "seeded",
		note: "API keys active/revoked (raw dropped), webhook subscriptions, automation rules active/paused + executions",
	},
	"trade-in": {
		status: "seeded",
		note: "config, subsidy rules, valuations pending/accepted/collected/expired",
	},
	"social-live-commerce": {
		status: "seeded",
		note: "channels, conversations open/resolved, draft orders, chatbot flow, live sessions, care campaign",
	},
	"customer-self-service": {
		status: "seeded",
		note: "portal accounts active/deactivated, notification prefs, return request, booking",
	},
	"ai-copilot": {
		status: "seeded",
		note: "document extractions, accounting proposals pending/approved/rejected, drafts, forecast run",
	},
	"reporting-alerts": {
		status: "seeded",
		note: "report definitions + runs, schedules, alert rules, instances open/acknowledged/escalated/resolved when triggered",
	},
	"bi-budgeting": {
		status: "seeded",
		note: "budgets + lines, scenarios, KPI definitions, dashboard widgets",
	},
	"strategy-okr": {
		status: "seeded",
		note: "objectives, key results + check-ins, initiatives, decisions",
	},
	"executive-workspace": {
		status: "seeded",
		note: "workspace configs; approvals/action items derive from documents/reporting",
	},
	"release-progress": {
		status: "seeded",
		note: "releases, gates passed/failed/waived/pending, changes, canaries promoted/rolled back",
	},
	"platform-admin": {
		status: "seeded",
		note: "tenant branding, usage snapshot, support sessions granted/declined (tenant itself is core-provisioned)",
	},
	"platform-seo": {
		status: "seeded",
		note: "SEO settings, domain pending verification (real DNS required to verify), templates, entities, slugs active/gone, branches/regions/clusters",
	},
	"growth-ai": {
		status: "seeded",
		note: "models/prompts, pending actions approved/rejected/waiting, incidents, seasonal events, forecast, inbox messages",
	},
	"platform-core": {
		status: "seeded",
		note: "feature flags, module config, per-tenant module enablement",
	},
	"site-builder": {
		status: "seeded",
		note: "sites draft/published/suspended with domains + theme",
	},
	"content-cms": {
		status: "seeded",
		note: "content types, entries draft/in-review/published/archived + construction/real-estate articles rewritten from wecons.vn topics (real-catalog.ts)",
	},
	"headless-api": {
		status: "seeded",
		note: "API keys active/revoked for the seed site (raw key dropped, hash stored by service)",
	},
	"website-packs": {
		status: "seeded",
		note: "blueprint provisioned into a real site with content types + sample entries",
	},
	"customization-engine": {
		status: "seeded",
		note: "custom fields/values, custom object + records in each status, conditional rules",
	},
	"site-operations": {
		status: "seeded",
		note: "provisioned customer site, handover checklist, go-live, suspend/resume, upgrade wave",
	},
	"media-publishing": {
		status: "seeded",
		note: "news categories, breaking news, homepage slots, editorial assignments in workflow states",
	},
	"real-estate": {
		status: "seeded",
		note: "projects/properties, listings draft/pending/published/rejected/hidden, leads in workflow states",
	},
	classifieds: {
		status: "seeded",
		note: "categories with attributes, listings pending/published/rejected/hidden, reports, blocked poster",
	},
	multivendor: {
		status: "not-seedable",
		note: "sellers need real KYC, bank and product data on Postgres mv_* tables; no fake seller is seeded",
	},
	"customer-delivery": {
		status: "seeded",
		note: "delivery projects in draft/in-progress/go-live, milestones, handovers",
	},
	"data-migration": {
		status: "seeded",
		note: "migration jobs from KiotViet/Sapo/Excel, field mappings, dry-run runs",
	},
	"frontend-delivery-kit": {
		status: "seeded",
		note: "frontend kits, pages and components across design/build/QA states",
	},
	"product-insights": {
		status: "seeded",
		note: "insight metrics, monthly snapshots, open/resolved insights",
	},
	"extension-sdk": {
		status: "seeded",
		note: "plugins registered, installed enabled/disabled",
	},
	"payment-gateways": {
		status: "seeded",
		note: "sandbox connections for all six connectable providers (dummy credentials only, never production) + simulator transactions in every scenario state",
	},
	"wallet-payments": {
		status: "seeded",
		note: "MoMo/ZaloPay sandbox connections + simulator wallet transactions (paid/failed/refund states); ShopeePay is partner-required and not seeded",
	},
	"bank-qr-payments": {
		status: "seeded",
		note: "VNPay/VietQR/SePay/payOS sandbox connections + simulator bank transactions and a real offline VietQR pending session with qrPayload",
	},
	"mer-platform": {
		status: "seeded",
		note: "published site settings (theme/contact/home/footer/SEO/operations) + FAQ, pricing plans, menu items, SEO and home page items in vi/en, idempotent by slug",
	},
	notifications: {
		status: "seeded",
		note: "messages/alerts feed in unread/read/archived states for the org's active owner/admin accounts, fixed dedupeKeys",
	},
	"commerce-shipping-tax": {
		status: "seeded",
		note: "demo shipping zones (TP.HCM/Ha Noi/Mien Trung), flat/free-threshold/weight/nationwide methods, VAT 10% + 8% demo tax classes, verified quote + tax calculation",
	},
	"commerce-promotions": {
		status: "seeded",
		note: "percent + fixed coupons (active and expired), automatic percent/free-shipping promotions, running flash sale on a real catalog product, coupon redemption + flash claim on seed orders",
	},
	"commerce-cart": {
		status: "seeded",
		note: "active customer carts with catalog price snapshots, coupon preview applied, one abandoned cart via sweep (skipped when foreign active carts exist), one converted cart from checkout",
	},
	"commerce-checkout": {
		status: "seeded",
		note: "one-step checkout sessions placed through the real place-order flow (COD + bank-qr, fixed idempotency keys) plus open and cancelled sessions",
	},
	"commerce-orders": {
		status: "seeded",
		note: "seed orders in pending/confirmed/processing/shipped/delivered/cancelled with tracking, admin notes and an approved return request",
	},
	"commerce-transactions": {
		status: "seeded",
		note: "payment ledger rows from checkout: pending/succeeded/failed charges, COD collection, partial refund, reconciled rows (idempotency keys throughout)",
	},
	"commerce-reviews": {
		status: "seeded",
		note: "approved/pending/rejected reviews (verified purchase on the delivered seed order), shop reply, wishlist + compare for the demo customer",
	},
};

const ACTOR = "mer-seed-extended";
const DAY = 86_400_000;

export interface SeedExtendedApp {
	get<T>(token: new (...args: never[]) => T): T;
}

export interface SeedExtendedContext {
	orgId: string;
	profile: "small" | "large";
	rng: () => number;
	report: (module: string, counts: Record<string, number>) => void;
}

type AnyRecord = Record<string, unknown> & { id?: string; status?: string };

/** One priced catalog line snapshot used by the commerce sections. */
interface CommerceSeedLine {
	productId: string;
	variantId?: string;
	sku: string;
	name: string;
	unitPriceVnd: number;
}

class SeedRun {
	readonly org: string;
	readonly scale: number;
	readonly rng: () => number;
	readonly now = Date.now();
	readonly progress = new SeedProgress({ label: "extended" });
	private readonly counts = new Map<string, Record<string, number>>();
	/** Cross-module references resolved/created by earlier sections. */
	readonly ref: {
		warehouseId?: string;
		shiftId?: string;
		sku: string;
		productId?: string;
		employeeIds: string[];
		customerIds: string[];
		supplierId?: string;
		siteId?: string;
		companyIds: string[];
		departmentId?: string;
		b2bOrderId?: string;
		offeringId?: string;
		/** Priced catalog lines (real variant prices) for commerce seed. */
		commerceLines: CommerceSeedLine[];
		commerceTaxClassId?: string;
		commerceFlashSaleId?: string;
		commerceFlashSalePriceVnd?: number;
		commerceOrderIds: Record<string, string>;
		commerceCreatedOrderKeys: string[];
	} = {
		sku: "SEED-EXT-SKU-001",
		employeeIds: [],
		customerIds: [],
		companyIds: [],
		commerceLines: [],
		commerceOrderIds: {},
		commerceCreatedOrderKeys: [],
	};

	constructor(ctx: SeedExtendedContext) {
		this.org = ctx.orgId;
		this.scale = ctx.profile === "large" ? 3 : 1;
		this.rng = ctx.rng;
	}

	tally(module: string, key: string, created?: boolean): void {
		const bucket = this.counts.get(module) ?? {};
		bucket[key] = (bucket[key] ?? 0) + 1;
		if (created !== undefined) {
			const kind = created ? "created" : "skipped";
			bucket[kind] = (bucket[kind] ?? 0) + 1;
		}
		this.counts.set(module, bucket);
	}

	/** Record created/skipped only (entity counts tallied separately). */
	mark(module: string, created: boolean): void {
		const bucket = this.counts.get(module) ?? {};
		const kind = created ? "created" : "skipped";
		bucket[kind] = (bucket[kind] ?? 0) + 1;
		this.counts.set(module, bucket);
	}

	/** Tally a record under "<entity>:<state>" with created/skipped. */
	done(
		module: string,
		entity: string,
		record: unknown,
		created: boolean,
		stateOverride?: string,
	): void {
		const status = (record as { status?: string } | undefined)?.status;
		this.tally(
			module,
			`${entity}:${stateOverride ?? status ?? "present"}`,
			created,
		);
	}

	/** Run one module section; contain failures so the seed continues. */
	section(module: string, fn: () => void): void {
		try {
			fn();
		} catch (error) {
			this.tally(module, "error");
			if (process.env.MER_SEED_EXT_DEBUG === "1") {
				console.error(`[seed-extended] ${module} failed:`, error);
			}
		}
		const bucket = this.counts.get(module) ?? {};
		this.progress.phase(module, {
			created: bucket.created ?? 0,
			skipped: bucket.skipped ?? 0,
			...(bucket.error ? { error: bucket.error } : {}),
		});
	}

	/** Async twin of section() for services with async price checks. */
	async sectionAsync(
		module: string,
		fn: () => Promise<void>,
	): Promise<void> {
		try {
			await fn();
		} catch (error) {
			this.tally(module, "error");
			if (process.env.MER_SEED_EXT_DEBUG === "1") {
				console.error(`[seed-extended] ${module} failed:`, error);
			}
		}
		const bucket = this.counts.get(module) ?? {};
		this.progress.phase(module, {
			created: bucket.created ?? 0,
			skipped: bucket.skipped ?? 0,
			...(bucket.error ? { error: bucket.error } : {}),
		});
	}

	/** Modules that failed their section (for the finish line). */
	errorCount(): number {
		let errors = 0;
		for (const bucket of this.counts.values()) errors += bucket.error ?? 0;
		return errors;
	}

	/** Created/skipped tallied for one module (async phases). */
	moduleCounts(module: string): {
		created: number;
		skipped: number;
		error?: number;
	} {
		const bucket = this.counts.get(module) ?? {};
		return {
			created: bucket.created ?? 0,
			skipped: bucket.skipped ?? 0,
			...(bucket.error ? { error: bucket.error } : {}),
		};
	}

	reportAll(report: SeedExtendedContext["report"]): void {
		for (const [module, coverage] of Object.entries(SEED_MODULE_COVERAGE)) {
			if (coverage.status === "core") report(module, { core: 1 });
			else if (coverage.status === "not-seedable")
				report(module, { notSeedable: 1 });
			else
				report(
					module,
					this.counts.get(module) ?? { created: 0, skipped: 0 },
				);
		}
	}

	/** Deterministic amount jitter from the coordinator rng. */
	amount(base: number): number {
		return Math.round(base * (0.9 + this.rng() * 0.2));
	}

	dateStr(offsetDays: number): string {
		return new Date(this.now + offsetDays * DAY).toISOString().slice(0, 10);
	}

	period(offsetMonths: number): string {
		const d = new Date(this.now);
		d.setUTCDate(1);
		d.setUTCMonth(d.getUTCMonth() + offsetMonths);
		return d.toISOString().slice(0, 7);
	}
}

/** Unwrap a paginated result or plain array into items. */
function items<T>(result: { items: T[] } | T[]): T[] {
	return Array.isArray(result) ? result : result.items;
}

function find<T>(list: T[], pred: (item: T) => boolean): T | undefined {
	return list.find(pred);
}

/**
 * First record per key, for existence checks repeated over the same
 * list in a loop (O(n + k) instead of O(n*k) linear scans). First
 * occurrence wins, matching list.find semantics.
 */
function indexBy<T, K>(list: readonly T[], key: (item: T) => K): Map<K, T> {
	const index = new Map<K, T>();
	for (const item of list) {
		const k = key(item);
		if (!index.has(k)) index.set(k, item);
	}
	return index;
}

/**
 * Existence-check helper: returns the existing record (created=false)
 * or creates it (created=true). Transitions are applied by callers
 * only while the record is still in an earlier state.
 */
function ensure<T>(
	existing: T | undefined,
	create: () => T,
): { record: T; created: boolean } {
	if (existing) return { record: existing, created: false };
	return { record: create(), created: true };
}


/**
 * Real MER/WECONS sites the extended seed maintains. Earlier seed
 * versions created six "Website seed ..." records on fake
 * *.example.vn domains; re-running the seed now renames those exact
 * records (matched by their legacy code) onto the project's real
 * domains in place — no duplicates, nothing fake left in admin.
 * Domains are platform-wide unique: if a real domain already belongs
 * to a site of another org, that spec is skipped quietly (the other
 * org owns the real site) instead of failing the whole section.
 */
interface RealSiteSpec {
	legacyCode: string;
	code: string;
	name: string;
	domains: string[];
	primaryDomain: string;
}

const REAL_SITE_SPECS: Record<string, RealSiteSpec> = {
	platform: {
		legacyCode: "seed-ext-site",
		code: "mer-platform",
		name: "MER Platform",
		domains: ["mercms.shop"],
		primaryDomain: "mercms.shop",
	},
	wecons: {
		legacyCode: "seed-ext-site-draft",
		code: "wecons",
		name: "WECONS",
		domains: ["wecons.vn", "www.wecons.vn"],
		primaryDomain: "wecons.vn",
	},
	docs: {
		legacyCode: "seed-ext-site-suspended",
		code: "mer-docs",
		name: "MER Docs",
		domains: ["docs.mercms.shop"],
		primaryDomain: "docs.mercms.shop",
	},
	admin: {
		legacyCode: "seed-ext-pack-site",
		code: "mer-admin",
		name: "MER Admin",
		domains: ["admin.mercms.shop"],
		primaryDomain: "admin.mercms.shop",
	},
	api: {
		legacyCode: "seed-ext-ops-site",
		code: "mer-api",
		name: "MER API",
		domains: ["api.mercms.shop"],
		primaryDomain: "api.mercms.shop",
	},
	platformWww: {
		legacyCode: "seed-ext-ops-suspended",
		code: "mer-platform-www",
		name: "MER Platform www",
		domains: ["www.mercms.shop"],
		primaryDomain: "www.mercms.shop",
	},
};

/** Owner contact shown on the real site operations (already public). */
const REAL_SITE_CONTACT_EMAIL = "phuc.pham.dev@gmail.com";

function isDomainConflict(error: unknown): boolean {
	const code = (error as { code?: string } | undefined)?.code;
	return code === "SITE_DOMAIN_DUPLICATE" || code === "SITE_CODE_DUPLICATE";
}

/**
 * Create-or-reconcile one real site: legacy seed records are renamed
 * (code, name, domains, branding) and published; fresh databases get
 * the real site directly. Returns undefined only when the real
 * domain/code already belongs to another org's site.
 */
function reconcileRealSite(
	sites: SiteBuilderService,
	org: string,
	spec: RealSiteSpec,
): { record: ReturnType<SiteBuilderService["listSites"]>[number]; created: boolean } | undefined {
	const found = find(
		sites.listSites(org),
		(x) => x.code === spec.code || x.code === spec.legacyCode,
	);
	try {
		if (!found) {
			const created = sites.createSite(org, {
				code: spec.code,
				name: spec.name,
				domains: spec.domains,
				primaryDomain: spec.primaryDomain,
				locale: "vi-VN",
				timezone: "Asia/Saigon",
				branding: { appName: spec.name },
				modules: ["platform-core", "content-cms", "headless-api"],
			});
			return { record: sites.publishSite(org, created.id), created: true };
		}
		let record = found;
		const matches =
			record.code === spec.code &&
			record.name === spec.name &&
			record.primaryDomain === spec.primaryDomain &&
			record.domains.length === spec.domains.length &&
			spec.domains.every((domain) => record.domains.includes(domain)) &&
			record.branding?.appName === spec.name;
		if (!matches) {
			record = sites.updateSite(org, record.id, {
				code: spec.code,
				name: spec.name,
				domains: spec.domains,
				primaryDomain: spec.primaryDomain,
				branding: { appName: spec.name },
			});
		}
		if (record.status !== "published")
			record = sites.publishSite(org, record.id);
		return { record, created: false };
	} catch (error) {
		if (isDomainConflict(error)) return undefined;
		throw error;
	}
}

export async function seedExtendedModules(
	app: SeedExtendedApp,
	ctx: SeedExtendedContext,
): Promise<void> {
	const s = new SeedRun(ctx);
	const org = s.org;
	s.progress.start(`profile=${ctx.profile}`);
	const get = <T>(token: new (...args: never[]) => T): T => app.get(token);

	// ── Core prerequisites (reused, created minimally only if missing) ──
	s.section("catalog-inventory", () => {
		const inventory = get(CatalogInventoryService);
		const existing = inventory.listWarehouses(org);
		s.ref.warehouseId =
			find(existing, (w) => w.code === "SEED-EXT-WH")?.id ??
			existing[0]?.id ??
			inventory.createWarehouse(org, {
				code: "SEED-EXT-WH",
				name: "Kho seed mở rộng",
				actorId: ACTOR,
			}).id;
	});
	try {
		const catalog = get(ManageProducts);
		const products = await catalog.list(org, {}, { page: 1, pageSize: 200 });
		// Earliest product as the shared reference: newest-first listing
		// would point s.ref.sku at a different product on every run
		// (later sections create products), breaking natural keys.
		const stableProducts = [...products.items].sort(
			(a, b) =>
				(a.createdAt ?? 0) - (b.createdAt ?? 0) ||
				a.sku.localeCompare(b.sku),
		);
		const first = stableProducts[0];
		if (first) {
			s.ref.sku = first.sku;
			s.ref.productId = first.id;
		}
		// Priced lines for the commerce sections: real catalog products
		// with their real variant prices (never invented snapshots),
		// earliest first for the same stability reason as above.
		for (const product of stableProducts) {
			if (s.ref.commerceLines.length >= 6) break;
			if (product.status !== "active") continue;
			const variants = await catalog.listVariants(org, product.id);
			const variant = [...variants]
				.sort(
					(a, b) =>
						(a.createdAt ?? 0) - (b.createdAt ?? 0) ||
						a.sku.localeCompare(b.sku),
				)
				.find((entry) => entry.status === "active" && entry.price > 0);
			if (!variant) continue;
			s.ref.commerceLines.push({
				productId: product.id,
				variantId: variant.id,
				sku: variant.sku,
				name: product.name,
				unitPriceVnd: variant.price,
			});
		}
		if (s.ref.commerceLines.length === 0) {
			// No priced catalog yet (core seed has not run): create three
			// clearly-labelled demo products so commerce seed still runs
			// on real catalog records instead of invented snapshots.
			const demoSpecs = [
				{ sku: "SEED-EXT-DEMO-1", name: "Sản phẩm demo MER Tech 1 (seed)", price: 1_290_000 },
				{ sku: "SEED-EXT-DEMO-2", name: "Sản phẩm demo MER Tech 2 (seed)", price: 2_490_000 },
				{ sku: "SEED-EXT-DEMO-3", name: "Sản phẩm demo MER Tech 3 (seed)", price: 590_000 },
			];
			for (const spec of demoSpecs) {
				const existingProduct = products.items.find(
					(entry) => entry.sku === spec.sku,
				);
				const product =
					existingProduct ??
					(await catalog.create(org, { sku: spec.sku, name: spec.name }));
				const variants = await catalog.listVariants(org, product.id);
				const variant =
					variants.find((entry) => entry.price > 0) ??
					(await catalog.createVariant(org, product.id, {
						sku: `${spec.sku}-V1`,
						price: spec.price,
						attributes: { demo: "seed" },
					}));
				s.ref.commerceLines.push({
					productId: product.id,
					variantId: variant.id,
					sku: variant.sku,
					name: product.name,
					unitPriceVnd: variant.price,
				});
			}
			if (!s.ref.productId && s.ref.commerceLines[0]) {
				// Product SKU (not variant SKU) so the next run, which
				// resolves the same product from the catalog, agrees.
				s.ref.productId = s.ref.commerceLines[0].productId;
				s.ref.sku = demoSpecs[0]!.sku;
			}
		}
	} catch {
		// Catalog is core-owned; SKU string fallback is enough for the
		// modules below that only reference SKUs. Commerce sections
		// surface their own error if no priced line could be resolved.
	}
	s.progress.phase("catalog-lookup");
	s.section("pos-sales", () => {
		const pos = get(PosSalesService);
		const open = pos.listShifts(
			org,
			{ cashierId: ACTOR, status: "open" },
			{ page: 1, pageSize: 1 },
		);
		s.ref.shiftId =
			open.items[0]?.id ??
			pos.openShift(org, { cashierId: ACTOR, openingCash: 0 }).id;
	});

	// ── user-accounts: invites in every status + job roles + onboarding ──
	s.section("user-accounts", () => {
		const accounts = get(UserAccountsService);
		const existingByEmail = indexBy(
			accounts.listAccounts(org),
			(a) => a.email,
		);
		const specs = [
			{
				key: "invited",
				role: "staff" as const,
				jobRole: "cashier" as const,
			},
			{
				key: "active",
				role: "admin" as const,
				jobRole: "store-manager" as const,
			},
			{
				key: "suspended",
				role: "staff" as const,
				jobRole: "warehouse" as const,
			},
			{
				key: "closed",
				role: "staff" as const,
				jobRole: "salesperson" as const,
			},
		];
		let activeAccountId: string | undefined;
		for (const spec of specs) {
			const email = `seed-ext-${spec.key}@example.vn`;
			const found = existingByEmail.get(email);
			const { record, created } = ensure(
				found,
				() =>
				// Invite token is dropped: never printed or stored here.
				accounts.inviteStaff(org, {
					email,
					displayName: `Seed mở rộng ${spec.key}`,
					role: spec.role,
					invitedBy: ACTOR,
				}).account,
			);
			let account = record;
			if (!account.jobRoles?.includes(spec.jobRole)) {
				account = accounts.assignJobRole(
					org,
					account.id,
					spec.jobRole,
					ACTOR,
				);
			}
			if (spec.key === "active" && account.status === "invited")
				account = accounts.activate(org, account.id, ACTOR);
			if (spec.key === "suspended" && account.status !== "suspended") {
				if (account.status === "invited")
					account = accounts.activate(org, account.id, ACTOR);
				if (account.status === "active")
					account = accounts.suspend(org, account.id, ACTOR);
			}
			if (spec.key === "closed" && account.status !== "closed")
				account = accounts.close(org, account.id, ACTOR);
			if (spec.key === "active") activeAccountId = account.id;
			s.done("user-accounts", "accounts", account, created);
			s.tally("user-accounts", `jobRoles:${spec.jobRole}`);
		}
		if (activeAccountId) {
			const onboarding = get(OnboardingProgressService);
			const flows = [
				{ flow: "setup", step: "SETUP-02" },
				{ flow: "import", step: "IMPORT-01" },
				{ flow: "sale", step: "SALE-01" },
			] as const;
			const present = onboarding.listProgress(org, activeAccountId).flows;
			for (const f of flows) {
				const has = present.some((p) => p.flowId === f.flow);
				if (!has)
					onboarding.saveProgress(org, activeAccountId, f.flow, {
						currentStepCode: f.step,
					});
				s.tally("user-accounts", `onboarding:${f.flow}`, !has);
			}
		}
	});

	// ── hrm-payroll ──────────────────────────────────────────────────────
	s.section("hrm-payroll", () => {
		const hrm = get(HrmPayrollService);
		const dept = ensure(
			find(hrm.listDepartments(org), (d) => d.code === "SEED-EXT-DEPT"),
			() =>
				hrm.createDepartment(org, {
					code: "SEED-EXT-DEPT",
					name: "Phòng seed mở rộng",
				}),
		);
		s.ref.departmentId = dept.record.id;
		s.done(
			"hrm-payroll",
			"departments",
			dept.record,
			dept.created,
			"active",
		);
		const pos = ensure(
			find(hrm.listPositions(org), (p) => p.code === "SEED-EXT-POS"),
			() =>
				hrm.createPosition(org, {
					code: "SEED-EXT-POS",
					title: "Chuyên viên seed mở rộng",
					departmentId: dept.record.id,
				}),
		);
		s.done("hrm-payroll", "positions", pos.record, pos.created, "active");

		// Demo departments per industry so the org chart shows how each
		// business line is staffed (additive natural keys).
		const demoDeptSpecs = [
			["SEED-DEMO-DEPT-BANLE", "Bán lẻ & cửa hàng (demo)"],
			["SEED-DEMO-DEPT-FNB", "F&B — Nhà hàng & quán (demo)"],
			["SEED-DEMO-DEPT-BDS", "Bất động sản (demo)"],
			["SEED-DEMO-DEPT-DICHVU", "Dịch vụ & đặt lịch (demo)"],
			["SEED-DEMO-DEPT-KHO", "Kho vận & giao nhận (demo)"],
			["SEED-DEMO-DEPT-CSKH", "Chăm sóc khách hàng (demo)"],
		] as const;
		const departments = hrm.listDepartments(org);
		const demoDeptIds: string[] = [];
		for (const [code, name] of demoDeptSpecs) {
			const demoDept = ensure(
				find(departments, (d) => d.code === code),
				() => hrm.createDepartment(org, { code, name }),
			);
			demoDeptIds.push(demoDept.record.id);
			s.done(
				"hrm-payroll",
				"departments",
				demoDept.record,
				demoDept.created,
				"active",
			);
		}
		const positions = hrm.listPositions(org);
		const demoPositionSpecs = [
			["SEED-DEMO-POS-BANHANG", "Nhân viên bán hàng (demo)"],
			["SEED-DEMO-POS-THUNGAN", "Thu ngân (demo)"],
			["SEED-DEMO-POS-BEP", "Nhân viên bếp (demo)"],
			["SEED-DEMO-POS-TUVAN-BDS", "Tư vấn bất động sản (demo)"],
			["SEED-DEMO-POS-KYTHUAT", "Kỹ thuật viên dịch vụ (demo)"],
			["SEED-DEMO-POS-KHO", "Nhân viên kho (demo)"],
			["SEED-DEMO-POS-CSKH", "Chuyên viên CSKH (demo)"],
			["SEED-DEMO-POS-QUANLY", "Quản lý chi nhánh (demo)"],
		] as const;
		const demoPositionIds: string[] = [];
		demoPositionSpecs.forEach(([code, title], idx) => {
			const demoPos = ensure(
				find(positions, (x) => x.code === code),
				() =>
					hrm.createPosition(org, {
						code,
						title,
						departmentId:
							demoDeptIds[idx % demoDeptIds.length] ??
							dept.record.id,
					}),
			);
			demoPositionIds.push(demoPos.record.id);
			s.done(
				"hrm-payroll",
				"positions",
				demoPos.record,
				demoPos.created,
				"active",
			);
		});

		const employeeByCode = indexBy(
			items(hrm.listEmployees(org, {}, { page: 1, pageSize: 200 })),
			(e) => e.code,
		);
		const employeeCount = 16 * s.scale;
		const demoEmployeeNames = [
			"Nguyễn Văn An",
			"Trần Thị Bình",
			"Lê Minh Chi",
			"Phạm Quốc Dũng",
			"Hoàng Thu Hà",
			"Huỳnh Đức Hùng",
			"Vũ Ngọc Lan",
			"Đặng Thanh Linh",
			"Bùi Văn Nam",
			"Đỗ Phương Phúc",
			"Hồ Minh Quân",
			"Ngô Thu Thảo",
			"Dương Ngọc Trang",
			"Lý Văn Tuấn",
			"Nguyễn Thu Vy",
			"Trần Minh Khang",
		];
		for (let i = 1; i <= employeeCount; i++) {
			const code = `SEED-EXT-NV${String(i).padStart(2, "0")}`;
			const emp = ensure(employeeByCode.get(code), () =>
					hrm.createEmployee(org, {
						code,
					fullName: `${demoEmployeeNames[(i - 1) % demoEmployeeNames.length]} (demo ${i})`,
						email: `seed-ext-nv${i}@example.vn`,
					departmentId:
						demoDeptIds[(i - 1) % demoDeptIds.length] ??
						dept.record.id,
					positionId:
						demoPositionIds[(i - 1) % demoPositionIds.length] ??
						pos.record.id,
					hiredAt: s.now - (90 + i * 7) * DAY,
					}),
			);
			s.ref.employeeIds.push(emp.record.id);
			s.done("hrm-payroll", "employees", emp.record, emp.created);
		}
		// One terminated employee for the inactive state.
		const term = ensure(employeeByCode.get("SEED-EXT-NV-TERM"), () =>
				hrm.createEmployee(org, {
					code: "SEED-EXT-NV-TERM",
					fullName: "Nhân viên seed đã nghỉ",
					departmentId: dept.record.id,
					positionId: pos.record.id,
					hiredAt: s.now - 400 * DAY,
				}),
		);
		let termRecord = term.record;
		if (termRecord.status === "active")
			termRecord = hrm.updateEmployee(org, termRecord.id, {
				status: "terminated",
			});
		s.done("hrm-payroll", "employees", termRecord, term.created);

		// Contracts: active for the first employees, one ended.
		const contracts = hrm.listContracts(org);
		s.ref.employeeIds.slice(0, 8 * s.scale).forEach((employeeId, idx) => {
			if (idx === 3) return; // ended-contract employee below
			const found = find(contracts, (c) => c.employeeId === employeeId);
			const contract = ensure(found, () =>
				hrm.createContract(org, {
					employeeId,
					type: idx === 0 ? "indefinite" : "fixed-term",
					baseSalary: s.amount(15_000_000),
					allowances: 1_000_000,
					startDate: s.now - 180 * DAY,
				}),
			);
			s.done(
				"hrm-payroll",
				"contracts",
				contract.record,
				contract.created,
			);
		});
		const endedFor = s.ref.employeeIds[3] ?? s.ref.employeeIds[0];
		if (endedFor) {
			const found = find(
				contracts,
				(c) => c.employeeId === endedFor && c.status === "ended",
			);
			const contract = ensure(found, () => {
				const createdContract = hrm.createContract(org, {
					employeeId: endedFor,
					type: "probation",
					baseSalary: 10_000_000,
					startDate: s.now - 300 * DAY,
				});
				return hrm.endContract(org, createdContract.id);
			});
			s.done(
				"hrm-payroll",
				"contracts",
				contract.record,
				contract.created,
			);
		}

		// Attendance: recent days, checked-in-only and completed pairs.
		const attendanceKeys = new Set(
			hrm.listAttendance(org).map((a) => `${a.employeeId}|${a.date}`),
		);
		s.ref.employeeIds.slice(0, 6 * s.scale).forEach((employeeId, idx) => {
			for (let d = 1; d <= 3; d++) {
				const date = s.dateStr(-d);
				const has = attendanceKeys.has(`${employeeId}|${date}`);
				if (!has) {
					hrm.checkIn(org, {
						employeeId,
						date,
						at: s.now - d * DAY + 8 * 3_600_000,
					});
					if (!(idx === 0 && d === 1))
						hrm.checkOut(org, {
							employeeId,
							date,
							at: s.now - d * DAY + 17 * 3_600_000,
						});
				}
				s.tally(
					"hrm-payroll",
					idx === 0 && d === 1
						? "attendance:checked-in"
						: "attendance:completed",
					!has,
				);
			}
		});

		// Leave: pending / approved / rejected.
		const leaves = items(
			hrm.listLeaveRequests(org, {}, { page: 1, pageSize: 200 }),
		);
		const leaveSpecs = [
			{ reason: "seed-ext-leave-pending", decision: undefined },
			{
				reason: "seed-ext-leave-approved",
				decision: "approved" as const,
			},
			{
				reason: "seed-ext-leave-rejected",
				decision: "rejected" as const,
			},
			{ reason: "seed-demo-leave-pending-2", decision: undefined },
			{
				reason: "seed-demo-leave-approved-2",
				decision: "approved" as const,
			},
			{
				reason: "seed-demo-leave-approved-3",
				decision: "approved" as const,
			},
		];
		leaveSpecs.forEach((spec, idx) => {
			const employeeId =
				s.ref.employeeIds[idx % s.ref.employeeIds.length];
			if (!employeeId) return;
			const found = find(leaves, (l) => l.reason === spec.reason);
			const leave = ensure(found, () =>
				hrm.requestLeave(org, {
					employeeId,
					type: "annual",
					paid: true,
					startDate: s.dateStr(7 + idx),
					endDate: s.dateStr(8 + idx),
					reason: spec.reason,
				}),
			);
			let record = leave.record;
			if (spec.decision && record.status === "draft")
				record = hrm.decideLeave(org, record.id, {
					decision: spec.decision,
				});
			s.done("hrm-payroll", "leaveRequests", record, leave.created);
		});

		// Payroll runs: paid (2 months ago), posted (last month), draft.
		const runs = hrm.listPayrollRuns(org);
		const runSpecs = [
			{ offset: -2, target: "paid" },
			{ offset: -1, target: "posted" },
			{ offset: 0, target: "draft" },
		] as const;
		for (const spec of runSpecs) {
			const period = s.period(spec.offset);
			const found = find(runs, (r) => r.period === period);
			const run = ensure(found, () =>
				hrm.createPayrollRun(org, { period, workingDays: 22 }),
			);
			let record = run.record;
			if (spec.target !== "draft" && record.status === "draft")
				record = hrm.postPayrollRun(org, record.id);
			if (spec.target === "paid" && record.status === "posted")
				record = hrm.payPayrollRun(org, record.id);
			s.done("hrm-payroll", "payrollRuns", record, run.created);
			hrm.listPayslips(org, record.id).forEach(() =>
				s.tally("hrm-payroll", `payslips:${record.status}`),
			);
		}

		// Recruitment: open + closed postings, candidates across stages.
		const postings = hrm.listJobPostings(org);
		const openPosting = ensure(
			find(postings, (p) => p.code === "SEED-EXT-JOB-OPEN"),
			() =>
				hrm.createJobPosting(org, {
					code: "SEED-EXT-JOB-OPEN",
					title: "Tuyển nhân viên bán hàng (seed)",
					departmentId: dept.record.id,
					positionId: pos.record.id,
					openings: 2,
				}),
		);
		s.done(
			"hrm-payroll",
			"jobPostings",
			openPosting.record,
			openPosting.created,
		);
		const closedPosting = ensure(
			find(postings, (p) => p.code === "SEED-EXT-JOB-CLOSED"),
			() => {
				const createdPosting = hrm.createJobPosting(org, {
					code: "SEED-EXT-JOB-CLOSED",
					title: "Tuyển kỹ thuật viên (seed)",
					departmentId: dept.record.id,
					openings: 1,
				});
				return hrm.updateJobPosting(org, createdPosting.id, {
					status: "closed",
				});
			},
		);
		s.done(
			"hrm-payroll",
			"jobPostings",
			closedPosting.record,
			closedPosting.created,
		);
		const candidates = items(
			hrm.listCandidates(org, {}, { page: 1, pageSize: 200 }),
		);
		const stages = ["applied", "interview", "offer", "rejected"] as const;
		stages.forEach((stage, idx) => {
			const email = `seed-ext-candidate-${stage}@example.vn`;
			const found = find(candidates, (c) => c.email === email);
			const candidate = ensure(found, () =>
				hrm.createCandidate(org, {
					postingId: openPosting.record.id,
					fullName: `Ứng viên seed ${idx + 1}`,
					email,
				}),
			);
			let record = candidate.record;
			if (record.stage !== stage && record.stage === "applied")
				record = hrm.moveCandidateStage(org, record.id, {
					stage,
					rejectionReason:
						stage === "rejected"
							? "Chưa phù hợp (seed)"
							: undefined,
				});
			s.done(
				"hrm-payroll",
				"candidates",
				record,
				candidate.created,
				record.stage,
			);
		});
	});

	// ── performance ──────────────────────────────────────────────────────
	s.section("performance", () => {
		const perf = get(PerformanceService);
		const employeeId = s.ref.employeeIds[0];
		if (!employeeId) throw new Error("no seed employee for performance");
		const cycles = perf.listCycles(org);
		const cycle = ensure(
			find(cycles, (c) => c.name === "Seed mở rộng · Chu kỳ đánh giá"),
			() =>
				perf.createCycle(org, {
					name: "Seed mở rộng · Chu kỳ đánh giá",
					period: s.period(0),
					startsAt: s.now - 30 * DAY,
					endsAt: s.now + 30 * DAY,
				}),
		);
		let cycleRecord = cycle.record;
		if (cycleRecord.status === "draft")
			cycleRecord = perf.openCycle(org, cycleRecord.id);
		s.done("performance", "cycles", cycleRecord, cycle.created);
		const closedCycle = ensure(
			find(cycles, (c) => c.name === "Seed mở rộng · Chu kỳ đã đóng"),
			() => {
				const createdCycle = perf.createCycle(org, {
					name: "Seed mở rộng · Chu kỳ đã đóng",
					period: s.period(-3),
				});
				perf.openCycle(org, createdCycle.id);
				return perf.closeCycle(org, createdCycle.id);
			},
		);
		s.done(
			"performance",
			"cycles",
			closedCycle.record,
			closedCycle.created,
		);

		const goals = perf.listGoals(org, { cycleId: cycleRecord.id });
		const goal = ensure(
			find(goals, (g) => g.title === "Seed mở rộng · Mục tiêu doanh số"),
			() =>
				perf.addGoal(org, {
					cycleId: cycleRecord.id,
					employeeId,
					title: "Seed mở rộng · Mục tiêu doanh số",
					weight: 60,
					target: "Đạt 100% chỉ tiêu quý",
				}),
		);
		s.done("performance", "goals", goal.record, goal.created, "active");

		const reviews = items(
			perf.listReviews(
				org,
				{ cycleId: cycleRecord.id },
				{ page: 1, pageSize: 50 },
			),
		);
		const review = ensure(
			find(reviews, (r) => r.employeeId === employeeId),
			() =>
				perf.createReview(org, {
					cycleId: cycleRecord.id,
					employeeId,
					reviewerId: ACTOR,
				}),
		);
		let reviewRecord = review.record;
		if (reviewRecord.status === "draft") {
			reviewRecord = perf.submitSelfAssessment(org, reviewRecord.id, {
				score: 4,
				comment: "Tự đánh giá seed",
			});
			reviewRecord = perf.submitManagerReview(org, reviewRecord.id, {
				score: 4,
				comment: "Quản lý đánh giá seed",
				reviewerId: ACTOR,
			});
			reviewRecord = perf.completeReview(org, reviewRecord.id);
		}
		s.done("performance", "reviews", reviewRecord, review.created);

		const rules = perf.listCommissionRules(org);
		const rule = ensure(
			find(rules, (r) => r.name === "Seed mở rộng · Hoa hồng bán hàng"),
			() =>
				perf.createCommissionRule(org, {
					name: "Seed mở rộng · Hoa hồng bán hàng",
					ratePercent: 2,
				}),
		);
		s.done(
			"performance",
			"commissionRules",
			rule.record,
			rule.created,
			"active",
		);
		const inactiveRule = ensure(
			find(rules, (r) => r.name === "Seed mở rộng · Hoa hồng cũ"),
			() => {
				const createdRule = perf.createCommissionRule(org, {
					name: "Seed mở rộng · Hoa hồng cũ",
					ratePercent: 1,
				});
				return perf.updateCommissionRule(org, createdRule.id, {
					active: false,
				});
			},
		);
		s.done(
			"performance",
			"commissionRules",
			inactiveRule.record,
			inactiveRule.created,
			"inactive",
		);
		const accruals = items(
			perf.listCommissionAccruals(org, {}, { page: 1, pageSize: 200 }),
		);
		const accrualOrderId = "seed-ext-commission-order-1";
		const hasAccrual = accruals.some((a) => a.orderId === accrualOrderId);
		if (!hasAccrual)
			perf.accrueCommissionForOrder(org, {
				orderId: accrualOrderId,
				salespersonId: employeeId,
				total: s.amount(20_000_000),
				occurredAt: s.now - 5 * DAY,
			});
		s.tally("performance", "commissionAccruals:accrued", !hasAccrual);

		// Demo KPI goals + reviews + commission accruals for a wider team,
		// so dashboards show a distribution instead of a single person.
		const demoGoals = perf.listGoals(org, { cycleId: cycleRecord.id });
		const demoReviews = items(
			perf.listReviews(
				org,
				{ cycleId: cycleRecord.id },
				{ page: 1, pageSize: 200 },
			),
		);
		const demoAccruals = items(
			perf.listCommissionAccruals(org, {}, { page: 1, pageSize: 200 }),
		);
		s.ref.employeeIds.slice(1, 1 + 7 * s.scale).forEach((empId, idx) => {
			const title = `Mục tiêu KPI demo ${idx + 1} — doanh số & chăm sóc khách`;
			const demoGoal = ensure(
				find(demoGoals, (g) => g.title === title),
				() =>
					perf.addGoal(org, {
						cycleId: cycleRecord.id,
						employeeId: empId,
						title,
						weight: 40 + (idx % 4) * 10,
						target: `Đạt ${85 + (idx % 4) * 5}% chỉ tiêu demo`,
					}),
			);
			s.done(
				"performance",
				"goals",
				demoGoal.record,
				demoGoal.created,
				"active",
			);
			const demoReview = ensure(
				find(demoReviews, (r) => r.employeeId === empId),
				() =>
					perf.createReview(org, {
						cycleId: cycleRecord.id,
						employeeId: empId,
						reviewerId: ACTOR,
					}),
			);
			let demoReviewRecord = demoReview.record;
			if (demoReviewRecord.status === "draft" && idx % 3 !== 2) {
				demoReviewRecord = perf.submitSelfAssessment(
					org,
					demoReviewRecord.id,
					{
						score: 3 + (idx % 3),
						comment: "Tự đánh giá demo",
					},
				);
				if (idx % 3 === 0) {
					demoReviewRecord = perf.submitManagerReview(
						org,
						demoReviewRecord.id,
						{
							score: 3 + (idx % 3),
							comment: "Quản lý đánh giá demo",
							reviewerId: ACTOR,
						},
					);
					demoReviewRecord = perf.completeReview(
						org,
						demoReviewRecord.id,
					);
				}
			}
			s.done(
				"performance",
				"reviews",
				demoReviewRecord,
				demoReview.created,
			);
			const orderId = `seed-demo-commission-order-${idx + 1}`;
			const hasDemoAccrual = demoAccruals.some(
				(a) => a.orderId === orderId,
			);
			if (!hasDemoAccrual)
				perf.accrueCommissionForOrder(org, {
					orderId,
					salespersonId: empId,
					total: 8_000_000 + idx * 2_500_000,
					occurredAt: s.now - (idx + 2) * DAY,
				});
			s.tally(
				"performance",
				"commissionAccruals:accrued",
				!hasDemoAccrual,
			);
		});

		const plans = perf.listImprovementPlans(org, { employeeId });
		const plan = ensure(
			find(plans, (p) => p.title === "Seed mở rộng · Kế hoạch cải thiện"),
			() =>
				perf.createImprovementPlan(org, {
					employeeId,
					title: "Seed mở rộng · Kế hoạch cải thiện",
					reason: "Nâng cao kỹ năng tư vấn (seed)",
					actions: [
						{
							title: "Hoàn thành đào tạo sản phẩm",
							dueAt: s.now + 14 * DAY,
						},
					],
				}),
		);
		s.done("performance", "improvementPlans", plan.record, plan.created);
	});

	// ── customer-crm: customers, segments, loyalty, winback ─────────────
	s.section("customer-crm", () => {
		const crm = get(CustomerCrmService);
		const customerByPhone = indexBy(
			items(crm.listCustomers(org, {}, { page: 1, pageSize: 200 })),
			(c) => c.phone,
		);
		const customerCount = 16 * s.scale;
		for (let i = 1; i <= customerCount; i++) {
			const phone = `0901999${String(i).padStart(3, "0")}`;
			const found = customerByPhone.get(phone);
			const customer = ensure(found, () =>
				crm.createCustomer(org, {
					type: i === 1 ? "business" : "individual",
					name: `Khách hàng demo ${i} (mẫu)`,
					phone,
					email: `seed-ext-customer${i}@example.vn`,
				}),
			);
			s.ref.customerIds.push(customer.record.id);
			s.done(
				"customer-crm",
				"customers",
				customer.record,
				customer.created,
				"active",
			);
		}
		const segments = crm.listSegments(org);
		for (const name of [
			"Seed mở rộng · Khách VIP",
			"Seed mở rộng · Khách mới",
			"Demo · Mỹ phẩm & làm đẹp",
			"Demo · Nội thất",
			"Demo · F&B",
			"Demo · Bất động sản",
			"Demo · Dịch vụ & đặt lịch",
			"Demo · Thời trang",
			"Demo · Điện máy",
			"Demo · Khách doanh nghiệp",
		]) {
			const segment = ensure(
				find(segments, (x) => x.name === name),
				() =>
					crm.createSegment(org, {
						name,
						description: "Phân khúc seed mở rộng",
					}),
			);
			s.done(
				"customer-crm",
				"segments",
				segment.record,
				segment.created,
				"active",
			);
		}
		// Care assignment: spread demo customers across industry segments.
		const allSegments = crm.listSegments(org);
		const demoSegments = allSegments.filter((x) =>
			x.name.startsWith("Demo ·"),
		);
		s.ref.customerIds.forEach((customerId, idx) => {
			const segment =
				demoSegments[idx % Math.max(1, demoSegments.length)];
			if (segment) crm.assignSegment(org, customerId, segment.id);
		});
		// Loyalty: earn via purchase + manual adjust, then spend once.
		const loyaltyCustomer = s.ref.customerIds[1] ?? s.ref.customerIds[0];
		if (loyaltyCustomer) {
			const history = items(
				crm.getPurchaseHistory(org, loyaltyCustomer, {
					page: 1,
					pageSize: 50,
				}),
			);
			const hasPurchase = history.some(
				(h) => h.orderId === "seed-ext-loyalty-order-1",
			);
			if (!hasPurchase)
				crm.recordPurchase(org, {
					customerId: loyaltyCustomer,
					orderId: "seed-ext-loyalty-order-1",
					total: s.amount(5_000_000),
					occurredAt: s.now - 10 * DAY,
				});
			s.tally("customer-crm", "loyaltyPurchases:recorded", !hasPurchase);
			const txns = items(
				crm.getPointTransactions(org, loyaltyCustomer, {
					page: 1,
					pageSize: 100,
				}),
			);
			const hasAdjust = txns.some(
				(t) => t.reference === "seed-ext-points-adjust",
			);
			if (!hasAdjust)
				crm.adjustPoints(org, {
					customerId: loyaltyCustomer,
					points: 500,
					reference: "seed-ext-points-adjust",
					reason: "Seed mở rộng cộng điểm",
				});
			s.tally("customer-crm", "pointAdjustments:recorded", !hasAdjust);
			const hasSpend = txns.some(
				(t) => t.reference === "seed-ext-points-spend",
			);
			if (!hasSpend)
				crm.spendPoints(org, {
					customerId: loyaltyCustomer,
					points: 100,
					reference: "seed-ext-points-spend",
				});
			s.tally("customer-crm", "pointSpends:recorded", !hasSpend);
		}
		const campaigns = crm.listWinbackCampaigns(org);
		const winback = ensure(
			find(campaigns, (c) => c.name === "Seed mở rộng · Winback"),
			() =>
				crm.createWinbackCampaign(org, {
					name: "Seed mở rộng · Winback",
					inactiveDays: 60,
					channel: "sms",
					messageTemplate:
						"Chào bạn, cửa hàng có ưu đãi dành riêng cho bạn.",
				}),
		);
		s.done(
			"customer-crm",
			"winbackCampaigns",
			winback.record,
			winback.created,
		);
		for (const name of [
			"Demo · Chăm sóc sau mua",
			"Demo · Nhắc lịch dịch vụ",
		]) {
			const extraWinback = ensure(
				find(campaigns, (c) => c.name === name),
				() =>
					crm.createWinbackCampaign(org, {
						name,
						inactiveDays: 30,
						channel: "sms",
						messageTemplate:
							"Chào bạn (demo), MER có ưu đãi chăm sóc dành riêng cho bạn.",
					}),
			);
			s.done(
				"customer-crm",
				"winbackCampaigns",
				extraWinback.record,
				extraWinback.created,
			);
		}
		// Purchase history + points for a wider demo customer set (CRM care).
		s.ref.customerIds
			.slice(2, 2 + 6 * s.scale)
			.forEach((customerId, idx) => {
				const orderId = `seed-demo-loyalty-order-${idx + 1}`;
				const history = items(
					crm.getPurchaseHistory(org, customerId, {
						page: 1,
						pageSize: 50,
					}),
				);
				const hasPurchase = history.some((h) => h.orderId === orderId);
				if (!hasPurchase)
					crm.recordPurchase(org, {
						customerId,
						orderId,
						total: 1_200_000 + idx * 850_000,
						occurredAt: s.now - (idx + 3) * DAY,
					});
				s.tally(
					"customer-crm",
					"loyaltyPurchases:recorded",
					!hasPurchase,
				);
			});
	});

	// ── purchasing ───────────────────────────────────────────────────────
	let approvedPoId: string | undefined;
	let receivedPoId: string | undefined;
	s.section("purchasing", () => {
		const purchasing = get(PurchasingService);
		const warehouseId = s.ref.warehouseId;
		if (!warehouseId) throw new Error("no warehouse for purchasing");
		const suppliers = items(
			purchasing.listSuppliers(org, {}, { page: 1, pageSize: 200 }),
		);
		const supplier = ensure(
			find(suppliers, (x) => x.code === "SEED-EXT-SUP"),
			() =>
				purchasing.createSupplier(org, {
					code: "SEED-EXT-SUP",
					name: "Nhà cung cấp seed mở rộng",
					email: "seed-ext-supplier@example.vn",
					phone: "0901999000",
					paymentTermDays: 30,
					leadTimeDays: 5,
				}),
		);
		s.ref.supplierId = supplier.record.id;
		s.done(
			"purchasing",
			"suppliers",
			supplier.record,
			supplier.created,
			supplier.record.active === false ? "inactive" : "active",
		);
		const inactiveSupplier = ensure(
			find(suppliers, (x) => x.code === "SEED-EXT-SUP-OFF"),
			() => {
				const createdSupplier = purchasing.createSupplier(org, {
					code: "SEED-EXT-SUP-OFF",
					name: "Nhà cung cấp seed đã ngưng",
				});
				return purchasing.updateSupplier(org, createdSupplier.id, {
					active: false,
				});
			},
		);
		s.done(
			"purchasing",
			"suppliers",
			inactiveSupplier.record,
			inactiveSupplier.created,
			"inactive",
		);

		const orders = items(
			purchasing.listPurchaseOrders(org, {}, { page: 1, pageSize: 200 }),
		);
		const poSpecs = [
			"draft",
			"approved",
			"partially-received",
			"received",
			"cancelled",
		] as const;
		for (const target of poSpecs) {
			const note = `seed-ext-po-${target}`;
			const found = find(orders, (o) => o.note === note);
			const po = ensure(found, () =>
				purchasing.createPurchaseOrder(org, {
					supplierId: supplier.record.id,
					warehouseId,
					lines: [
						{ sku: s.ref.sku, quantity: 10, unitCost: 1_000_000 },
					],
					expectedDate: s.now + 7 * DAY,
					note,
				}),
			);
			let record = po.record;
			if (
				target !== "draft" &&
				target !== "cancelled" &&
				record.status === "draft"
			)
				record = purchasing.approvePurchaseOrder(org, record.id);
			if (
				(target === "partially-received" || target === "received") &&
				(record.status === "approved" ||
					record.status === "partially-received")
			) {
				const qty = target === "received" ? 10 : 4;
				const already =
					record.status === "partially-received" &&
					target === "partially-received";
				if (!already) {
					purchasing.receiveGoods(org, record.id, {
						lines: [{ sku: s.ref.sku, quantity: qty }],
					});
					record = purchasing.getPurchaseOrder(org, record.id);
				}
			}
			if (target === "cancelled" && record.status === "draft")
				record = purchasing.cancelPurchaseOrder(org, record.id);
			if (target === "approved") approvedPoId = record.id;
			if (target === "received") receivedPoId = record.id;
			s.done("purchasing", "purchaseOrders", record, po.created);
		}
		const receipts = items(
			purchasing.listReceipts(org, {}, { page: 1, pageSize: 200 }),
		);
		receipts.forEach(() =>
			s.tally("purchasing", "goodsReceipts:recorded", false),
		);

		const planning = get(PurchasingPlanningService);
		const quotes = items(
			planning.listQuotes(org, {}, { page: 1, pageSize: 200 }),
		);
		const quote = ensure(
			find(
				quotes,
				(q) =>
					q.supplierId === supplier.record.id && q.sku === s.ref.sku,
			),
			() =>
				planning.createQuote(org, {
					supplierId: supplier.record.id,
					sku: s.ref.sku,
					unitCost: s.amount(950_000),
					minQuantity: 5,
					leadTimeDays: 4,
					validUntil: s.now + 30 * DAY,
				}),
		);
		s.done(
			"purchasing",
			"supplierQuotes",
			quote.record,
			quote.created,
			"active",
		);
		if (receivedPoId) {
			const invoices = items(
				planning.listInvoices(org, {}, { page: 1, pageSize: 200 }),
			);
			const invoice = ensure(
				find(invoices, (i) => i.invoiceNumber === "SEED-EXT-INV-001"),
				() =>
					planning.createInvoice(org, {
						supplierId: supplier.record.id,
						purchaseOrderId: receivedPoId as string,
						invoiceNumber: "SEED-EXT-INV-001",
						lines: [
							{
								sku: s.ref.sku,
								quantity: 10,
								unitCost: 1_000_000,
								vatRate: 0.1,
							},
						],
					}).invoice,
			);
			let invoiceRecord = invoice.record;
			if (invoiceRecord.matchStatus === "unmatched") {
				planning.matchInvoice(org, invoiceRecord.id);
				invoiceRecord = planning.getInvoice(org, invoiceRecord.id);
			}
			s.done(
				"purchasing",
				"supplierInvoices",
				invoiceRecord,
				invoice.created,
				invoiceRecord.matchStatus,
			);
		}
	});

	// ── supplier-portal ──────────────────────────────────────────────────
	s.section("supplier-portal", () => {
		const portal = get(SupplierPortalService);
		const supplierId = s.ref.supplierId;
		if (!supplierId)
			throw new Error("no seed supplier for supplier-portal");
		const accounts = items(
			portal.listAccounts(org, { supplierId }, { page: 1, pageSize: 50 }),
		);
		const account = ensure(
			find(accounts, (a) => a.userId === "seed-ext-supplier-user"),
			() =>
				portal.createAccount(org, {
					userId: "seed-ext-supplier-user",
					supplierId,
					displayName: "Nhà cung cấp seed",
					email: "seed-ext-supplier@example.vn",
				}),
		);
		s.done(
			"supplier-portal",
			"accounts",
			account.record,
			account.created,
			account.record.active === false ? "inactive" : "active",
		);
		const offAccount = ensure(
			find(accounts, (a) => a.userId === "seed-ext-supplier-user-off"),
			() => {
				const createdAccount = portal.createAccount(org, {
					userId: "seed-ext-supplier-user-off",
					supplierId,
					displayName: "Nhà cung cấp seed (ngưng)",
				});
				return portal.deactivateAccount(org, createdAccount.id);
			},
		);
		s.done(
			"supplier-portal",
			"accounts",
			offAccount.record,
			offAccount.created,
			"inactive",
		);

		if (approvedPoId) {
			const confirmations = items(
				portal.listOwnConfirmations(
					org,
					"seed-ext-supplier-user",
					{ purchaseOrderId: approvedPoId },
					{ page: 1, pageSize: 50 },
				),
			);
			const confirmation = ensure(confirmations[0], () =>
				portal.confirmPurchaseOrder(
					org,
					"seed-ext-supplier-user",
					approvedPoId as string,
					{
					mode: "full",
					},
				),
			);
			s.done(
				"supplier-portal",
				"poConfirmations",
				confirmation.record,
				confirmation.created,
				"confirmed",
			);
			const asns = items(
				portal.listOwnAsns(
					org,
					"seed-ext-supplier-user",
					{ purchaseOrderId: approvedPoId },
					{ page: 1, pageSize: 50 },
				),
			);
			const asn = ensure(asns[0], () =>
				portal.createAsn(org, "seed-ext-supplier-user", {
					purchaseOrderId: approvedPoId as string,
					packageCount: 2,
					lines: [{ sku: s.ref.sku, quantity: 10 }],
					expectedArrivalDate: s.now + 3 * DAY,
				}),
			);
			s.done("supplier-portal", "asns", asn.record, asn.created);
		}
		const documents = items(
			portal.listDocuments(
				org,
				{ supplierId },
				{},
				{ page: 1, pageSize: 100 },
			),
		);
		const docSpecs = [
			{ fileName: "seed-ext-invoice.pdf", target: "verified" as const },
			{ fileName: "seed-ext-quality.pdf", target: "rejected" as const },
			{
				fileName: "seed-ext-delivery-note.pdf",
				target: "uploaded" as const,
			},
		];
		for (const spec of docSpecs) {
			const found = find(documents, (d) => d.fileName === spec.fileName);
			const doc = ensure(found, () =>
				portal.uploadDocument(org, "seed-ext-supplier-user", {
					kind: "invoice",
					fileName: spec.fileName,
					contentType: "application/pdf",
					sizeBytes: 12_345,
					purchaseOrderId: approvedPoId,
				}),
			);
			let record = doc.record;
			if (spec.target !== "uploaded" && record.status === "uploaded")
				record = portal.updateDocumentStatus(org, record.id, {
					status: spec.target,
				});
			s.done("supplier-portal", "documents", record, doc.created);
		}
	});

	// ── advanced-warehouse ───────────────────────────────────────────────
	s.section("advanced-warehouse", () => {
		const warehouse = get(AdvancedWarehouseService);
		const warehouseId = s.ref.warehouseId;
		if (!warehouseId)
			throw new Error("no warehouse for advanced-warehouse");
		const zones = warehouse.listZones(org, { warehouseId });
		const zone = ensure(
			find(zones, (z) => z.code === "SEED-EXT-ZONE"),
			() =>
			warehouse.createZone(org, {
				warehouseId,
				code: "SEED-EXT-ZONE",
				name: "Khu seed mở rộng",
			}),
		);
		s.done(
			"advanced-warehouse",
			"zones",
			zone.record,
			zone.created,
			"active",
		);
		const bins = warehouse.listBins(org, { zoneId: zone.record.id });
		const bin = ensure(
			find(bins, (b) => b.code === "SEED-EXT-BIN-01"),
			() =>
				warehouse.createBin(org, {
					zoneId: zone.record.id,
					code: "SEED-EXT-BIN-01",
				}),
		);
		s.done("advanced-warehouse", "bins", bin.record, bin.created, "active");
		const assignments = items(
			warehouse.listAssignments(
				org,
				{ warehouseId, sku: s.ref.sku },
				{ page: 1, pageSize: 50 },
			),
		);
		const assignment = ensure(
			find(assignments, (a) => a.binId === bin.record.id),
			() =>
				warehouse.assignBin(org, {
					binId: bin.record.id,
					sku: s.ref.sku,
				}),
		);
		s.done(
			"advanced-warehouse",
			"binAssignments",
			assignment.record,
			assignment.created,
			"active",
		);

		const pickTasks = items(
			warehouse.listPickTasks(
				org,
				{ warehouseId },
				{ page: 1, pageSize: 200 },
			),
		);
		const pickSpecs = ["pending", "picked", "cancelled"] as const;
		for (const target of pickSpecs) {
			const referenceId = `seed-ext-pick-${target}`;
			const found = find(pickTasks, (t) => t.referenceId === referenceId);
			const task = ensure(found, () =>
				warehouse.createPickTask(org, {
					warehouseId,
					referenceType: "seed-extended",
					referenceId,
					lines: [{ sku: s.ref.sku, quantity: 1 }],
				}),
			);
			let record = task.record;
			if (target === "picked" && record.status === "pending")
				record = warehouse.confirmPickTask(org, record.id);
			if (target === "cancelled" && record.status === "pending")
				record = warehouse.cancelPickTask(org, record.id);
			s.done("advanced-warehouse", "pickTasks", record, task.created);
		}
		const sessions = items(
			warehouse.listCountSessions(
				org,
				{ warehouseId },
				{ page: 1, pageSize: 200 },
			),
		);
		const openSession = ensure(
			find(
				sessions,
				(x) =>
					x.status === "open" &&
					x.lines?.some((l) => l.sku === s.ref.sku),
			),
			() =>
				warehouse.createCountSession(org, {
					warehouseId,
					skus: [s.ref.sku],
				}),
		);
		s.done(
			"advanced-warehouse",
			"countSessions",
			openSession.record,
			openSession.created,
		);
		const closedSession = ensure(
			find(sessions, (x) => x.status === "closed"),
			() => {
				const createdSession = warehouse.createCountSession(org, {
					warehouseId,
					skus: [s.ref.sku],
				});
				warehouse.recordCount(org, createdSession.id, {
					sku: s.ref.sku,
					countedQuantity: 10,
				});
				return warehouse.closeCountSession(org, createdSession.id);
			},
		);
		s.done(
			"advanced-warehouse",
			"countSessions",
			closedSession.record,
			closedSession.created,
		);
	});

	// ── logistics-fulfilment ─────────────────────────────────────────────
	s.section("logistics-fulfilment", () => {
		const logistics = get(LogisticsService);
		const carriers = logistics.listCarriers(org);
		const carrier = ensure(
			find(carriers, (c) => c.code.toLowerCase() === "seed-ext-carrier"),
			() =>
			logistics.createCarrier(org, {
				code: "SEED-EXT-CARRIER",
				name: "Đơn vị vận chuyển seed",
			}),
		);
		s.done(
			"logistics-fulfilment",
			"carriers",
			carrier.record,
			carrier.created,
			"active",
		);
		const inactiveCarrier = ensure(
			find(
				carriers,
				(c) => c.code.toLowerCase() === "seed-ext-carrier-off",
			),
			() => {
				const createdCarrier = logistics.createCarrier(org, {
					code: "SEED-EXT-CARRIER-OFF",
					name: "Đơn vị vận chuyển seed (ngưng)",
				});
				return logistics.updateCarrier(org, createdCarrier.id, {
					active: false,
				});
			},
		);
		s.done(
			"logistics-fulfilment",
			"carriers",
			inactiveCarrier.record,
			inactiveCarrier.created,
			"inactive",
		);
		const services = logistics.listCarrierServices(org, carrier.record.id);
		const service = ensure(
			find(services, (x) => x.code.toLowerCase() === "seed-ext-std"),
			() =>
			logistics.createCarrierService(org, carrier.record.id, {
				code: "SEED-EXT-STD",
				name: "Giao tiêu chuẩn seed",
				estimatedTransitHours: 48,
			}),
		);
		s.done(
			"logistics-fulfilment",
			"carrierServices",
			service.record,
			service.created,
			"active",
		);
		const rates = logistics.listRateTables(org, carrier.record.id);
		const rate = ensure(
			find(rates, (r) => r.zone === "seed-ext-zone"),
			() =>
			logistics.createRateTable(org, {
				carrierId: carrier.record.id,
				serviceId: service.record.id,
				zone: "seed-ext-zone",
				minDistanceKm: 0,
				maxDistanceKm: 50,
				baseFee: 30_000,
				perKmFee: 1_000,
			}),
		);
		s.done(
			"logistics-fulfilment",
			"rateTables",
			rate.record,
			rate.created,
			"active",
		);
		if (s.ref.warehouseId) {
			const rules = logistics.listRoutingRules(org, "seed-ext-zone");
			const rule = ensure(rules[0], () =>
				logistics.createRoutingRule(org, {
					zone: "seed-ext-zone",
					warehouseId: s.ref.warehouseId as string,
					distanceKm: 10,
					priority: 1,
				}),
			);
			s.done(
				"logistics-fulfilment",
				"routingRules",
				rule.record,
				rule.created,
				"active",
			);
		}

		const shipments = items(
			logistics.listShipments(org, {}, { page: 1, pageSize: 200 }),
		);
		const targets = [
			"created",
			"dispatched",
			"in-transit",
			"out-for-delivery",
			"delivered",
			"failed",
			"returned",
			"cancelled",
		] as const;
		const deliveredIds: string[] = [];
		for (const target of targets) {
			const sourceId = `seed-ext-shipment-${target}`;
			const found = find(shipments, (x) => x.sourceId === sourceId);
			const shipment = ensure(found, () =>
				logistics.createShipment(org, {
					sourceType: "manual",
					sourceId,
					carrierId: carrier.record.id,
					serviceId: service.record.id,
					warehouseId: s.ref.warehouseId,
					zone: "seed-ext-zone",
					distanceKm: 12,
					weightGrams: 800,
					lines: [{ sku: s.ref.sku, quantity: 1 }],
					address: "Địa chỉ nhận hàng seed, TP. Hồ Chí Minh",
					codAmount: 500_000,
					shippingFee: 30_000,
				}),
			);
			let record = shipment.record;
			if (target === "cancelled" && record.status === "created")
				record = logistics.cancelShipment(org, record.id);
			if (target !== "created" && target !== "cancelled") {
				if (record.status === "created") {
					logistics.bulkDispatch(org, { shipmentIds: [record.id] });
					record = logistics.getShipment(org, record.id);
				}
				if (
					target !== "dispatched" &&
					record.status !== target &&
					record.trackingCode
				) {
					record = logistics.ingestCarrierWebhook(
						org,
						carrier.record.code,
						{
							eventId: `seed-ext-webhook-${target}`,
							trackingCode: record.trackingCode,
							status: target,
						},
					);
				}
			}
			if (record.status === "delivered") deliveredIds.push(record.id);
			s.done(
				"logistics-fulfilment",
				"shipments",
				record,
				shipment.created,
			);
		}
		if (deliveredIds.length > 0) {
			const reconciliations = items(
				logistics.listCodReconciliations(
					org,
					{ carrierId: carrier.record.id },
					{ page: 1, pageSize: 100 },
				),
			);
			const recon = ensure(reconciliations[0], () =>
				logistics.createCodReconciliation(org, {
					carrierId: carrier.record.id,
					shipmentIds: deliveredIds,
					remittedAmount: 500_000,
				}),
			);
			s.done(
				"logistics-fulfilment",
				"codReconciliations",
				recon.record,
				recon.created,
			);
		}
	});

	// ── delivery-cod ─────────────────────────────────────────────────────
	s.section("delivery-cod", () => {
		const delivery = get(DeliveryCodService);
		const feeTables = delivery.listFeeTables(org, "seed-ext-zone");
		const fee = ensure(
			find(feeTables, (f) => f.name === "Seed mở rộng · Phí giao hàng"),
			() =>
			delivery.createFeeTable(org, {
				name: "Seed mở rộng · Phí giao hàng",
				zone: "seed-ext-zone",
				minDistanceKm: 0,
				maxDistanceKm: 30,
				baseFee: 25_000,
				perKmFee: 800,
			}),
		);
		s.done("delivery-cod", "feeTables", fee.record, fee.created, "active");
		const slaWindows = delivery.listSlaWindows(org, "seed-ext-zone");
		const sla = ensure(
			find(slaWindows, (x) => x.name === "Seed mở rộng · SLA giao hàng"),
			() =>
			delivery.createSlaWindow(org, {
				name: "Seed mở rộng · SLA giao hàng",
				zone: "seed-ext-zone",
				minDistanceKm: 0,
				maxDistanceKm: 30,
				promisedHours: 24,
				cutoffHour: 16,
			}),
		);
		s.done("delivery-cod", "slaWindows", sla.record, sla.created, "active");

		const deliveries = items(
			delivery.listDeliveries(org, {}, { page: 1, pageSize: 200 }),
		);
		const targets = [
			"created",
			"picked",
			"in-transit",
			"delivered",
			"failed",
			"returned",
		] as const;
		const deliveredIds: string[] = [];
		for (const target of targets) {
			const sourceId = `seed-ext-delivery-${target}`;
			const found = find(deliveries, (d) => d.sourceId === sourceId);
			const created = ensure(found, () =>
				delivery.createDelivery(org, {
					sourceType: "pos-order",
					sourceId,
					address: "Địa chỉ giao hàng seed, TP. Hồ Chí Minh",
					shippingFee: 25_000,
					codAmount: 400_000,
					shipperName: "Shipper seed",
				}),
			);
			let record = created.record;
			const rank: Record<string, number> = {
				created: 0,
				picked: 1,
				"in-transit": 2,
				delivered: 3,
				failed: 3,
				returned: 3,
			};
			if (target !== "created" && (rank[record.status] ?? 0) < 1)
				record = delivery.markPicked(org, record.id);
			if (
				(target === "in-transit" ||
					target === "delivered" ||
					target === "failed" ||
					target === "returned") &&
				record.status === "picked"
			)
				record = delivery.markDispatched(org, record.id);
			if (target === "delivered" && record.status === "in-transit")
				record = delivery.markDelivered(org, record.id, {
					receiverName: "Khách seed",
				});
			if (target === "failed" && record.status === "in-transit")
				record = delivery.markFailed(org, record.id, {
					reason: "Khách không nghe máy (seed)",
				});
			if (
				target === "returned" &&
				(record.status === "in-transit" || record.status === "failed")
			)
				record = delivery.markReturned(org, record.id);
			if (record.status === "delivered") deliveredIds.push(record.id);
			s.done("delivery-cod", "deliveries", record, created.created);
		}
		if (deliveredIds.length > 0) {
			const remittances = items(
				delivery.listRemittances(
					org,
					{ shipperName: "Shipper seed" },
					{ page: 1, pageSize: 50 },
				),
			);
			const remittance = ensure(remittances[0], () =>
				delivery.createRemittance(org, {
					shipperName: "Shipper seed",
					deliveryIds: deliveredIds,
					remittedAmount: 400_000,
				}),
			);
			s.done(
				"delivery-cod",
				"codRemittances",
				remittance.record,
				remittance.created,
				"recorded",
			);
		}
	});

	// ── manufacturing-quality ────────────────────────────────────────────
	s.section("manufacturing-quality", () => {
		const manufacturing = get(ManufacturingQualityService);
		const warehouseId = s.ref.warehouseId;
		if (!warehouseId) throw new Error("no warehouse for manufacturing");
		// Completing a production order consumes material stock.
		const inventory = get(CatalogInventoryService);
		const seedMovement = inventory.listMovements(
			org,
			{ referenceId: "seed-ext-manufacturing-stock" },
			{ page: 1, pageSize: 1 },
		);
		if (seedMovement.total === 0)
			inventory.receiveStock(org, {
				warehouseId,
				sku: s.ref.sku,
				quantity: 200,
				referenceType: "seed-extended",
				referenceId: "seed-ext-manufacturing-stock",
				reason: "Seed mở rộng nguyên liệu sản xuất",
				actorId: ACTOR,
			});
		const boms = manufacturing.listBoms(org);
		const bom = ensure(
			find(boms, (b) => b.productSku === "SEED-EXT-FINISHED"),
			() =>
			manufacturing.createBom(org, {
				productSku: "SEED-EXT-FINISHED",
				lines: [{ sku: s.ref.sku, quantity: 2 }],
			}),
		);
		s.done(
			"manufacturing-quality",
			"boms",
			bom.record,
			bom.created,
			"active",
		);
		const orders = items(
			manufacturing.listOrders(org, {}, { page: 1, pageSize: 200 }),
		);
		// Production orders have no natural-key field; identify seed orders
		// by BOM + planned quantity marker per target state.
		const specs = [
			{ target: "planned", qty: 11 },
			{ target: "in-progress", qty: 12 },
			{ target: "completed", qty: 13 },
			{ target: "cancelled", qty: 14 },
			{ target: "quality-hold", qty: 15 },
		] as const;
		for (const spec of specs) {
			const found = find(
				orders,
				(o) =>
					o.bomId === bom.record.id && o.plannedQuantity === spec.qty,
			);
			const order = ensure(found, () =>
				manufacturing.createOrder(org, {
					bomId: bom.record.id,
					warehouseId,
					plannedQuantity: spec.qty,
				}),
			);
			let record = order.record;
			if (spec.target === "cancelled" && record.status === "planned")
				record = manufacturing.cancelOrder(org, record.id);
			if (
				spec.target !== "planned" &&
				spec.target !== "cancelled" &&
				record.status === "planned"
			)
				record = manufacturing.startOrder(org, record.id);
			if (
				spec.target === "completed" &&
				record.status === "in-progress"
			) {
				if (manufacturing.listQcChecks(org, record.id).length === 0)
					manufacturing.recordQc(org, record.id, {
						criteria: [{ name: "Ngoại quan", result: "pass" }],
						checkedBy: ACTOR,
					});
				record = manufacturing.completeOrder(org, record.id, {
					producedQuantity: spec.qty,
				});
			}
			if (
				spec.target === "quality-hold" &&
				record.status === "in-progress"
			) {
				if (manufacturing.listQcChecks(org, record.id).length === 0)
					manufacturing.recordQc(org, record.id, {
						criteria: [
							{
								name: "Ngoại quan",
								result: "fail",
								notes: "Trầy xước (seed)",
							},
						],
						checkedBy: ACTOR,
					});
				record = manufacturing.getOrder(org, record.id);
			}
			s.done(
				"manufacturing-quality",
				"productionOrders",
				record,
				order.created,
				spec.target === "quality-hold" ? `quality-hold` : record.status,
			);
		}
	});

	// ── fnb-kitchen ──────────────────────────────────────────────────────
	s.section("fnb-kitchen", () => {
		const fnb = get(FnbKitchenService);
		const areas = fnb.listAreas(org);
		const areaSpecs = [
			"Seed mở rộng · Khu ăn uống",
			"Demo F&B · Sân vườn",
			"Demo F&B · Quầy bar & cà phê",
		];
		const areaIds: string[] = [];
		for (const name of areaSpecs) {
			const area = ensure(
				find(areas, (a) => a.name === name),
				() => fnb.createArea(org, { name }),
		);
			areaIds.push(area.record.id);
		s.done("fnb-kitchen", "areas", area.record, area.created, "active");
		}
		const mainAreaId = areaIds[0] as string;
		const tables = areaIds.flatMap((areaId) =>
			items(fnb.listTables(org, { areaId }, { page: 1, pageSize: 100 })),
		);
		const tableIds: string[] = [];
		const tableCreated = new Map<string, boolean>();
		for (let i = 1; i <= 12; i++) {
			const code = `SEED-EXT-T${String(i).padStart(2, "0")}`;
			const table = ensure(
				find(tables, (x) => x.code === code),
				() =>
					fnb.createTable(org, {
						areaId: areaIds[(i - 1) % areaIds.length] ?? mainAreaId,
						code,
						seats: i % 4 === 0 ? 8 : i % 2 === 0 ? 4 : 2,
					}),
			);
			tableIds.push(table.record.id);
			tableCreated.set(table.record.id, table.created);
		}
		const recipes = fnb.listRecipes(org);
		// Demo menu across stations (bếp nóng / bếp nguội / bar).
		const menuSpecs = [
			["SEED-EXT-DISH", "bep-nong", 120_000],
			["SEED-EXT-DISH-2", "bep-nguoi", 90_000],
			["SEED-EXT-DISH-3", "bar", 60_000],
			["SEED-DEMO-FB-PHO", "bep-nong", 75_000],
			["SEED-DEMO-FB-COMGA", "bep-nong", 65_000],
			["SEED-DEMO-FB-LAU", "bep-nong", 289_000],
			["SEED-DEMO-FB-GOI", "bep-nguoi", 85_000],
			["SEED-DEMO-FB-SALAD", "bep-nguoi", 79_000],
			["SEED-DEMO-FB-CAPHE", "bar", 35_000],
			["SEED-DEMO-FB-TRASUA", "bar", 45_000],
			["SEED-DEMO-FB-SINHTO", "bar", 55_000],
			["SEED-DEMO-FB-BANH", "bep-nguoi", 49_000],
		] as const;
		for (const [dishSku, station] of menuSpecs) {
			const recipe = ensure(
				find(recipes, (r) => r.dishSku === dishSku),
				() =>
				fnb.upsertRecipe(org, {
					dishSku,
					station,
						ingredients: [
							{ sku: s.ref.sku, quantity: 1, unitCost: 50_000 },
						],
				}),
			);
			s.done(
				"fnb-kitchen",
				"recipes",
				recipe.record,
				recipe.created,
				"active",
			);
		}

		if (s.ref.shiftId && s.ref.warehouseId && tableIds[0]) {
			const orders = items(
				fnb.listOrders(org, {}, { page: 1, pageSize: 200 }),
			);
			// Open demo orders on the first three tables; ticket states
			// cycle queued/cooking/done/cancelled per table.
			for (let tIdx = 0; tIdx < 3; tIdx++) {
				const tableId = tableIds[tIdx] as string;
				const hasSeedOrder = orders.some((o) => o.tableId === tableId);
			if (!hasSeedOrder) {
					const lines = menuSpecs
						.slice(tIdx * 3, tIdx * 3 + 3)
						.map(([sku, , unitPrice]) => ({
							sku,
							quantity: 1,
							unitPrice,
						}));
				fnb.openOrder(org, {
						tableId,
					shiftId: s.ref.shiftId,
					warehouseId: s.ref.warehouseId,
						customerId:
							s.ref.customerIds[
								tIdx % Math.max(1, s.ref.customerIds.length)
					],
						lines,
						paymentMethod: tIdx === 1 ? "card" : "cash",
					vatRate: 0,
				});
			}
			s.tally("fnb-kitchen", "orders:open", !hasSeedOrder);
			const tickets = items(
					fnb.listTickets(
						org,
						{ tableId },
						{ page: 1, pageSize: 50 },
					),
			);
			tickets.forEach((ticket, idx) => {
				let record = ticket;
					const target = (idx + tIdx) % 4;
					if (target === 1 && record.status === "queued")
					record = fnb.startTicket(org, record.id);
					if (target === 2 && record.status === "queued") {
					record = fnb.startTicket(org, record.id);
					record = fnb.completeTicket(org, record.id);
				}
					if (target === 3 && record.status === "queued")
					record = fnb.cancelTicket(org, record.id);
					s.done(
						"fnb-kitchen",
						"kitchenTickets",
						record,
						!hasSeedOrder,
					);
			});
			}
			// Opening orders occupies their tables; tally final states.
			for (const areaId of areaIds) {
				for (const table of items(
					fnb.listTables(org, { areaId }, { page: 1, pageSize: 100 }),
				)) {
					if (tableCreated.has(table.id))
						s.done(
							"fnb-kitchen",
							"tables",
							table,
							tableCreated.get(table.id) ?? false,
						);
				}
			}
		}
	});

	// ── services-booking ─────────────────────────────────────────────────
	s.section("services-booking", () => {
		const booking = get(ServicesBookingService);
		const employeeId = s.ref.employeeIds[0];
		if (!employeeId)
			throw new Error("no seed employee for services-booking");
		const offerings = items(
			booking.listOfferings(org, {}, { page: 1, pageSize: 100 }),
		);
		const offering = ensure(
			find(
				offerings,
				(o) => o.name === "Seed mở rộng · Bảo dưỡng thiết bị",
			),
			() =>
				booking.createOffering(org, {
					name: "Seed mở rộng · Bảo dưỡng thiết bị",
					durationMinutes: 60,
					price: 500_000,
				}),
		);
		s.ref.offeringId = offering.record.id;
		s.done(
			"services-booking",
			"offerings",
			offering.record,
			offering.created,
			"active",
		);
		const inactiveOffering = ensure(
			find(offerings, (o) => o.name === "Seed mở rộng · Dịch vụ cũ"),
			() => {
				const createdOffering = booking.createOffering(org, {
					name: "Seed mở rộng · Dịch vụ cũ",
					durationMinutes: 30,
					price: 200_000,
				});
				return booking.updateOffering(org, createdOffering.id, {
					active: false,
				});
			},
		);
		s.done(
			"services-booking",
			"offerings",
			inactiveOffering.record,
			inactiveOffering.created,
			"inactive",
		);

		const bookings = items(
			booking.listBookings(org, {}, { page: 1, pageSize: 200 }),
		);
		const specs = [
			"booked",
			"confirmed",
			"done",
			"cancelled",
			"no-show",
		] as const;
		specs.forEach((target, idx) => {
			const notes = `seed-ext-booking-${target}`;
			const found = find(bookings, (b) => b.notes === notes);
			const created = ensure(found, () =>
				booking.createBooking(org, {
					serviceId: offering.record.id,
					employeeId,
					customerId:
						s.ref.customerIds[
							idx % Math.max(1, s.ref.customerIds.length)
						],
					startsAt: s.now + (idx + 1) * DAY,
					notes,
				}),
			);
			let record = created.record;
			if (
				(target === "confirmed" || target === "done") &&
				record.status === "booked"
			)
				record = booking.confirmBooking(org, record.id);
			if (target === "done" && record.status === "confirmed")
				record = booking.completeBooking(org, record.id, {
					paymentMethod: "cash",
				});
			if (target === "cancelled" && record.status === "booked")
				record = booking.cancelBooking(org, record.id);
			if (target === "no-show" && record.status === "booked")
				record = booking.markNoShow(org, record.id);
			s.done("services-booking", "bookings", record, created.created);
			if (target === "done") {
				// Review is one-per-booking in the service; ignore duplicates.
				try {
					booking.createServiceReview(org, record.id, {
						score: 5,
						comment: "Dịch vụ tốt (seed)",
					});
					s.tally("services-booking", "reviews:recorded", true);
				} catch {
					s.tally("services-booking", "reviews:recorded", false);
				}
			}
		});
		// Demo service catalogue + booking calendar across industries.
		const demoOfferingSpecs = [
			["Demo · Chăm sóc da spa", 60, 499_000],
			["Demo · Massage thư giãn", 90, 399_000],
			["Demo · Cắt uốn nhuộm tóc", 120, 699_000],
			["Demo · Vệ sinh máy lạnh", 60, 250_000],
			["Demo · Bảo trì điện máy tại nhà", 90, 450_000],
			["Demo · Rửa xe detailing", 120, 599_000],
			["Demo · Tư vấn bất động sản", 60, 0],
			["Demo · Khóa đào tạo bán hàng", 180, 1_990_000],
		] as const;
		const demoOfferingIds: string[] = [];
		for (const [name, durationMinutes, price] of demoOfferingSpecs) {
			const demoOffering = ensure(
				find(offerings, (o) => o.name === name),
				() =>
					booking.createOffering(org, {
						name,
						durationMinutes,
						price,
					}),
			);
			demoOfferingIds.push(demoOffering.record.id);
			s.done(
				"services-booking",
				"offerings",
				demoOffering.record,
				demoOffering.created,
				"active",
			);
		}
		const allBookings = items(
			booking.listBookings(org, {}, { page: 1, pageSize: 200 }),
		);
		const demoBookingCount = 15 * s.scale;
		for (let i = 1; i <= demoBookingCount; i++) {
			const target = specs[
				(i - 1) % specs.length
			] as (typeof specs)[number];
			const notes = `seed-demo-booking-${i}`;
			const found = find(allBookings, (b) => b.notes === notes);
			const created = ensure(found, () =>
				booking.createBooking(org, {
					serviceId:
						demoOfferingIds[(i - 1) % demoOfferingIds.length] ??
						offering.record.id,
					employeeId:
						s.ref.employeeIds[
							(i - 1) % Math.max(1, s.ref.employeeIds.length)
						] ?? employeeId,
					customerId:
						s.ref.customerIds[
							(i - 1) % Math.max(1, s.ref.customerIds.length)
						],
					startsAt:
						s.now + ((i % 14) + 1) * DAY + (i % 8) * 3_600_000,
					notes,
				}),
			);
			let record = created.record;
			if (
				(target === "confirmed" || target === "done") &&
				record.status === "booked"
			)
				record = booking.confirmBooking(org, record.id);
			if (target === "done" && record.status === "confirmed")
				record = booking.completeBooking(org, record.id, {
					paymentMethod: i % 2 === 0 ? "card" : "cash",
				});
			if (target === "cancelled" && record.status === "booked")
				record = booking.cancelBooking(org, record.id);
			if (target === "no-show" && record.status === "booked")
				record = booking.markNoShow(org, record.id);
			s.done("services-booking", "bookings", record, created.created);
			if (target === "done") {
				try {
					booking.createServiceReview(org, record.id, {
						score: 4 + (i % 2),
						comment: "Trải nghiệm dịch vụ demo tốt",
					});
					s.tally("services-booking", "reviews:recorded", true);
				} catch {
					s.tally("services-booking", "reviews:recorded", false);
				}
			}
		}
	});

	// ── support-warranty ─────────────────────────────────────────────────
	s.section("support-warranty", () => {
		const support = get(SupportWarrantyService);
		const centers = items(
			support.listCenters(org, { page: 1, pageSize: 100 }),
		);
		const center = ensure(
			find(
				centers,
				(c) => c.name === "Seed mở rộng · Trung tâm bảo hành",
			),
			() =>
				support.createCenter(org, {
					name: "Seed mở rộng · Trung tâm bảo hành",
					address: "Địa chỉ trung tâm seed, TP. Hồ Chí Minh",
				}),
		);
		s.done(
			"support-warranty",
			"centers",
			center.record,
			center.created,
			"active",
		);
		const serials = items(
			support.listSerials(org, {}, { page: 1, pageSize: 200 }),
		);
		const serialSpecs = [
			"SEED-EXT-SERIAL-01",
			"SEED-EXT-SERIAL-02",
			"SEED-EXT-SERIAL-03",
			"SEED-EXT-SERIAL-04",
		];
		for (const serial of serialSpecs) {
			const record = ensure(
				find(serials, (x) => x.serial === serial),
				() =>
				support.registerSerial(org, {
					serial,
					sku: s.ref.sku,
					customerId: s.ref.customerIds[0],
					soldAt: s.now - 60 * DAY,
					warrantyMonths: 12,
				}),
			);
			s.done(
				"support-warranty",
				"serials",
				record.record,
				record.created,
			);
		}
		const claims = items(
			support.listClaims(org, {}, { page: 1, pageSize: 200 }),
		);
		const claimSpecs = [
			{
				serial: "SEED-EXT-SERIAL-01",
				issue: "seed-ext-claim-open",
				target: "open",
			},
			{
				serial: "SEED-EXT-SERIAL-02",
				issue: "seed-ext-claim-repairing",
				target: "repairing",
			},
			{
				serial: "SEED-EXT-SERIAL-03",
				issue: "seed-ext-claim-completed",
				target: "completed",
			},
			{
				serial: "SEED-EXT-SERIAL-04",
				issue: "seed-ext-claim-rejected",
				target: "rejected",
			},
		] as const;
		for (const spec of claimSpecs) {
			const found = find(claims, (c) => c.issue === spec.issue);
			const claim = ensure(found, () =>
				support.createClaim(org, {
					serial: spec.serial,
					issue: spec.issue,
					centerId: center.record.id,
				}),
			);
			let record = claim.record;
			if (
				spec.target !== "open" &&
				spec.target !== "rejected" &&
				record.status === "reported"
			)
				record = support.diagnoseClaim(org, record.id, {
					diagnosis: "Chẩn đoán seed",
					estimatedCost: 300_000,
				});
			if (
				(spec.target === "repairing" || spec.target === "completed") &&
				record.status === "diagnosed"
			)
				record = support.startRepair(org, record.id);
			if (spec.target === "completed" && record.status === "in-repair")
				record = support.completeClaim(org, record.id, {
					actualCost: 280_000,
				});
			if (spec.target === "rejected" && record.status === "reported")
				record = support.rejectClaim(org, record.id, {
					reason: "Ngoài phạm vi bảo hành (seed)",
				});
			s.done("support-warranty", "claims", record, claim.created);
			if (spec.target === "completed") {
				const existingSurvey = support
					.surveySummary(org)
					.surveys.find((x) => x.claimId === record.id);
				if (!existingSurvey) {
					const survey = support.createSatisfactionSurvey(
						org,
						record.id,
					);
					support.submitSatisfactionSurvey(org, survey.id, {
						score: 5,
						comment: "Hài lòng (seed)",
					});
				}
				s.tally(
					"support-warranty",
					"satisfactionSurveys:submitted",
					!existingSurvey,
				);
			}
		}
		const tickets = items(
			support.listTickets(org, {}, { page: 1, pageSize: 200 }),
		);
		const ticket = ensure(
			find(
				tickets,
				(t) => t.subject === "Seed mở rộng · Hỗ trợ khách hàng",
			),
			() =>
				support.createTicketFromConversation(org, {
					conversationId: "seed-ext-conversation-1",
					customerId: s.ref.customerIds[0],
					subject: "Seed mở rộng · Hỗ trợ khách hàng",
					priority: "high",
				}),
		);
		s.done("support-warranty", "tickets", ticket.record, ticket.created);
	});

	// ── documents-approvals ──────────────────────────────────────────────
	s.section("documents-approvals", () => {
		const documents = get(DocumentsApprovalsService);
		const docs = items(
			documents.listDocuments(org, {}, { page: 1, pageSize: 200 }),
		);
		const specs = [
			{ title: "Seed mở rộng · Hợp đồng chờ duyệt", target: "pending" },
			{ title: "Seed mở rộng · Hợp đồng đã duyệt", target: "approved" },
			{ title: "Seed mở rộng · Hợp đồng bị từ chối", target: "rejected" },
			{ title: "Seed mở rộng · Tài liệu nháp", target: "draft" },
		] as const;
		for (const spec of specs) {
			const found = find(docs, (d) => d.title === spec.title);
			const doc = ensure(found, () =>
				documents.createDocument(org, {
					title: spec.title,
					documentType: "contract",
					content: "Nội dung tài liệu seed mở rộng.",
				}),
			);
			if (spec.target === "draft") {
				s.done(
					"documents-approvals",
					"documents",
					doc.record,
					doc.created,
				);
				continue;
			}
			const workflows = documents.listWorkflows(org, {
				documentId: doc.record.id,
			});
			const workflow = ensure(workflows[0], () =>
				documents.startApproval(org, doc.record.id, {
					steps: [{ approverId: ACTOR, role: "admin" }],
				}),
			);
			let record = workflow.record;
			if (spec.target !== "pending" && record.status === "in-progress")
				record = documents.decide(
					org,
					record.id,
					{ decision: spec.target, note: "Quyết định seed" },
					{ actorId: ACTOR },
				);
			s.done(
				"documents-approvals",
				"approvalWorkflows",
				record,
				workflow.created,
			);
			s.done(
				"documents-approvals",
				"documents",
				documents.getDocument(org, doc.record.id),
				doc.created,
			);
		}
	});

	// ── projects-tasks ───────────────────────────────────────────────────
	let seedProjectId: string | undefined;
	s.section("projects-tasks", () => {
		const projects = get(ProjectsTasksService);
		const existing = items(
			projects.listProjects(org, {}, { page: 1, pageSize: 200 }),
		);
		const project = ensure(
			find(existing, (p) => p.code === "SEED-EXT-PRJ"),
			() =>
			projects.createProject(org, {
				code: "SEED-EXT-PRJ",
				name: "Dự án seed mở rộng",
				budget: s.amount(500_000_000),
				managerId: s.ref.employeeIds[0],
				startsAt: s.now - 30 * DAY,
				endsAt: s.now + 60 * DAY,
			}),
		);
		seedProjectId = project.record.id;
		let projectRecord = project.record;
		if (projectRecord.status === "planned")
			projectRecord = projects.updateProject(org, projectRecord.id, {
				status: "active",
			});
		s.done("projects-tasks", "projects", projectRecord, project.created);
		const completedProject = ensure(
			find(existing, (p) => p.code === "SEED-EXT-PRJ-DONE"),
			() => {
				const createdProject = projects.createProject(org, {
					code: "SEED-EXT-PRJ-DONE",
					name: "Dự án seed đã hoàn thành",
					budget: 100_000_000,
				});
				return projects.completeProject(org, createdProject.id);
			},
		);
		s.done(
			"projects-tasks",
			"projects",
			completedProject.record,
			completedProject.created,
		);

		const milestones = projects.listMilestones(org, project.record.id);
		const milestone = ensure(
			find(milestones, (m) => m.name === "Seed mở rộng · Mốc 1"),
			() =>
				projects.createMilestone(org, project.record.id, {
					name: "Seed mở rộng · Mốc 1",
					dueDate: s.now + 14 * DAY,
				}),
		);
		s.done(
			"projects-tasks",
			"milestones",
			milestone.record,
			milestone.created,
		);
		const doneMilestone = ensure(
			find(milestones, (m) => m.name === "Seed mở rộng · Mốc đã xong"),
			() => {
				const createdMilestone = projects.createMilestone(
					org,
					project.record.id,
					{
					name: "Seed mở rộng · Mốc đã xong",
					dueDate: s.now - 7 * DAY,
			},
		);
				return projects.completeMilestone(
					org,
					project.record.id,
					createdMilestone.id,
				);
			},
		);
		s.done(
			"projects-tasks",
			"milestones",
			doneMilestone.record,
			doneMilestone.created,
		);

		const tasks = items(
			projects.listTasks(
				org,
				{ projectId: project.record.id },
				{ page: 1, pageSize: 200 },
			),
		);
		const taskSpecs = [
			{ title: "Seed mở rộng · Việc cần làm", status: "todo" as const },
			{
				title: "Seed mở rộng · Việc đang làm",
				status: "in-progress" as const,
			},
			{ title: "Seed mở rộng · Việc đã xong", status: "done" as const },
		];
		for (const spec of taskSpecs) {
			const found = find(tasks, (t) => t.title === spec.title);
			const task = ensure(found, () =>
				projects.createTask(org, project.record.id, {
					title: spec.title,
					milestoneId: milestone.record.id,
					assigneeId: s.ref.employeeIds[0],
					priority: "medium",
					dueDate: s.now + 7 * DAY,
					estimatedMinutes: 240,
				}),
			);
			let record = task.record;
			if (spec.status === "done" && s.ref.employeeIds[0]) {
				const logs = projects.listTimeLogs(org, { taskId: record.id });
				const hasLog = logs.length > 0;
				if (!hasLog && record.status !== "done")
					projects.logTime(org, record.id, {
						workerId: s.ref.employeeIds[0],
						minutes: 180,
						date: s.dateStr(-1),
						hourlyRate: 200_000,
						note: "Seed mở rộng ghi giờ",
					});
				s.tally("projects-tasks", "timeLogs:recorded", !hasLog);
			}
			if (record.status !== spec.status)
				record = projects.setTaskStatus(org, record.id, spec.status);
			s.done("projects-tasks", "tasks", record, task.created);
		}
		const templates = projects.listProjectTemplates(org);
		const template = ensure(
			find(templates, (t) => t.code === "SEED-EXT-TPL"),
			() =>
			projects.createProjectTemplate(org, {
				code: "SEED-EXT-TPL",
				name: "Mẫu dự án seed mở rộng",
				workType: "implementation",
				defaultBudget: 200_000_000,
				milestones: [{ name: "Khởi động", dueOffsetDays: 0 }],
					tasks: [
						{ title: "Khảo sát hiện trạng", milestoneIndex: 0 },
					],
			}),
		);
		s.done(
			"projects-tasks",
			"projectTemplates",
			template.record,
			template.created,
			"active",
		);
	});

	// ── marketing-automation ─────────────────────────────────────────────
	s.section("marketing-automation", () => {
		const marketing = get(MarketingAutomationService);
		const campaigns = items(
			marketing.listCampaigns(org, {}, { page: 1, pageSize: 200 }),
		);
		const specs = ["draft", "active", "paused", "ended"] as const;
		let activeCampaignId: string | undefined;
		for (const target of specs) {
			const name = `Seed mở rộng · Chiến dịch ${target}`;
			const found = find(campaigns, (c) => c.name === name);
			const campaign = ensure(found, () =>
				marketing.createCampaign(org, {
					name,
					type: "promotion",
					channels: ["pos", "web"],
					startsAt: s.now - 7 * DAY,
					endsAt: s.now + 30 * DAY,
					budgetCap: 50_000_000,
					rules: [{ kind: "percent", percentOff: 10 }],
				}),
			);
			let record = campaign.record;
			if (target !== "draft" && record.status === "draft")
				record = marketing.activateCampaign(org, record.id);
			if (target === "paused" && record.status === "active")
				record = marketing.pauseCampaign(org, record.id);
			if (
				target === "ended" &&
				(record.status === "active" || record.status === "paused")
			)
				record = marketing.endCampaign(org, record.id);
			if (target === "active") activeCampaignId = record.id;
			s.done(
				"marketing-automation",
				"campaigns",
				record,
				campaign.created,
			);
		}
		const vouchers = items(
			marketing.listVouchers(org, {}, { page: 1, pageSize: 200 }),
		);
		const voucherSpecs = [
			{ code: "SEED-EXT-VOUCHER-ACTIVE", target: "active" },
			{ code: "SEED-EXT-VOUCHER-OFF", target: "disabled" },
		] as const;
		for (const spec of voucherSpecs) {
			const found = find(vouchers, (v) => v.code === spec.code);
			const voucher = ensure(found, () =>
				marketing.createVoucher(org, {
					code: spec.code,
					campaignId: activeCampaignId,
					discountKind: "percent",
					percentOff: 15,
					maxUses: 100,
					startsAt: s.now - DAY,
					endsAt: s.now + 30 * DAY,
				}),
			);
			let record = voucher.record;
			if (spec.target === "disabled" && record.status === "active")
				record = marketing.disableVoucher(org, record.id);
			s.done("marketing-automation", "vouchers", record, voucher.created);
		}
		const redemptions = items(
			marketing.listRedemptions(org, {}, { page: 1, pageSize: 200 }),
		);
		const hasRedemption = redemptions.some(
			(r) => r.orderReference === "seed-ext-voucher-order-1",
		);
		if (!hasRedemption)
			marketing.redeemVoucher(org, {
				code: "SEED-EXT-VOUCHER-ACTIVE",
				customerId: s.ref.customerIds[0],
				orderReference: "seed-ext-voucher-order-1",
				discount: 150_000,
			});
		s.tally(
			"marketing-automation",
			"voucherRedemptions:recorded",
			!hasRedemption,
		);

		{
			const flashCampaign = ensure(
				find(campaigns, (c) => c.name === "Seed mở rộng · Flash sale"),
				() =>
					marketing.createCampaign(org, {
						name: "Seed mở rộng · Flash sale",
						type: "flash-sale",
						channels: ["web"],
						startsAt: s.now - DAY,
						endsAt: s.now + 7 * DAY,
						rules: [{ kind: "percent", percentOff: 30 }],
					}),
			);
			let flashCampaignRecord = flashCampaign.record;
			if (flashCampaignRecord.status === "draft")
				flashCampaignRecord = marketing.activateCampaign(
					org,
					flashCampaignRecord.id,
				);
			s.done(
				"marketing-automation",
				"campaigns",
				flashCampaignRecord,
				flashCampaign.created,
			);
			const flashItems = items(
				marketing.listFlashSaleItems(
					org,
					{ campaignId: flashCampaignRecord.id },
					{ page: 1, pageSize: 100 },
				),
			);
			const flash = ensure(
				find(flashItems, (f) => f.sku === s.ref.sku),
				() =>
				marketing.createFlashSaleItem(org, {
					campaignId: flashCampaignRecord.id,
					sku: s.ref.sku,
					campaignPrice: s.amount(900_000),
					quota: 20,
				}),
			);
			s.done(
				"marketing-automation",
				"flashSaleItems",
				flash.record,
				flash.created,
				"active",
			);
		}
		const carts = items(
			marketing.listCarts(org, {}, { page: 1, pageSize: 200 }),
		);
		const cart = ensure(
			find(carts, (c) => c.externalCartId === "seed-ext-cart-1"),
			() =>
				marketing.recordCartActivity(org, {
					customerId: s.ref.customerIds[0],
					channel: "web",
					externalCartId: "seed-ext-cart-1",
					lines: [
						{ sku: s.ref.sku, quantity: 1, unitPrice: 1_000_000 },
					],
				}),
		);
		s.done("marketing-automation", "carts", cart.record, cart.created);
	});

	// ── social-live-commerce ─────────────────────────────────────────────
	s.section("social-live-commerce", () => {
		const social = get(SocialLiveCommerceService);
		const channels = social.listChannels(org);
		const channel = ensure(
			find(channels, (c) => c.externalId === "seed-ext-page-1"),
			() =>
			social.createChannel(org, {
				channelType: "facebook",
				externalId: "seed-ext-page-1",
				name: "Trang seed mở rộng",
			}),
		);
		s.done(
			"social-live-commerce",
			"channels",
			channel.record,
			channel.created,
		);
		const conversations = items(
			social.listConversations(
				org,
				{ channelId: channel.record.id },
				{ page: 1, pageSize: 200 },
			),
		);
		const openConversation = ensure(
			find(
				conversations,
				(c) => c.externalCustomerId === "seed-ext-social-customer-1",
			),
			() => {
				social.ingestWebhook(org, channel.record.id, {
					eventId: "seed-ext-social-event-1",
					kind: "message",
					externalCustomerId: "seed-ext-social-customer-1",
					customerName: "Khách mạng xã hội seed",
					text: "Cho mình hỏi giá sản phẩm seed",
				});
				const after = items(
					social.listConversations(
						org,
						{ channelId: channel.record.id },
						{ page: 1, pageSize: 200 },
					),
				);
				const createdConversation = find(
					after,
					(c) =>
						c.externalCustomerId === "seed-ext-social-customer-1",
				);
				if (!createdConversation)
					throw new Error(
						"conversation not created by webhook ingest",
					);
				return createdConversation;
			},
		);
		s.done(
			"social-live-commerce",
			"conversations",
			openConversation.record,
			openConversation.created,
		);
		const resolvedConversation = ensure(
			find(
				conversations,
				(c) => c.externalCustomerId === "seed-ext-social-customer-2",
			),
			() => {
				social.ingestWebhook(org, channel.record.id, {
					eventId: "seed-ext-social-event-2",
					kind: "message",
					externalCustomerId: "seed-ext-social-customer-2",
					customerName: "Khách mạng xã hội seed 2",
					text: "Mình đã nhận được hàng, cảm ơn shop",
				});
				const after = items(
					social.listConversations(
						org,
						{ channelId: channel.record.id },
						{ page: 1, pageSize: 200 },
					),
				);
				const createdConversation = find(
					after,
					(c) =>
						c.externalCustomerId === "seed-ext-social-customer-2",
				);
				if (!createdConversation)
					throw new Error(
						"conversation not created by webhook ingest",
					);
				return social.resolveConversation(org, createdConversation.id);
			},
		);
		s.done(
			"social-live-commerce",
			"conversations",
			resolvedConversation.record,
			resolvedConversation.created,
		);

		const drafts = social.listDraftOrders(org, {
			conversationId: openConversation.record.id,
		});
		const draft = ensure(drafts[0], () =>
			social.createDraftOrder(org, openConversation.record.id, {
				lines: [{ sku: s.ref.sku, quantity: 1, unitPrice: 1_000_000 }],
				phone: "0901999001",
				address: "Địa chỉ khách seed",
			}),
		);
		s.done(
			"social-live-commerce",
			"draftOrders",
			draft.record,
			draft.created,
		);

		const flows = social.listChatbotFlows(org);
		const flow = ensure(
			find(flows, (f) => f.name === "Seed mở rộng · Chatbot"),
			() =>
			social.createChatbotFlow(org, {
				name: "Seed mở rộng · Chatbot",
				channelId: channel.record.id,
					blocks: [
						{
							id: "seed-ext-block-gia",
							keywords: ["gia", "giá"],
							reply: "Giá sản phẩm seed là 1.000.000đ.",
						},
					],
				fallbackReply: "Nhân viên sẽ phản hồi sớm.",
			}),
		);
		s.done(
			"social-live-commerce",
			"chatbotFlows",
			flow.record,
			flow.created,
			"active",
		);

		const sessions = social.listLiveSessions(org);
		const liveSpecs = [
			{ title: "Seed mở rộng · Livestream sắp tới", status: "scheduled" },
			{ title: "Seed mở rộng · Livestream đã kết thúc", status: "ended" },
		] as const;
		for (const spec of liveSpecs) {
			const found = find(sessions, (x) => x.title === spec.title);
			const session = ensure(found, () =>
				social.createLiveSession(org, {
					channelId: channel.record.id,
					title: spec.title,
					scheduledAt: s.now + DAY,
				}),
			);
			let record = session.record;
			if (spec.status === "ended" && record.status !== "ended")
				record = social.updateLiveSession(org, record.id, {
					status: "ended",
				});
			s.done(
				"social-live-commerce",
				"liveSessions",
				record,
				session.created,
			);
		}
		const careCampaigns = social.listCareCampaigns(org);
		const care = ensure(
			find(
				careCampaigns,
				(c) => c.name === "Seed mở rộng · Chăm sóc sau giao",
			),
			() =>
			social.createCareCampaign(org, {
				name: "Seed mở rộng · Chăm sóc sau giao",
				triggerStatus: "delivered",
				template: "Cảm ơn bạn đã mua hàng tại cửa hàng seed.",
			}),
		);
		s.done(
			"social-live-commerce",
			"careCampaigns",
			care.record,
			care.created,
			"active",
		);
	});

	// ── ai-copilot ───────────────────────────────────────────────────────
	s.section("ai-copilot", () => {
		const ai = get(AiCopilotService);
		const drafts = ai.listDrafts(org);
		const draft = ensure(
			find(drafts, (d) =>
				JSON.stringify(d.context ?? {}).includes("seed-extended"),
			),
			() =>
				ai.createDraft(org, {
					kind: "product-description",
					context: {
						source: "seed-extended",
						productName: "Sản phẩm seed",
					},
				}),
		);
		s.done("ai-copilot", "drafts", draft.record, draft.created);
		const approvedDraft = ensure(
			find(drafts, (d) => d.kind === "sales-order"),
			() => {
				const createdDraft = ai.createDraft(org, {
					kind: "sales-order",
					context: {
						shiftId: s.ref.shiftId,
						customerId: s.ref.customerIds[0],
						customerName: "Khách hàng seed",
						warehouseId: s.ref.warehouseId,
						lines: [
							{
								sku: s.ref.sku,
								quantity: 1,
								unitPrice: 1_000_000,
							},
						],
						vatRate: 0,
					},
				});
				ai.approveDraft(org, createdDraft.id, { actorId: ACTOR });
				return ai.getDraft(org, createdDraft.id);
			},
		);
		s.done(
			"ai-copilot",
			"drafts",
			approvedDraft.record,
			approvedDraft.created,
		);
		// Extraction has no list surface and re-extracting duplicates, so
		// extraction/proposals/forecast run only on the first seed run
		// (marked by the seed draft not existing yet).
		if (draft.created) {
			for (const spec of [
				{ invoiceNumber: "SEED-EXT-AI-INV-1", decision: "approved" },
				{ invoiceNumber: "SEED-EXT-AI-INV-2", decision: "rejected" },
				{ invoiceNumber: "SEED-EXT-AI-INV-3", decision: "pending" },
			] as const) {
				const extraction = ai.extractDocument(
					org,
					{
						documentType: "purchase-invoice",
						invoiceNumber: spec.invoiceNumber,
						supplierName: "Nhà cung cấp seed mở rộng",
						supplierTaxCode: "0300000001",
						issueDate: s.now - 5 * DAY,
						lines: [
							{
								description: "Hàng hoá seed",
								sku: s.ref.sku,
								quantity: 2,
								unitPrice: 500_000,
							},
						],
					},
					{ actorId: ACTOR },
				);
				const proposal = ai.createAccountingProposal(
					org,
					extraction.id,
					{
					actorId: ACTOR,
					},
				);
				if (spec.decision === "approved")
					ai.approveProposal(org, proposal.id, { actorId: ACTOR });
				if (spec.decision === "rejected")
					ai.rejectProposal(org, proposal.id, {
						actorId: ACTOR,
						note: "Chưa đủ chứng từ (seed)",
					});
			}
			ai.runForecast(org, { horizonDays: 30, windowDays: 30 });
			ai.scanAnomalies(org);
		}
		s.tally("ai-copilot", "extractions:extracted", draft.created);
		s.tally("ai-copilot", "extractions:extracted", draft.created);
		s.tally("ai-copilot", "extractions:extracted", draft.created);
		s.tally("ai-copilot", "accountingProposals:approved", draft.created);
		s.tally("ai-copilot", "accountingProposals:rejected", draft.created);
		s.tally("ai-copilot", "accountingProposals:pending", draft.created);
		s.tally("ai-copilot", "forecastRuns:computed", draft.created);
	});

	// ── growth-ai ────────────────────────────────────────────────────────
	s.section("growth-ai", () => {
		const growth = get(GrowthAiService);
		const models = growth.listModels(org);
		const model = ensure(
			find(models, (m) => m.key === "seed-ext-model"),
			() =>
			growth.registerModel(org, {
				key: "seed-ext-model",
				displayName: "Mô hình seed mở rộng",
				capability: "content-generation",
				provider: "seed",
				costPer1kInputTokens: 10,
				costPer1kOutputTokens: 30,
			}),
		);
		s.done("growth-ai", "models", model.record, model.created, "active");
		const prompts = growth.listPrompts(org);
		const prompt = ensure(
			find(prompts, (p) => p.key === "seed-ext-prompt"),
			() =>
			growth.registerPrompt(org, {
				key: "seed-ext-prompt",
				template: "Tóm tắt tình hình kinh doanh seed: {{context}}",
			}),
		);
		s.done("growth-ai", "prompts", prompt.record, prompt.created, "active");
		const actions = items(
			growth.listActions(org, {}, { page: 1, pageSize: 200 }),
		);
		const actionSpecs = [
			{ title: "Seed mở rộng · Hành động chờ duyệt", target: "pending" },
			{ title: "Seed mở rộng · Hành động đã duyệt", target: "executed" },
			{
				title: "Seed mở rộng · Hành động bị từ chối",
				target: "rejected",
			},
		] as const;
		for (const spec of actionSpecs) {
			const found = find(actions, (a) => a.title === spec.title);
			const action = ensure(found, () =>
				growth.createAction(org, {
					kind: "purchase-order.create",
					source: "forecast",
					title: spec.title,
					explanation: "Đề xuất seed mở rộng dựa trên tồn kho.",
					payload: {
						supplierId: s.ref.supplierId,
						warehouseId: s.ref.warehouseId,
						lines: [
							{
								sku: s.ref.sku,
								quantity: 10,
								unitCost: 1_000_000,
							},
						],
					},
					confidence: 0.8,
				}),
			);
			let record = action.record;
			if (spec.target === "executed" && record.status === "pending")
				record = growth.approveAction(org, record.id);
			if (spec.target === "rejected" && record.status === "pending")
				record = growth.rejectAction(org, record.id, {
					note: "Chưa cần (seed)",
				});
			s.done("growth-ai", "pendingActions", record, action.created);
		}
		const incidents = items(
			growth.listIncidents(org, { page: 1, pageSize: 200 }),
		);
		const incident = ensure(
			find(incidents, (i) => i.detail.includes("seed-extended")),
			() =>
				growth.recordIncident(org, {
					kind: "low-confidence-blocked",
					detail: "Sự cố seed-extended: độ tin cậy thấp",
				}),
		);
		s.done(
			"growth-ai",
			"incidents",
			incident.record,
			incident.created,
			"recorded",
		);
		const seasonal = growth.listSeasonalEvents(org);
		const event = ensure(
			find(seasonal, (e) => e.name === "Seed mở rộng · Mùa cao điểm"),
			() =>
			growth.createSeasonalEvent(org, {
				name: "Seed mở rộng · Mùa cao điểm",
				startDate: s.dateStr(14),
				endDate: s.dateStr(30),
				upliftFactor: 1.4,
			}),
		);
		s.done(
			"growth-ai",
			"seasonalEvents",
			event.record,
			event.created,
			"active",
		);
		const inbox = items(
			growth.listInboxMessages(org, {}, { page: 1, pageSize: 200 }),
		);
		const message = ensure(
			find(inbox, (m) => m.conversationId === "seed-ext-growth-inbox-1"),
			() =>
				growth.ingestInboxMessage(org, {
					channel: "facebook",
					conversationId: "seed-ext-growth-inbox-1",
					customerId: s.ref.customerIds[0],
					text: "Cho mình hỏi sản phẩm seed còn hàng không?",
					productName: "Sản phẩm seed",
				}),
		);
		s.done("growth-ai", "inboxMessages", message.record, message.created);
	});

	// ── automation-api ───────────────────────────────────────────────────
	s.section("automation-api", () => {
		const automation = get(AutomationApiService);
		const keys = items(
			automation.listApiKeys(org, { page: 1, pageSize: 200 }),
		);
		const key = ensure(
			find(keys, (k) => k.name === "Seed mở rộng · API key"),
			() =>
			// Raw key returned once by the service is dropped here.
			automation.createApiKey(org, {
				name: "Seed mở rộng · API key",
				scopes: ["read"],
			}).apiKey,
		);
		s.done("automation-api", "apiKeys", key.record, key.created, "active");
		const revokedKey = ensure(
			find(keys, (k) => k.name === "Seed mở rộng · API key đã thu hồi"),
			() => {
				const createdKey = automation.createApiKey(org, {
					name: "Seed mở rộng · API key đã thu hồi",
					scopes: ["read"],
				});
				return automation.revokeApiKey(org, createdKey.apiKey.id);
			},
		);
		s.done(
			"automation-api",
			"apiKeys",
			revokedKey.record,
			revokedKey.created,
			"revoked",
		);

		// Webhook receivers point at the real MER API health endpoint.
		// Webhook dispatch is real signed HTTP; the seed subscription
		// points at our own health endpoint and the seed event fires
		// once, so seeding can never hammer a third party. Legacy
		// example.vn subscriptions are re-pointed in place.
		const webhookUrl = "https://api.mercms.shop/api/v1/health";
		const subscriptions = items(
			automation.listSubscriptions(org, { page: 1, pageSize: 200 }),
		);
		const reconcileSubscription = (
			legacyUrl: string,
			status: "active" | "paused",
		) => {
			const found = find(
				subscriptions,
				(x) =>
					x.url === legacyUrl ||
					(x.url === webhookUrl && x.status === status),
			);
			if (found) {
				let record =
					found.url === webhookUrl
						? found
						: automation.updateSubscription(org, found.id, {
								url: webhookUrl,
							});
				if (status === "paused" && record.status !== "paused")
					record = automation.pauseSubscription(org, record.id);
				if (status === "active" && record.status !== "active")
					record = automation.resumeSubscription(org, record.id);
				return { record, created: false };
			}
			const createdSubscription = automation.createSubscription(org, {
				url: webhookUrl,
				eventTypes: ["pos.order-completed"],
				secret: "seed-ext-webhook-secret-not-printed",
			});
			return {
				record:
					status === "paused"
						? automation.pauseSubscription(org, createdSubscription.id)
						: createdSubscription,
				created: true,
			};
		};
		const subscription = reconcileSubscription(
			"https://example.vn/seed-ext-webhook",
			"active",
		);
		s.done(
			"automation-api",
			"webhookSubscriptions",
			subscription.record,
			subscription.created,
		);
		const pausedSubscription = reconcileSubscription(
			"https://example.vn/seed-ext-webhook-paused",
			"paused",
		);
		s.done(
			"automation-api",
			"webhookSubscriptions",
			pausedSubscription.record,
			pausedSubscription.created,
		);

		const rules = items(
			automation.listRules(org, { page: 1, pageSize: 200 }),
		);
		const rule = ensure(
			find(rules, (r) => r.name === "Seed mở rộng · Quy tắc tự động"),
			() =>
			automation.createRule(org, {
				name: "Seed mở rộng · Quy tắc tự động",
				triggerEventType: "pos.order-completed",
					action: {
						type: "notification",
						message: "Đơn hàng mới (seed)",
					},
			}),
		);
		s.done("automation-api", "rules", rule.record, rule.created);
		const pausedRule = ensure(
			find(rules, (r) => r.name === "Seed mở rộng · Quy tắc tạm dừng"),
			() => {
				const createdRule = automation.createRule(org, {
					name: "Seed mở rộng · Quy tắc tạm dừng",
					triggerEventType: "pos.order-completed",
					action: { type: "notification", message: "Thông báo seed" },
				});
				return automation.pauseRule(org, createdRule.id);
			},
		);
		s.done(
			"automation-api",
			"rules",
			pausedRule.record,
			pausedRule.created,
		);
		if (rule.created) {
			automation.handleEvent(org, {
				eventId: "seed-ext-automation-event-1",
				type: "pos.order-completed",
				payload: { orderId: "seed-ext-order-1", total: 1_000_000 },
			});
		}
		s.tally("automation-api", "ruleExecutions:triggered", rule.created);
	});

	// ── integrations-invoicing ───────────────────────────────────────────
	s.section("integrations-invoicing", () => {
		const integrations = get(IntegrationsInvoicingService);
		const providers = items(
			integrations.listProviders(org, {}, { page: 1, pageSize: 100 }),
		);
		const provider = ensure(
			find(providers, (p) => p.provider === "seed-ext-pay"),
			() =>
				integrations.createProvider(org, {
					kind: "payment",
					provider: "seed-ext-pay",
					displayName: "Cổng thanh toán seed",
				}),
		);
		s.done(
			"integrations-invoicing",
			"providers",
			provider.record,
			provider.created,
			"active",
		);
		const inactiveProvider = ensure(
			find(providers, (p) => p.provider === "seed-ext-pay-off"),
			() => {
				const createdProvider = integrations.createProvider(org, {
					kind: "payment",
					provider: "seed-ext-pay-off",
					displayName: "Cổng thanh toán seed (ngưng)",
				});
				return integrations.updateProvider(org, createdProvider.id, {
					active: false,
				});
			},
		);
		s.done(
			"integrations-invoicing",
			"providers",
			inactiveProvider.record,
			inactiveProvider.created,
			"inactive",
		);

		const payments = items(
			integrations.listPayments(org, {}, { page: 1, pageSize: 200 }),
		);
		const paymentSpecs = [
			"pending",
			"succeeded",
			"failed",
			"refunded",
		] as const;
		for (const target of paymentSpecs) {
			const reference = `seed-ext-payment-${target}`;
			const found = find(
				payments,
				(p) => p.providerReference === reference,
			);
			const payment = ensure(found, () =>
				integrations.createPayment(org, {
					provider: "seed-ext-pay",
					method: "card",
					amount: s.amount(750_000),
					providerReference: reference,
					referenceType: "seed-extended",
					referenceId: reference,
				}),
			);
			let record = payment.record;
			if (
				(target === "succeeded" || target === "refunded") &&
				record.status === "pending"
			)
				record = integrations.markPaymentSucceeded(org, record.id);
			if (target === "refunded" && record.status === "succeeded")
				record = integrations.refundPayment(org, record.id, {
					amount: record.amount,
				});
			if (target === "failed" && record.status === "pending")
				record = integrations.markPaymentFailed(org, record.id, {
					reason: "Thẻ bị từ chối (seed)",
				});
			s.done(
				"integrations-invoicing",
				"payments",
				record,
				payment.created,
			);
		}

		const einvoices = items(
			integrations.listEInvoices(org, {}, { page: 1, pageSize: 200 }),
		);
		const einvoiceSpecs = ["draft", "issued", "cancelled"] as const;
		for (const target of einvoiceSpecs) {
			const sourceId = `seed-ext-einvoice-${target}`;
			const found = find(einvoices, (e) => e.sourceId === sourceId);
			const einvoice = ensure(found, () =>
				integrations.createEInvoiceDraft(org, {
					sourceType: "pos-order",
					sourceId,
					buyerName: "Khách hàng seed",
					subtotal: 1_000_000,
					vatAmount: 100_000,
					provider: "seed-ext-pay",
				}),
			);
			let record = einvoice.record;
			if (
				(target === "issued" || target === "cancelled") &&
				record.status === "draft"
			)
				record = integrations.issueEInvoice(org, record.id);
			if (target === "cancelled" && record.status === "issued")
				record = integrations.cancelEInvoice(org, record.id);
			s.done(
				"integrations-invoicing",
				"einvoices",
				record,
				einvoice.created,
			);
		}

		if (s.ref.warehouseId) {
			const registers = integrations.listCashRegisters(org);
			const register = ensure(
				find(registers, (r) => r.code === "SEED-EXT-REG"),
				() =>
				integrations.createCashRegister(org, {
					code: "SEED-EXT-REG",
					name: "Máy tính tiền seed",
					warehouseId: s.ref.warehouseId as string,
					provider: "seed-ext-pay",
				}),
			);
			s.done(
				"integrations-invoicing",
				"cashRegisters",
				register.record,
				register.created,
			);
			const batches = integrations.listCashRegisterBatches(
				org,
				register.record.id,
			);
			const batch = ensure(batches[0], () =>
				integrations.createCashRegisterBatch(org, register.record.id, {
					periodStart: s.dateStr(-1),
					periodEnd: s.dateStr(0),
				}),
			);
			s.done(
				"integrations-invoicing",
				"cashRegisterBatches",
				batch.record,
				batch.created,
			);
		}
	});

	// ── assets-maintenance ───────────────────────────────────────────────
	s.section("assets-maintenance", () => {
		const assets = get(AssetsMaintenanceService);
		const existing = items(
			assets.listAssets(org, {}, { page: 1, pageSize: 200 }),
		);
		const asset = ensure(
			find(existing, (a) => a.code === "SEED-EXT-ASSET-01"),
			() =>
			assets.createAsset(org, {
				code: "SEED-EXT-ASSET-01",
				name: "Thiết bị seed mở rộng",
				category: "equipment",
				purchasedAt: s.now - 365 * DAY,
				purchasePrice: s.amount(50_000_000),
				depreciationMonths: 60,
				departmentId: s.ref.departmentId,
				location: "Cửa hàng seed",
			}),
		);
		s.done("assets-maintenance", "assets", asset.record, asset.created);
		const retired = ensure(
			find(existing, (a) => a.code === "SEED-EXT-ASSET-OFF"),
			() => {
			const createdAsset = assets.createAsset(org, {
				code: "SEED-EXT-ASSET-OFF",
				name: "Thiết bị seed đã thanh lý",
				category: "equipment",
				purchasedAt: s.now - 3 * 365 * DAY,
				purchasePrice: 20_000_000,
				depreciationMonths: 36,
			});
			return assets.retireAsset(org, createdAsset.id);
			},
		);
		s.done("assets-maintenance", "assets", retired.record, retired.created);
		const schedules = assets.listSchedules(org, {
			assetId: asset.record.id,
		});
		const schedule = ensure(schedules[0], () =>
			assets.createSchedule(org, {
				assetId: asset.record.id,
				intervalMonths: 6,
				firstDueAt: s.now + 30 * DAY,
			}),
		);
		s.done(
			"assets-maintenance",
			"maintenanceSchedules",
			schedule.record,
			schedule.created,
			"active",
		);
		const tickets = items(
			assets.listTickets(
				org,
				{ assetId: asset.record.id },
				{ page: 1, pageSize: 100 },
			),
		);
		const ticketSpecs = [
			{ title: "Seed mở rộng · Bảo trì chờ xử lý", target: "reported" },
			{ title: "Seed mở rộng · Bảo trì đang làm", target: "in-progress" },
			{ title: "Seed mở rộng · Bảo trì đã xong", target: "done" },
		] as const;
		for (const spec of ticketSpecs) {
			const found = find(tickets, (t) => t.title === spec.title);
			const ticket = ensure(found, () =>
				assets.createTicket(org, {
					assetId: asset.record.id,
					title: spec.title,
					assigneeId: s.ref.employeeIds[0],
				}),
			);
			let record = ticket.record;
			if (spec.target !== "reported" && record.status === "reported")
				record = assets.startTicket(org, record.id);
			if (spec.target === "done" && record.status === "in-progress")
				record = assets.completeTicket(org, record.id, {
					cost: 500_000,
				});
			s.done(
				"assets-maintenance",
				"maintenanceTickets",
				record,
				ticket.created,
			);
		}
	});

	// ── trade-in ─────────────────────────────────────────────────────────
	s.section("trade-in", () => {
		const tradeIn = get(TradeInService);
		const rules = items(tradeIn.listSubsidyRules(org));
		const rule = ensure(
			find(rules, (r) => r.targetModelPattern === "seed-ext-model"),
			() =>
				tradeIn.upsertSubsidyRule(org, {
					targetModelPattern: "seed-ext-model",
					subsidyAmount: 1_000_000,
				}),
		);
		s.done("trade-in", "subsidyRules", rule.record, rule.created, "active");
		const valuations = items(
			tradeIn.listValuations(org, {}, { page: "1", pageSize: "200" }),
		);
		const specs = ["quoted", "accepted", "collected", "expired"] as const;
		for (const target of specs) {
			const serial = `SEED-EXT-TRADEIN-${target.toUpperCase()}`;
			const found = find(valuations, (v) => v.deviceSerial === serial);
			const valuation = ensure(found, () =>
				tradeIn.createValuation(org, {
					customerId: s.ref.customerIds[0],
					deviceModel: "Thiết bị cũ seed",
					deviceSerial: serial,
					conditionGrade: "B",
					basePrice: s.amount(8_000_000),
					targetModel: "seed-ext-model",
					warehouseId: s.ref.warehouseId,
					collectionWindowDays: target === "expired" ? 1 : 14,
				}),
			);
			let record = valuation.record;
			if (
				(target === "accepted" || target === "collected") &&
				record.status === "quoted"
			)
				record = tradeIn.acceptValuation(org, record.id, {
					orderReference: `seed-ext-tradein-${target}`,
					salePrice: 20_000_000,
				});
			if (target === "collected" && record.status === "accepted")
				record = tradeIn.collectValuation(org, record.id, {
					warehouseId: s.ref.warehouseId,
				});
			if (target === "expired" && record.status === "quoted") {
				tradeIn.expireOverdueValuations(org, { asOf: s.now + 2 * DAY });
				record = tradeIn.getValuation(org, record.id);
			}
			s.done("trade-in", "valuations", record, valuation.created);
		}
	});

	// ── multi-company: intercompany transactions ─────────────────────────
	s.section("multi-company", () => {
		const companies = get(MultiCompanyService);
		const existing = items(
			companies.listCompanies(org, {}, { page: 1, pageSize: 200 }),
		);
		for (const code of ["SEED-EXT-CO-A", "SEED-EXT-CO-B"]) {
			const company = ensure(
				find(existing, (c) => c.code === code),
				() =>
				companies.registerCompany(org, {
					code,
						name:
							code === "SEED-EXT-CO-A"
								? "Công ty seed A"
								: "Công ty seed B",
				}),
			);
			s.ref.companyIds.push(company.record.id);
			s.done(
				"multi-company",
				"companies",
				company.record,
				company.created,
			);
		}
		const [fromId, toId] = s.ref.companyIds;
		if (fromId && toId) {
			const transactions = items(
				companies.listIntercompanyTransactions(
					org,
					{},
					{ page: 1, pageSize: 200 },
				),
			);
			for (const type of ["sale", "service", "loan"] as const) {
				const reference = `seed-ext-intercompany-${type}`;
				const found = find(
					transactions,
					(t) => t.reference === reference,
				);
				const transaction = ensure(found, () =>
					companies.recordIntercompanyTransaction(org, {
						fromCompanyId: fromId,
						toCompanyId: toId,
						type,
						amount: s.amount(100_000_000),
						date: s.now - 5 * DAY,
						reference,
						note: "Giao dịch nội bộ seed mở rộng",
					}),
				);
				s.done(
					"multi-company",
					"intercompanyTransactions",
					transaction.record,
					transaction.created,
					type,
				);
			}
		}
	});

	// ── b2b-sales ────────────────────────────────────────────────────────
	s.section("b2b-sales", () => {
		const b2b = get(B2bSalesService);
		const customerId = s.ref.customerIds[0];
		const warehouseId = s.ref.warehouseId;
		if (!customerId || !warehouseId)
			throw new Error("no customer/warehouse for b2b");
		const priceList = items(
			b2b.listPriceList(
				org,
				{ sku: s.ref.sku },
				{ page: 1, pageSize: 100 },
			),
		);
		const entry = ensure(
			find(priceList, (e) => e.customerId === customerId),
			() =>
				b2b.setPriceListEntry(org, {
					customerId,
					sku: s.ref.sku,
					unitPrice: s.amount(900_000),
				}),
		);
		s.done(
			"b2b-sales",
			"dealerPriceList",
			entry.record,
			entry.created,
			"active",
		);

		const quotations = items(
			b2b.listQuotations(org, {}, { page: 1, pageSize: 200 }),
		);
		// Quotations have no marker field; identify seed quotations by
		// customer + status progression is unsafe, so only create the set
		// when no seed-sized quotation exists for this customer yet.
		const quotationSpecs = ["draft", "sent", "accepted"] as const;
		quotationSpecs.forEach((target, idx) => {
			// Quantity 7/8/9 is the deterministic marker per target state.
			const markerQuantity = 7 + idx;
			const found = quotations.find(
				(q) =>
					q.customerId === customerId &&
					q.lines?.some(
						(l) =>
							l.sku === s.ref.sku &&
							l.quantity === markerQuantity,
					),
			);
			const quotation = ensure(found, () =>
				b2b.createQuotation(org, {
					customerId,
					warehouseId,
					lines: [
						{
							sku: s.ref.sku,
							quantity: markerQuantity,
							unitPrice: 900_000,
						},
					],
					validityDays: 14,
				}),
			);
			let record = quotation.record;
			if (
				(target === "sent" || target === "accepted") &&
				record.status === "draft"
			)
				record = b2b.sendQuotation(org, record.id);
			if (target === "accepted" && record.status === "sent")
				record = b2b.acceptQuotation(org, record.id);
			s.done("b2b-sales", "quotations", record, quotation.created);
		});

		const orders = items(
			b2b.listOrders(org, {}, { page: 1, pageSize: 200 }),
		);
		const dealerOrder = ensure(
			find(orders, (o) => o.clientOrderId === "seed-ext-dealer-order-1"),
			() =>
				b2b.createDealerOrder(org, {
					customerId,
					warehouseId,
					lines: [{ sku: s.ref.sku, quantity: 3 }],
					clientOrderId: "seed-ext-dealer-order-1",
				}),
		);
		let orderRecord = dealerOrder.record;
		s.ref.b2bOrderId = orderRecord.id;
		if (orderRecord.status === "confirmed")
			orderRecord = b2b.deliverOrder(org, orderRecord.id);
		const invoices = items(
			b2b.listInvoices(org, {}, { page: 1, pageSize: 200 }),
		);
		const invoice = ensure(
			find(invoices, (i) => i.orderId === orderRecord.id),
			() => b2b.issueInvoice(org, orderRecord.id, { dueDays: 30 }),
		);
		s.done("b2b-sales", "invoices", invoice.record, invoice.created);
		// Issuing the invoice moves the order to its invoiced state.
		s.done(
			"b2b-sales",
			"dealerOrders",
			b2b.getOrder(org, orderRecord.id),
			dealerOrder.created,
		);

		const credit = b2b.setCreditTerms(org, customerId, {
			creditLimit: 500_000_000,
			paymentTermDays: 30,
			status: "active",
			note: "Hạn mức seed mở rộng",
		});
		s.tally("b2b-sales", `creditTerms:${credit.status ?? "active"}`, false);
		const suspendedCustomer = s.ref.customerIds[1];
		if (suspendedCustomer) {
			const suspended = b2b.setCreditTerms(org, suspendedCustomer, {
				creditLimit: 50_000_000,
				paymentTermDays: 7,
				status: "suspended",
				note: "Tạm ngưng tín dụng seed",
			});
			s.tally(
				"b2b-sales",
				`creditTerms:${suspended.status ?? "suspended"}`,
				false,
			);
		}
	});

	// ── industry-packs ───────────────────────────────────────────────────
	s.section("industry-packs", () => {
		const packs = get(IndustryPacksService);
		const available = packs.listPacks();
		const applications = items(
			packs.listApplications(org, { page: 1, pageSize: 100 }),
		);
		for (const pack of available.slice(0, 2)) {
			const found = find(applications, (a) => a.packCode === pack.code);
			const application = ensure(found, () =>
				packs.applyPack(org, pack.code),
			);
			s.done(
				"industry-packs",
				"packApplications",
				application.record,
				application.created,
				pack.code,
			);
		}
	});

	// ── reporting-alerts ─────────────────────────────────────────────────
	s.section("reporting-alerts", () => {
		const reporting = get(ReportingAlertsService);
		const definitions = items(
			reporting.listDefinitions(org, {}, { page: 1, pageSize: 200 }),
		);
		const definitionSpecs = [
			{
				code: "SEED-EXT-SALES",
				name: "Seed mở rộng · Doanh thu",
				nameKey: "mer.system.seeded.seedExtRevenue",
				category: "sales",
				metric: "sales.total" as const,
			},
			{
				code: "SEED-EXT-LOW-STOCK",
				name: "Seed mở rộng · Sắp hết hàng",
				nameKey: "mer.system.seeded.seedExtLowStock",
				category: "inventory",
				metric: "inventory.lowStockCount" as const,
			},
			{
				code: "SEED-EXT-OPEN-PO",
				name: "Seed mở rộng · Đơn mua đang mở",
				nameKey: "mer.system.seeded.seedExtOpenPurchaseOrders",
				category: "purchasing",
				metric: "purchasing.openOrders" as const,
			},
		];
		let firstDefinitionId: string | undefined;
		for (const spec of definitionSpecs) {
			const definition = ensure(
				find(definitions, (d) => d.code === spec.code),
				() =>
				reporting.createDefinition(
					org,
					{ ...spec, windowDays: 30, dashboard: true },
					{ actorId: ACTOR },
				),
			);
			firstDefinitionId ??= definition.record.id;
			s.done(
				"reporting-alerts",
				"definitions",
				definition.record,
				definition.created,
				"active",
			);
			const runs = items(
				reporting.listRuns(
					org,
					{ definitionId: definition.record.id },
					{ page: 1, pageSize: 10 },
				),
			);
			if (runs.length === 0)
				reporting.runReport(
					org,
					definition.record.id,
					{},
					{ actorId: ACTOR },
				);
			s.tally(
				"reporting-alerts",
				"reportRuns:completed",
				runs.length === 0,
			);
		}
		if (firstDefinitionId) {
			const schedules = reporting.listSchedules(org);
			const schedule = ensure(
				find(
					schedules,
					(x) => x.name === "Seed mở rộng · Báo cáo tuần",
				),
				() =>
					reporting.createSchedule(org, {
						definitionId: firstDefinitionId as string,
						name: "Seed mở rộng · Báo cáo tuần",
						nameKey: "mer.system.seeded.seedExtWeeklyReport",
						frequency: "weekly",
						channel: "email",
						recipients: ["seed-ext-report@example.vn"],
						nextRunAt: s.now + 7 * DAY,
					}),
			);
			s.done(
				"reporting-alerts",
				"schedules",
				schedule.record,
				schedule.created,
				"active",
			);
		}
		const rules = reporting.listRules(org);
		const ruleIds: string[] = [];
		for (const name of [
			"Seed mở rộng · Cảnh báo tồn kho",
			"Seed mở rộng · Cảnh báo tồn kho 2",
			"Seed mở rộng · Cảnh báo tồn kho 3",
		]) {
			const rule = ensure(
				find(rules, (r) => r.name === name),
				() =>
				reporting.createRule(
					org,
					{
						name,
						nameKey:
							name === "Seed mở rộng · Cảnh báo tồn kho"
								? "mer.system.seeded.seedExtStockAlert"
									: name ===
										  "Seed mở rộng · Cảnh báo tồn kho 2"
									? "mer.system.seeded.seedExtStockAlert2"
									: "mer.system.seeded.seedExtStockAlert3",
						metric: "inventory.lowStockCount",
						windowDays: 30,
						operator: "gte",
						threshold: 0,
						severity: "warning",
						channel: "in-app",
					},
					{ actorId: ACTOR },
				),
			);
			ruleIds.push(rule.record.id);
			s.done(
				"reporting-alerts",
				"alertRules",
				rule.record,
				rule.created,
				"active",
			);
		}
		reporting.evaluateAlerts(org, { actorId: ACTOR });
		let instanceCount = 0;
		ruleIds.forEach((ruleId, idx) => {
			const instances = items(
				reporting.listInstances(
					org,
					{ ruleId },
					{ page: 1, pageSize: 100 },
				),
			);
			const instance = instances[0];
			if (!instance) return;
			instanceCount += 1;
			let record = instance;
			if (idx === 1 && record.status === "open")
				record = reporting.acknowledgeInstance(org, record.id, {
					assigneeId: ACTOR,
				});
			if (idx === 2 && record.status === "open")
				record = reporting.escalateInstance(org, record.id, {
					note: "Leo thang seed",
				});
			s.done("reporting-alerts", "alertInstances", record, false);
		});
		if (instanceCount === 0)
			s.tally("reporting-alerts", "alertInstances:none-triggered");
	});

	// ── bi-budgeting ─────────────────────────────────────────────────────
	s.section("bi-budgeting", () => {
		const bi = get(BiBudgetingService);
		const budgets = bi.listBudgets(org);
		const budget = ensure(
			find(budgets, (b) => b.name === "Seed mở rộng · Ngân sách năm"),
			() =>
			bi.createBudget(org, {
				name: "Seed mở rộng · Ngân sách năm",
				nameKey: "mer.system.seeded.seedExtAnnualBudget",
				period: s.period(0),
				varianceThresholdPct: 10,
			}),
		);
		const lines = bi.getBudget(org, budget.record.id).lines ?? [];
		for (const line of [
			{
				accountCode: "511",
				category: "Doanh thu",
				categoryKey: "mer.system.seeded.categoryRevenue",
				amount: 12_000_000_000,
			},
			{
				accountCode: "632",
				category: "Giá vốn",
				categoryKey: "mer.system.seeded.categoryCostOfGoods",
				amount: 8_000_000_000,
			},
			{
				accountCode: "642",
				category: "Chi phí quản lý",
				categoryKey: "mer.system.seeded.categoryManagementCosts",
				amount: 1_500_000_000,
			},
		]) {
			const has = lines.some((l) => l.accountCode === line.accountCode);
			if (!has) bi.addBudgetLine(org, budget.record.id, line);
			s.tally("bi-budgeting", "budgetLines:present", !has);
		}
		if (budget.record.status === "draft")
			bi.updateBudget(org, budget.record.id, { status: "active" });
		s.done(
			"bi-budgeting",
			"budgets",
			bi.getBudget(org, budget.record.id),
			budget.created,
		);
		const scenarios = bi.listScenarios(org, { budgetId: budget.record.id });
		for (const spec of [
			{
				name: "Seed mở rộng · Kịch bản tăng trưởng",
				nameKey: "mer.system.seeded.seedExtGrowthScenario",
				revenueGrowthPct: 20,
				costGrowthPct: 10,
			},
			{
				name: "Seed mở rộng · Kịch bản thận trọng",
				nameKey: "mer.system.seeded.seedExtCautiousScenario",
				revenueGrowthPct: -5,
				costGrowthPct: 5,
			},
		]) {
			const scenario = ensure(
				find(scenarios, (x) => x.name === spec.name),
				() =>
					bi.createScenario(org, {
						budgetId: budget.record.id,
						...spec,
					}),
			);
			s.done(
				"bi-budgeting",
				"scenarios",
				scenario.record,
				scenario.created,
				"active",
			);
		}
		const kpis = bi.listKpis(org);
		for (const kpi of [
			{
				key: "seed-ext-doanh-thu",
				name: "Seed mở rộng · Doanh thu",
				nameKey: "mer.system.seeded.seedExtRevenue",
				kind: "sales.total" as const,
				target: 1_000_000_000,
			},
			{
				key: "seed-ext-so-don",
				name: "Seed mở rộng · Số đơn",
				nameKey: "mer.system.seeded.seedExtOrderCount",
				kind: "sales.orders" as const,
				target: 1000,
			},
		]) {
			const record = ensure(
				find(kpis, (k) => k.key === kpi.key),
				() => bi.createKpi(org, kpi, { actorId: ACTOR }),
			);
			s.done(
				"bi-budgeting",
				"kpis",
				record.record,
				record.created,
				"active",
			);
		}
		const widgets = bi.listWidgets(org);
		const widget = ensure(
			find(widgets, (w) => w.title === "Seed mở rộng · Widget doanh thu"),
			() =>
				bi.createWidget(org, {
					role: "owner",
					type: "kpi",
					title: "Seed mở rộng · Widget doanh thu",
					titleKey: "mer.system.seeded.seedExtRevenueWidget",
					kpiKey: "seed-ext-doanh-thu",
					position: 1,
				}),
		);
		s.done(
			"bi-budgeting",
			"widgets",
			widget.record,
			widget.created,
			"active",
		);
	});

	// ── strategy-okr ─────────────────────────────────────────────────────
	s.section("strategy-okr", () => {
		const okr = get(StrategyOkrService);
		const cycleId = `seed-ext-${s.period(0).slice(0, 4)}`;
		const objectives = okr.listObjectives(org, { cycleId });
		const objective = ensure(
			find(
				objectives,
				(o) => o.title === "Seed mở rộng · Tăng trưởng doanh thu",
			),
			() =>
				okr.createObjective(org, {
					cycleId,
					title: "Seed mở rộng · Tăng trưởng doanh thu",
					ownerId: s.ref.employeeIds[0] ?? ACTOR,
					status: "active",
					weight: 50,
				}),
		);
		s.done(
			"strategy-okr",
			"objectives",
			objective.record,
			objective.created,
		);
		const draftObjective = ensure(
			find(objectives, (o) => o.title === "Seed mở rộng · Mục tiêu nháp"),
			() =>
				okr.createObjective(org, {
					cycleId,
					title: "Seed mở rộng · Mục tiêu nháp",
					ownerId: s.ref.employeeIds[0] ?? ACTOR,
					status: "draft",
				}),
		);
		s.done(
			"strategy-okr",
			"objectives",
			draftObjective.record,
			draftObjective.created,
		);
		const keyResults = okr.listKeyResults(org, objective.record.id);
		const keyResult = ensure(
			find(keyResults, (k) => k.title === "Seed mở rộng · Doanh thu quý"),
			() =>
				okr.createKeyResult(org, objective.record.id, {
					title: "Seed mở rộng · Doanh thu quý",
					unit: "VND",
					baseline: 800_000_000,
					target: 1_200_000_000,
					currentValue: 950_000_000,
					weight: 100,
				}),
		);
		s.done(
			"strategy-okr",
			"keyResults",
			keyResult.record,
			keyResult.created,
			"active",
		);
		const checkIns = okr.listCheckIns(org, keyResult.record.id);
		if (checkIns.length === 0)
			okr.recordCheckIn(org, keyResult.record.id, {
				value: 950_000_000,
				confidence: 0.7,
				note: "Check-in seed mở rộng",
			});
		s.tally("strategy-okr", "checkIns:recorded", checkIns.length === 0);
		const initiatives = okr.listInitiatives(org, objective.record.id);
		const initiative = ensure(
			find(
				initiatives,
				(i) => i.title === "Seed mở rộng · Sáng kiến bán hàng",
			),
			() =>
				okr.createInitiative(org, objective.record.id, {
					title: "Seed mở rộng · Sáng kiến bán hàng",
					ownerId: s.ref.employeeIds[0] ?? ACTOR,
					status: "in-progress",
					linkedProjectId: seedProjectId,
				}),
		);
		s.done(
			"strategy-okr",
			"initiatives",
			initiative.record,
			initiative.created,
		);
		const decisions = okr.listDecisions(org);
		const decision = ensure(
			find(
				decisions,
				(d) => d.title === "Seed mở rộng · Quyết định mở rộng kênh",
			),
			() =>
				okr.createDecision(org, {
					title: "Seed mở rộng · Quyết định mở rộng kênh",
					keyResultId: keyResult.record.id,
					hypothesis: "Kênh mới tăng doanh thu quý",
					ownerId: s.ref.employeeIds[0] ?? ACTOR,
					reviewCycle: cycleId,
				}),
		);
		s.done("strategy-okr", "decisions", decision.record, decision.created);
	});

	// ── executive-workspace ──────────────────────────────────────────────
	s.section("executive-workspace", () => {
		const executive = get(ExecutiveWorkspaceService);
		const workspaces = executive.listWorkspaces(org);
		for (const spec of [
			{ role: "owner", title: "Seed mở rộng · Không gian điều hành" },
			{
				role: "store-manager",
				title: "Seed mở rộng · Không gian quản lý cửa hàng",
			},
		]) {
			const workspace = ensure(
				find(workspaces, (w) => w.title === spec.title),
				() =>
				executive.createWorkspace(org, {
					role: spec.role,
					title: spec.title,
					widgetKeys: ["seed-ext-doanh-thu"],
				}),
			);
			s.done(
				"executive-workspace",
				"workspaces",
				workspace.record,
				workspace.created,
				"active",
			);
		}
		const approvals = executive.listApprovals(org);
		s.tally(
			"executive-workspace",
			`approvalInbox:${approvals.length > 0 ? "present" : "empty"}`,
		);
	});

	// ── release-progress ─────────────────────────────────────────────────
	s.section("release-progress", () => {
		const release = get(ReleaseProgressService);
		const releases = release.listReleases(org);
		const specs = [
			{
				version: "seed-ext-1.0.0",
				title: "Seed mở rộng · Bản phát hành đang kiểm tra",
				status: "in-gates" as const,
			},
			{
				version: "seed-ext-0.9.0",
				title: "Seed mở rộng · Bản phát hành đã ra mắt",
				status: "released" as const,
			},
			{
				version: "seed-ext-1.1.0",
				title: "Seed mở rộng · Bản phát hành kế hoạch",
				status: "planning" as const,
			},
		];
		for (const spec of specs) {
			const found = find(releases, (r) => r.version === spec.version);
			const created = ensure(found, () =>
				release.createRelease(org, {
					version: spec.version,
					title: spec.title,
					targetDate: s.now + 14 * DAY,
					withStandardGates: true,
				}),
			);
			let record = created.record;
			if (spec.status === "released") {
				for (const gate of release.listGates(org, record.id)) {
					if (gate.status === "pending")
						release.signOffGate(org, record.id, gate.id, {
							decision: "passed",
							evidenceRef: "seed-extended",
						});
				}
			}
			if (record.status !== spec.status)
				record = release.updateRelease(org, record.id, {
					status: spec.status,
				});
			s.done("release-progress", "releases", record, created.created);
			if (spec.status === "released") {
				for (const gate of release.listGates(org, record.id)) {
					if (gate.status === "pending")
						release.signOffGate(org, record.id, gate.id, {
							decision: "passed",
							evidenceRef: "seed-extended",
						});
				}
				const canaries = release.listCanaries(org, record.id);
				const promoted = ensure(
					find(
						canaries,
						(c) =>
							c.targetTenantId === org && c.status === "promoted",
					),
					() => {
						const canary = release.startCanary(org, record.id, {
							targetTenantId: org,
							percent: 10,
						});
						return release.promoteCanary(org, record.id, canary.id);
					},
				);
				s.done(
					"release-progress",
					"canaries",
					promoted.record,
					promoted.created,
				);
				const rolledBack = ensure(
					find(canaries, (c) => c.status === "rolled-back"),
					() => {
						const canary = release.startCanary(org, record.id, {
							targetTenantId: org,
							percent: 5,
						});
						return release.rollbackCanary(
							org,
							record.id,
							canary.id,
							{
							reason: "Hoàn nguyên seed",
					},
				);
					},
				);
				s.done(
					"release-progress",
					"canaries",
					rolledBack.record,
					rolledBack.created,
				);
			}
			if (spec.status === "in-gates") {
				const gates = release.listGates(org, record.id);
				const decisions = ["passed", "failed", "waived"] as const;
				gates.slice(0, 3).forEach((gate, idx) => {
					let gateRecord = gate;
					if (gateRecord.status === "pending")
						gateRecord = release.signOffGate(
							org,
							record.id,
							gate.id,
							{
							decision: decisions[idx] ?? "passed",
							evidenceRef: "seed-extended",
								deviationNote:
									decisions[idx] === "waived"
										? "Miễn trừ seed"
										: undefined,
							},
						);
					s.done(
						"release-progress",
						"gates",
						gateRecord,
						created.created,
					);
				});
				const changes = release.listReleaseChanges(org, record.id);
				const change = ensure(
					find(
						changes,
						(c) => c.title === "Seed mở rộng · Tính năng mới",
					),
					() =>
						release.addReleaseChange(org, record.id, {
							moduleKey: "seed-extended",
							title: "Seed mở rộng · Tính năng mới",
							kind: "feature",
							customerVisible: true,
						}),
				);
				s.done(
					"release-progress",
					"releaseChanges",
					change.record,
					change.created,
					"recorded",
				);
			}
		}
	});

	// ── architecture-operations ──────────────────────────────────────────
	s.section("architecture-operations", () => {
		const operations = get(Up26OperationsService);
		const schedules = operations.listBackupSchedules(org);
		const schedule = ensure(
			find(schedules, (x) => x.name === "Seed mở rộng · Sao lưu định kỳ"),
			() =>
				operations.createBackupSchedule(org, {
					name: "Seed mở rộng · Sao lưu định kỳ",
					frequencyDays: 7,
					retentionDays: 30,
					nextRunAt: s.now + 7 * DAY,
				}),
		);
		s.done(
			"architecture-operations",
			"backupSchedules",
			schedule.record,
			schedule.created,
			"enabled",
		);
		const offline = operations.listOfflineOperations(org).operations;
		const specs = [
			{ clientOpId: "seed-ext-offline-accepted", target: "accepted" },
			{ clientOpId: "seed-ext-offline-applied", target: "applied" },
			{ clientOpId: "seed-ext-offline-failed", target: "failed" },
		] as const;
		for (const spec of specs) {
			const found = find(
				offline,
				(o) => o.clientOpId === spec.clientOpId,
			);
			const operation = ensure(found, () => {
				operations.submitOfflineBatch(org, {
					deviceId: "seed-ext-device",
					operations: [
						{
							clientOpId: spec.clientOpId,
							module: "seed-extended",
							operation: "sync",
							payload: { source: "seed-extended" },
						},
					],
				});
				const after = operations.listOfflineOperations(org).operations;
				const createdOperation = find(
					after,
					(o) => o.clientOpId === spec.clientOpId,
				);
				if (!createdOperation)
					throw new Error("offline operation not recorded");
				return createdOperation;
			});
			let record = operation.record;
			if (spec.target !== "accepted" && record.status === "accepted")
				record = operations.completeOfflineOperation(
					org,
					spec.clientOpId,
					{
					status: spec.target,
						resultRef:
							spec.target === "applied"
								? "seed-extended"
								: undefined,
						error:
							spec.target === "failed"
								? "Lỗi đồng bộ seed"
								: undefined,
					},
				);
			s.done(
				"architecture-operations",
				"offlineOperations",
				record,
				operation.created,
			);
		}
	});

	// ── audit-activity (derived from seeding side effects) ───────────────
	s.section("audit-activity", () => {
		const audit = get(Up26AuditService);
		const feed = audit.sensitiveAlertFeed(org, { limit: 10 });
		s.tally(
			"audit-activity",
			`sensitiveAlerts:${feed.alerts.length > 0 ? "present" : "none"}`,
		);
		const anomalies = audit.listAnomalies(org);
		s.tally(
			"audit-activity",
			`anomalies:${anomalies.length > 0 ? "present" : "none"}`,
		);
	});

	// ── platform-admin: branding + usage + support sessions ─────────────
	s.section("platform-admin", () => {
		const platform = get(PlatformAdminService);
		const actor = {
			actorId: ACTOR,
			permissions: [
				PLATFORM_PERMISSIONS.tenantsManage,
				PLATFORM_PERMISSIONS.tenantsRead,
				PLATFORM_PERMISSIONS.supportManage,
			],
		};
		// Only touch branding when the tenant record exists (core seed
		// provisions it); a bare org id without a tenant is left alone.
		let tenantExists = true;
		try {
			platform.getTenant(actor, org);
		} catch {
			tenantExists = false;
		}
		if (!tenantExists) {
			s.tally("platform-admin", "branding:tenant-not-provisioned");
			return;
		}
		const branding = platform.getBranding(actor, org);
		// Only repair seed branding; an operator-set app name stays.
		const needsBranding =
			!branding.appName || branding.appName.includes("Seed");
		if (needsBranding)
			platform.updateBranding(actor, org, {
				appName: "MER Platform",
				primaryColor: "#7a4a21",
				accentColor: "#d6a94f",
				locale: "vi-VN",
				timezone: "Asia/Saigon",
			});
		s.tally("platform-admin", "branding:configured", needsBranding);
		const snapshots = platform.listUsageSnapshots(actor, org);
		const hasSnapshot = snapshots.some((x) => x.source === "seed-extended");
		if (!hasSnapshot)
			platform.recordUsageSnapshot(actor, org, {
				source: "seed-extended",
				activeUsers: 12,
				orders30d: 340,
				revenue30dVnd: 850_000_000,
				products: 120,
				storageMb: 512,
				apiCalls30d: 12_000,
			});
		s.tally("platform-admin", "usageSnapshots:recorded", !hasSnapshot);
		const sessions = platform.listSupportSessions(actor, org);
		const granted = ensure(
			find(sessions, (x) => x.reason === "seed-ext-support-granted"),
			() => {
				const session = platform.requestSupportSession(actor, org, {
					reason: "seed-ext-support-granted",
					expiresInMinutes: 60,
				});
				return platform.grantSupportConsent(org, session.id, {
					grantedBy: ACTOR,
				});
			},
		);
		s.done(
			"platform-admin",
			"supportSessions",
			granted.record,
			granted.created,
		);
		const declined = ensure(
			find(sessions, (x) => x.reason === "seed-ext-support-declined"),
			() => {
				const session = platform.requestSupportSession(actor, org, {
					reason: "seed-ext-support-declined",
					expiresInMinutes: 60,
				});
				return platform.declineSupportConsent(org, session.id, {
					declinedBy: ACTOR,
				});
			},
		);
		s.done(
			"platform-admin",
			"supportSessions",
			declined.record,
			declined.created,
		);
	});

	// ── site-builder ─────────────────────────────────────────────────────
	// Real MER/WECONS sites (legacy fake-domain seed records are
	// renamed in place by reconcileRealSite, all published).
	s.section("site-builder", () => {
		const sites = get(SiteBuilderService);
		for (const spec of [
			REAL_SITE_SPECS.platform!,
			REAL_SITE_SPECS.wecons!,
			REAL_SITE_SPECS.docs!,
		]) {
			const site = reconcileRealSite(sites, org, spec);
			if (!site) {
				s.tally("site-builder", "sites:domain-owned-elsewhere", false);
				continue;
			}
			if (spec.code === "mer-platform") s.ref.siteId = site.record.id;
			s.done("site-builder", "sites", site.record, site.created);
		}
		if (s.ref.siteId) {
			sites.updateTheme(org, s.ref.siteId, {
				colors: { primary: "#7a4a21", accent: "#d6a94f" },
			});
			s.tally("site-builder", "themes:configured", false);
		}
	});

	// ── platform-core ────────────────────────────────────────────────────
	s.section("platform-core", () => {
		const core = get(PlatformCoreService);
		const flags = core.listFlags(org);
		for (const spec of [
			{
				key: "seed-ext-feature-on",
				description: "Tính năng seed đang bật",
				defaultEnabled: true,
				rolloutPercent: 100,
			},
			{
				key: "seed-ext-feature-off",
				description: "Tính năng seed đang tắt",
				defaultEnabled: false,
				rolloutPercent: 0,
			},
			{
				key: "seed-ext-feature-rollout",
				description: "Tính năng seed triển khai dần",
				defaultEnabled: false,
				rolloutPercent: 50,
			},
		]) {
			const found = find(flags, (f) => f.key === spec.key);
			const flag = ensure(found, () =>
				core.createFlag(
					{
						...spec,
						tenantOverrides: { [org]: spec.defaultEnabled },
					},
					{ actorId: ACTOR },
				),
			);
			if (!flag.created)
				core.updateFlag(
					spec.key,
					{ tenantOverrides: { [org]: spec.defaultEnabled } },
					{ actorId: ACTOR },
				);
			const enabled = core.isFlagEnabled(org, spec.key);
			s.tally(
				"platform-core",
				`featureFlags:${enabled ? "enabled" : "disabled"}`,
				flag.created,
			);
		}
		const enablement = core.enableModules(
			org,
			["content-cms", "headless-api", "media-publishing"],
			{ actorId: ACTOR },
		);
		s.tally(
			"platform-core",
			"moduleEnablement:enabled",
			enablement.changed.length > 0,
		);
	});

	// ── content-cms ──────────────────────────────────────────────────────
	s.section("content-cms", () => {
		const cms = get(ContentCmsService);
		const types = cms.listContentTypes(org);
		const type = ensure(
			find(types, (t) => t.code === "seed-ext-bai-viet"),
			() =>
			cms.createContentType(org, {
				code: "seed-ext-bai-viet",
				name: "Bài viết seed mở rộng",
				fields: [
						{
							key: "tom-tat",
							label: "Tóm tắt",
							type: "text",
							required: true,
						},
						{
							key: "noi-dung",
							label: "Nội dung",
							type: "richtext",
						},
					{
						key: "chuyen-muc",
						label: "Chuyên mục",
						type: "select",
						required: true,
						options: ["kinh-doanh", "cong-nghe"],
					},
				],
			}),
		);
		s.done(
			"content-cms",
			"contentTypes",
			type.record,
			type.created,
			"active",
		);
		const entries = items(
			cms.listEntries(org, {
				typeCode: "seed-ext-bai-viet",
				page: 1,
				pageSize: 200,
			}),
		);
		const specs = ["draft", "in_review", "published", "archived"] as const;
		for (const target of specs) {
			const slug = `seed-ext-bai-viet-${target.replace("_", "-")}`;
			const found = find(entries, (e) => e.slug === slug);
			const entry = ensure(found, () =>
				cms.createEntry(org, {
					typeCode: "seed-ext-bai-viet",
					slug,
					title: `Bài viết mẫu — ${{ draft: "bản nháp", in_review: "đang duyệt", published: "đã xuất bản", archived: "đã lưu trữ" }[target]}`,
					locale: "vi-VN",
					fields: {
						"tom-tat": "Tóm tắt bài viết seed mở rộng",
						"noi-dung": "Nội dung bài viết seed mở rộng.",
						"chuyen-muc": "kinh-doanh",
					},
				}),
			);
			let record = entry.record;
			if (
				(target === "in_review" || target === "published") &&
				record.status === "draft"
			)
				record = cms.transitionEntry(org, record.id, "in_review");
			if (target === "published" && record.status === "in_review")
				record = cms.transitionEntry(org, record.id, "published");
			if (target === "archived" && record.status === "draft")
				record = cms.transitionEntry(org, record.id, "archived");
			s.done("content-cms", "entries", record, entry.created);
		}
		// Demo articles per industry (labelled demo, not real case studies).
		const demoArticleSpecs = [
			["Mỹ phẩm", "Quản lý tồn kho mỹ phẩm theo hạn dùng và lô hàng"],
			["Thời trang", "Bán thời trang đa kênh: size, màu và đổi trả"],
			["Điện máy", "Bảo hành, lắp đặt và trả góp cho ngành điện máy"],
			["Nội thất", "Báo giá nội thất, giao hàng và lắp đặt tại nhà"],
			["F&B", "Vận hành quán: bàn, bếp, bar và thanh toán tại quầy"],
			["Bất động sản", "Quản lý dự án, tin đăng và lead khách quan tâm"],
			["Dịch vụ", "Đặt lịch dịch vụ, nhắc hẹn và chăm sóc sau buổi hẹn"],
			["Bán lẻ", "Đồng bộ tồn kho nhiều chi nhánh cho chuỗi bán lẻ"],
			["CRM", "Chăm sóc khách hàng và tích điểm không cần bảng tính"],
			["Kho vận", "Nhập xuất kho, kiểm kê và cảnh báo sắp hết hàng"],
			["Nhân sự", "Chấm công, lương và KPI cho đội ngũ nhiều chi nhánh"],
			["Báo cáo", "Đọc báo cáo doanh thu, lợi nhuận và công nợ mỗi ngày"],
			["Ô tô xe máy", "Đặt lịch gara và quản lý phụ kiện xe"],
			["Xây dựng", "Báo giá vật liệu và giao hàng theo công trình"],
		] as const;
		demoArticleSpecs.forEach(([industry, title], idx) => {
			const slug = `seed-demo-bai-viet-${String(idx + 1).padStart(2, "0")}`;
			const target =
				idx % 7 === 6
					? "in_review"
					: idx % 11 === 10
						? "draft"
						: "published";
			const found = find(entries, (e) => e.slug === slug);
			const entry = ensure(found, () =>
				cms.createEntry(org, {
					typeCode: "seed-ext-bai-viet",
					slug,
					title: `[Demo ${industry}] ${title}`,
					locale: "vi-VN",
					fields: {
						"tom-tat": `Bài viết demo ngành ${industry} để hình dung nội dung trên admin MER.`,
						"noi-dung":
							"Nội dung mẫu (demo): mô tả luồng vận hành, dữ liệu cần quản lý và báo cáo liên quan. Không phải bài viết hay thành tích khách hàng thật.",
						"chuyen-muc": "kinh-doanh",
					},
				}),
			);
			let record = entry.record;
			if (
				(target === "in_review" || target === "published") &&
				record.status === "draft"
			)
				record = cms.transitionEntry(org, record.id, "in_review");
			if (target === "published" && record.status === "in_review")
				record = cms.transitionEntry(org, record.id, "published");
			s.done("content-cms", "entries", record, entry.created);
		});
		// Construction / real-estate articles: topics and categories from
		// wecons.vn/tin-tuc (user's project, captured in REAL_SEED_METADATA),
		// bodies rewritten by MER in real-catalog.ts — no copied text.
		const constructionType = ensure(
			find(types, (t) => t.code === "seed-xay-dung-bai-viet"),
			() =>
				cms.createContentType(org, {
					code: "seed-xay-dung-bai-viet",
					name: "Bài viết xây dựng & bất động sản",
					fields: [
						{
							key: "tom-tat",
							label: "Tóm tắt",
							type: "text",
							required: true,
						},
						{
							key: "noi-dung",
							label: "Nội dung",
							type: "richtext",
						},
						{
							key: "chuyen-muc",
							label: "Chuyên mục",
							type: "select",
							required: true,
							options: [
								"cam-nang-xay-dung",
								"xu-huong-thiet-ke",
								"thi-cong-thuong-mai",
								"bat-dong-san",
							],
						},
						{
							key: "nguon-chu-de",
							label: "Nguồn chủ đề",
							type: "text",
						},
					],
				}),
		);
		s.done(
			"content-cms",
			"contentTypes",
			constructionType.record,
			constructionType.created,
			"active",
		);
		const constructionEntries = items(
			cms.listEntries(org, {
				typeCode: "seed-xay-dung-bai-viet",
				page: 1,
				pageSize: 200,
			}),
		);
		for (const article of REAL_ARTICLES) {
			const found = find(
				constructionEntries,
				(e) => e.slug === article.slug,
			);
			const entry = ensure(found, () =>
				cms.createEntry(org, {
					typeCode: "seed-xay-dung-bai-viet",
					slug: article.slug,
					title: article.title,
					locale: "vi-VN",
					fields: {
						"tom-tat": article.summary,
						"noi-dung": article.body,
						"chuyen-muc": article.category,
						"nguon-chu-de": `wecons.vn/tin-tuc (chủ đề, ${REAL_SEED_METADATA.capturedAt}); nội dung MER viết lại`,
					},
				}),
			);
			let record = entry.record;
			if (
				(article.status === "in_review" ||
					article.status === "published") &&
				record.status === "draft"
			)
				record = cms.transitionEntry(org, record.id, "in_review");
			if (article.status === "published" && record.status === "in_review")
				record = cms.transitionEntry(org, record.id, "published");
			s.done("content-cms", "entries", record, entry.created);
		}
	});

	// ── website-packs ────────────────────────────────────────────────────
	s.section("website-packs", () => {
		const packs = get(WebsitePacksService);
		const blueprints = packs.listBlueprints();
		s.tally(
			"website-packs",
			`blueprints:${blueprints.length > 0 ? "available" : "none"}`,
		);
		const sites = get(SiteBuilderService);
		const spec = REAL_SITE_SPECS.admin!;
		const existingSite = find(
			sites.listSites(org),
			(x) => x.code === spec.code || x.code === spec.legacyCode,
		);
		if (existingSite) {
			// Legacy pack site on a fake domain: rename it to MER Admin.
			const site = reconcileRealSite(sites, org, spec);
			s.tally(
				"website-packs",
				site ? "provisionedSites:present" : "provisionedSites:domain-owned-elsewhere",
				false,
			);
			return;
		}
		const blueprint =
			find(blueprints, (b) => b.code === "news") ?? blueprints[0];
		if (!blueprint) throw new Error("no website blueprint registered");
		try {
			packs.provision(org, {
				blueprintCode: blueprint.code,
				siteCode: spec.code,
				siteName: spec.name,
				domains: spec.domains,
				primaryDomain: spec.primaryDomain,
				locale: "vi-VN",
				timezone: "Asia/Saigon",
				withSampleData: true,
			});
			reconcileRealSite(sites, org, spec);
			s.tally("website-packs", "provisionedSites:present", true);
		} catch (error) {
			if (!isDomainConflict(error)) throw error;
			s.tally("website-packs", "provisionedSites:domain-owned-elsewhere", false);
		}
	});

	// ── customization-engine ─────────────────────────────────────────────
	s.section("customization-engine", () => {
		const customization = get(CustomizationEngineService);
		const fields = customization.listFields(org, "customer");
		const field = ensure(
			find(fields, (f) => f.key === "seed-ext-ghi-chu"),
			() =>
			customization.createField(org, {
				objectType: "customer",
				key: "seed-ext-ghi-chu",
				label: "Ghi chú seed mở rộng",
				type: "text",
				showInList: true,
			}),
		);
		s.done(
			"customization-engine",
			"customFields",
			field.record,
			field.created,
			"active",
		);
		const objects = customization.listObjects(org);
		const object = ensure(
			find(objects, (o) => o.code === "seed-ext-phieu"),
			() =>
			customization.defineObject(org, {
				code: "seed-ext-phieu",
				name: "Phiếu seed mở rộng",
				titleField: "ten-khach",
				statuses: ["moi", "dang-xu-ly", "hoan-thanh", "huy"],
				transitions: {
					moi: ["dang-xu-ly", "huy"],
					"dang-xu-ly": ["hoan-thanh", "huy"],
					"hoan-thanh": [],
					huy: [],
				},
				fields: [
						{
							key: "ten-khach",
							label: "Tên khách",
							type: "text",
							required: true,
							showInList: true,
							order: 1,
						},
						{
							key: "so-dien-thoai",
							label: "Số điện thoại",
							type: "text",
							order: 2,
						},
					{ key: "phi", label: "Phí", type: "number", order: 3 },
				],
			}),
		);
		s.done(
			"customization-engine",
			"customObjects",
			object.record,
			object.created,
			"active",
		);
		const records = items(
			customization.listRecords(org, "seed-ext-phieu", {
				page: "1",
				pageSize: "200",
			}),
		);
		const specs = ["moi", "dang-xu-ly", "hoan-thanh", "huy"] as const;
		for (const target of specs) {
			const title = `Khách seed ${target}`;
			const found = find(records, (r) => r.title === title);
			const record = ensure(found, () =>
				customization.createRecord(org, "seed-ext-phieu", {
					values: {
						"ten-khach": title,
						"so-dien-thoai": "0901999002",
						phi: 100_000,
					},
				}),
			);
			let current = record.record;
			if (
				(target === "dang-xu-ly" || target === "hoan-thanh") &&
				current.status === "moi"
			)
				current = customization.updateRecord(
					org,
					"seed-ext-phieu",
					current.id,
					{
					status: "dang-xu-ly",
					},
				);
			if (target === "hoan-thanh" && current.status === "dang-xu-ly")
				current = customization.updateRecord(
					org,
					"seed-ext-phieu",
					current.id,
					{
					status: "hoan-thanh",
					},
				);
			if (target === "huy" && current.status === "moi")
				current = customization.updateRecord(
					org,
					"seed-ext-phieu",
					current.id,
					{
					status: "huy",
					},
				);
			s.done(
				"customization-engine",
				"customRecords",
				current,
				record.created,
			);
		}
		const rules = customization.listRules(org, "seed-ext-phieu");
		const rule = ensure(
			find(
				rules,
				(r) => r.name === "Seed mở rộng · Phí cao cần số điện thoại",
			),
			() =>
			customization.defineRule(org, {
				objectCode: "seed-ext-phieu",
				name: "Seed mở rộng · Phí cao cần số điện thoại",
				trigger: "beforeCreate",
					conditions: [
						{ field: "phi", operator: "gt", value: 1_000_000 },
					],
				actions: [{ type: "requireField", field: "so-dien-thoai" }],
			}),
		);
		s.done(
			"customization-engine",
			"rules",
			rule.record,
			rule.created,
			"active",
		);
	});

	// ── headless-api ─────────────────────────────────────────────────────
	s.section("headless-api", () => {
		const headless = get(HeadlessApiService);
		const siteId = s.ref.siteId;
		if (!siteId) {
			// Real domain owned by another org's site: nothing to key.
			s.tally("headless-api", "apiKeys:site-owned-elsewhere", false);
			return;
		}
		const keys = headless.listKeys(org, siteId);
		const key = ensure(
			find(keys, (k) => k.name === "Seed mở rộng · Frontend"),
			() =>
			// Raw key returned once is dropped; the service stores its hash.
				headless.createKey(org, {
					siteId,
					name: "Seed mở rộng · Frontend",
					actorId: ACTOR,
				}).key,
		);
		s.done(
			"headless-api",
			"apiKeys",
			key.record,
			key.created,
			key.record.revokedAt ? "revoked" : "active",
		);
		const revoked = ensure(
			find(keys, (k) => k.name === "Seed mở rộng · Frontend đã thu hồi"),
			() => {
				const createdKey = headless.createKey(org, {
					siteId,
					name: "Seed mở rộng · Frontend đã thu hồi",
					actorId: ACTOR,
				}).key;
				return headless.revokeKey(org, createdKey.id, {
					actorId: ACTOR,
				});
			},
		);
		s.done(
			"headless-api",
			"apiKeys",
			revoked.record,
			revoked.created,
			revoked.record.revokedAt ? "revoked" : "active",
		);
	});

	// ── extension-sdk ────────────────────────────────────────────────────
	s.section("extension-sdk", () => {
		const sdk = get(ExtensionSdkService);
		const apiVersion = sdk.getPolicy().currentVersion;
		const plugins = sdk.listPlugins(org);
		const specs = [
			{
				code: "seed-ext-plugin",
				name: "Plugin seed mở rộng",
				target: "enabled",
			},
			{
				code: "seed-ext-plugin-off",
				name: "Plugin seed đã tắt",
				target: "disabled",
			},
			{
				code: "seed-ext-plugin-registered",
				name: "Plugin seed chưa cài",
				target: "registered",
			},
		] as const;
		for (const spec of specs) {
			const found = find(plugins, (p) => p.code === spec.code);
			const plugin = ensure(found, () =>
				sdk.registerPlugin(org, {
					code: spec.code,
					name: spec.name,
					version: "1.0.0",
					apiVersion,
					description: "Plugin seed mở rộng",
					hooks: ["orderCreated"],
					adminExtensions: [
						{
							type: "menu",
							key: spec.code,
							label: spec.name,
							path: `/admin/extensions/${spec.code}`,
							order: 90,
						},
					],
					permissions: ["customer-crm.read"],
				}),
			);
			let state = "registered";
			if (spec.target !== "registered") {
				const installed = sdk
					.listInstalled(org)
					.find((i) => i.plugin.code === spec.code);
				if (!installed) sdk.installPlugin(org, spec.code);
				const current = sdk
					.listInstalled(org)
					.find((i) => i.plugin.code === spec.code);
				if (
					spec.target === "disabled" &&
					current?.install.status !== "disabled"
				)
					sdk.disablePlugin(org, spec.code);
				if (
					spec.target === "enabled" &&
					current?.install.status === "disabled"
				)
					sdk.enablePlugin(org, spec.code);
				state = spec.target;
			}
			s.tally("extension-sdk", `plugins:${state}`, plugin.created);
		}
	});

	// ── site-operations ──────────────────────────────────────────────────
	// Real operations for api.mercms.shop and www.mercms.shop; legacy
	// fake-domain operations are renamed/synced and brought live.
	s.section("site-operations", () => {
		const operations = get(SiteOperationsService);
		const sites = get(SiteBuilderService);
		let liveSiteId: string | undefined;
		for (const spec of [REAL_SITE_SPECS.api!, REAL_SITE_SPECS.platformWww!]) {
			const existing = operations.listOperations(org);
			let operation = find(
				existing,
				(o) => o.siteCode === spec.code || o.siteCode === spec.legacyCode,
			);
			let created = false;
			if (!operation) {
				try {
					operation = operations.provisionSite(org, {
						blueprintCode: "news",
						siteCode: spec.code,
						siteName: spec.name,
						domains: spec.domains,
						primaryDomain: spec.primaryDomain,
						locale: "vi-VN",
						timezone: "Asia/Saigon",
						customerName: "MER Team",
						contactEmail: REAL_SITE_CONTACT_EMAIL,
					}).operation;
					created = true;
				} catch (error) {
					if (!isDomainConflict(error)) throw error;
					s.tally("site-operations", "operations:domain-owned-elsewhere", false);
					continue;
				}
			}
			const site = reconcileRealSite(sites, org, spec);
			if (!site) {
				s.tally("site-operations", "operations:domain-owned-elsewhere", false);
				continue;
			}
			operation = operations.updateOperation(org, operation.id, {
				siteCode: spec.code,
				customerName: "MER Team",
				contactEmail: REAL_SITE_CONTACT_EMAIL,
			});
			if (operation.status === "suspended")
				operation = operations.resumeOperation(org, operation.id);
			for (const item of operation.checklist ?? []) {
				if (!item.done)
					operation = operations.completeChecklistItem(
						org,
						operation.id,
						item.key,
						"Hoàn thành khi seed dữ liệu thật MER",
					);
			}
			if (operation.status !== "live")
				operation = operations.goLive(org, operation.id);
			liveSiteId ??= operation.siteId;
			s.done("site-operations", "operations", operation, created);
		}
		if (!liveSiteId) {
			s.tally("site-operations", "upgradeWaves:site-owned-elsewhere", false);
			return;
		}
		const waves = operations.listUpgradeWaves(org);
		const wave = ensure(
			find(
				waves,
				(w) =>
					w.name === "MER · Đợt nâng cấp" ||
					w.name === "Seed mở rộng · Đợt nâng cấp",
			),
			() =>
				operations.createUpgradeWave(org, {
					name: "MER · Đợt nâng cấp",
					targetVersion: "1.0.0",
					siteIds: [liveSiteId].filter(Boolean),
				}),
		);
		s.done("site-operations", "upgradeWaves", wave.record, wave.created);
	});

	// ── media-publishing ─────────────────────────────────────────────────
	s.section("media-publishing", () => {
		const media = get(MediaPublishingService);
		const categories = media.listCategories(org, { includeInactive: true });
		const category = ensure(
			find(categories, (c) => c.code === "seed-ext-kinh-doanh"),
			() =>
			media.createCategory(org, {
				code: "seed-ext-kinh-doanh",
				name: "Kinh doanh seed",
				order: 1,
				active: true,
			}),
		);
		s.done(
			"media-publishing",
			"categories",
			category.record,
			category.created,
			"active",
		);
		const inactiveCategory = ensure(
			find(categories, (c) => c.code === "seed-ext-tam-ngung"),
			() =>
				media.createCategory(org, {
					code: "seed-ext-tam-ngung",
					name: "Chuyên mục seed tạm ngưng",
					order: 99,
					active: false,
				}),
		);
		s.done(
			"media-publishing",
			"categories",
			inactiveCategory.record,
			inactiveCategory.created,
			"inactive",
		);
		const breaking = media.listBreaking(org);
		const hasBreaking = breaking.some(
			(b) => b.articleRef === "seed-ext-bai-viet-published",
		);
		if (!hasBreaking)
			media.markBreaking(org, {
				articleRef: "seed-ext-bai-viet-published",
				priority: 1,
				ttlMinutes: 24 * 60,
			});
		s.tally("media-publishing", "breakingNews:active", !hasBreaking);
		media.setSlotItems(org, "hero", ["seed-ext-bai-viet-published"]);
		s.tally("media-publishing", "homepageSlots:configured", false);
		const assignments = media.listAssignments(org);
		const specs = [
			"assigned",
			"writing",
			"editing",
			"approved",
			"published",
			"rejected",
		] as const;
		for (const target of specs) {
			const articleRef = `seed-ext-assignment-${target}`;
			const found = find(assignments, (a) => a.articleRef === articleRef);
			const assignment = ensure(found, () =>
				media.createAssignment(org, {
					articleRef,
					authorId: s.ref.employeeIds[0] ?? ACTOR,
					editorId: ACTOR,
					dueAt: s.now + 2 * DAY,
				}),
			);
			let record = assignment.record;
			const path: Record<string, string[]> = {
				assigned: [],
				writing: ["writing"],
				editing: ["writing", "editing"],
				approved: ["writing", "editing", "approved"],
				published: ["writing", "editing", "approved", "published"],
				rejected: ["rejected"],
			};
			for (const step of path[target] ?? []) {
				if (record.status === target) break;
				record = media.transitionAssignment(org, record.id, {
					to: step,
					reason:
						step === "rejected"
							? "Chưa đạt yêu cầu (seed)"
							: undefined,
				});
			}
			s.done(
				"media-publishing",
				"assignments",
				record,
				assignment.created,
			);
		}
		for (const [code, name, order] of [
			["seed-demo-my-pham", "Mỹ phẩm (demo)", 11],
			["seed-demo-thoi-trang", "Thời trang (demo)", 12],
			["seed-demo-dien-may", "Điện máy (demo)", 13],
			["seed-demo-noi-that", "Nội thất (demo)", 14],
			["seed-demo-fnb", "F&B (demo)", 15],
			["seed-demo-bat-dong-san", "Bất động sản (demo)", 16],
			["seed-demo-dich-vu", "Dịch vụ (demo)", 17],
		] as const) {
			const demoCategory = ensure(
				find(categories, (c) => c.code === code),
				() =>
					media.createCategory(org, {
						code,
						name,
						order,
						active: true,
					}),
			);
			s.done(
				"media-publishing",
				"categories",
				demoCategory.record,
				demoCategory.created,
				"active",
			);
		}
	});

	// ── real-estate ──────────────────────────────────────────────────────
	s.section("real-estate", () => {
		const realEstate = get(RealEstateService);
		const projects = realEstate.listProjects(org);
		const project = ensure(
			find(projects, (p) => p.code === "seed-ext-du-an"),
			() =>
			realEstate.createProject(org, {
				code: "seed-ext-du-an",
				name: "Dự án bất động sản seed",
				developer: "Chủ đầu tư seed",
				province: "TP. Hồ Chí Minh",
				district: "Quận 7",
				status: "dang-mo-ban",
			}),
		);
		s.done(
			"real-estate",
			"projects",
			project.record,
			project.created,
			project.record.status ?? "active",
		);
		const properties = items(
			realEstate.listProperties(org, { page: 1, pageSize: 200 }),
		);
		const property = ensure(
			find(properties, (p) => p.code === "seed-ext-can-ho-01"),
			() =>
			realEstate.createProperty(org, {
				code: "seed-ext-can-ho-01",
				title: "Căn hộ seed mở rộng",
				projectCode: "seed-ext-du-an",
				type: "can-ho",
				province: "TP. Hồ Chí Minh",
				district: "Quận 7",
				areaM2: 75,
				bedrooms: 2,
				bathrooms: 2,
				legalStatus: "so-hong",
				priceVnd: s.amount(3_500_000_000),
			}),
		);
		s.done(
			"real-estate",
			"properties",
			property.record,
			property.created,
			"active",
		);
		const listings = items(
			realEstate.listListings(org, { page: 1, pageSize: 200 }),
		);
		const specs = [
			"draft",
			"pending",
			"approved",
			"rejected",
			"hidden",
		] as const;
		let approvedListingId: string | undefined;
		specs.forEach((target, idx) => {
			const priceVnd = 3_500_000_000 + idx * 1_000_000;
			const found = find(
				listings,
				(l) =>
					l.propertyCode === "seed-ext-can-ho-01" &&
					l.priceVnd === priceVnd,
			);
			const listing = ensure(found, () =>
				realEstate.createListing(org, {
					propertyCode: "seed-ext-can-ho-01",
					kind: "ban",
					priceVnd,
				}),
			);
			let record = listing.record;
			if (target !== "draft" && record.status === "draft")
				record = realEstate.submitListing(org, record.id);
			if (
				(target === "approved" || target === "hidden") &&
				record.status === "pending"
			)
				record = realEstate.approveListing(org, record.id);
			if (target === "rejected" && record.status === "pending")
				record = realEstate.rejectListing(org, record.id, {
					rejectReason: "Thiếu thông tin pháp lý (seed)",
				});
			if (target === "hidden" && record.status === "approved")
				record = realEstate.hideListing(org, record.id);
			if (target === "approved") approvedListingId = record.id;
			s.done("real-estate", "listings", record, listing.created);
		});
		const leads = items(
			realEstate.listLeads(org, { page: 1, pageSize: 200 }),
		);
		const leadSpecs = [
			"new",
			"contacted",
			"viewing",
			"closed",
			"lost",
		] as const;
		for (const target of leadSpecs) {
			const phone = `0901888${String(leadSpecs.indexOf(target)).padStart(3, "0")}`;
			const found = find(leads, (l) => l.phone === phone);
			const lead = ensure(found, () =>
				realEstate.createLead(org, {
					listingId: approvedListingId,
					propertyCode: "seed-ext-can-ho-01",
					name: `Khách quan tâm mẫu — ${{ new: "mới", contacted: "đã liên hệ", viewing: "đang xem nhà", closed: "đã chốt", lost: "đã mất" }[target]}`,
					phone,
					message: "Quan tâm căn hộ seed",
				}),
			);
			let record = lead.record;
			const path: Record<string, string[]> = {
				new: [],
				contacted: ["contacted"],
				viewing: ["contacted", "viewing"],
				closed: ["contacted", "viewing", "negotiating", "closed"],
				lost: ["lost"],
			};
			for (const step of path[target] ?? []) {
				if (record.status === target) break;
				record = realEstate.transitionLead(org, record.id, step);
			}
			s.done("real-estate", "leads", record, lead.created);
		}
		// Demo property portfolio: several projects/types, listings and
		// leads in every workflow state (all labelled demo).
		const demoProjectSpecs = [
			[
				"seed-demo-du-an-riverside",
				"Khu căn hộ demo Riverside",
				"TP. Hồ Chí Minh",
				"Quận 7",
			],
			[
				"seed-demo-du-an-garden",
				"Khu nhà phố demo Garden",
				"Bình Dương",
				"Thủ Dầu Một",
			],
			[
				"seed-demo-du-an-lakeview",
				"Khu đô thị demo Lakeview",
				"Hà Nội",
				"Gia Lâm",
			],
			[
				"seed-demo-du-an-seaside",
				"Khu nghỉ dưỡng demo Seaside",
				"Đà Nẵng",
				"Ngũ Hành Sơn",
			],
		] as const;
		for (const [code, name, province, district] of demoProjectSpecs) {
			const demoProject = ensure(
				find(projects, (x) => x.code === code),
				() =>
					realEstate.createProject(org, {
						code,
						name,
						developer: "Chủ đầu tư demo",
						province,
						district,
						status: "dang-mo-ban",
					}),
			);
			s.done(
				"real-estate",
				"projects",
				demoProject.record,
				demoProject.created,
				demoProject.record.status ?? "active",
			);
		}
		const demoPropertyTypes = [
			"can-ho",
			"nha-pho",
			"dat-nen",
			"biet-thu",
			"van-phong",
			"mat-bang",
		] as const;
		const demoLegalStatuses = [
			"so-hong",
			"so-do",
			"hop-dong",
			"dang-cho-so",
		] as const;
		const demoPropertyCount = 12 * s.scale;
		const demoListings: { id: string; propertyCode: string }[] = [];
		for (let i = 1; i <= demoPropertyCount; i++) {
			const code = `seed-demo-bds-${String(i).padStart(2, "0")}`;
			const type = demoPropertyTypes[
				(i - 1) % demoPropertyTypes.length
			] as (typeof demoPropertyTypes)[number];
			const projectSpec = demoProjectSpecs[
				(i - 1) % demoProjectSpecs.length
			] as (typeof demoProjectSpecs)[number];
			const priceVnd = 1_800_000_000 + i * 275_000_000;
			const demoProperty = ensure(
				find(properties, (x) => x.code === code),
				() =>
					realEstate.createProperty(org, {
						code,
						title: `Bất động sản demo ${i} — ${type} tại ${projectSpec[3]}`,
						projectCode: projectSpec[0],
						type,
						province: projectSpec[2],
						district: projectSpec[3],
						areaM2: 45 + (i % 8) * 15,
						bedrooms: 1 + (i % 4),
						bathrooms: 1 + (i % 3),
						legalStatus:
							demoLegalStatuses[
								(i - 1) % demoLegalStatuses.length
							],
						priceVnd,
					}),
			);
			s.done(
				"real-estate",
				"properties",
				demoProperty.record,
				demoProperty.created,
				"active",
			);
			const target = specs[
				(i - 1) % specs.length
			] as (typeof specs)[number];
			const foundListing = find(listings, (l) => l.propertyCode === code);
			const demoListing = ensure(foundListing, () =>
				realEstate.createListing(org, {
					propertyCode: code,
					kind: i % 5 === 0 ? "cho-thue" : "ban",
					priceVnd:
						i % 5 === 0 ? 12_000_000 + i * 1_000_000 : priceVnd,
				}),
			);
			let listingRecord = demoListing.record;
			if (target !== "draft" && listingRecord.status === "draft")
				listingRecord = realEstate.submitListing(org, listingRecord.id);
			if (
				(target === "approved" || target === "hidden") &&
				listingRecord.status === "pending"
			)
				listingRecord = realEstate.approveListing(
					org,
					listingRecord.id,
				);
			if (target === "rejected" && listingRecord.status === "pending")
				listingRecord = realEstate.rejectListing(
					org,
					listingRecord.id,
					{
						rejectReason: "Thiếu thông tin pháp lý (demo)",
					},
				);
			if (target === "hidden" && listingRecord.status === "approved")
				listingRecord = realEstate.hideListing(org, listingRecord.id);
			if (target === "approved")
				demoListings.push({ id: listingRecord.id, propertyCode: code });
			s.done(
				"real-estate",
				"listings",
				listingRecord,
				demoListing.created,
			);
		}
		const demoLeadCount = 15 * s.scale;
		for (let i = 1; i <= demoLeadCount; i++) {
			const target = leadSpecs[
				(i - 1) % leadSpecs.length
			] as (typeof leadSpecs)[number];
			const phone = `0901889${String(i).padStart(3, "0")}`;
			const found = find(leads, (l) => l.phone === phone);
			const demoListing =
				demoListings[(i - 1) % Math.max(1, demoListings.length)];
			const lead = ensure(found, () =>
				realEstate.createLead(org, {
					listingId: demoListing?.id ?? approvedListingId,
					propertyCode:
						demoListing?.propertyCode ??
						`seed-demo-bds-${String(((i - 1) % demoPropertyCount) + 1).padStart(2, "0")}`,
					name: `Khách quan tâm demo ${i}`,
					phone,
					message: "Quan tâm bất động sản demo, cần tư vấn thêm",
				}),
			);
			let record = lead.record;
			const path: Record<string, string[]> = {
				new: [],
				contacted: ["contacted"],
				viewing: ["contacted", "viewing"],
				closed: ["contacted", "viewing", "negotiating", "closed"],
				lost: ["lost"],
			};
			for (const step of path[target] ?? []) {
				if (record.status === target) break;
				record = realEstate.transitionLead(org, record.id, step);
			}
			s.done("real-estate", "leads", record, lead.created);
		}
	});

	// ── classifieds ──────────────────────────────────────────────────────
	s.section("classifieds", () => {
		const classifieds = get(ClassifiedsService);
		const categories = classifieds.listCategories(org);
		const category = ensure(
			find(categories, (c) => c.code === "seed-ext-dien-tu"),
			() =>
			classifieds.createCategory(org, {
				code: "seed-ext-dien-tu",
				name: "Điện tử seed",
				attributes: [
						{
							key: "tinh-trang",
							label: "Tình trạng",
							type: "select",
							options: ["moi", "cu"],
						},
				],
			}),
		);
		s.done(
			"classifieds",
			"categories",
			category.record,
			category.created,
			"active",
		);
		const listings = items(
			classifieds.listListings(org, { page: 1, pageSize: 200 }),
		);
		const specs = ["pending", "approved", "rejected", "hidden"] as const;
		let approvedListingId: string | undefined;
		for (const target of specs) {
			const title = `Tin đăng seed ${target}`;
			const found = find(listings, (l) => l.title === title);
			const listing = ensure(found, () =>
				classifieds.createListing(org, {
					categoryCode: "seed-ext-dien-tu",
					title,
					description: "Mô tả tin đăng seed mở rộng",
					priceVnd: s.amount(5_000_000),
					province: "TP. Hồ Chí Minh",
					posterId: "seed-ext-poster",
					posterPhone: "0901777000",
					attributes: { "tinh-trang": "cu" },
				}),
			);
			let record = listing.record;
			if (
				(target === "approved" || target === "hidden") &&
				record.status === "pending"
			)
				record = classifieds.approveListing(org, record.id);
			if (target === "rejected" && record.status === "pending")
				record = classifieds.rejectListing(org, record.id, {
					reason: "Nội dung chưa phù hợp (seed)",
				});
			if (target === "hidden" && record.status === "approved")
				record = classifieds.hideListing(org, record.id);
			if (target === "approved") approvedListingId = record.id;
			s.done("classifieds", "listings", record, listing.created);
		}
		if (approvedListingId) {
			const reports = items(
				classifieds.listReports(org, { page: 1, pageSize: 200 }),
			);
			const report = ensure(
				find(
					reports,
					(r) =>
						r.listingId === approvedListingId &&
						r.reporterId === "seed-ext-reporter",
				),
				() =>
					classifieds.createReport(org, {
						listingId: approvedListingId,
						reporterId: "seed-ext-reporter",
						reason: "Báo cáo seed mở rộng",
					}),
			);
			s.done("classifieds", "reports", report.record, report.created);
			const resolvedReport = ensure(
				find(
					reports,
					(r) =>
						r.listingId === approvedListingId &&
						r.reporterId === "seed-ext-reporter-2",
				),
				() => {
					const createdReport = classifieds.createReport(org, {
						listingId: approvedListingId as string,
						reporterId: "seed-ext-reporter-2",
						reason: "Báo cáo seed đã xử lý",
					});
					return classifieds.resolveReport(org, createdReport.id, {
						status: "resolved",
						note: "Đã kiểm tra (seed)",
					});
				},
			);
			s.done(
				"classifieds",
				"reports",
				resolvedReport.record,
				resolvedReport.created,
			);
		}
		const block = classifieds.getPosterBlock(
			org,
			"seed-ext-poster-blocked",
		);
		if (!block?.blocked)
			classifieds.blockPoster(org, "seed-ext-poster-blocked", {
				reason: "Đăng tin vi phạm (seed)",
			});
		s.tally("classifieds", "posterBlocks:blocked", !block?.blocked);
	});

	// ── product-pim ──────────────────────────────────────────────────────
	s.section("product-pim", () => {
		const pim = get(ProductPimService);
		const sets = items(
			pim.listAttributeSets(org, { page: 1, pageSize: 100 }),
		);
		const set = ensure(
			find(sets, (x) => x.name === "Seed mở rộng · Thuộc tính điện tử"),
			() =>
			pim.createAttributeSet(org, {
				name: "Seed mở rộng · Thuộc tính điện tử",
				category: "dien-tu",
				attributes: [
						{
							key: "dung-luong",
							label: "Dung lượng",
							type: "select",
							required: true,
							options: ["128GB", "256GB"],
						},
						{
							key: "mau-sac",
							label: "Màu sắc",
							type: "text",
							required: false,
						},
				],
			}),
		);
		s.done(
			"product-pim",
			"attributeSets",
			set.record,
			set.created,
			"active",
		);
		const specs = ["draft", "in-review", "approved", "rejected"] as const;
		for (const target of specs) {
			const productId = `seed-ext-pim-product-${target}`;
			let profile: ReturnType<typeof pim.upsertProfile> | undefined;
			let created = false;
			try {
				profile = pim.getProfileByProduct(org, productId);
			} catch {
				profile = pim.upsertProfile(org, productId, {
					attributeSetId: set.record.id,
					shortDescription: "Mô tả ngắn sản phẩm seed",
					longDescription: "Mô tả chi tiết sản phẩm seed mở rộng.",
					attributes: { "dung-luong": "256GB", "mau-sac": "Đen" },
				});
				created = true;
			}
			let record = profile;
			if (target !== "draft" && record.status === "draft")
				record = pim.submitProfile(org, record.id);
			if (target === "approved" && record.status === "in-review")
				record = pim.approveProfile(org, record.id);
			if (target === "rejected" && record.status === "in-review")
				record = pim.rejectProfile(org, record.id, {
					reason: "Thiếu hình ảnh (seed)",
				});
			s.done("product-pim", "profiles", record, created);
		}
		const priceLists = items(
			pim.listPriceLists(org, { page: 1, pageSize: 100 }),
		);
		const priceList = ensure(
			find(priceLists, (p) => p.name === "Seed mở rộng · Bảng giá kênh"),
			() =>
				pim.createPriceList(org, {
					name: "Seed mở rộng · Bảng giá kênh",
					entries: [{ sku: s.ref.sku, unitPrice: s.amount(950_000) }],
				}),
		);
		s.done(
			"product-pim",
			"priceLists",
			priceList.record,
			priceList.created,
			"active",
		);
		const mappings = items(
			pim.listChannelSkuMappings(
				org,
				{ channel: "seed-ext-channel" },
				{ page: 1, pageSize: 100 },
			),
		);
		const mapping = ensure(
			find(mappings, (m) => m.channelSku === "SEED-EXT-CHANNEL-SKU"),
			() =>
				pim.setChannelSkuMapping(org, {
					productId:
						s.ref.productId ?? "seed-ext-pim-product-approved",
					channel: "seed-ext-channel",
					channelSku: "SEED-EXT-CHANNEL-SKU",
				}),
		);
		s.done(
			"product-pim",
			"channelSkuMappings",
			mapping.record,
			mapping.created,
			"active",
		);
		const batches = items(
			pim.listPublishBatches(org, { page: 1, pageSize: 100 }),
		);
		const batch = ensure(
			find(batches, (b) =>
				b.items?.some(
					(i) => i.productId === "seed-ext-pim-product-approved",
				),
			),
			() => {
				const createdBatch = pim.createPublishBatch(org, {
					items: [
						{
							productId: "seed-ext-pim-product-approved",
							sku: s.ref.sku,
							channel: "seed-ext-channel",
						},
					],
				});
				pim.publishBatch(org, createdBatch.id);
				return pim.getPublishBatch(org, createdBatch.id);
			},
		);
		s.done("product-pim", "publishBatches", batch.record, batch.created);
	});

	// ── product-seo ──────────────────────────────────────────────────────
	s.section("product-seo", () => {
		const seo = get(ProductSeoService);
		const storefronts = seo.listStorefronts(org);
		const storefrontSlug = `seed-ext-shop-${org
			.replace(/[^a-z0-9]/gi, "")
			.slice(0, 8)
			.toLowerCase()}`;
		const hasStorefront = storefronts.some(
			(x) => x.slug === storefrontSlug,
		);
		// registerStorefront upserts by slug+tenant, so always calling
		// it also repairs legacy fake-domain storefronts in place.
		seo.registerStorefront({
			slug: storefrontSlug,
			tenantId: org,
			name: "MER Platform",
			baseUrl: "https://mercms.shop",
			defaultLocale: "vi-VN",
			locales: ["vi-VN", "en-US"],
		});
		s.tally("product-seo", "storefronts:registered", !hasStorefront);
		const categoryTree = seo.listCategoryTree(org);
		const category = ensure(
			find(
				categoryTree,
				(node) => node.category.slug === "seed-ext-dien-thoai",
			)?.category,
			() =>
				seo.createCategory(org, {
					slug: "seed-ext-dien-thoai",
					name: "Điện thoại seed",
					description: "Danh mục điện thoại seed mở rộng",
				}),
		);
		s.done(
			"product-seo",
			"categories",
			category.record,
			category.created,
			"active",
		);
		const tags = seo.listTagsOverview(org);
		const tag = ensure(
			find(tags, (t) => t.tag.slug === "seed-ext-khuyen-mai")?.tag,
			() =>
			seo.createTag(org, {
				slug: "seed-ext-khuyen-mai",
				name: "Khuyến mãi seed",
			}),
		);
		s.done("product-seo", "tags", tag.record, tag.created, "active");
		const products = items(
			seo.listPublishedProducts(org, {}, { page: 1, pageSize: 200 }),
		);
		const specs = ["published", "draft"] as const;
		for (const target of specs) {
			const slug = `seed-ext-san-pham-${target}`;
			const found = find(products, (p) => p.slug === slug);
			const product = ensure(found, () =>
				seo.createPublishedProduct(org, {
					// Distinct catalog product per target: re-publishing the
					// same catalogProductId updates one record in place, so
					// sharing it would make published/draft overwrite each
					// other and re-create on every run.
					catalogProductId:
						target === "published"
							? (s.ref.productId ?? `seed-ext-catalog-${target}`)
							: (s.ref.commerceLines[1]?.productId ??
								`seed-ext-catalog-${target}`),
					slug,
					name: `Sản phẩm mẫu — ${target === "published" ? "đã xuất bản" : "bản nháp"}`,
					description: "Mô tả sản phẩm seed mở rộng",
					seoTitle: `Sản phẩm mẫu — ${target === "published" ? "đã xuất bản" : "bản nháp"} | MER`,
					seoDescription: "Mô tả SEO sản phẩm seed mở rộng",
					sku: s.ref.sku,
					price: { amount: 1_000_000, currency: "VND" },
					categoryIds: [category.record.id],
					tagIds: [tag.record.id],
				}),
			);
			let record = product.record;
			// Seed rows are never public listings: even the
			// "published" specimen stays a draft projection so the
			// public product-seo sitemap/feed cannot leak seed data.
			if (record.status === "published")
				record = seo.unpublishProduct(org, record.id);
			s.done("product-seo", "products", record, product.created);
		}
		const landings = seo.listBrandLandings(org);
		const landing = ensure(
			find(landings, (l) => l.slug === "seed-ext-brand"),
			() =>
			seo.upsertBrandLanding(org, {
				brand: "Thương hiệu seed",
				slug: "seed-ext-brand",
				intro: "Giới thiệu thương hiệu seed mở rộng",
				status: "published",
			}).landing,
		);
		s.done("product-seo", "brandLandings", landing.record, landing.created);
		const tradeInConfig = seo.getTradeInConfig(org);
		if (!tradeInConfig)
			seo.upsertTradeInConfig(org, {
				title: "Thu cũ đổi mới seed",
				description: "Chương trình thu cũ đổi mới seed mở rộng",
				intro: "Định giá thiết bị cũ của bạn",
				status: "published",
			});
		s.tally("product-seo", "tradeInLanding:published", !tradeInConfig);
	});

	// ── platform-seo ─────────────────────────────────────────────────────
	s.section("platform-seo", () => {
		const seo = get(PlatformSeoService);
		let settings: ReturnType<typeof seo.getSettings> | undefined;
		try {
			settings = seo.getSettings(org);
		} catch {
			settings = undefined;
		}
		const fakeDomains = (settings?.domains ?? []).filter((d) =>
			d.domain.endsWith(".example.vn"),
		);
		const seedSiteName = !settings?.siteName || settings.siteName.includes("Seed");
		const needsSettings = !settings || fakeDomains.length > 0 || seedSiteName;
		if (needsSettings) {
			// Drop fake domains, keep real ones, mercms.shop primary.
			// Platform hosts are exempt from global-unique checks.
			const realDomains = (settings?.domains ?? [])
				.filter((d) => !d.domain.endsWith(".example.vn"))
				.map((d) => ({
					domain: d.domain,
					isPrimary: d.domain === "mercms.shop",
					defaultLocale: d.defaultLocale,
					locales: d.locales,
					...(d.gscProperty ? { gscProperty: d.gscProperty } : {}),
					...(d.ga4PropertyId ? { ga4PropertyId: d.ga4PropertyId } : {}),
					...(d.extraDisallow ? { extraDisallow: d.extraDisallow } : {}),
				}));
			if (!realDomains.some((d) => d.domain === "mercms.shop"))
				realDomains.unshift({
					domain: "mercms.shop",
					isPrimary: true,
					defaultLocale: "vi-VN",
					locales: ["vi-VN", "en-US"],
				});
			seo.updateSettings(ACTOR, org, {
				siteName: seedSiteName ? "MER Platform" : settings!.siteName,
				defaultLocale: settings?.defaultLocale ?? "vi-VN",
				locales: settings?.locales ?? ["vi-VN", "en-US"],
				domains: realDomains,
			});
		}
		s.tally("platform-seo", "settings:configured", needsSettings);
		const current = seo.getSettings(org);
		const hasRealDomain = current.domains?.some(
			(d) => d.domain === "mercms.shop",
		);
		s.tally("platform-seo", "domains:mercms-shop", !hasRealDomain);
		const templates = seo.listTemplates(org);
		const productTemplate = templates.find((t) => t.pageType === "product");
		const needsTemplate =
			!productTemplate || productTemplate.titleTemplate.includes("Seed");
		if (needsTemplate)
			seo.upsertTemplate(ACTOR, org, "product", {
				titleTemplate: "{name} | MER Platform",
				descriptionTemplate: "{description}",
			});
		s.tally("platform-seo", "metadataTemplates:configured", needsTemplate);
		const entities = items(
			seo.listEntities(org, { page: 1, pageSize: 200 }),
		);
		const entity = ensure(
			find(entities, (e) => e.entityId === "seed-ext-entity-1"),
			() =>
				seo.registerEntity(ACTOR, org, {
					entityType: "product",
					entityId: "seed-ext-entity-1",
					module: "product-seo",
					pageType: "product",
					path: "/san-pham/seed-ext",
					title: "Sản phẩm seed mở rộng",
				}),
		);
		s.done(
			"platform-seo",
			"entities",
			entity.record,
			entity.created,
			"registered",
		);
		const slugs = items(seo.listSlugs(org, { page: 1, pageSize: 200 }));
		const slug = ensure(
			find(slugs, (x) => x.path === "/seed-ext-cu"),
			() =>
				seo.registerSlug(ACTOR, org, {
					slug: "seed-ext-cu",
					entityType: "product",
					entityId: "seed-ext-entity-1",
					module: "product-seo",
				}),
		);
		s.done(
			"platform-seo",
			"slugs",
			slug.record,
			slug.created,
			slug.record.status ?? "active",
		);

		const visibility = get(PlatformSeoVisibilityService);
		const branches = items(
			visibility.listBranches(org, { page: 1, pageSize: 100 }),
		);
		const branch = ensure(
			find(branches, (b) => b.branchEntityId === "seed-ext-branch-1"),
			() =>
				visibility.upsertBranch(ACTOR, org, {
					branchEntityId: "seed-ext-branch-1",
					name: "Chi nhánh seed mở rộng",
					address: {
						street: "Địa chỉ chi nhánh seed",
						locality: "TP. Hồ Chí Minh",
						country: "VN",
					},
					phone: "0901999003",
					path: "/chi-nhanh/seed-ext",
					regionCode: "hcm",
					status: "active",
				}),
		);
		s.done("platform-seo", "branches", branch.record, branch.created);
		const regions = visibility.listRegionPages(org);
		const region = ensure(
			find(regions, (r) => r.page.regionCode === "seed-ext-hcm")?.page,
			() =>
				visibility.upsertRegionPage(ACTOR, org, {
					regionCode: "seed-ext-hcm",
					name: "TP. Hồ Chí Minh seed",
					path: "/khu-vuc/seed-ext-hcm",
					title: "Cửa hàng tại TP. Hồ Chí Minh seed",
					description: "Trang khu vực seed mở rộng",
					status: "active",
				}).page,
		);
		s.done(
			"platform-seo",
			"regionPages",
			region.record,
			region.created,
			"active",
		);
		const clusters = visibility.listClusters(org);
		const cluster = ensure(
			find(clusters, (c) => c.name === "Seed mở rộng · Cụm chủ đề"),
			() =>
				visibility.upsertCluster(ACTOR, org, {
					name: "Seed mở rộng · Cụm chủ đề",
					pillarPath: "/seed-ext",
					members: [
						{
							path: "/seed-ext/bai-viet",
							role: "satellite",
							intent: "seed-extended",
						},
					],
				}),
		);
		s.done(
			"platform-seo",
			"topicClusters",
			cluster.record,
			cluster.created,
			"active",
		);
	});

	// ── customer-self-service ────────────────────────────────────────────
	s.section("customer-self-service", () => {
		const selfService = get(CustomerSelfServiceService);
		const customerId = s.ref.customerIds[0];
		if (!customerId) throw new Error("no seed customer for self-service");
		const accounts = items(
			selfService.listAccounts(org, {}, { page: 1, pageSize: 200 }),
		);
		const account = ensure(
			find(accounts, (a) => a.userId === "seed-ext-customer-user"),
			() =>
				selfService.createAccount(org, {
					userId: "seed-ext-customer-user",
					customerId,
					displayName: "Khách hàng seed",
					email: "seed-ext-customer1@example.vn",
				}),
		);
		s.done(
			"customer-self-service",
			"accounts",
			account.record,
			account.created,
			account.record.active === false ? "inactive" : "active",
		);
		selfService.setNotificationPreferences(org, "seed-ext-customer-user", {
			order: ["push", "email"],
			promotion: ["email"],
		});
		s.tally(
			"customer-self-service",
			"notificationPreferences:configured",
			false,
		);
		const offAccount = ensure(
			find(accounts, (a) => a.userId === "seed-ext-customer-user-off"),
			() => {
				const createdAccount = selfService.createAccount(org, {
					userId: "seed-ext-customer-user-off",
					customerId: s.ref.customerIds[1] ?? customerId,
					displayName: "Khách hàng seed (ngưng)",
				});
				return selfService.deactivateAccount(org, createdAccount.id);
			},
		);
		s.done(
			"customer-self-service",
			"accounts",
			offAccount.record,
			offAccount.created,
			"inactive",
		);
		const returns = items(
			selfService.listOwnReturnRequests(org, "seed-ext-customer-user", {
				page: 1,
				pageSize: 100,
			}),
		);
		const returnRequest = ensure(
			find(returns, (r) => r.orderId === s.ref.b2bOrderId),
			() =>
				selfService.createReturnRequest(org, "seed-ext-customer-user", {
					source: "b2b",
					orderId: s.ref.b2bOrderId as string,
					lines: [
						{
							sku: s.ref.sku,
							quantity: 1,
							unitPrice: 1_000_000,
							total: 1_000_000,
						},
					],
					reason: "Sản phẩm không như mô tả (seed)",
				}),
		);
		s.done(
			"customer-self-service",
			"returnRequests",
			returnRequest.record,
			returnRequest.created,
		);
		if (s.ref.offeringId && s.ref.employeeIds[0]) {
			const ownBookings = items(
				selfService.listOwnBookings(org, "seed-ext-customer-user", {
					page: 1,
					pageSize: 100,
				}),
			);
			const ownBooking = ensure(
				find(
					ownBookings,
					(b) => b.notes === "seed-ext-self-service-booking",
				),
				() =>
					selfService.createOwnBooking(
						org,
						"seed-ext-customer-user",
						{
						serviceId: s.ref.offeringId as string,
						employeeId: s.ref.employeeIds[0] as string,
						startsAt: s.now + 3 * DAY,
						notes: "seed-ext-self-service-booking",
						},
					),
			);
			s.done(
				"customer-self-service",
				"bookings",
				ownBooking.record,
				ownBooking.created,
			);
		}
	});

	// ── payments: payment-gateways core + wallet/bank facades ──────────
	// Sandbox connections only, with clearly dummy credentials (never a
	// real secret, never a production connection). Transactions come
	// from the sandbox simulator (every scenario) plus one real offline
	// VietQR session; deterministic SEED-PAY- references make re-runs
	// idempotent. Counts are tallied from listTransactions after seeding:
	// core = all providers, wallet = momo/zalopay, bank = the rest.
	try {
		type PaymentConnectionView = {
			id: string;
			provider: string;
			environment: string;
			displayName: string;
			config?: Record<string, unknown>;
		};
		type PaymentTransactionView = {
			id: string;
			reference: string;
			provider: string;
			status: string;
			qrPayload?: string;
		};
		interface PaymentGatewaysSeedService {
			createConnection(
				orgId: string,
				input: Record<string, unknown>,
			): PaymentConnectionView;
			updateConnection(
				orgId: string,
				connectionId: string,
				input: Record<string, unknown>,
			): PaymentConnectionView;
			listConnections(
				orgId: string,
				query: Record<string, unknown>,
			): { items: PaymentConnectionView[] } | PaymentConnectionView[];
			createTransaction(
				orgId: string,
				input: Record<string, unknown>,
			): Promise<PaymentTransactionView>;
			runSimulatorScenario(
				orgId: string,
				input: Record<string, unknown>,
			): unknown;
			listTransactions(
				orgId: string,
				query: Record<string, unknown>,
			): { items: PaymentTransactionView[] } | PaymentTransactionView[];
			getSettings(orgId: string): Record<string, unknown>;
			updateSettings(
				orgId: string,
				input: Record<string, unknown>,
			): unknown;
			// Optional evidence surfaces: some simulator scenarios
			// (unmatched/forged) may record a webhook/reconciliation
			// entry instead of a transaction; check them when present
			// so a re-run never duplicates the scenario.
			listWebhookEvents?: (
				orgId: string,
				query: Record<string, unknown>,
			) => { items: { reference?: string }[] } | { reference?: string }[];
			listReconciliation?: (
				orgId: string,
				query: Record<string, unknown>,
			) => { items: { reference?: string }[] } | { reference?: string }[];
			listReconciliationItems?: (
				orgId: string,
				query: Record<string, unknown>,
			) => { items: { reference?: string }[] } | { reference?: string }[];
		}
		const payments = get(
			PaymentGatewaysService,
		) as unknown as PaymentGatewaysSeedService;
		const paymentModuleOf = (provider: string): string =>
			provider === "momo" || provider === "zalopay"
				? "wallet-payments"
				: "bank-qr-payments";
		const markPayment = (provider: string, created: boolean): void => {
			s.mark("payment-gateways", created);
			s.mark(paymentModuleOf(provider), created);
		};

		// The simulator must be enabled for the scenario seed below.
		try {
			const settings = payments.getSettings(org);
			if (settings.simulatorEnabled === false)
				payments.updateSettings(org, {
					...settings,
					simulatorEnabled: true,
				});
		} catch {
			// Default settings enable the simulator; scenario calls below
			// surface a real failure if it is disabled.
		}

		const seedBankConfig = {
			bankBin: "970436",
			accountNo: "0123456789",
			accountName: "MER SEED SANDBOX",
		};
		const connectionSpecs: {
			provider: string;
			label: string;
			credentials: Record<string, string>;
			config?: Record<string, string>;
		}[] = [
			{
				provider: "momo",
				label: "MoMo",
				credentials: {
					partnerCode: "seed-sandbox-momo-partner",
					accessKey: "seed-sandbox-momo-access-not-real",
					secretKey: "seed-sandbox-momo-secret-not-real",
				},
			},
			{
				provider: "zalopay",
				label: "ZaloPay",
				credentials: {
					appId: "900001",
					key1: "seed-sandbox-zalopay-key1-not-real",
					key2: "seed-sandbox-zalopay-key2-not-real",
				},
			},
			{
				provider: "vnpay",
				label: "VNPay",
				credentials: {
					tmnCode: "SEEDSB01",
					hashSecret: "seed-sandbox-vnpay-hash-not-real",
				},
			},
			{
				provider: "vietqr",
				label: "VietQR",
				credentials: {},
				config: seedBankConfig,
			},
			{
				provider: "sepay",
				label: "SePay",
				credentials: {
					webhookApiKey: "seed-sandbox-sepay-webhook-not-real",
					apiToken: "seed-sandbox-sepay-token-not-real",
				},
				config: seedBankConfig,
			},
			{
				provider: "payos",
				label: "payOS",
				credentials: {
					clientId: "seed-sandbox-payos-client",
					apiKey: "seed-sandbox-payos-api-not-real",
					checksumKey: "seed-sandbox-payos-checksum-not-real",
				},
			},
		];
		const existingConnections = items(
			payments.listConnections(org, { page: 1, pageSize: 200 }),
		);
		const connectionByProvider = new Map<string, PaymentConnectionView>();
		for (const spec of connectionSpecs) {
			const displayName = `SEED-EXT ${spec.label} sandbox`;
			const existing = find(
				existingConnections,
				(c) =>
					c.displayName === displayName &&
					c.provider === spec.provider &&
					c.environment === "sandbox",
			);
			// Sandbox connections point back at the real MER domains.
			const realPaymentConfig = {
				returnUrl: "https://mercms.shop/mer-tech",
				cancelUrl: "https://mercms.shop/mer-tech",
				webhookBaseUrl: "https://api.mercms.shop",
				...(spec.config ?? {}),
			};
			const connection = existing
				? JSON.stringify(existing.config ?? {}).includes("example.com")
					? payments.updateConnection(org, existing.id, {
							config: { ...existing.config, ...realPaymentConfig },
						})
					: existing
				: payments.createConnection(org, {
						provider: spec.provider,
						environment: "sandbox",
						displayName,
						credentials: spec.credentials,
						config: realPaymentConfig,
					});
			connectionByProvider.set(spec.provider, connection);
			markPayment(spec.provider, !existing);
		}

		const seedTransactions = (): PaymentTransactionView[] =>
			items(
				payments.listTransactions(org, {
					page: 1,
					pageSize: 200,
					q: "SEED-PAY",
				}),
			).filter((tx) => tx.reference?.startsWith("SEED-PAY-"));
		const evidenceReferences = (): Set<string> => {
			const references = new Set<string>();
			for (const list of [
				payments.listWebhookEvents,
				payments.listReconciliation,
				payments.listReconciliationItems,
			]) {
				if (!list) continue;
				try {
					for (const entry of items(
						list.call(payments, org, { page: 1, pageSize: 500 }),
					))
						if (entry.reference) references.add(entry.reference);
				} catch {
					// Evidence surface unavailable; transaction check stands.
				}
			}
			return references;
		};

		const scenarios: { scenario: string; provider: string }[] = [
			{ scenario: "pending", provider: "momo" },
			{ scenario: "paid", provider: "zalopay" },
			{ scenario: "failed", provider: "momo" },
			{ scenario: "expired", provider: "vnpay" },
			{ scenario: "cancelled", provider: "payos" },
			{ scenario: "refund-pending", provider: "zalopay" },
			{ scenario: "refund-partial", provider: "momo" },
			{ scenario: "refund-full", provider: "vnpay" },
			{ scenario: "duplicate-webhook", provider: "sepay" },
			{ scenario: "forged-webhook", provider: "momo" },
			{ scenario: "unmatched", provider: "sepay" },
			{ scenario: "amount-mismatch", provider: "payos" },
		];
		const knownReferences = new Set(
			seedTransactions().map((tx) => tx.reference),
		);
		for (const reference of evidenceReferences())
			if (reference.startsWith("SEED-PAY-"))
				knownReferences.add(reference);
		scenarios.forEach(({ scenario, provider }, index) => {
			const reference = `SEED-PAY-${scenario.toUpperCase()}`;
			if (knownReferences.has(reference)) {
				markPayment(provider, false);
				return;
			}
			const connection = connectionByProvider.get(provider);
			if (!connection)
				throw new Error(`no seed sandbox connection for ${provider}`);
			payments.runSimulatorScenario(org, {
				connectionId: connection.id,
				scenario,
				amount: 150_000 + index * 10_000,
				reference,
				description: `Mô phỏng thanh toán mẫu — ${{ "forged-webhook": "webhook giả mạo", unmatched: "không khớp đối soát", "amount-mismatch": "lệch số tiền" }[scenario] ?? scenario} — cho đơn SEED-ORDER-PAY-${index + 1}`,
			});
			knownReferences.add(reference);
			markPayment(provider, true);
		});

		// One real offline VietQR session (pending, scannable qrPayload).
		const vietQrReference = "SEED-PAY-VIETQR-QR";
		if (knownReferences.has(vietQrReference)) {
			markPayment("vietqr", false);
		} else {
			const vietQrConnection = connectionByProvider.get("vietqr");
			if (!vietQrConnection)
				throw new Error("no seed sandbox connection for vietqr");
			await payments.createTransaction(org, {
				connectionId: vietQrConnection.id,
				amount: 99_000,
				reference: vietQrReference,
				description: "Phiên VietQR mẫu cho đơn SEED-ORDER-PAY-VIETQR",
				channel: "checkout",
				...(s.ref.b2bOrderId ? { orderId: s.ref.b2bOrderId } : {}),
				...(s.ref.customerIds[0]
					? { customerId: s.ref.customerIds[0] }
					: {}),
			});
			markPayment("vietqr", true);
		}

		// Report from the real stored records after seeding.
		for (const connection of connectionByProvider.values()) {
			s.tally("payment-gateways", "connections:sandbox");
			s.tally(
				paymentModuleOf(connection.provider),
				"connections:sandbox",
			);
		}
		for (const tx of seedTransactions()) {
			s.tally("payment-gateways", `transactions:${tx.status}`);
			s.tally(paymentModuleOf(tx.provider), `transactions:${tx.status}`);
		}
	} catch (error) {
		for (const module of [
			"payment-gateways",
			"wallet-payments",
			"bank-qr-payments",
		])
			s.tally(module, "error");
		if (process.env.MER_SEED_EXT_DEBUG === "1")
			console.error("[seed-extended] payments failed:", error);
	}
	s.progress.phase("payments", s.moduleCounts("payment-gateways"));

	// ── commerce: shipping-tax, promotions, cart, checkout, orders,
	// transactions, reviews (Botble-style selling modules) ───────────
	// Demo-org data through the real services. Lines snapshot real
	// catalog variant prices (s.ref.commerceLines); customers are
	// clearly-labelled demo personas; every record is found again by a
	// deterministic natural key (name / code / customerId /
	// idempotencyKey) so a re-run creates nothing twice and never
	// rewinds a state. Running windows (coupon/promotion/flash sale)
	// are extended when they are about to lapse so the demo stays live.
	const commerceLines = s.ref.commerceLines;
	const commerceLine = (index: number): CommerceSeedLine => {
		const line = commerceLines[index % commerceLines.length];
		if (!line) throw new Error("no priced catalog line for commerce seed");
		return line;
	};
	const commerceQty = (line: CommerceSeedLine, minSubtotalVnd: number) =>
		Math.min(100, Math.max(1, Math.ceil(minSubtotalVnd / line.unitPriceVnd)));

	s.section("commerce-shipping-tax", () => {
		const shippingTax = get(CommerceShippingTaxService);
		const zoneSpecs = [
			{
				name: "Demo · TP. Hồ Chí Minh",
				provinces: ["TP. Hồ Chí Minh", "Bình Dương", "Đồng Nai"],
				sortOrder: 1,
			},
			{
				name: "Demo · Hà Nội",
				provinces: ["Hà Nội", "Hải Phòng", "Quảng Ninh"],
				sortOrder: 2,
			},
			{
				name: "Demo · Miền Trung",
				provinces: ["Đà Nẵng", "Thừa Thiên Huế", "Quảng Nam"],
				sortOrder: 3,
			},
		];
		const zones = shippingTax.listZones(org);
		const zoneByName = new Map<string, string>();
		for (const spec of zoneSpecs) {
			const zone = ensure(
				find(zones, (entry) => entry.name === spec.name),
				() =>
					shippingTax.createZone(
						org,
						{ ...spec, active: true },
						{ actorId: ACTOR },
					),
			);
			zoneByName.set(spec.name, zone.record.id);
			s.done("commerce-shipping-tax", "zones", zone.record, zone.created, "active");
		}
		const methodSpecs = [
			{
				name: "Demo · Giao tiêu chuẩn TP.HCM",
				zoneId: zoneByName.get("Demo · TP. Hồ Chí Minh") ?? null,
				kind: "flat" as const,
				baseFeeVnd: 20_000,
				estimatedDaysMin: 1,
				estimatedDaysMax: 2,
				sortOrder: 1,
			},
			{
				name: "Demo · Miễn phí TP.HCM từ 500K",
				zoneId: zoneByName.get("Demo · TP. Hồ Chí Minh") ?? null,
				kind: "free" as const,
				baseFeeVnd: 0,
				freeAboveVnd: 500_000,
				estimatedDaysMin: 1,
				estimatedDaysMax: 3,
				sortOrder: 2,
			},
			{
				name: "Demo · Giao tiêu chuẩn Hà Nội",
				zoneId: zoneByName.get("Demo · Hà Nội") ?? null,
				kind: "flat" as const,
				baseFeeVnd: 30_000,
				estimatedDaysMin: 1,
				estimatedDaysMax: 3,
				sortOrder: 3,
			},
			{
				name: "Demo · Toàn quốc theo cân nặng",
				zoneId: null,
				kind: "weight" as const,
				baseFeeVnd: 25_000,
				perKgFeeVnd: 8_000,
				estimatedDaysMin: 2,
				estimatedDaysMax: 5,
				sortOrder: 4,
			},
			{
				name: "Demo · Toàn quốc đồng giá, miễn phí từ 1 triệu",
				zoneId: null,
				kind: "flat" as const,
				baseFeeVnd: 35_000,
				freeAboveVnd: 1_000_000,
				estimatedDaysMin: 2,
				estimatedDaysMax: 4,
				sortOrder: 5,
			},
		];
		const methods = shippingTax.listMethods(org);
		for (const spec of methodSpecs) {
			const method = ensure(
				find(methods, (entry) => entry.name === spec.name),
				() =>
					shippingTax.createMethod(
						org,
						{ ...spec, active: true },
						{ actorId: ACTOR },
					),
			);
			s.done(
				"commerce-shipping-tax",
				"methods",
				method.record,
				method.created,
				spec.kind,
			);
		}
		const taxSpecs = [
			{ name: "VAT 10% (cấu hình demo)", ratePercent: 10, sortOrder: 1 },
			{ name: "VAT 8% (cấu hình demo)", ratePercent: 8, sortOrder: 2 },
		];
		const taxClasses = shippingTax.listTaxClasses(org);
		for (const spec of taxSpecs) {
			const taxClass = ensure(
				find(taxClasses, (entry) => entry.name === spec.name),
				() =>
					shippingTax.createTaxClass(
						org,
						{ ...spec, active: true },
						{ actorId: ACTOR },
					),
			);
			if (spec.ratePercent === 10)
				s.ref.commerceTaxClassId = taxClass.record.id;
			s.done(
				"commerce-shipping-tax",
				"taxClasses",
				taxClass.record,
				taxClass.created,
				"active",
			);
		}
		// Verifiable quote + tax math over the seeded configuration.
		const quote = shippingTax.quoteShipping(org, {
			subtotalVnd: 600_000,
			weightGram: 1_500,
			province: "TP. Hồ Chí Minh",
		});
		if (
			quote.options.length === 0 ||
			!quote.options.some((option) => option.freeApplied)
		)
			throw new Error("shipping quote did not resolve demo methods");
		s.tally("commerce-shipping-tax", "quotes:verified");
		if (s.ref.commerceTaxClassId) {
			const tax = shippingTax.calculateTax(org, {
				taxClassId: s.ref.commerceTaxClassId,
				amountVnd: 1_000_000,
				priceIncludesTax: false,
			});
			if (tax.taxVnd !== 100_000)
				throw new Error("VAT 10% demo calculation mismatch");
			s.tally("commerce-shipping-tax", "tax:calculated");
		}
	});

	s.section("commerce-promotions", () => {
		const promotions = get(CommercePromotionsService);
		const couponSpecs = [
			{
				code: "MERDEMO10",
				name: "Giảm 10% demo (seed)",
				discountType: "percent" as const,
				discountValue: 10,
				minSubtotalVnd: 500_000,
				maxDiscountVnd: 300_000,
				usageLimit: 1_000,
				perCustomerLimit: 5,
				startsAt: s.now - DAY,
				endsAt: s.now + 30 * DAY,
				state: "active",
			},
			{
				code: "MERDEMO100K",
				name: "Giảm 100K demo (seed)",
				discountType: "fixed" as const,
				discountValue: 100_000,
				minSubtotalVnd: 1_000_000,
				maxDiscountVnd: null,
				usageLimit: 500,
				perCustomerLimit: 2,
				startsAt: s.now - DAY,
				endsAt: s.now + 30 * DAY,
				state: "active",
			},
			{
				code: "MERDEMO50K",
				name: "Giảm 50K demo đã hết hạn (seed)",
				discountType: "fixed" as const,
				discountValue: 50_000,
				minSubtotalVnd: 300_000,
				maxDiscountVnd: null,
				usageLimit: 100,
				perCustomerLimit: 1,
				startsAt: s.now - 30 * DAY,
				endsAt: s.now - DAY,
				state: "expired",
			},
		];
		const coupons = promotions.listCoupons(org);
		for (const spec of couponSpecs) {
			const { state, ...input } = spec;
			const found = find(coupons, (entry) => entry.code === spec.code);
			const coupon = ensure(found, () =>
				promotions.createCoupon(org, { ...input, active: true }, { actorId: ACTOR }),
			);
			// Keep the running demo coupons running across re-seeds.
			if (
				state === "active" &&
				coupon.record.endsAt !== null &&
				coupon.record.endsAt < s.now + 7 * DAY
			)
				promotions.updateCoupon(
					org,
					coupon.record.id,
					{ endsAt: s.now + 30 * DAY },
					{ actorId: ACTOR },
				);
			s.done("commerce-promotions", "coupons", coupon.record, coupon.created, state);
		}
		const promotionSpecs = [
			{
				name: "Demo · Giảm 5% đơn từ 2 triệu (seed)",
				kind: "percent" as const,
				value: 5,
				minSubtotalVnd: 2_000_000,
				maxDiscountVnd: 200_000,
				sortOrder: 1,
			},
			{
				name: "Demo · Miễn phí giao hàng đơn từ 500K (seed)",
				kind: "free-shipping" as const,
				value: 0,
				minSubtotalVnd: 500_000,
				maxDiscountVnd: null,
				sortOrder: 2,
			},
		];
		const existingPromotions = promotions.listPromotions(org);
		for (const spec of promotionSpecs) {
			const promotion = ensure(
				find(existingPromotions, (entry) => entry.name === spec.name),
				() =>
					promotions.createPromotion(
						org,
						{
							...spec,
							startsAt: s.now - DAY,
							endsAt: s.now + 30 * DAY,
							active: true,
						},
						{ actorId: ACTOR },
					),
			);
			if (
				promotion.record.endsAt !== null &&
				promotion.record.endsAt < s.now + 7 * DAY
			)
				promotions.updatePromotion(
					org,
					promotion.record.id,
					{ endsAt: s.now + 30 * DAY },
					{ actorId: ACTOR },
				);
			s.done(
				"commerce-promotions",
				"promotions",
				promotion.record,
				promotion.created,
				"active",
			);
		}
		const evaluation = promotions.evaluatePromotions(org, {
			subtotalVnd: 2_500_000,
		});
		if (!evaluation.freeShipping || evaluation.bestDiscountVnd <= 0)
			throw new Error("automatic promotions did not evaluate");
		s.tally("commerce-promotions", "evaluations:verified");
		// Flash sale on a real catalog product: original price is the
		// catalog variant price, sale price is demo promotion config.
		const flashLine = commerceLine(0);
		const existingSales = promotions.listFlashSales(org, {
			productId: flashLine.productId,
		});
		let flashSale = find(existingSales, (entry) => entry.active);
		const flashCreated = !flashSale;
		if (!flashSale) {
			const salePriceVnd = Math.max(
				1_000,
				Math.floor((flashLine.unitPriceVnd * 0.85) / 1_000) * 1_000,
			);
			flashSale = promotions.createFlashSale(
				org,
				{
					productId: flashLine.productId,
					productName: flashLine.name,
					salePriceVnd:
						salePriceVnd < flashLine.unitPriceVnd
							? salePriceVnd
							: flashLine.unitPriceVnd,
					originalPriceVnd: flashLine.unitPriceVnd,
					quantityLimit: 50,
					startsAt: s.now - DAY,
					endsAt: s.now + 7 * DAY,
					active: true,
				},
				{ actorId: ACTOR },
			);
		} else if (flashSale.endsAt !== null && flashSale.endsAt < s.now + DAY) {
			flashSale = promotions.updateFlashSale(
				org,
				flashSale.id,
				{ endsAt: s.now + 7 * DAY },
				{ actorId: ACTOR },
			);
		}
		s.ref.commerceFlashSaleId = flashSale.id;
		s.ref.commerceFlashSalePriceVnd = flashSale.salePriceVnd;
		s.done(
			"commerce-promotions",
			"flashSales",
			flashSale,
			flashCreated,
			"active",
		);
	});

	await s.sectionAsync("commerce-cart", async () => {
		const carts = get(CommerceCartService);
		const promotions = get(CommercePromotionsService);
		const cartOf = (customerId: string) =>
			items(carts.listCarts(org, { customerId }, { page: 1, pageSize: 50 }))[0];
		// Abandoned cart first: the sweep is org-wide, so it only runs
		// when no foreign active cart could be caught by it, and only
		// on the run that creates the seed cart.
		const abandonedCustomer = "seed-ext-commerce-cart-abandoned";
		const existingAbandoned = cartOf(abandonedCustomer);
		if (existingAbandoned) {
			s.done(
				"commerce-cart",
				"carts",
				existingAbandoned,
				false,
				existingAbandoned.status,
			);
		} else {
			const line = commerceLine(2);
			const created = await carts.createCart(
				org,
				{
					customerId: abandonedCustomer,
					items: [{ ...line, quantity: 1 }],
				},
				{ actorId: ACTOR, channel: "staff" as const },
			);
			const foreignActive = items(
				carts.listCarts(org, { status: "active" }, { page: 1, pageSize: 200 }),
			).some(
				(cart) =>
					!cart.customerId?.startsWith("seed-ext-commerce") &&
					cart.id !== created.id,
			);
			if (foreignActive) {
				// Never abandon a real shopper's cart for demo data.
				s.done("commerce-cart", "carts", created, true, "active");
				s.tally("commerce-cart", "sweep:skipped-foreign-active");
			} else {
				carts.sweepAbandoned(org, 0, { actorId: ACTOR });
				s.done(
					"commerce-cart",
					"carts",
					carts.getCart(org, created.id),
					true,
					"abandoned",
				);
			}
		}
		const activeSpecs = [
			{ customerId: "seed-ext-commerce-cart-1", lineIndex: 0, coupon: true },
			{ customerId: "seed-ext-commerce-cart-2", lineIndex: 1, coupon: false },
			{ customerId: "seed-ext-commerce-cart-3", lineIndex: 2, coupon: false },
		];
		for (const spec of activeSpecs) {
			const existing = cartOf(spec.customerId);
			if (existing) {
				s.done("commerce-cart", "carts", existing, false, existing.status);
				if (existing.couponCode)
					s.tally("commerce-cart", "coupons:applied");
				continue;
			}
			const line = commerceLine(spec.lineIndex);
			const quantity = commerceQty(line, 600_000);
			let cart = await carts.createCart(
				org,
				{
					customerId: spec.customerId,
					items: [{ ...line, quantity }],
				},
				{ actorId: ACTOR, channel: "staff" as const },
			);
			if (spec.coupon) {
				const validation = promotions.validateCoupon(org, {
					code: "MERDEMO10",
					subtotalVnd: cart.totals.subtotalVnd,
					customerKey: spec.customerId,
				});
				cart = carts.applyCoupon(
					org,
					cart.id,
					{ couponCode: validation.code, discountVnd: validation.discountVnd },
					{ actorId: ACTOR, channel: "staff" as const },
				);
				s.tally("commerce-cart", "coupons:applied");
			}
			s.done("commerce-cart", "carts", cart, true, cart.status);
		}
	});

	// Seed order specs shared by checkout/orders/transactions/reviews.
	const commerceOrderSpecs = [
		{
			key: "pending",
			target: "pending",
			paymentMethod: "cod" as const,
			province: "TP. Hồ Chí Minh",
			district: "Quận 1",
			ward: "Phường Bến Nghé",
			lineIndex: 1,
			coupon: false,
			flash: false,
			fromCart: false,
			txn: "pending",
		},
		{
			key: "confirmed",
			target: "confirmed",
			paymentMethod: "bank-qr" as const,
			province: "Hà Nội",
			district: "Quận Hoàn Kiếm",
			ward: "Phường Hàng Bạc",
			lineIndex: 2,
			coupon: false,
			flash: false,
			fromCart: false,
			txn: "succeed-reconcile",
		},
		{
			key: "processing",
			target: "processing",
			paymentMethod: "bank-qr" as const,
			province: "Đà Nẵng",
			district: "Quận Hải Châu",
			ward: "Phường Thạch Thang",
			lineIndex: 0,
			coupon: false,
			flash: false,
			fromCart: false,
			txn: "pending",
		},
		{
			key: "shipped",
			target: "shipped",
			paymentMethod: "cod" as const,
			province: "TP. Hồ Chí Minh",
			district: "Quận 7",
			ward: "Phường Tân Phú",
			lineIndex: 0,
			coupon: true,
			flash: false,
			fromCart: true,
			txn: "pending",
		},
		{
			key: "delivered",
			target: "delivered",
			paymentMethod: "cod" as const,
			province: "TP. Hồ Chí Minh",
			district: "Quận 3",
			ward: "Phường Võ Thị Sáu",
			lineIndex: 0,
			coupon: false,
			flash: true,
			fromCart: false,
			txn: "collect-refund",
		},
		{
			key: "cancelled",
			target: "cancelled",
			paymentMethod: "bank-qr" as const,
			province: "Hà Nội",
			district: "Quận Ba Đình",
			ward: "Phường Điện Biên",
			lineIndex: 1,
			coupon: false,
			flash: false,
			fromCart: false,
			txn: "fail",
		},
	];

	await s.sectionAsync("commerce-checkout", async () => {
		const checkout = get(CommerceCheckoutService);
		const carts = get(CommerceCartService);
		const orders = get(CommerceOrdersService);
		const transactions = get(CommerceTransactionsService);
		const promotions = get(CommercePromotionsService);
		const shippingTax = get(CommerceShippingTaxService);

		for (const [index, spec] of commerceOrderSpecs.entries()) {
			const customerId = `seed-ext-commerce-order-${spec.key}`;
			const idempotencyKey = `seed-ext-commerce-order-${spec.key}`;
			const phone = `09019991${String(index + 1).padStart(2, "0")}`;
			const existingOrder = find(
				items(
					orders.listOrders(org, { customerId }, { page: 1, pageSize: 50 }),
				),
				(order) => order.idempotencyKey === idempotencyKey,
			);
			let order = existingOrder;
			let placedCreated = false;
			if (!order) {
				const line = commerceLine(spec.lineIndex);
				const unitPriceVnd =
					spec.flash && s.ref.commerceFlashSalePriceVnd
						? s.ref.commerceFlashSalePriceVnd
						: line.unitPriceVnd;
				const quantity = commerceQty(
					{ ...line, unitPriceVnd },
					spec.coupon ? 600_000 : 1,
				);
				const orderLine = { ...line, unitPriceVnd, quantity };
				const subtotalVnd = unitPriceVnd * quantity;
				let discountVnd = 0;
				let couponCode: string | undefined;
				if (spec.coupon) {
					const validation = promotions.validateCoupon(org, {
						code: "MERDEMO10",
						subtotalVnd,
						customerKey: customerId,
					});
					discountVnd = validation.discountVnd;
					couponCode = validation.code;
				}
				const quote = shippingTax.quoteShipping(org, {
					subtotalVnd,
					weightGram: 1_000,
					province: spec.province,
				});
				const shippingOption =
					quote.options.find((option) => option.feeVnd > 0) ??
					quote.options[0];
				const taxVnd = s.ref.commerceTaxClassId
					? shippingTax.calculateTax(org, {
							taxClassId: s.ref.commerceTaxClassId,
							amountVnd: Math.max(0, subtotalVnd - discountVnd),
							priceIncludesTax: false,
						}).taxVnd
					: 0;
				const details = {
					customer: {
						customerId,
						name: `Khách hàng demo MER ${index + 1} (seed)`,
						phone,
						email: `seed-ext-commerce-${spec.key}@example.vn`,
					},
					address: {
						province: spec.province,
						district: spec.district,
						ward: spec.ward,
						detail: `Địa chỉ demo ${index + 1} (seed)`,
					},
					shippingMethod: shippingOption?.name ?? "Demo · Giao tiêu chuẩn",
					shippingFeeVnd: shippingOption?.feeVnd ?? 0,
					paymentMethod: spec.paymentMethod,
					taxVnd,
					taxClassId: s.ref.commerceTaxClassId,
					discountVnd,
					couponCode,
					customerNote: `Đơn demo MER (seed) · ${spec.key}`,
				};
				let session;
				if (spec.fromCart) {
					const cartCustomer = "seed-ext-commerce-cart-checkout";
					const existingCart = items(
						carts.listCarts(
							org,
							{ customerId: cartCustomer },
							{ page: 1, pageSize: 50 },
						),
					)[0];
					const cart =
						existingCart && existingCart.status === "active"
							? existingCart
							: await carts.createCart(
									org,
									{ customerId: cartCustomer, items: [orderLine] },
									{ actorId: ACTOR, channel: "staff" as const },
								);
					session = await checkout.createSession(
						org,
						{
							cartId: cart.id,
							cartAccessToken: cart.accessToken,
							...details,
						},
						{ actorId: ACTOR, channel: "staff" as const },
					);
					s.done("commerce-cart", "carts", cart, !existingCart, "converted");
				} else {
					session = await checkout.createSession(
						org,
						{ items: [orderLine], ...details },
						{ actorId: ACTOR, channel: "staff" as const },
					);
				}
				const placed = await checkout.placeOrder(
					org,
					session.id,
					{ idempotencyKey },
					{ actorId: ACTOR, channel: "staff" as const },
				);
				order = placed.order;
				placedCreated = !placed.replayed;
				if (placedCreated) s.ref.commerceCreatedOrderKeys.push(spec.key);
				// Ledger row opened by checkout, tallied by type (stable
				// across runs; final status is tallied in transactions).
				const ledgerRow = find(
					transactions.listByOrder(org, order.id),
					(row) => row.idempotencyKey === `checkout:${idempotencyKey}`,
				);
				if (ledgerRow)
					s.done(
						"commerce-transactions",
						"transactions",
						ledgerRow,
						placedCreated,
						ledgerRow.type,
					);
			} else {
				const ledgerRow = find(
					transactions.listByOrder(org, order.id),
					(row) => row.idempotencyKey === `checkout:${idempotencyKey}`,
				);
				if (ledgerRow)
					s.done(
						"commerce-transactions",
						"transactions",
						ledgerRow,
						false,
						ledgerRow.type,
					);
				if (spec.fromCart)
					s.tally("commerce-cart", "carts:converted", false);
			}
			s.ref.commerceOrderIds[spec.key] = order.id;
			s.done(
				"commerce-checkout",
				"sessions",
				order,
				placedCreated,
				"placed",
			);
			// Coupon redemption + flash claim are idempotent per order.
			if (spec.coupon) {
				const redemption = promotions.redeemCoupon(
					org,
					{
						code: "MERDEMO10",
						orderId: order.id,
						customerKey: customerId,
						subtotalVnd: order.totals.subtotalVnd,
					},
					{ actorId: ACTOR },
				);
				s.done(
					"commerce-promotions",
					"redemptions",
					redemption.redemption,
					!redemption.alreadyRedeemed,
					"redeemed",
				);
			}
			if (spec.flash && s.ref.commerceFlashSaleId) {
				const claim = promotions.claimFlashSale(
					org,
					s.ref.commerceFlashSaleId,
					{ orderId: order.id, quantity: 1 },
					{ actorId: ACTOR },
				);
				s.done(
					"commerce-promotions",
					"flashClaims",
					claim.claim,
					!claim.alreadyClaimed,
					"claimed",
				);
			}
		}

		// Open + cancelled sessions (no order placed).
		const sessionSpecs = [
			{
				key: "open",
				phone: "0901999201",
				name: "Khách demo checkout mở (seed)",
				cancel: false,
			},
			{
				key: "cancelled",
				phone: "0901999202",
				name: "Khách demo checkout huỷ (seed)",
				cancel: true,
			},
		];
		for (const spec of sessionSpecs) {
			const existing = find(
				items(
					checkout.listSessions(
						org,
						{ search: spec.phone },
						{ page: 1, pageSize: 50 },
					),
				),
				(session) => session.customer?.phone === spec.phone,
			);
			if (existing) {
				s.done(
					"commerce-checkout",
					"sessions",
					existing,
					false,
					existing.status,
				);
				continue;
			}
			const line = commerceLine(1);
			let session = await checkout.createSession(
				org,
				{
					items: [{ ...line, quantity: 1 }],
					customer: {
						customerId: `seed-ext-commerce-session-${spec.key}`,
						name: spec.name,
						phone: spec.phone,
					},
					customerNote: `Phiên checkout demo (seed) · ${spec.key}`,
				},
				{ actorId: ACTOR, channel: "staff" as const },
			);
			if (spec.cancel)
				session = checkout.cancelSession(org, session.id, {
					actorId: ACTOR,
					channel: "staff" as const,
				});
			s.done("commerce-checkout", "sessions", session, true, session.status);
		}
	});

	s.section("commerce-orders", () => {
		const orders = get(CommerceOrdersService);
		const path = [
			"pending",
			"confirmed",
			"processing",
			"shipped",
			"delivered",
		] as const;
		for (const spec of commerceOrderSpecs) {
			const orderId = s.ref.commerceOrderIds[spec.key];
			if (!orderId) throw new Error(`seed order ${spec.key} missing`);
			let order = orders.getOrder(org, orderId);
			if (spec.target === "cancelled") {
				if (
					order.status === "pending" ||
					order.status === "confirmed" ||
					order.status === "processing"
				)
					order = orders.cancelOrder(
						org,
						order.id,
						"Khách demo huỷ đơn (seed)",
						{ actorId: ACTOR },
					);
			} else {
				const targetIndex = path.indexOf(
					spec.target as (typeof path)[number],
				);
				while (
					path.includes(order.status as (typeof path)[number]) &&
					path.indexOf(order.status as (typeof path)[number]) < targetIndex
				) {
					const next =
						path[path.indexOf(order.status as (typeof path)[number]) + 1]!;
					order = orders.transition(org, order.id, next, {
						actorId: ACTOR,
						note: `Seed demo · ${next}`,
					});
				}
			}
			if (
				(spec.target === "shipped" || spec.target === "delivered") &&
				!order.trackingCode
			)
				order = orders.setTracking(
					org,
					order.id,
					{
						trackingCode: `SEED-EXT-${spec.key.toUpperCase()}`,
						carrier: "Giao hàng demo MER (seed)",
					},
					{ actorId: ACTOR },
				);
			if (!order.adminNote)
				order = orders.addNote(
					org,
					order.id,
					{ note: `Đơn demo MER (seed) · ${spec.key}`, visibility: "admin" },
					{ actorId: ACTOR },
				);
			if (spec.target === "delivered") {
				const reason = "Khách demo yêu cầu đổi trả (seed)";
				let request = find(
					order.returnRequests,
					(entry) => entry.reason === reason,
				);
				const requestCreated = !request;
				if (!request) {
					const firstItem = order.items[0]!;
					order = orders.createReturnRequest(
						org,
						order.id,
						{
							reason,
							items: [{ orderItemId: firstItem.id, quantity: 1 }],
						},
						{ actorId: ACTOR },
					);
					request = find(
						order.returnRequests,
						(entry) => entry.reason === reason,
					);
				}
				if (request && request.status === "pending") {
					order = orders.updateReturnRequest(org, order.id, request.id, {
						status: "approved",
						adminNote: "Đã duyệt đổi trả demo (seed)",
					});
					request = find(
						order.returnRequests,
						(entry) => entry.id === request!.id,
					);
				}
				if (request)
					s.done(
						"commerce-orders",
						"returnRequests",
						request,
						requestCreated,
						request.status,
					);
			}
			s.done(
				"commerce-orders",
				"orders",
				order,
				s.ref.commerceCreatedOrderKeys.includes(spec.key),
				order.status,
			);
		}
	});

	s.section("commerce-transactions", () => {
		const transactions = get(CommerceTransactionsService);
		const orders = get(CommerceOrdersService);
		for (const spec of commerceOrderSpecs) {
			const orderId = s.ref.commerceOrderIds[spec.key];
			if (!orderId) throw new Error(`seed order ${spec.key} missing`);
			const rows = transactions.listByOrder(org, orderId);
			const checkoutRow = find(
				rows,
				(row) =>
					row.idempotencyKey ===
					`checkout:seed-ext-commerce-order-${spec.key}`,
			);
			if (!checkoutRow)
				throw new Error(`seed transaction for ${spec.key} missing`);
			let row = checkoutRow;
			if (spec.txn === "succeed-reconcile" || spec.txn === "collect-refund") {
				if (row.status === "pending")
					row = transactions.updateStatus(org, row.id, "succeeded", {
						actorId: ACTOR,
						providerRef: `SEED-EXT-${spec.key.toUpperCase()}`,
					});
				if (row.status === "succeeded" && !row.reconciled)
					row = transactions.reconcile(org, row.id, {
						reconciled: true,
						note: "Đối soát demo (seed)",
					});
			}
			if (spec.txn === "fail" && row.status === "pending")
				row = transactions.updateStatus(org, row.id, "failed", {
					actorId: ACTOR,
					providerRef: `SEED-EXT-${spec.key.toUpperCase()}`,
				});
			s.tally(
				"commerce-transactions",
				`ledger:${row.type}-${row.status}`,
			);
			if (row.reconciled)
				s.tally("commerce-transactions", "reconciled:yes");
			if (spec.txn === "collect-refund") {
				const order = orders.getOrder(org, orderId);
				const refundKey = "seed-ext-commerce-refund-delivered";
				const existingRefund = find(
					transactions.listByOrder(org, orderId),
					(entry) => entry.idempotencyKey === refundKey,
				);
				const refundAmount = Math.max(
					1_000,
					Math.min(
						200_000,
						Math.floor((order.totals.grandTotalVnd * 0.05) / 1_000) * 1_000,
					),
				);
				const refund =
					existingRefund ??
					transactions.refund(
						org,
						orderId,
						{
							amountVnd: Math.min(
								refundAmount,
								Math.floor(order.totals.grandTotalVnd / 2),
							),
							method: "cod",
							provider: "manual",
							providerRef: "SEED-EXT-REFUND-DELIVERED",
							note: "Hoàn tiền một phần demo (seed)",
							idempotencyKey: refundKey,
						},
						{ actorId: ACTOR },
					);
				s.done(
					"commerce-transactions",
					"transactions",
					refund,
					!existingRefund,
					"refund",
				);
				s.tally("commerce-transactions", "ledger:refund-succeeded");
			}
		}
	});

	s.section("commerce-reviews", () => {
		const reviews = get(CommerceReviewsService);
		const deliveredOrderId = s.ref.commerceOrderIds.delivered;
		const reviewSpecs = [
			{
				customerKey: "seed-ext-commerce-order-delivered",
				customerName: "Khách hàng demo MER 5 (seed)",
				lineIndex: 0,
				rating: 5,
				title: "Đánh giá demo đã mua hàng (seed)",
				body: "Sản phẩm demo giao đúng hẹn, đóng gói cẩn thận (nội dung seed).",
				orderId: deliveredOrderId ?? null,
				verifiedPurchase: Boolean(deliveredOrderId),
				target: "approved" as const,
				reply: "Cảm ơn bạn đã đánh giá demo, MER sẽ cải thiện thêm (seed).",
			},
			{
				customerKey: "seed-ext-commerce-reviewer-2",
				customerName: "Khách hàng demo MER 6 (seed)",
				lineIndex: 1,
				rating: 4,
				title: "Đánh giá demo hài lòng (seed)",
				body: "Chất lượng demo ổn so với giá (nội dung seed).",
				orderId: null,
				verifiedPurchase: false,
				target: "approved" as const,
				reply: null,
			},
			{
				customerKey: "seed-ext-commerce-reviewer-3",
				customerName: "Khách hàng demo MER 7 (seed)",
				lineIndex: 2,
				rating: 3,
				title: "Đánh giá demo chờ duyệt (seed)",
				body: "Đang chờ shop kiểm tra thêm (nội dung seed).",
				orderId: null,
				verifiedPurchase: false,
				target: "pending" as const,
				reply: null,
			},
			{
				customerKey: "seed-ext-commerce-reviewer-4",
				customerName: "Khách hàng demo MER 8 (seed)",
				lineIndex: 1,
				rating: 1,
				title: "Đánh giá demo bị từ chối (seed)",
				body: "Nội dung demo không liên quan sản phẩm (seed).",
				orderId: null,
				verifiedPurchase: false,
				target: "rejected" as const,
				reply: null,
			},
		];
		for (const spec of reviewSpecs) {
			const line = commerceLine(spec.lineIndex);
			const existing = find(
				reviews.listReviews(org, { productId: line.productId }),
				(entry) =>
					entry.customerKey === spec.customerKey &&
					entry.title === spec.title,
			);
			let review =
				existing ??
				reviews.createReview(
					org,
					{
						productId: line.productId,
						customerKey: spec.customerKey,
						customerName: spec.customerName,
						rating: spec.rating,
						title: spec.title,
						body: spec.body,
						orderId: spec.orderId,
						verifiedPurchase: spec.verifiedPurchase,
					},
					{ actorId: ACTOR },
				);
			if (review.status === "pending" && spec.target !== "pending")
				review = reviews.moderateReview(
					org,
					review.id,
					{ status: spec.target },
					{ actorId: ACTOR },
				);
			if (spec.reply && !review.shopReply)
				review = reviews.replyToReview(
					org,
					review.id,
					{ reply: spec.reply },
					{ actorId: ACTOR },
				);
			s.done(
				"commerce-reviews",
				"reviews",
				review,
				!existing,
				review.status,
			);
		}
		const summary = reviews.productRatingSummary(
			org,
			commerceLine(0).productId,
		);
		if (summary.verifiedCount > 0)
			s.tally("commerce-reviews", "ratingSummary:verified");
		const wishlistCustomer = "seed-ext-commerce-cart-1";
		const wishlistBefore = reviews.listWishlist(org, wishlistCustomer);
		for (const lineIndex of [0, 1, 2]) {
			const line = commerceLine(lineIndex);
			const existed = wishlistBefore.some(
				(entry) => entry.productId === line.productId,
			);
			const item = reviews.addToWishlist(
				org,
				{
					customerKey: wishlistCustomer,
					productId: line.productId,
					productName: line.name,
					priceVnd: line.unitPriceVnd,
				},
				{ actorId: ACTOR },
			);
			s.done("commerce-reviews", "wishlist", item, !existed, "saved");
		}
		const compareBefore = reviews.listCompare(org, wishlistCustomer);
		for (const lineIndex of [0, 1]) {
			const line = commerceLine(lineIndex);
			const existed = compareBefore.some(
				(entry) => entry.productId === line.productId,
			);
			const item = reviews.addToCompare(
				org,
				{
					customerKey: wishlistCustomer,
					productId: line.productId,
					productName: line.name,
					priceVnd: line.unitPriceVnd,
				},
				{ actorId: ACTOR },
			);
			s.done("commerce-reviews", "compare", item, !existed, "saved");
		}
	});

	// ── notifications ───────────────────────────────────────────────────
	// Recipients are the org's real active owner/admin accounts (the
	// bootstrap admin when seeding MER_SEED_ORG_ID, the provisioned
	// demo owner otherwise, plus the seed-ext active admin created by
	// the user-accounts section above), capped so a large org does not
	// fan the demo feed out to everyone. DedupeKeys are fixed, so a
	// re-run creates nothing and never resets read/archived state.
	s.section("notifications", () => {
		const notifications = get(NotificationsService);
		const accounts = get(UserAccountsService).listAccounts(org);
		const roleRank = (roles: readonly string[]) =>
			roles.includes("owner") ? 0 : roles.includes("admin") ? 1 : 2;
		const recipients = accounts
			.filter(
				(account) =>
					account.status === "active" &&
					(account.roles.includes("owner") ||
						account.roles.includes("admin")),
			)
			.sort(
				(a, b) =>
					roleRank(a.roles) - roleRank(b.roles) ||
					a.createdAt - b.createdAt ||
					a.id.localeCompare(b.id),
			)
			.slice(0, 10)
			.map((account) => account.id);
		if (recipients.length === 0) {
			throw new Error(
				"no active owner/admin account for notifications seed",
			);
		}
		const { records } = notifications.seedForRecipients(org, recipients);
		for (const { record, created, state } of records) {
			s.done("notifications", "notifications", record, created, state);
			s.tally("notifications", `tab:${record.tab}`);
		}
	});

	// ── mer-platform ────────────────────────────────────────────────────
	// Seed the shipped-site defaults under an org-scoped site key so a
	// demo org never claims the production "mercms" key; the real owner
	// org claims it from the admin (seed-defaults) instead.
	s.section("mer-platform", () => {
		const platform = get(MerPlatformService);
		const before = platform.getSettings(org);
		if (!before.published) {
			platform.updateSettings(
				org,
				{
					siteKey: `mer-demo-${org
						.replace(/[^a-z0-9]/gi, "")
						.slice(0, 8)
						.toLowerCase()}`,
				},
				{ actorId: ACTOR },
			);
		}
		const result = platform.seedDefaults(org, { actorId: ACTOR });
		for (let i = 0; i < result.created; i += 1)
			s.mark("mer-platform", true);
		for (let i = 0; i < result.skipped; i += 1)
			s.mark("mer-platform", false);
		s.tally("mer-platform", "settings:published");
		const dashboard = platform.dashboard(org);
		for (const [kind, count] of Object.entries(dashboard.itemCounts)) {
			if (count > 0) s.tally("mer-platform", `items:${kind}`);
		}
	});


	// ── group I delivery modules ────────────────────────────────────────
	// customer-delivery / data-migration / frontend-delivery-kit /
	// product-insights share the delivery CRUD engine; seed through
	// the real services, existence-checked by deterministic name/code.
	s.section("customer-delivery", () => {
		const svc = get(CustomerDeliveryService);
		const specs = [
			{ name: "Bàn giao MER Platform mẫu", customerName: "Khách hàng mẫu MER", status: "in-progress", packageTier: "growth" },
			{ name: "Bàn giao website mẫu", customerName: "Khách hàng mẫu WECONS", status: "go-live", packageTier: "starter" },
			{ name: "Bàn giao chuỗi bán lẻ mẫu", customerName: "Chuỗi bán lẻ mẫu", status: "draft", packageTier: "business" },
		];
		for (const spec of specs) {
			const found = find(svc.list(org, "projects"), (r) => r.name === spec.name);
			const project = ensure(found, () => svc.create(org, "projects", spec));
			s.tally("customer-delivery", `projects:${spec.status}`, project.created);
			const milestoneTitle = `Nghiệm thu ${spec.name}`;
			const milestone = ensure(
				find(svc.list(org, "milestones"), (r) => r.title === milestoneTitle),
				() => svc.create(org, "milestones", { projectId: project.record.id, title: milestoneTitle, status: spec.status === "go-live" ? "done" : "pending" }),
			);
			s.tally("customer-delivery", "milestones:seeded", milestone.created);
			const handover = ensure(
				find(svc.list(org, "handovers"), (r) => r.projectId === project.record.id && r.type === "training"),
				() => svc.create(org, "handovers", { projectId: project.record.id, type: "training", status: "scheduled" }),
			);
			s.tally("customer-delivery", "handovers:seeded", handover.created);
		}
	});

	s.section("data-migration", () => {
		const svc = get(DataMigrationService);
		const specs = [
			{ name: "Nhập sản phẩm từ KiotViet mẫu", sourceSystem: "kiotviet", entityType: "products", status: "dry-run", totalRows: 120, importedRows: 0, failedRows: 3 },
			{ name: "Nhập khách hàng từ Sapo mẫu", sourceSystem: "sapo", entityType: "customers", status: "mapping", totalRows: 80, importedRows: 0, failedRows: 0 },
			{ name: "Nhập tồn kho từ Excel mẫu", sourceSystem: "excel-csv", entityType: "inventory", status: "completed", totalRows: 50, importedRows: 50, failedRows: 0 },
		];
		for (const spec of specs) {
			const job = ensure(
				find(svc.list(org, "jobs"), (r) => r.name === spec.name),
				() => svc.create(org, "jobs", spec),
			);
			s.tally("data-migration", `jobs:${spec.status}`, job.created);
			const mapping = ensure(
				find(svc.list(org, "mappings"), (r) => r.jobId === job.record.id && r.sourceField === "ten"),
				() => svc.create(org, "mappings", { jobId: job.record.id, sourceField: "ten", targetField: "name", transform: "trim", required: true }),
			);
			s.tally("data-migration", "mappings:seeded", mapping.created);
			const run = ensure(
				find(svc.list(org, "runs"), (r) => r.jobId === job.record.id && r.mode === "dry-run"),
				() => svc.create(org, "runs", { jobId: job.record.id, mode: "dry-run", status: "completed", processedRows: spec.totalRows, errorRows: spec.failedRows }),
			);
			s.tally("data-migration", "runs:seeded", run.created);
		}
	});

	s.section("frontend-delivery-kit", () => {
		const svc = get(FrontendDeliveryKitService);
		const specs = [
			{ name: "Kit storefront Nuxt mẫu", framework: "nuxt", status: "development" },
			{ name: "Kit admin Next mẫu", framework: "next", status: "qa" },
			{ name: "Kit landing mẫu", framework: "static-html", status: "design" },
		];
		for (const spec of specs) {
			const kit = ensure(
				find(svc.list(org, "kits"), (r) => r.name === spec.name),
				() => svc.create(org, "kits", spec),
			);
			s.tally("frontend-delivery-kit", `kits:${spec.status}`, kit.created);
			const page = ensure(
				find(svc.list(org, "pages"), (r) => r.kitId === kit.record.id && r.routePath === "/"),
				() => svc.create(org, "pages", { kitId: kit.record.id, name: "Trang chủ", routePath: "/", status: "building" }),
			);
			s.tally("frontend-delivery-kit", "pages:seeded", page.created);
			const component = ensure(
				find(svc.list(org, "components"), (r) => r.kitId === kit.record.id && r.name === "Header"),
				() => svc.create(org, "components", { kitId: kit.record.id, name: "Header", category: "navigation", status: "qa" }),
			);
			s.tally("frontend-delivery-kit", "components:seeded", component.created);
		}
	});

	s.section("product-insights", () => {
		const svc = get(ProductInsightsService);
		const specs = [
			{ code: "active-tenants", name: "Tenant đang hoạt động", unit: "count", targetValue: 100, value: 42 },
			{ code: "orders-per-day", name: "Đơn mỗi ngày", unit: "count", targetValue: 500, value: 318 },
			{ code: "checkout-conversion", name: "Tỷ lệ chuyển đổi checkout", unit: "percent", targetValue: 4, value: 3 },
		];
		for (const spec of specs) {
			const metric = ensure(
				find(svc.list(org, "metrics"), (r) => r.code === spec.code),
				() => svc.create(org, "metrics", { code: spec.code, name: spec.name, unit: spec.unit, targetValue: spec.targetValue }),
			);
			s.tally("product-insights", "metrics:seeded", metric.created);
			const snapshot = ensure(
				find(svc.list(org, "snapshots"), (r) => r.metricId === metric.record.id && r.periodLabel === "seed-current"),
				() => svc.create(org, "snapshots", { metricId: metric.record.id, periodLabel: "seed-current", value: spec.value, source: "manual" }),
			);
			s.tally("product-insights", "snapshots:seeded", snapshot.created);
			const title = `Theo dõi ${spec.name}`;
			const insight = ensure(
				find(svc.list(org, "insights"), (r) => r.title === title),
				() => svc.create(org, "insights", { metricId: metric.record.id, title, severity: "info", status: "open" }),
			);
			s.tally("product-insights", "insights:seeded", insight.created);
		}
	});

	s.progress.done(`errors=${s.errorCount()}`);
	s.reportAll(ctx.report);
}
