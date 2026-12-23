import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NestFactory } from "@nestjs/core";
import {
	DATABASE,
	flushPersistentStores,
	initializePersistentStores,
	stopStorePersistence,
} from "@mer/backend-platform";
import {
	AccountingService,
	AdvancedWarehouseService,
	B2bSalesService,
	BiBudgetingService,
	CatalogInventoryService,
	CustomerCrmService,
	FinanceReceivablesService,
	HrmPayrollService,
	ManageProducts,
	MarketingAutomationService,
	MultiCompanyService,
	OmnichannelService,
	PLATFORM_PERMISSIONS,
	PlatformAdminService,
	UserAccountsService,
	PosCheckoutService,
	PosSalesService,
	PurchasingService,
	ReportingAlertsService,
	SocialLiveCommerceService,
} from "@mer/backend-modules";
import { AppModule } from "../app.module";
import {
	withSeedLock,
	type SeedLockDatabase,
	type SeedLockMode,
} from "./seed-lock";
import { resolveDemoAdminConfig } from "../bootstrap/demo-admin-bootstrap.service";
import {
	DAY_MS,
	computeSeedAggregates,
	generateSeedDataset,
	orderRecognizesRevenue,
	resolveSeedProfile,
	type GeneratedDataset,
	type SeedAggregates,
	type SeedProfileName,
	SeededRandom,
} from "./generator";

/**
 * Demo-data seeder (replaces the old frontend mock fallback).
 *
 * Seeds the `seed-data/*.json` demo dataset into a real demo
 * tenant/org in Postgres, through the real domain services — the
 * same code paths the REST API uses — so the admin shows genuine
 * database-backed data (catalog tables + module store snapshots,
 * migration 008) instead of simulated frontend fixtures. Nothing
 * here hand-writes snapshot internals.
 *
 * Rich seed (MER_SEED_PROFILE=small|large, default small in main()):
 * on top of the legacy seed-data/*.json dataset, a deterministic
 * generated dataset (./generator.ts) adds a deep retail taxonomy
 * (product-seo categories/tags + published products), brands, branch
 * companies, warehouses with zones/bins, hundreds of products/variants
 * with cost bands (some intentionally missing cost), 100+ customers,
 * suppliers/purchase orders, promotions/vouchers/flash sales and
 * hundreds-to-thousands of orders across POS/web/marketplace/social/
 * B2B in every lifecycle state the domain services support, spread
 * over ~90 deterministic business days with weekend/sale-day
 * seasonality. Accounting journals (revenue reclassification to the
 * business date, COGS, channel fees, cashflow), receivables/payables
 * and payments keep the books internally consistent; see
 * docs/runbooks/database-seed.md for the exact seams (order services
 * stamp creation time, so business dates live in the ledger).
 *
 * Coverage: demo org (platform-admin provisioning) + companies
 * (multi-company), catalog products/variants, warehouses + opening
 * inventory balances (movement ledger), CRM customers, HRM
 * departments/positions/employees, POS orders (full checkout
 * orchestration: stock, accounting journal, loyalty) and
 * web/marketplace orders (omnichannel import). Promotions,
 * cashflow templates, brands/categories taxonomy files have no
 * owning service surface yet and are not seeded (see runbook).
 *
 * Idempotent: every entity is existence-checked by its natural key
 * (provisioning request key, company/warehouse/department/position/
 * employee code, product/variant SKU, customer phone, seed movement
 * reference, POS clientOrderId, omnichannel externalOrderId), so
 * re-running creates nothing twice. A POS seed key already taken
 * by a different payload (org seeded with another profile — small
 * and large generate different baskets per seed-rich-* key — or a
 * real order) is skipped untouched rather than failing checkout
 * with IDEMPOTENCY_CONFLICT; matching orders replay on their
 * original shift and are re-dated to the trailing 90 days.
 *
 * Safety, mirroring database/reset.ts:
 *   DATABASE_URL                     target database (required)
 *   MER_SEED_ALLOW_PRODUCTION=yes    required when NODE_ENV=production
 *   MER_SEED_ORG_ID=<uuid>           seed into this EXISTING org
 *                                    (e.g. the bootstrap org the admin
 *                                    uses, NEXT_PUBLIC_MER_ORG_ID)
 *                                    instead of the mer-demo org
 * The demo owner account is provisioned by platform-admin with a
 * generated password that is never printed or stored here; sign in
 * with a real account created via BOOTSTRAP_* / invite flow.
 *
 * Usage: pnpm migrate && pnpm db:seed   (local: pnpm db:seed:local)
 */

/**
 * Structural port for product-seo. ProductSeoService is not re-exported
 * from the @mer/backend-modules barrel yet, so main() resolves it via a
 * deep import; the seeder only needs this narrow surface.
 */
export interface SeedSeoPort {
	listCategoryTree(
		tenantId: string,
	): { category: { id: string; slug: string }; children: unknown[] }[];
	createCategory(
		tenantId: string,
		input: { slug: string; name: string; parentId?: string; description?: string },
	): { id: string; slug: string };
	listTagsOverview(tenantId: string): { tag: { id: string; slug: string } }[];
	createTag(
		tenantId: string,
		input: { slug: string; name: string },
	): { id: string; slug: string };
	listPublishedProducts(
		tenantId: string,
		filter?: { status?: string },
		pageInput?: { page?: unknown; pageSize?: unknown },
	): {
		items: { id: string; catalogProductId: string; status?: string }[];
		totalPages: number;
	};
	unpublishProduct(tenantId: string, productId: string): unknown;
	createPublishedProduct(
		tenantId: string,
		input: {
			catalogProductId: string;
			slug: string;
			name: string;
			description?: string;
			brand?: string;
			sku: string;
			price: { amount: number; currency: string };
			availability?: string;
			categoryIds?: string[];
			tagIds?: string[];
		},
	): { id: string };
}

export interface SeedServices {
	platform: PlatformAdminService;
	companies: MultiCompanyService;
	catalog: ManageProducts;
	inventory: CatalogInventoryService;
	crm: CustomerCrmService;
	hrm: HrmPayrollService;
	pos: PosSalesService;
	checkout: PosCheckoutService;
	omnichannel: OmnichannelService;
	reporting: ReportingAlertsService;
	bi: BiBudgetingService;
	/** Rich-seed services; sections are skipped when a service is absent. */
	accounting?: AccountingService;
	finance?: FinanceReceivablesService;
	purchasing?: PurchasingService;
	marketing?: MarketingAutomationService;
	b2b?: B2bSalesService;
	social?: SocialLiveCommerceService;
	advancedWarehouse?: AdvancedWarehouseService;
	seo?: SeedSeoPort;
	/** Nest application context, for extended-module seeding. */
	app?: { get: <T>(token: new (...args: never[]) => T) => T };
}

interface SeedProduct {
	id: string;
	name: string;
	brandId?: string;
	categoryId?: string;
	condition?: string;
	attributes?: Record<string, unknown>;
	warrantyMonths?: number;
	variants: {
		sku: string;
		storage?: string;
		color?: string;
		price: number;
		originalPrice?: number;
	}[];
}

export interface SeedData {
	company: {
		group: { legalName: string; taxCode?: string };
		companies: {
			id: string;
			name: string;
			parentId?: string | null;
		}[];
	};
	products: SeedProduct[];
	inventory: {
		warehouses: { id: string; name: string }[];
		balances: { sku: string; warehouseId: string; onHand: number }[];
	};
	customers: {
		id: string;
		fullName: string;
		phone?: string;
		email?: string;
		isStudent?: boolean;
	}[];
	employees: {
		departments: { id: string; name: string }[];
		positions: { id: string; title: string; departmentId?: string }[];
		employees: {
			employeeCode: string;
			fullName: string;
			positionId?: string;
			departmentId?: string;
			startDate?: string;
		}[];
	};
	orders: {
		id: string;
		channel: string;
		customerId?: string;
		storeId?: string;
		externalOrderId?: string;
		payment: { method: string };
		items: { sku: string; qty: number; unitPrice: number }[];
	}[];
}

export interface SeedSummary {
	orgId: string;
	orgSlug: string;
	created: Record<string, number>;
	skipped: Record<string, number>;
	/** Rich-seed profile actually run (absent = legacy dataset only). */
	profile?: SeedProfileName;
	/** Anchor date (epoch ms, UTC midnight) business dates derive from. */
	anchorMs?: number;
	runtimeMs?: number;
	/** Counts by entity state, e.g. ordersByStatus, inventoryByState. */
	countsByState?: Record<string, Record<string, number>>;
	/** Formula aggregates computed from the generated orders. */
	aggregates?: SeedAggregates;
	/** Result returned by the extended-modules hook, when it ran. */
	extended?: unknown;
	/** True when try-mode (auto-seed) found another seed running. */
	lockSkipped?: boolean;
}

export interface SeedDemoOptions {
	orgSlug?: string;
	orgName?: string;
	ownerEmail?: string;
	/** Seed into this existing tenant instead of provisioning mer-demo. */
	orgId?: string;
	/**
	 * Run the deterministic rich seed on top of the legacy dataset.
	 * Absent = legacy only (keeps unit-test fixtures small).
	 */
	profile?: SeedProfileName;
	/** Anchor for deterministic business dates; defaults to run date. */
	anchorMs?: number;
	/** Called periodically during rich seeding so main() can flush. */
	onCheckpoint?: () => Promise<void>;
	/**
	 * Progress sink, one `[seed] …` line per phase boundary (and every
	 * 250 rich orders). Defaults to console.log; pass `false` to silence
	 * (tests) or a function to capture/redirect.
	 */
	log?: ((line: string) => void) | false;
	/**
	 * Postgres handle for the per-org advisory seed lock. Manual
	 * seed waits ("wait", default); auto-seed passes "try" and
	 * skips quietly when a seed is already running. Absent only in
	 * in-memory test harnesses.
	 */
	lockDatabase?: SeedLockDatabase;
	lockMode?: SeedLockMode;
}

const SEED_ACTOR = "mer-demo-seeder";
export const SEED_REQUEST_KEY = "mer-demo-seed-v1";

/** Stable name-based UUID for the demo org (same scheme as first-run bootstrap). */
export function deterministicSeedOrgId(slug: string): string {
	const hash = createHash("sha256")
		.update(`mer:demo-seed:${slug}`)
		.digest("hex");
	const variant = ((parseInt(hash.charAt(16), 16) & 0x3) | 0x8).toString(16);
	return [
		hash.slice(0, 8),
		hash.slice(8, 12),
		`5${hash.slice(13, 16)}`,
		`${variant}${hash.slice(17, 20)}`,
		hash.slice(20, 32),
	].join("-");
}

/**
 * Would PosCheckoutService accept this payload as a replay of the
 * existing order carrying the same clientOrderId? Mirrors the
 * checkout dedupe comparison (basket, unit prices, warehouse,
 * customer) with one deliberate omission: shiftId. The seed shift
 * is recreated whenever the previous one was closed, and a shift
 * change alone must not turn a seed re-run into an
 * IDEMPOTENCY_CONFLICT — replaying with the existing order's own
 * shiftId returns it as duplicated before any shift validation.
 *
 * A genuine payload mismatch happens when the org was seeded with
 * a different profile (small vs large generate different baskets
 * for the same seed-rich-* key) or the key was taken by a real
 * order. The seed then skips that order untouched instead of
 * failing the whole run or rewriting someone else's order.
 */
function seedPosOrderMatchesPayload(
	existing: NonNullable<
		ReturnType<PosSalesService["findOrderByClientOrderId"]>
	>,
	payload: {
		warehouseId: string;
		customerId?: string;
		lines: { sku: string; quantity: number; unitPrice: number }[];
	},
): boolean {
	if (payload.warehouseId !== existing.warehouseId) return false;
	if (
		payload.customerId !== undefined &&
		payload.customerId !== existing.customerId
	) {
		return false;
	}
	const aggregate = (lines: { sku: string; quantity: number }[]) => {
		const map = new Map<string, number>();
		for (const line of lines) {
			map.set(line.sku, (map.get(line.sku) ?? 0) + line.quantity);
		}
		return map;
	};
	const wanted = aggregate(payload.lines);
	const stored = aggregate(existing.lines);
	if (wanted.size !== stored.size) return false;
	for (const [sku, quantity] of wanted) {
		if (stored.get(sku) !== quantity) return false;
	}
	// Same price rule as checkout: combo lines store the catalog
	// price, so a sent price only mismatches when it differs from
	// every stored non-combo line for that SKU.
	return !payload.lines.some(
		(line) =>
			!existing.lines.some(
				(entry) =>
					entry.sku === line.sku &&
					(entry.unitPrice === line.unitPrice ||
						entry.comboComponents !== undefined),
			),
	);
}

/** Phase progress logger: `[seed] phase …` start/done + elapsed. */
interface SeedLogger {
	start(phase: string, detail?: string): void;
	done(phase: string, detail?: string): void;
	progress(phase: string, done: number, total: number): void;
	line(message: string): void;
}

function makeSeedLogger(options: SeedDemoOptions): SeedLogger {
	const sink =
		options.log === false
			? undefined
			: (options.log ?? ((line: string) => console.log(line)));
	const runStartedAt = Date.now();
	const phaseStartedAt = new Map<string, number>();
	const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
	const emit = (message: string) => sink?.(`[seed] ${message}`);
	return {
		start(phase, detail) {
			phaseStartedAt.set(phase, Date.now());
			emit(`${phase}: start${detail ? ` (${detail})` : ""}`);
		},
		done(phase, detail) {
			const started = phaseStartedAt.get(phase) ?? runStartedAt;
			emit(
				`${phase}: done${detail ? ` (${detail})` : ""} in ${secs(Date.now() - started)} (total ${secs(Date.now() - runStartedAt)})`,
			);
		},
		progress(phase, done, total) {
			emit(
				`${phase}: ${done}/${total} orders (total ${secs(Date.now() - runStartedAt)})`,
			);
		},
		line(message) {
			emit(`${message} (total ${secs(Date.now() - runStartedAt)})`);
		},
	};
}

/**
 * Existing catalog identity (product/variant SKU + every barcode in
 * the tenant), fetched with bounded concurrency instead of one
 * sequential listVariants round-trip per product. The seed checks
 * all three natural keys before inserting: SKU (skip), slug (the
 * catalog suffixes a derived slug), and barcode (a generated code
 * already carried by an older record is swapped for a stable
 * alternate below instead of dying on the DB unique index).
 */
interface CatalogIdentity {
	variantSkusByProductId: Map<string, Set<string>>;
	variantSkus: Set<string>;
	barcodes: Set<string>;
}

async function prefetchCatalogIdentity(
	services: SeedServices,
	orgId: string,
	products: { id: string; barcode?: string }[],
): Promise<CatalogIdentity> {
	const variantSkusByProductId = new Map<string, Set<string>>();
	const variantSkus = new Set<string>();
	const barcodes = new Set<string>();
	for (const product of products) {
		if (product.barcode) barcodes.add(product.barcode);
	}
	const CONCURRENCY = 16;
	for (let i = 0; i < products.length; i += CONCURRENCY) {
		const batch = products.slice(i, i + CONCURRENCY);
		const results = await Promise.all(
			batch.map(async (product) => ({
				productId: product.id,
				variants: await services.catalog.listVariants(orgId, product.id),
			})),
		);
		for (const result of results) {
			const skus = new Set<string>();
			for (const variant of result.variants) {
				skus.add(variant.sku);
				variantSkus.add(variant.sku);
				if (variant.barcode) barcodes.add(variant.barcode);
			}
			variantSkusByProductId.set(result.productId, skus);
		}
	}
	return { variantSkusByProductId, variantSkus, barcodes };
}

/**
 * Stable alternate EAN-13 for a seed SKU whose generated barcode is
 * already taken in this tenant (older seed generation, partial run,
 * real merchant data). Hash-derived, so the same SKU always probes
 * the same candidate sequence; the first free code is reserved in
 * `taken` so later seed rows in this run cannot reuse it.
 */
function seedAlternateBarcode(sku: string, taken: Set<string>): string {
	const hash = createHash("sha256").update(`mer:seed-barcode:${sku}`).digest("hex");
	const base = parseInt(hash.slice(0, 8), 16) % 900_000_000;
	for (let offset = 0; ; offset += 1) {
		const body = `893${String((base + offset) % 1_000_000_000).padStart(9, "0")}`;
		let sum = 0;
		for (let i = 0; i < 12; i += 1) {
			sum += Number(body[i]) * (i % 2 === 0 ? 1 : 3);
		}
		const candidate = `${body}${(10 - (sum % 10)) % 10}`;
		if (!taken.has(candidate)) {
			taken.add(candidate);
			return candidate;
		}
	}
}

/** Generated barcode when free, stable alternate when already taken. */
function seedBarcode(sku: string, generated: string, taken: Set<string>): string {
	if (!taken.has(generated)) {
		taken.add(generated);
		return generated;
	}
	return seedAlternateBarcode(sku, taken);
}

/**
 * SKU race guard: the advisory lock serialises seed-vs-seed, but a
 * non-seed writer (real merchant, admin import) can still create a
 * seed SKU between the existence check and the insert. That must
 * read as "already present", never abort the whole seed on the
 * tenant SKU unique index.
 */
function isSkuTakenError(error: unknown): boolean {
	const candidate = error as { code?: unknown; message?: unknown };
	if (
		candidate.code === "PRODUCT_SKU_TAKEN" ||
		candidate.code === "VARIANT_SKU_TAKEN"
	) {
		return true;
	}
	const message =
		typeof candidate.message === "string" ? candidate.message : "";
	return (
		message.includes("catalog_products_tenant_id_sku_key") ||
		message.includes("catalog_product_variants_tenant_id_sku_key") ||
		/duplicate key.*sku/i.test(message)
	);
}

type SeedProductInput = Parameters<ManageProducts["create"]>[1];
type SeedVariantInput = Parameters<ManageProducts["createVariant"]>[2];

/** Create, or adopt the record a concurrent writer just created. */
async function createSeedProduct(
	services: SeedServices,
	orgId: string,
	input: SeedProductInput & { sku: string },
): Promise<{ id: string; barcode?: string; adopted: boolean }> {
	try {
		const created = await services.catalog.create(orgId, input);
		return { id: created.id, barcode: created.barcode, adopted: false };
	} catch (error) {
		if (!isSkuTakenError(error)) throw error;
		for (let page = 1; ; page += 1) {
			const result = await services.catalog.list(
				orgId,
				{},
				{ page, pageSize: 200 },
			);
			const existing = result.items.find(
				(product) => product.sku === input.sku,
			);
			if (existing) {
				return {
					id: existing.id,
					barcode: existing.barcode,
					adopted: true,
				};
			}
			if (page >= result.totalPages || result.items.length === 0) break;
		}
		throw error;
	}
}

/** Create variant; null when a concurrent writer took the SKU. */
async function createSeedVariant(
	services: SeedServices,
	orgId: string,
	productId: string,
	input: SeedVariantInput,
): Promise<{ sku: string; barcode?: string } | null> {
	try {
		return await services.catalog.createVariant(orgId, productId, input);
	} catch (error) {
		if (!isSkuTakenError(error)) throw error;
		return null;
	}
}

function tally(
	summary: SeedSummary,
	bucket: "created" | "skipped",
	key: string,
): void {
	summary[bucket][key] = (summary[bucket][key] ?? 0) + 1;
}

/**
 * Run a seeded stock-issuing order, topping up seed stock on demand.
 *
 * Re-running the seed against an org that already holds data (an
 * earlier partial run, a smaller profile, real sales) can leave a
 * seeded order missing while its opening stock was already consumed
 * by other orders — checkout then dies with INSUFFICIENT_STOCK and
 * the whole seed aborts (observed on production 2026-12-11:
 * IPHONE17PROMAX-256G-BAC available 0). The order services dedupe
 * first, so this only fires for an order that genuinely does not
 * exist yet: receive exactly the deficit as a seed top-up movement
 * and retry. Bounded so a genuinely broken dataset still fails.
 */
async function withSeedStockTopUp<T>(
	services: SeedServices,
	summary: SeedSummary,
	orgId: string,
	warehouseId: string,
	referenceKey: string,
	run: () => Promise<T> | T,
): Promise<T> {
	for (let attempt = 0; ; attempt += 1) {
		try {
			return await run();
		} catch (error) {
			const candidate = error as {
				code?: unknown;
				details?: {
				sku?: unknown;
				available?: unknown;
				channelAvailable?: unknown;
				requested?: unknown;
				warehouseId?: unknown;
			};
			};
			const sku = candidate.details?.sku;
			const available =
				candidate.details?.available ?? candidate.details?.channelAvailable;
			const requested = candidate.details?.requested;
			if (
				(candidate.code !== "INSUFFICIENT_STOCK" &&
					candidate.code !== "INSUFFICIENT_CHANNEL_STOCK") ||
				typeof sku !== "string" ||
				typeof available !== "number" ||
				typeof requested !== "number" ||
				requested <= available ||
				attempt >= 20
			) {
				throw error;
			}
			services.inventory.receiveStock(orgId, {
				warehouseId:
					typeof candidate.details?.warehouseId === "string"
						? candidate.details.warehouseId
						: warehouseId,
				sku,
				quantity: requested - available,
				referenceType: "seed-stock-topup",
				referenceId: `seed:topup:${referenceKey}:${sku}:${attempt}`,
				reason: "MER demo seed stock top-up for seeded order",
				actorId: SEED_ACTOR,
			});
			tally(summary, "created", "stockTopUps");
		}
	}
}

/**
 * Public entry: serialise concurrent seeds of the same org across
 * processes (API auto-seed vs manual seed-demo) with a Postgres
 * advisory lock keyed by the target org id — deterministic for the
 * demo slug, so both sides lock the same key before provisioning.
 * Try-mode (auto-seed) returns lockSkipped instead of erroring.
 */
export async function seedDemoData(
	services: SeedServices,
	data: SeedData,
	options: SeedDemoOptions = {},
): Promise<SeedSummary> {
	const orgKey =
		options.orgId?.trim().toLowerCase() ??
		deterministicSeedOrgId(options.orgSlug ?? "mer-demo");
	const outcome = await withSeedLock(
		options.lockDatabase,
		orgKey,
		options.lockMode ?? "wait",
		() => seedDemoDataLocked(services, data, options),
	);
	if (!outcome.skipped) return outcome.result;
	return {
		orgId: orgKey,
		orgSlug: options.orgSlug ?? "mer-demo",
		created: {},
		skipped: { seedLock: 1 },
		lockSkipped: true,
		runtimeMs: 0,
	};
}

async function seedDemoDataLocked(
	services: SeedServices,
	data: SeedData,
	options: SeedDemoOptions = {},
): Promise<SeedSummary> {
	const startedAt = Date.now();
	const summary: SeedSummary = {
		orgId: "",
		orgSlug: options.orgSlug ?? "mer-demo",
		created: {},
		skipped: {},
	};

	// ── Target org ────────────────────────────────────────────────────
	// MER_SEED_ORG_ID: the admin signs in to the bootstrap org
	// (NEXT_PUBLIC_MER_ORG_ID), so demo data must land THERE to be
	// visible; provisioning a separate mer-demo org leaves the
	// dashboard empty. The tenant must already exist.
	if (options.orgId) {
		const tenant = services.platform.getTenant(
			{
				actorId: SEED_ACTOR,
				permissions: [PLATFORM_PERMISSIONS.tenantsRead],
			},
			options.orgId.trim().toLowerCase(),
		);
		summary.orgId = tenant.id;
		summary.orgSlug = tenant.slug;
		tally(summary, "skipped", "org");
		const result = await seedIntoOrg(services, data, summary, tenant.id, options);
		result.runtimeMs = Date.now() - startedAt;
		return result;
	}
	const orgSlug = summary.orgSlug;
	const provisioned = services.platform.provisionTenant(
		{
			actorId: SEED_ACTOR,
			permissions: [
				PLATFORM_PERMISSIONS.tenantsManage,
				PLATFORM_PERMISSIONS.tenantsRead,
			],
		},
		{
			name: options.orgName ?? data.company.group.legalName,
			slug: orgSlug,
			tenantId: deterministicSeedOrgId(orgSlug),
			ownerEmail: options.ownerEmail ?? "demo-owner@mercms.shop",
			ownerName: "MER Demo Owner",
			packageTier: "enterprise",
			requestKey: SEED_REQUEST_KEY,
		},
	);
	// Generated initial credentials are deliberately dropped: never
	// printed, never stored. The demo org is for data, not sign-in.
	const orgId = provisioned.tenant.id;
	summary.orgId = orgId;
	tally(summary, provisioned.replayed ? "skipped" : "created", "org");
	const result = await seedIntoOrg(services, data, summary, orgId, options);
	result.runtimeMs = Date.now() - startedAt;
	return result;
}

async function seedIntoOrg(
	services: SeedServices,
	data: SeedData,
	summary: SeedSummary,
	orgId: string,
	options: SeedDemoOptions = {},
): Promise<SeedSummary> {
	const log = makeSeedLogger(options);
	log.line(
		`seed start org=${orgId}${options.profile ? ` profile=${options.profile}` : " (legacy only)"}`,
	);

	// CATALOG-FIX-2012: taxonomy foundation first, so seeded demo
	// products land in the real category tree/brand registry the
	// demo admin browses (idempotent; no fake owner goods).
	const catalogBootstrap = services.catalog.ensureCatalogBootstrap(orgId);
	log.line(
		`catalog taxonomy bootstrap: ${catalogBootstrap.created} created, ${catalogBootstrap.existing} existing`,
	);

	// ── Companies (multi-company) ─────────────────────────────────────
	log.start("legacy companies", `${data.company.companies.length} companies`);
	const existingCompanies = new Map(
		services.companies
			.listCompanies(orgId, {}, { page: 1, pageSize: 200 })
			.items.map((company) => [company.code, company]),
	);
	const companyIdBySeedId = new Map<string, string>();
	for (const seedCompany of data.company.companies) {
		const code = seedCompany.id.toUpperCase();
		const existing = existingCompanies.get(code);
		if (existing) {
			companyIdBySeedId.set(seedCompany.id, existing.id);
			tally(summary, "skipped", "companies");
			continue;
		}
		const created = services.companies.registerCompany(orgId, {
			code,
			name: seedCompany.name,
			taxCode: data.company.group.taxCode,
			parentCompanyId: seedCompany.parentId
				? companyIdBySeedId.get(seedCompany.parentId)
				: undefined,
		});
		companyIdBySeedId.set(seedCompany.id, created.id);
		tally(summary, "created", "companies");
	}

	log.done("legacy companies");

	// ── Catalog products + variants (Postgres catalog tables) ────────
	log.start("legacy catalog", `${data.products.length} products`);
	const existingProducts = new Map<string, string>(); // sku -> product id
	const existingProductRecords: { id: string; barcode?: string }[] = [];
	for (let page = 1; ; page += 1) {
		const result = await services.catalog.list(
			orgId,
			{},
			{ page, pageSize: 200 },
		);
		for (const product of result.items) {
			existingProducts.set(product.sku, product.id);
			existingProductRecords.push(product);
		}
		if (page >= result.totalPages || result.items.length === 0) break;
	}
	const legacyIdentity = await prefetchCatalogIdentity(
		services,
		orgId,
		existingProductRecords,
	);
	for (const seedProduct of data.products) {
		const productSku = seedProduct.id.toUpperCase();
		let productId = existingProducts.get(productSku);
		if (!productId) {
			const attributeValues: Record<string, string> = {};
			for (const [key, value] of Object.entries(
				seedProduct.attributes ?? {},
			)) {
				if (value !== null && value !== undefined) {
					attributeValues[key] = String(value);
				}
			}
			const created = await createSeedProduct(services, orgId, {
				sku: productSku,
				name: seedProduct.name,
				brandId: seedProduct.brandId,
				categoryId: seedProduct.categoryId,
				attributeValues,
				condition:
					seedProduct.condition === "used" ? "used" : "new",
				warrantyMonths: seedProduct.warrantyMonths,
			});
			productId = created.id;
			if (created.barcode) legacyIdentity.barcodes.add(created.barcode);
			tally(summary, created.adopted ? "skipped" : "created", "products");
		} else {
			tally(summary, "skipped", "products");
		}
		// Newly created products have no variants yet: no lookup needed.
		const existingVariantSkus =
			legacyIdentity.variantSkusByProductId.get(productId) ??
			new Set<string>();
		for (const variant of seedProduct.variants) {
			if (
				existingVariantSkus.has(variant.sku.toUpperCase()) ||
				legacyIdentity.variantSkus.has(variant.sku.toUpperCase())
			) {
				tally(summary, "skipped", "variants");
				continue;
			}
			const attributes: Record<string, string> = {};
			if (variant.storage) attributes.storage = variant.storage;
			if (variant.color) attributes.color = variant.color;
			const createdVariant = await createSeedVariant(
				services,
				orgId,
				productId,
				{
					sku: variant.sku,
					attributes,
					price: variant.price,
					compareAtPrice: variant.originalPrice,
				},
			);
			if (!createdVariant) {
				legacyIdentity.variantSkus.add(variant.sku.toUpperCase());
				tally(summary, "skipped", "variants");
				continue;
			}
			legacyIdentity.variantSkus.add(createdVariant.sku);
			if (createdVariant.barcode) {
				legacyIdentity.barcodes.add(createdVariant.barcode);
			}
			tally(summary, "created", "variants");
		}
	}

	log.done(
		"legacy catalog",
		`created=${summary.created.products ?? 0} products/${summary.created.variants ?? 0} variants`,
	);

	// ── Warehouses + opening balances (movement ledger) ──────────────
	log.start(
		"legacy inventory",
		`${data.inventory.warehouses.length} warehouses, ${data.inventory.balances.length} balances`,
	);
	const warehouseIdBySeedId = new Map<string, string>();
	const existingWarehouses = new Map(
		services.inventory
			.listWarehouses(orgId)
			.map((warehouse) => [warehouse.code, warehouse]),
	);
	for (const seedWarehouse of data.inventory.warehouses) {
		const code = seedWarehouse.id.toUpperCase();
		const existing = existingWarehouses.get(code);
		if (existing) {
			warehouseIdBySeedId.set(seedWarehouse.id, existing.id);
			tally(summary, "skipped", "warehouses");
			continue;
		}
		const created = services.inventory.createWarehouse(orgId, {
			code,
			name: seedWarehouse.name,
			actorId: SEED_ACTOR,
		});
		warehouseIdBySeedId.set(seedWarehouse.id, created.id);
		tally(summary, "created", "warehouses");
	}
	// Seed receipts are the idempotency markers (stable references in
	// the movement ledger): load them once instead of one filtered
	// listMovements scan per balance.
	const legacyMovementRefs = new Set<string>();
	for (const movement of paginateAll((page) =>
		services.inventory.listMovements(orgId, {}, { page, pageSize: 200 }),
	)) {
		if (movement.referenceId) legacyMovementRefs.add(movement.referenceId);
	}
	for (const balance of data.inventory.balances) {
		const warehouseId = warehouseIdBySeedId.get(balance.warehouseId);
		if (!warehouseId || balance.onHand <= 0) {
			tally(summary, "skipped", "balances");
			continue;
		}
		const referenceId = `seed:opening:${balance.warehouseId}:${balance.sku}`;
		if (legacyMovementRefs.has(referenceId)) {
			tally(summary, "skipped", "balances");
			continue;
		}
		services.inventory.receiveStock(orgId, {
			warehouseId,
			sku: balance.sku,
			quantity: balance.onHand,
			referenceType: "seed-opening-balance",
			referenceId,
			reason: "MER demo seed opening balance",
			actorId: SEED_ACTOR,
		});
		legacyMovementRefs.add(referenceId);
		tally(summary, "created", "balances");
	}

	log.done("legacy inventory");

	// ── CRM customers (deduped by phone in the service) ──────────────
	log.start("legacy customers", `${data.customers.length} customers`);
	const customerIdBySeedId = new Map<string, string>();
	for (const seedCustomer of data.customers) {
		const customer = services.crm.createCustomer(orgId, {
			type: "individual",
			name: seedCustomer.fullName,
			phone: seedCustomer.phone,
			email: seedCustomer.email,
			audience: seedCustomer.isStudent
				? { kind: "student", verified: false }
				: undefined,
		});
		customerIdBySeedId.set(seedCustomer.id, customer.id);
		tally(
			summary,
			customer.duplicated ? "skipped" : "created",
			"customers",
		);
	}

	log.done("legacy customers");

	// ── HRM departments / positions / employees ──────────────────────
	log.start("legacy hrm", `${data.employees.employees.length} employees`);
	const departmentIdBySeedId = new Map<string, string>();
	const existingDepartments = new Map(
		services.hrm
			.listDepartments(orgId)
			.map((department) => [department.code, department]),
	);
	for (const seedDepartment of data.employees.departments) {
		const code = seedDepartment.id.toUpperCase();
		const existing = existingDepartments.get(code);
		if (existing) {
			departmentIdBySeedId.set(seedDepartment.id, existing.id);
			tally(summary, "skipped", "departments");
			continue;
		}
		const created = services.hrm.createDepartment(orgId, {
			code,
			name: seedDepartment.name,
		});
		departmentIdBySeedId.set(seedDepartment.id, created.id);
		tally(summary, "created", "departments");
	}
	const positionIdBySeedId = new Map<string, string>();
	const existingPositions = new Map(
		services.hrm
			.listPositions(orgId)
			.map((position) => [position.code, position]),
	);
	for (const seedPosition of data.employees.positions) {
		const code = seedPosition.id.toUpperCase();
		const existing = existingPositions.get(code);
		if (existing) {
			positionIdBySeedId.set(seedPosition.id, existing.id);
			tally(summary, "skipped", "positions");
			continue;
		}
		const created = services.hrm.createPosition(orgId, {
			code,
			title: seedPosition.title,
			departmentId: seedPosition.departmentId
				? departmentIdBySeedId.get(seedPosition.departmentId)
				: undefined,
		});
		positionIdBySeedId.set(seedPosition.id, created.id);
		tally(summary, "created", "positions");
	}
	const existingEmployeeCodes = new Set(
		services.hrm
			.listEmployees(orgId, {}, { page: 1, pageSize: 200 })
			.items.map((employee) => employee.code),
	);
	for (const seedEmployee of data.employees.employees) {
		const code = seedEmployee.employeeCode.toUpperCase();
		if (existingEmployeeCodes.has(code)) {
			tally(summary, "skipped", "employees");
			continue;
		}
		services.hrm.createEmployee(orgId, {
			code,
			fullName: seedEmployee.fullName,
			departmentId: seedEmployee.departmentId
				? departmentIdBySeedId.get(seedEmployee.departmentId)
				: undefined,
			positionId: seedEmployee.positionId
				? positionIdBySeedId.get(seedEmployee.positionId)
				: undefined,
			hiredAt: seedEmployee.startDate
				? Date.parse(seedEmployee.startDate)
				: undefined,
		});
		tally(summary, "created", "employees");
	}

	log.done("legacy hrm");

	// ── Orders ────────────────────────────────────────────────────────
	log.start("legacy orders", `${data.orders.length} orders`);
	const firstWarehouseId = warehouseIdBySeedId.get(
		data.inventory.warehouses[0]?.id ?? "",
	);
	// POS orders go through the real checkout orchestration.
	let seedShiftId: string | undefined;
	const ensureLegacyShift = (): string => {
		if (!seedShiftId) {
			const open = services.pos.listShifts(
				orgId,
				{ cashierId: SEED_ACTOR, status: "open" },
				{ page: 1, pageSize: 1 },
			);
			seedShiftId =
				open.items[0]?.id ??
				services.pos.openShift(orgId, {
					cashierId: SEED_ACTOR,
					openingCash: 0,
				}).id;
		}
		return seedShiftId;
	};
	for (const order of data.orders.filter((o) => o.channel === "pos")) {
		const warehouseId =
			(order.storeId
				? warehouseIdBySeedId.get(order.storeId)
				: undefined) ?? firstWarehouseId;
		if (!warehouseId) {
			tally(summary, "skipped", "posOrders");
			continue;
		}
		// Re-run reconcile: an existing order under this seed key
		// with a different payload (other profile generation, real
		// order) is left untouched instead of failing checkout with
		// IDEMPOTENCY_CONFLICT; a matching one replays on its own
		// shift even if that shift has since closed.
		const existingPosOrder = services.pos.findOrderByClientOrderId(
			orgId,
			`seed:${order.id}`,
		);
		if (
			existingPosOrder &&
			!seedPosOrderMatchesPayload(existingPosOrder, {
				warehouseId,
				customerId: order.customerId
					? customerIdBySeedId.get(order.customerId)
					: undefined,
				lines: order.items.map((item) => ({
					sku: item.sku,
					quantity: item.qty,
					unitPrice: item.unitPrice,
				})),
			})
		) {
			tally(summary, "skipped", "posOrders");
			continue;
		}
		const result = await withSeedStockTopUp(
			services,
			summary,
			orgId,
			warehouseId,
			`seed:${order.id}`,
			() =>
				services.checkout.checkout(orgId, {
					shiftId: existingPosOrder?.shiftId ?? ensureLegacyShift(),
					warehouseId,
					customerId: order.customerId
						? customerIdBySeedId.get(order.customerId)
						: undefined,
					lines: order.items.map((item) => ({
						sku: item.sku,
						quantity: item.qty,
						unitPrice: item.unitPrice,
					})),
					paymentMethod:
						order.payment.method === "cash"
							? "cash"
							: order.payment.method === "card"
								? "card"
								: "bank-transfer",
					// Seed prices are VAT-inclusive shelf prices.
					vatRate: 0,
					clientOrderId: `seed:${order.id}`,
					actorId: SEED_ACTOR,
				}),
		);
		tally(
			summary,
			result.duplicated ? "skipped" : "created",
			"posOrders",
		);
	}
	// Web/marketplace orders are imported through omnichannel.
	const channelIdByType = new Map<string, string>();
	for (const order of data.orders.filter((o) => o.channel !== "pos")) {
		const channelType =
			order.channel === "marketplace" ? "marketplace" : "web-storefront";
		// Display name uses a human label, never the raw channel-type enum.
		const channelName =
			channelType === "marketplace"
				? "MER Demo — Sàn thương mại điện tử"
				: "MER Demo — Website bán hàng";
		let channelId = channelIdByType.get(channelType);
		if (!channelId) {
			const existing = services.omnichannel
				.listChannels(orgId, { type: channelType }, { page: 1, pageSize: 50 })
				.items.find((channel) => channel.name === channelName);
			channelId =
				existing?.id ??
				services.omnichannel.createChannel(orgId, {
					type: channelType,
					name: channelName,
					warehouseId: firstWarehouseId ?? "",
				}).id;
			channelIdByType.set(channelType, channelId as string);
			tally(summary, existing ? "skipped" : "created", "channels");
		}
		const importLegacyOrder = () =>
			services.omnichannel.importOrder(orgId, {
				channelId,
				externalOrderId: order.externalOrderId ?? `seed:${order.id}`,
				customerId: order.customerId
					? customerIdBySeedId.get(order.customerId)
					: undefined,
				lines: order.items.map((item) => ({
					sku: item.sku,
					quantity: item.qty,
					unitPrice: item.unitPrice,
					vatRate: 0,
				})),
			});
		const result = firstWarehouseId
			? await withSeedStockTopUp(
					services,
					summary,
					orgId,
					firstWarehouseId,
					order.externalOrderId ?? `seed:${order.id}`,
					importLegacyOrder,
				)
			: importLegacyOrder();
		tally(
			summary,
			result.duplicated ? "skipped" : "created",
			"omnichannelOrders",
		);
	}

	log.done("legacy orders");

	// ── Rich generated dataset (taxonomy + transactions + finance) ──
	if (options.profile) {
		await seedRichDataset(services, summary, orgId, options, log);
	}

	log.start("reporting definitions");

	// ── Reporting + BI definitions (dashboard real-data feed) ────────
	// Metric/KPI VALUES are computed live from the POS, inventory and
	// accounting data seeded above; only the definitions need seeding
	// so reporting/metrics, reporting/alerts and bi/kpis return rows.
	const existingReports = new Set(
		services.reporting
			.listDefinitions(orgId, {}, { page: 1, pageSize: 200 })
			.items.map((definition) => definition.code),
	);
	for (const definition of [
		{ code: "SALES-TOTAL", name: "Doanh thu bán hàng", nameKey: "mer.system.seeded.salesRevenueReport", category: "sales", metric: "sales.total" as const },
		{ code: "SALES-ORDERS", name: "Số đơn bán hàng", nameKey: "mer.system.seeded.salesOrdersReport", category: "sales", metric: "sales.orders" as const },
		{ code: "INV-AVAILABLE", name: "Tồn kho khả dụng", nameKey: "mer.system.seeded.availableInventoryReport", category: "inventory", metric: "inventory.availableUnits" as const },
		{ code: "INV-LOW-STOCK", name: "Mặt hàng sắp hết", nameKey: "mer.system.seeded.lowStockReport", category: "inventory", metric: "inventory.lowStockCount" as const },
	]) {
		if (existingReports.has(definition.code)) {
			tally(summary, "skipped", "reportDefinitions");
			continue;
		}
		services.reporting.createDefinition(
			orgId,
			{ ...definition, windowDays: 30, dashboard: true },
			{ actorId: SEED_ACTOR },
		);
		tally(summary, "created", "reportDefinitions");
	}
	const existingKpis = new Set(
		services.bi.listKpis(orgId).map((kpi) => kpi.key),
	);
	for (const kpi of [
		{ key: "doanh-thu", name: "Doanh thu", nameKey: "mer.system.seeded.revenueKpi", kind: "sales.total" as const },
		{ key: "so-don-hang", name: "Số đơn hàng", nameKey: "mer.system.seeded.orderCountKpi", kind: "sales.orders" as const },
		{ key: "mat-hang-sap-het", name: "Mặt hàng sắp hết", nameKey: "mer.system.seeded.lowStockKpi", kind: "inventory.lowStockCount" as const },
		{ key: "doanh-thu-511", name: "Doanh thu TK 511", nameKey: "mer.system.seeded.revenueAccount511Kpi", kind: "ledger.balance" as const, accountCode: "511" },
	]) {
		if (existingKpis.has(kpi.key)) {
			tally(summary, "skipped", "kpiDefinitions");
			continue;
		}
		services.bi.createKpi(orgId, kpi, { actorId: SEED_ACTOR });
		tally(summary, "created", "kpiDefinitions");
	}
	const lowStockRuleName = "Cảnh báo sắp hết hàng";
	if (
		services.reporting
			.listRules(orgId)
			.some((rule) => rule.name === lowStockRuleName)
	) {
		tally(summary, "skipped", "alertRules");
	} else {
		services.reporting.createRule(
			orgId,
			{
				name: lowStockRuleName,
				nameKey: "mer.system.seeded.lowStockAlertRule",
				metric: "inventory.lowStockCount",
				windowDays: 30,
				operator: "gte",
				threshold: 1,
				severity: "warning",
				channel: "in-app",
			},
			{ actorId: SEED_ACTOR },
		);
		tally(summary, "created", "alertRules");
	}
	// Evaluate once so open alert instances reflect seeded stock.
	services.reporting.evaluateAlerts(orgId, { actorId: SEED_ACTOR });
	log.done("reporting definitions");
	log.line("seed done");

	return summary;
}

// ── Rich generated seed ───────────────────────────────────────────────
//
// Seeds the deterministic dataset from ./generator.ts through the real
// domain services. Every entity is existence-checked by natural key
// (company/warehouse/zone/bin code, category/tag slug, product/variant
// SKU, customer phone, supplier code, PO note key, campaign name,
// voucher code, POS clientOrderId, omnichannel externalOrderId, B2B
// clientOrderId, social sourceMessageId, finance source, journal
// reference, stock-movement reference), so re-running the same profile
// creates nothing twice. Pre-orders have no natural key in the service,
// so they are matched as a multiset on their business tuple.

export interface SeedExtendedContext {
	orgId: string;
	profile: SeedProfileName;
	anchorMs: number;
	dataset: GeneratedDataset;
	summary: SeedSummary;
	customerIdByKey: Map<string, string>;
	warehouseIdByCode: Map<string, string>;
	companyIdByCode: Map<string, string>;
}

/**
 * Hook for workstream 2 (extended modules): if
 * apps/api/src/seed/seed-extended.ts exists and exports
 * `seedExtendedModules(services, context)`, it is invoked after the
 * core rich seed. The file is intentionally NOT created here; the
 * coordinator wires it during integration.
 */
export async function seedExtendedModulesIfAvailable(
	services: SeedServices,
	context: SeedExtendedContext,
): Promise<unknown> {
	const specifier = "./seed-extended";
	let mod: Record<string, unknown>;
	try {
		mod = (await import(specifier)) as Record<string, unknown>;
	} catch (error) {
		const code = (error as { code?: string })?.code;
		if (
			code === "ERR_MODULE_NOT_FOUND" ||
			code === "MODULE_NOT_FOUND" ||
			(error instanceof Error && error.message.includes("seed-extended"))
		) {
			return { skipped: true, reason: "seed-extended.ts not present" };
		}
		throw error;
	}
	const fn = mod.seedExtendedModules;
	if (typeof fn !== "function") {
		return { skipped: true, reason: "seedExtendedModules not exported" };
	}
	if (!services.app) {
		return { skipped: true, reason: "Nest app context not provided" };
	}
	const rng = new SeededRandom("mer-rich-seed-v1:extended");
	const modules: Record<string, Record<string, number>> = {};
	await (
		fn as (
			app: NonNullable<SeedServices["app"]>,
			c: {
				orgId: string;
				profile: SeedProfileName;
				rng: () => number;
				report: (module: string, counts: Record<string, number>) => void;
			},
		) => Promise<void>
	)(services.app, {
		orgId: context.orgId,
		profile: context.profile,
		rng: () => rng.next(),
		report: (module, counts) => {
			modules[module] = counts;
		},
	});
	return { modules };
}

function tallyState(
	summary: SeedSummary,
	group: string,
	key: string,
	by = 1,
): void {
	summary.countsByState ??= {};
	const bucket = (summary.countsByState[group] ??= {});
	bucket[key] = (bucket[key] ?? 0) + by;
}

function paginateAll<T>(
	fetchPage: (page: number) => { items: T[]; totalPages: number },
): T[] {
	const out: T[] = [];
	for (let page = 1; ; page += 1) {
		const result = fetchPage(page);
		out.push(...result.items);
		if (page >= result.totalPages || result.items.length === 0) break;
	}
	return out;
}

async function seedRichDataset(
	services: SeedServices,
	summary: SeedSummary,
	orgId: string,
	options: SeedDemoOptions,
	log: SeedLogger,
): Promise<void> {
	const profile = options.profile ?? "small";
	const anchorMs = options.anchorMs ?? Date.now();
	log.start("rich generate", `profile=${profile}`);
	const dataset = generateSeedDataset(profile, anchorMs);
	log.done(
		"rich generate",
		`${dataset.industries.length} industries, ${dataset.categories.length} categories, ${dataset.products.length} products, ${dataset.customers.length} customers, ${dataset.orders.length} orders, ${dataset.stockPlan.length} stock entries`,
	);
	summary.profile = profile;
	summary.anchorMs = dataset.anchorMs;
	summary.aggregates = computeSeedAggregates(dataset.orders);
	for (const order of dataset.orders) {
		tallyState(summary, "ordersByChannel", order.channel);
		tallyState(summary, "ordersByStatus", order.status);
		tallyState(summary, "ordersByPaymentState", order.paymentState);
	}
	// Industry demo pack counts for the seed report (per-industry
	// categories/products/orders so operators can verify coverage).
	for (const category of dataset.categories) {
		tallyState(summary, "categoriesByIndustry", category.industryKey);
	}
	for (const product of dataset.products) {
		tallyState(summary, "productsByIndustry", product.industryKey);
		if (product.isIndustryDemo) {
			tallyState(summary, "demoProductsByIndustry", product.industryKey);
		}
	}
	for (const order of dataset.orders) {
		if (order.key.startsWith("seed-demo-")) {
			tallyState(summary, "demoOrdersByChannel", order.channel);
			tallyState(summary, "demoOrdersByStatus", order.status);
		}
			if (order.key.startsWith("seed-real-")) {
			tallyState(summary, "realOrdersByChannel", order.channel);
			tallyState(summary, "realOrdersByStatus", order.status);
		}
	}
	for (const product of dataset.products) {
		if (product.sku.startsWith("MER-REAL-")) {
			tallyState(summary, "realProductsByFamily", product.family);
		}
	}
	for (const product of dataset.products) {
		for (const variant of product.variants) {
			tallyState(summary, "variantsByStockState", variant.stockState);
			if (variant.costPrice === null) {
				tallyState(summary, "variantsMissingCost", product.family);
			}
		}
	}
	const anchor = dataset.anchorMs;
	const variantBySku = new Map(
		dataset.products.flatMap((product) =>
			product.variants.map((variant) => [variant.sku, { product, variant }] as const),
		),
	);

	// ── Companies & warehouses ────────────────────────────────────────
	log.start(
		"rich companies/warehouses",
		`${dataset.companies.length} companies, ${dataset.warehouses.length} warehouses`,
	);
	const companyIdByCode = new Map<string, string>();
	const existingCompanies = new Map(
		paginateAll((page) =>
			services.companies.listCompanies(orgId, {}, { page, pageSize: 200 }),
		).map((company) => [company.code, company]),
	);
	for (const company of dataset.companies) {
		const existing = existingCompanies.get(company.code);
		if (existing) {
			companyIdByCode.set(company.code, existing.id);
			tally(summary, "skipped", "richCompanies");
			continue;
		}
		const created = services.companies.registerCompany(orgId, {
			code: company.code,
			name: company.name,
			parentCompanyId: company.parentCode
				? companyIdByCode.get(company.parentCode)
				: undefined,
		});
		companyIdByCode.set(company.code, created.id);
		tally(summary, "created", "richCompanies");
	}
	const warehouseIdByCode = new Map<string, string>();
	const existingWarehouses = new Map(
		services.inventory
			.listWarehouses(orgId)
			.map((warehouse) => [warehouse.code, warehouse]),
	);
	for (const warehouse of dataset.warehouses) {
		const existing = existingWarehouses.get(warehouse.code);
		if (existing) {
			warehouseIdByCode.set(warehouse.code, existing.id);
			tally(summary, "skipped", "richWarehouses");
			continue;
		}
		const created = services.inventory.createWarehouse(orgId, {
			code: warehouse.code,
			name: warehouse.name,
			actorId: SEED_ACTOR,
		});
		warehouseIdByCode.set(warehouse.code, created.id);
		tally(summary, "created", "richWarehouses");
	}
	const centralWarehouse = dataset.warehouses[0];
	if (!centralWarehouse) throw new Error("rich seed: no warehouses generated");
	const centralWarehouseId = warehouseIdByCode.get(centralWarehouse.code);
	if (!centralWarehouseId) throw new Error("rich seed: central warehouse missing");

	log.done("rich companies/warehouses");

	// ── Zones & bins (advanced warehouse) ─────────────────────────────
	log.start("rich zones/bins", `${dataset.zones.length} zones`);
	const binIdByKey = new Map<string, string>(); // warehouseCode|zone|binCode
	if (services.advancedWarehouse) {
		const aw = services.advancedWarehouse;
		const existingZones = new Map(
			aw.listZones(orgId).map((zone) => [`${zone.warehouseId}|${zone.code}`, zone]),
		);
		const zoneIdByKey = new Map<string, string>();
		for (const zone of dataset.zones) {
			const warehouseId = warehouseIdByCode.get(zone.warehouseCode);
			if (!warehouseId) continue;
			const key = `${warehouseId}|${zone.code}`;
			const existing = existingZones.get(key);
			if (existing) {
				zoneIdByKey.set(`${zone.warehouseCode}|${zone.code}`, existing.id);
				tally(summary, "skipped", "richZones");
				continue;
			}
			const created = aw.createZone(orgId, {
				warehouseId,
				code: zone.code,
				name: zone.name,
			});
			zoneIdByKey.set(`${zone.warehouseCode}|${zone.code}`, created.id);
			tally(summary, "created", "richZones");
		}
		const existingBins = new Map(
			aw.listBins(orgId).map((bin) => [`${bin.zoneId}|${bin.code}`, bin]),
		);
		for (const zone of dataset.zones) {
			const zoneId = zoneIdByKey.get(`${zone.warehouseCode}|${zone.code}`);
			if (!zoneId) continue;
			for (let i = 1; i <= 6; i += 1) {
				const binCode = `${zone.code}${String(i).padStart(2, "0")}`;
				const existing = existingBins.get(`${zoneId}|${binCode}`);
				if (existing) {
					binIdByKey.set(`${zone.warehouseCode}|${zone.code}|${binCode}`, existing.id);
					tally(summary, "skipped", "richBins");
					continue;
				}
				const created = aw.createBin(orgId, { zoneId, code: binCode });
				binIdByKey.set(`${zone.warehouseCode}|${zone.code}|${binCode}`, created.id);
				tally(summary, "created", "richBins");
			}
		}
	} else {
		tallyState(summary, "unavailableServices", "advancedWarehouse");
	}

	log.done("rich zones/bins");

	// ── Category tree & tags (product-seo) ────────────────────────────
	log.start(
		"rich taxonomy",
		`${dataset.categories.length} categories, ${dataset.tags.length} tags`,
	);
	const seoCategoryIdBySlug = new Map<string, string>();
	const seoTagIdBySlug = new Map<string, string>();
	if (services.seo) {
		const flatten = (
			nodes: { category: { id: string; slug: string }; children: unknown[] }[],
		): void => {
			for (const node of nodes) {
				seoCategoryIdBySlug.set(node.category.slug, node.category.id);
				flatten(
					node.children as {
						category: { id: string; slug: string };
						children: unknown[];
					}[],
				);
			}
		};
		flatten(services.seo.listCategoryTree(orgId));
		for (const category of dataset.categories) {
			if (seoCategoryIdBySlug.has(category.slug)) {
				tally(summary, "skipped", "richCategories");
				continue;
			}
			const created = services.seo.createCategory(orgId, {
				slug: category.slug,
				name: category.name,
				parentId: category.parentSlug
					? seoCategoryIdBySlug.get(category.parentSlug)
					: undefined,
				description: category.description,
			});
			seoCategoryIdBySlug.set(category.slug, created.id);
			tally(summary, "created", "richCategories");
		}
		for (const overview of services.seo.listTagsOverview(orgId)) {
			seoTagIdBySlug.set(overview.tag.slug, overview.tag.id);
		}
		for (const tag of dataset.tags) {
			if (seoTagIdBySlug.has(tag.slug)) {
				tally(summary, "skipped", "richTags");
				continue;
			}
			const created = services.seo.createTag(orgId, {
				slug: tag.slug,
				name: tag.name,
			});
			seoTagIdBySlug.set(tag.slug, created.id);
			tally(summary, "created", "richTags");
		}
	} else {
		tallyState(summary, "unavailableServices", "seo");
	}

	log.done("rich taxonomy");

	// ── Catalog products & variants ───────────────────────────────────
	log.start(
		"rich catalog",
		`${dataset.products.length} products, ${dataset.products.reduce((sum, product) => sum + product.variants.length, 0)} variants`,
	);
	const existingProductIdBySku = new Map<string, string>();
	const existingRichProductRecords: { id: string; barcode?: string }[] = [];
	for (let page = 1; ; page += 1) {
		const result = await services.catalog.list(
			orgId,
			{},
			{ page, pageSize: 200 },
		);
		for (const product of result.items) {
			existingProductIdBySku.set(product.sku, product.id);
			existingRichProductRecords.push(product);
		}
		if (page >= result.totalPages || result.items.length === 0) break;
	}
	const richIdentity = await prefetchCatalogIdentity(
		services,
		orgId,
		existingRichProductRecords,
	);
	const productIdBySku = new Map<string, string>();
	for (const product of dataset.products) {
		let productId = existingProductIdBySku.get(product.sku);
		if (!productId) {
			const created = await createSeedProduct(services, orgId, {
				sku: product.sku,
				name: product.name,
				brandId: product.brandId,
				brandName: product.brandName,
				categoryId: product.categorySlug,
				attributeValues: product.attributeValues,
				condition: product.condition,
				grading: product.variants[0]?.grading,
				warrantyMonths: product.warrantyMonths,
				baseUnit: product.baseUnit,
				unitConversions: product.unitConversions,
			});
			productId = created.id;
			if (created.barcode) richIdentity.barcodes.add(created.barcode);
			tally(summary, created.adopted ? "skipped" : "created", "richProducts");
		} else {
			tally(summary, "skipped", "richProducts");
		}
		productIdBySku.set(product.sku, productId);
		// Newly created products have no variants yet: no lookup needed.
		const existingVariantSkus =
			richIdentity.variantSkusByProductId.get(productId) ??
			new Set<string>();
		for (const variant of product.variants) {
			if (
				existingVariantSkus.has(variant.sku) ||
				richIdentity.variantSkus.has(variant.sku)
			) {
				tally(summary, "skipped", "richVariants");
				continue;
			}
			const createdVariant = await createSeedVariant(
				services,
				orgId,
				productId,
				{
					sku: variant.sku,
					attributes: {
					...variant.attributes,
					// Cost lives on the variant attributes + PO unitCost;
					// missing-cost variants deliberately omit it.
					...(variant.costPrice !== null
						? { costPrice: String(variant.costPrice) }
						: {}),
					stockState: variant.stockState,
					unit: product.baseUnit,
				},
					price: variant.price,
					compareAtPrice: variant.compareAtPrice,
					barcode: seedBarcode(
						variant.sku,
						variant.barcode,
						richIdentity.barcodes,
					),
					condition: variant.condition,
					grading: variant.grading,
					warrantyMonths: variant.warrantyMonths,
				},
			);
			if (!createdVariant) {
				richIdentity.variantSkus.add(variant.sku);
				tally(summary, "skipped", "richVariants");
				continue;
			}
			richIdentity.variantSkus.add(createdVariant.sku);
			tally(summary, "created", "richVariants");
		}
	}
	log.done(
		"rich catalog",
		`created=${summary.created.richProducts ?? 0} products/${summary.created.richVariants ?? 0} variants, skipped=${summary.skipped.richProducts ?? 0}/${summary.skipped.richVariants ?? 0}`,
	);
	log.start("rich published/bin assignments");
	// Storefront SEO projection for every rich product — created as a
	// DRAFT (immediately unpublished): seed/demo rows must never be
	// public listings (2026-12-21 leak). The admin still sees the
	// projection rows; only an explicit catalog publish may go live.
	if (services.seo) {
		const existingByCatalogId = new Map(
			paginateAll((page) =>
				services.seo!.listPublishedProducts(orgId, {}, { page, pageSize: 200 }),
			).map((product) => [product.catalogProductId, product]),
		);
		for (const product of dataset.products) {
			const productId = productIdBySku.get(product.sku);
			if (!productId) continue;
			const existing = existingByCatalogId.get(productId);
			if (existing) {
				if (existing.status === "published") {
					services.seo.unpublishProduct(orgId, existing.id);
				}
				tally(summary, "skipped", "richPublishedProducts");
				continue;
			}
			const createdProjection = services.seo.createPublishedProduct(orgId, {
				catalogProductId: productId,
				slug: product.sku.toLowerCase(),
				name: product.name,
				description: product.description,
				brand: product.brandName,
				sku: product.sku,
				price: {
					amount: Math.min(...product.variants.map((v) => v.price)),
					currency: "VND",
				},
				availability: product.variants.some((v) => v.stockState === "out")
					? "out_of_stock"
					: "in_stock",
				categoryIds: seoCategoryIdBySlug.has(product.categorySlug)
					? [seoCategoryIdBySlug.get(product.categorySlug) as string]
					: [],
				tagIds: product.tags
					.map((tag) => seoTagIdBySlug.get(tag))
					.filter((id): id is string => id !== undefined),
			});
			services.seo.unpublishProduct(orgId, createdProjection.id);
			tally(summary, "created", "richPublishedProducts");
		}
	}
	// Bin assignment per variant (primary stocking warehouse).
	if (services.advancedWarehouse) {
		const aw = services.advancedWarehouse;
		const assigned = new Set(
			paginateAll((page) =>
				aw.listAssignments(orgId, {}, { page, pageSize: 200 }),
			).map((assignment) => `${assignment.binId}|${assignment.sku}`),
		);
		const firstWarehouseBySku = new Map<string, string>();
		for (const entry of dataset.stockPlan) {
			if (!firstWarehouseBySku.has(entry.sku)) {
				firstWarehouseBySku.set(entry.sku, entry.warehouseCode);
			}
		}
		for (const product of dataset.products) {
			for (const variant of product.variants) {
				const warehouseCode = firstWarehouseBySku.get(variant.sku);
				if (!warehouseCode) continue;
				const binIndex =
					1 + (variant.sku.charCodeAt(variant.sku.length - 1) % 6);
				const binCode = `${product.zoneCode}${String(binIndex).padStart(2, "0")}`;
				const binId = binIdByKey.get(
					`${warehouseCode}|${product.zoneCode}|${binCode}`,
				);
				if (!binId) continue;
				if (assigned.has(`${binId}|${variant.sku}`)) {
					tally(summary, "skipped", "richBinAssignments");
					continue;
				}
				aw.assignBin(orgId, { binId, sku: variant.sku });
				tally(summary, "created", "richBinAssignments");
			}
		}
	}

	log.done("rich published/bin assignments");

	// ── Segments & customers ──────────────────────────────────────────
	log.start("rich customers", `${dataset.customers.length} customers`);
	const segmentIdByName = new Map(
		services.crm.listSegments(orgId).map((segment) => [segment.name, segment.id]),
	);
	for (const segment of dataset.segments) {
		if (segmentIdByName.has(segment.name)) {
			tally(summary, "skipped", "richSegments");
			continue;
		}
		const created = services.crm.createSegment(orgId, segment);
		segmentIdByName.set(segment.name, created.id);
		tally(summary, "created", "richSegments");
	}
	// Preload existing customers by phone (the service dedupes on
	// normalised phone): re-runs then skip createCustomer entirely
	// instead of paying its full-list scan per customer.
	const existingCustomerByPhone = new Map<
		string,
		{ id: string; segmentIds: string[] }
	>();
	for (const existing of paginateAll((page) =>
		services.crm.listCustomers(orgId, {}, { page, pageSize: 200 }),
	)) {
		if (existing.phone && existing.status === "active" && !existing.isWalkIn) {
			existingCustomerByPhone.set(existing.phone, existing);
		}
	}
	const customerIdByKey = new Map<string, string>();
	for (const customer of dataset.customers) {
		const preloaded = existingCustomerByPhone.get(customer.phone);
		if (preloaded) {
			customerIdByKey.set(customer.key, preloaded.id);
			tally(summary, "skipped", "richCustomers");
			const segmentId = segmentIdByName.get(customer.segment);
			if (segmentId && !preloaded.segmentIds.includes(segmentId)) {
				services.crm.assignSegment(orgId, preloaded.id, segmentId);
				preloaded.segmentIds.push(segmentId);
			}
			continue;
		}
		const created = services.crm.createCustomer(orgId, {
			type: customer.type,
			name: customer.name,
			phone: customer.phone,
			email: customer.email,
			taxCode: customer.taxCode,
			address: customer.address,
			audience: customer.isStudent
				? { kind: "student", verified: false }
				: undefined,
		});
		customerIdByKey.set(customer.key, created.id);
		existingCustomerByPhone.set(customer.phone, created);
		tally(
			summary,
			created.duplicated ? "skipped" : "created",
			"richCustomers",
		);
		const segmentId = segmentIdByName.get(customer.segment);
		if (segmentId && !created.segmentIds.includes(segmentId)) {
			services.crm.assignSegment(orgId, created.id, segmentId);
		}
	}

	log.done(
		"rich customers",
		`created=${summary.created.richCustomers ?? 0}, skipped=${summary.skipped.richCustomers ?? 0}`,
	);

	// ── Finance helpers (documents, payments, journals) ───────────────
	log.start("rich finance preload");
	const financeDocBySource = new Map<string, { id: string; paidAmount: number; total: number; status: string; counterpartyId: string }>();
	if (services.finance) {
		for (const doc of paginateAll((page) =>
			services.finance!.listDocuments(orgId, {}, { page, pageSize: 200 }),
		)) {
			financeDocBySource.set(`${doc.sourceType}|${doc.sourceId}`, doc);
		}
	}
	const payFinanceDoc = (
		doc: { id: string; paidAmount: number; total: number; counterpartyId: string },
		direction: "in" | "out",
		targetFraction: number,
		reference: string,
	): void => {
		if (!services.finance || targetFraction <= 0) return;
		const target = Math.floor(doc.total * targetFraction);
		const amount = target - doc.paidAmount;
		if (amount <= 0) {
			tally(summary, "skipped", "richFinancePayments");
			return;
		}
		services.finance.recordPayment(
			orgId,
			{
				direction,
				counterpartyId: doc.counterpartyId,
				method: "bank-transfer",
				amount,
				allocations: [{ documentId: doc.id, amount }],
				reference,
			},
			{ actorId: SEED_ACTOR },
		);
		doc.paidAmount += amount;
		tally(summary, "created", "richFinancePayments");
	};
	const journalRefs = new Set<string>();
	if (services.accounting) {
		for (const entry of paginateAll((page) =>
			services.accounting!.listEntries(orgId, {}, { page, pageSize: 200 }),
		)) {
			if (entry.referenceType && entry.referenceId) {
				journalRefs.add(`${entry.referenceType}|${entry.referenceId}`);
			}
		}
	}
	const postJournal = (input: {
		date: number;
		memo: string;
		lines: { accountCode: string; debit: number; credit: number }[];
		referenceType: string;
		referenceId: string;
	}): void => {
		if (!services.accounting) return;
		const key = `${input.referenceType}|${input.referenceId}`;
		if (journalRefs.has(key)) {
			tally(summary, "skipped", "richJournals");
			return;
		}
		const lines = input.lines.filter(
			(line) => line.debit > 0 || line.credit > 0,
		);
		if (lines.length < 2) return;
		services.accounting.postEntry(
			orgId,
			{ ...input, lines },
			{ actorId: SEED_ACTOR, emitSideEffects: false },
		);
		journalRefs.add(key);
		tally(summary, "created", "richJournals");
	};

	log.done("rich finance preload");

	// ── Suppliers & purchase orders ───────────────────────────────────
	log.start(
		"rich purchasing",
		`${dataset.suppliers.length} suppliers, ${dataset.purchaseOrders.length} purchase orders`,
	);
	const supplierByCode = new Map(
		dataset.suppliers.map((supplier) => [supplier.code, supplier]),
	);
	const supplierIdByCode = new Map<string, string>();
	const poSourcedStockKeys = new Set<string>();
	if (services.purchasing) {
		const purchasing = services.purchasing;
		const existingSuppliers = new Map(
			paginateAll((page) =>
				purchasing.listSuppliers(orgId, {}, { page, pageSize: 200 }),
			).map((supplier) => [supplier.code, supplier]),
		);
		for (const supplier of dataset.suppliers) {
			const existing = existingSuppliers.get(supplier.code);
			if (existing) {
				supplierIdByCode.set(supplier.code, existing.id);
				tally(summary, "skipped", "richSuppliers");
				continue;
			}
			const created = purchasing.createSupplier(
				orgId,
				{
					code: supplier.code,
					name: supplier.name,
					taxCode: supplier.taxCode,
					email: supplier.email,
					phone: supplier.phone,
					address: supplier.address,
					paymentTermDays: supplier.paymentTermDays,
					leadTimeDays: supplier.leadTimeDays,
				},
				{ actorId: SEED_ACTOR },
			);
			supplierIdByCode.set(supplier.code, created.id);
			tally(summary, "created", "richSuppliers");
		}
		const existingPos = new Map(
			paginateAll((page) =>
				purchasing.listPurchaseOrders(orgId, {}, { page, pageSize: 200 }),
			)
				.filter(
					(po) =>
						po.note?.startsWith("seed-rich-po-") ||
						po.note?.startsWith("seed-demo-po-") ||
						po.note?.startsWith("seed-real-po-"),
				)
				.map((po) => [po.note as string, po]),
		);
		// All receipts grouped once, instead of one filtered
		// listReceipts scan per purchase order; receipts created
		// below are appended to the same map.
		const receiptsByPoId = new Map<string, { id: string; subtotal: number; vatAmount: number; total: number }[]>();
		for (const receipt of paginateAll((page) =>
			purchasing.listReceipts(orgId, {}, { page, pageSize: 200 }),
		)) {
			const group = receiptsByPoId.get(receipt.purchaseOrderId) ?? [];
			group.push(receipt);
			receiptsByPoId.set(receipt.purchaseOrderId, group);
		}
		for (const po of dataset.purchaseOrders) {
			const supplierId = supplierIdByCode.get(po.supplierCode);
			const warehouseId = warehouseIdByCode.get(po.warehouseCode);
			if (!supplierId || !warehouseId) continue;
			let record = existingPos.get(po.key);
			if (!record) {
				record = purchasing.createPurchaseOrder(
					orgId,
					{
						supplierId,
						warehouseId,
						lines: po.lines,
						expectedDate: anchor + 7 * DAY_MS,
						note: po.key,
					},
					{ actorId: SEED_ACTOR },
				);
				tally(summary, "created", "richPurchaseOrders");
			} else {
				tally(summary, "skipped", "richPurchaseOrders");
			}
			// Advance to the target lifecycle state (idempotent by status).
			if (po.status === "cancelled" && record.status !== "cancelled") {
				if (record.status === "draft" || record.status === "approved") {
					record = purchasing.cancelPurchaseOrder(orgId, record.id, {
						actorId: SEED_ACTOR,
					});
				}
			} else if (po.status !== "draft" && po.status !== "cancelled") {
				if (record.status === "draft") {
					record = purchasing.approvePurchaseOrder(orgId, record.id, {
						actorId: SEED_ACTOR,
					});
				}
				const wantsReceive =
					po.status === "received" || po.status === "partially-received";
				if (
					wantsReceive &&
					record.status !== "received" &&
					!(po.status === "partially-received" && record.status === "partially-received")
				) {
					const receiveBySku = new Map<string, number>();
					for (const line of record.lines) {
						const remaining = line.quantity - line.receivedQuantity;
						const quantity =
							po.status === "received"
								? remaining
								: Math.max(
										0,
										Math.floor(line.quantity * po.receiveFraction) -
											line.receivedQuantity,
									);
						if (quantity > 0) {
							receiveBySku.set(
								line.sku,
								(receiveBySku.get(line.sku) ?? 0) + quantity,
							);
						}
					}
					const receiveLines = [...receiveBySku.entries()].map(
						([sku, quantity]) => ({ sku, quantity }),
					);
					if (receiveLines.length > 0) {
						const received = purchasing.receiveGoods(
							orgId,
							record.id,
							{ lines: receiveLines },
							{ actorId: SEED_ACTOR },
						);
						record = received.order;
						const group = receiptsByPoId.get(record.id) ?? [];
						group.push(received.receipt);
						receiptsByPoId.set(record.id, group);
						tally(summary, "created", "richGoodsReceipts");
					}
				}
			}
			tallyState(summary, "purchaseOrdersByStatus", record.status);
			if (po.sourcesOpeningStock) {
				for (const line of po.lines) {
					poSourcedStockKeys.add(`${po.warehouseCode}|${line.sku}`);
				}
			}
			// Payable + purchase journal per receipt (finance handlers are
			// not registered by the composition root, so seed explicitly
			// through the finance service; both are source-idempotent).
			if (services.finance) {
				const supplier = supplierByCode.get(po.supplierCode);
				const receipts = receiptsByPoId.get(record.id) ?? [];
				for (const receipt of receipts) {
					const issueDate =
						anchor - Math.max(po.dayOffset, po.paymentState === "overdue" ? 75 : 0) * DAY_MS;
					const dueDate =
						issueDate +
						(po.paymentState === "overdue"
							? 15
							: (supplier?.paymentTermDays ?? 30)) *
							DAY_MS;
					const sourceKey = `goods-receipt|${receipt.id}`;
					let doc = financeDocBySource.get(sourceKey);
					if (!doc) {
						doc = services.finance.createPayable(
							orgId,
							{
								sourceType: "goods-receipt",
								sourceId: receipt.id,
								counterpartyId: supplierId,
								issueDate,
								dueDate,
								subtotal: receipt.subtotal,
								vatAmount: receipt.vatAmount,
							},
							{ actorId: SEED_ACTOR },
						);
						financeDocBySource.set(sourceKey, doc);
						tally(summary, "created", "richPayables");
					} else {
						tally(summary, "skipped", "richPayables");
					}
					services.finance.postGoodsReceiptJournal(
						orgId,
						{
							receiptId: receipt.id,
							subtotal: receipt.subtotal,
							vatAmount: receipt.vatAmount,
							total: receipt.total,
						},
						{ actorId: SEED_ACTOR },
					);
					payFinanceDoc(
						doc,
						"out",
						po.paymentState === "paid"
							? 1
							: po.paymentState === "partial"
								? 0.4
								: 0,
						po.key,
					);
					tallyState(summary, "payablesByPaymentState", po.paymentState);
				}
			}
		}
	} else {
		tallyState(summary, "unavailableServices", "purchasing");
	}

	log.done("rich purchasing");

	// ── Opening stock, lots, thresholds ───────────────────────────────
	log.start("rich inventory", `${dataset.stockPlan.length} stock entries`);
	const movementRefs = new Set<string>();
	for (const movement of paginateAll((page) =>
		services.inventory.listMovements(orgId, {}, { page, pageSize: 200 }),
	)) {
		if (movement.referenceId) movementRefs.add(movement.referenceId);
	}
	const existingLots = new Set(
		services.inventory
			.listLots(orgId)
			.map((lot) => `${lot.warehouseId}|${lot.sku}|${lot.lotCode}`),
	);
	// Thresholds first, while the movement ledger is still small:
	// setLowStockThreshold returns getBalance(), which folds the whole
	// ledger, so setting them after 2.8k opening receipts (large)
	// makes every call scan those receipts too. Same final state.
	for (const entry of dataset.stockPlan) {
		if (entry.finalOnHand > 0 || entry.state === "low" || entry.state === "out") {
			const warehouseId = warehouseIdByCode.get(entry.warehouseCode);
			if (!warehouseId) continue;
			services.inventory.setLowStockThreshold(orgId, {
				warehouseId,
				sku: entry.sku,
				threshold: entry.lowStockThreshold,
			});
		}
	}
	let openingInventoryValue = 0;
	for (const entry of dataset.stockPlan) {
		const warehouseId = warehouseIdByCode.get(entry.warehouseCode);
		if (!warehouseId) continue;
		tallyState(summary, "stockPlanByState", entry.state);
		const poSourced =
			services.purchasing !== undefined &&
			poSourcedStockKeys.has(`${entry.warehouseCode}|${entry.sku}`);
		if (entry.openingQty > 0) {
			const lotQty = entry.expiredLotQty + entry.nearExpiryLotQty;
			const plainQty = entry.openingQty - lotQty;
			const openingRef = `seed-rich-opening:${entry.warehouseCode}:${entry.sku}`;
			// Opening POs source only the plain portion. Dated-lot stock
			// is always received directly so expiry remains attached.
			if (!poSourced && plainQty > 0) {
				if (movementRefs.has(openingRef)) {
					tally(summary, "skipped", "richOpeningBalances");
				} else {
					services.inventory.receiveStock(orgId, {
						warehouseId,
						sku: entry.sku,
						quantity: plainQty,
						referenceType: "seed-opening-balance",
						referenceId: openingRef,
						reason: "MER rich seed opening balance",
						actorId: SEED_ACTOR,
					});
					movementRefs.add(openingRef);
					tally(summary, "created", "richOpeningBalances");
				}
			}
			if (lotQty > 0) {
				const lotCode = `LOT-${entry.sku}`;
				const lotRef = `seed-rich-lot:${entry.warehouseCode}:${entry.sku}`;
				if (
					movementRefs.has(lotRef) ||
					existingLots.has(`${warehouseId}|${entry.sku}|${lotCode}`)
				) {
					tally(summary, "skipped", "richStockLots");
				} else {
					services.inventory.receiveLotStock(orgId, {
						warehouseId,
						sku: entry.sku,
						quantity: lotQty,
						lotCode,
						expiryDate:
							anchor + (entry.lotExpiryOffsetDays ?? 30) * DAY_MS,
						referenceType: "seed-opening-lot",
						referenceId: lotRef,
						reason: "MER rich seed dated lot",
						actorId: SEED_ACTOR,
					});
					movementRefs.add(lotRef);
					tally(summary, "created", "richStockLots");
				}
			}
			const cost = variantBySku.get(entry.sku)?.variant.costPrice;
			if (cost !== null && cost !== undefined) {
				openingInventoryValue += (poSourced ? lotQty : entry.openingQty) * cost;
			}
		}
	}
	// Opening inventory + capital journals (direct-receipt portion only;
	// PO-sourced stock is journaled by the goods-receipt journal).
	postJournal({
		date: anchor - dataset.config.historyDays * DAY_MS,
		memo: "[Seed] Tồn kho đầu kỳ",
		lines: [
			{ accountCode: "156", debit: openingInventoryValue, credit: 0 },
			{ accountCode: "411", debit: 0, credit: openingInventoryValue },
		],
		referenceType: "seed-opening",
		referenceId: `inventory-${profile}`,
	});
	const openingCapital = profile === "large" ? 20_000_000_000 : 5_000_000_000;
	postJournal({
		date: anchor - dataset.config.historyDays * DAY_MS,
		memo: "[Seed] Vốn điều lệ ban đầu",
		lines: [
			{ accountCode: "112", debit: openingCapital, credit: 0 },
			{ accountCode: "411", debit: 0, credit: openingCapital },
		],
		referenceType: "seed-opening",
		referenceId: `capital-${profile}`,
	});

	log.done(
		"rich inventory",
		`created=${summary.created.richOpeningBalances ?? 0} opening balances/${summary.created.richStockLots ?? 0} lots, skipped=${summary.skipped.richOpeningBalances ?? 0}/${summary.skipped.richStockLots ?? 0}`,
	);

	// ── Promotions, vouchers, flash sales ─────────────────────────────
	log.start("rich promotions/channels/b2b setup");
	const campaignIdByKey = new Map<string, string>();
	if (services.marketing) {
		const marketing = services.marketing;
		const existingCampaigns = new Map(
			paginateAll((page) =>
				marketing.listCampaigns(orgId, {}, { page, pageSize: 200 }),
			).map((campaign) => [campaign.name, campaign]),
		);
		for (const campaign of dataset.campaigns) {
			let record = existingCampaigns.get(campaign.name);
			if (!record) {
				record = marketing.createCampaign(
					orgId,
					{
						name: campaign.name,
						type: campaign.type,
						channels: campaign.channels,
						startsAt: anchor + campaign.startOffsetDays * DAY_MS,
						endsAt: anchor + campaign.endOffsetDays * DAY_MS,
						priority: campaign.priority,
						budgetCap: campaign.budgetCap,
						rules: campaign.rules,
					},
					{ actorId: SEED_ACTOR },
				);
				tally(summary, "created", "richCampaigns");
			} else {
				tally(summary, "skipped", "richCampaigns");
			}
			if (record.status !== campaign.status) {
				if (campaign.status === "active" && record.status !== "ended") {
					record = marketing.activateCampaign(orgId, record.id, {
						actorId: SEED_ACTOR,
					});
				} else if (campaign.status === "paused") {
					if (record.status === "draft") {
						marketing.activateCampaign(orgId, record.id, {
							actorId: SEED_ACTOR,
						});
					}
					record = marketing.pauseCampaign(orgId, record.id, {
						actorId: SEED_ACTOR,
					});
				} else if (campaign.status === "ended") {
					record = marketing.endCampaign(orgId, record.id, {
						actorId: SEED_ACTOR,
					});
				}
			}
			campaignIdByKey.set(campaign.key, record.id);
			tallyState(summary, "campaignsByStatus", record.status);
		}
		const existingVouchers = new Map(
			paginateAll((page) =>
				marketing.listVouchers(orgId, {}, { page, pageSize: 200 }),
			).map((voucher) => [voucher.code, voucher]),
		);
		for (const voucher of dataset.vouchers) {
			if (existingVouchers.has(voucher.code)) {
				tally(summary, "skipped", "richVouchers");
				continue;
			}
			marketing.createVoucher(
				orgId,
				{
					code: voucher.code,
					campaignId: voucher.campaignKey
						? campaignIdByKey.get(voucher.campaignKey)
						: undefined,
					discountKind: voucher.discountKind,
					percentOff: voucher.percentOff,
					fixedOff: voucher.fixedOff,
					maxDiscount: voucher.maxDiscount,
					minSubtotal: voucher.minSubtotal,
					maxUses: voucher.maxUses,
					perCustomerLimit: 1_000,
					startsAt: anchor + voucher.startOffsetDays * DAY_MS,
					endsAt: anchor + voucher.endOffsetDays * DAY_MS,
				},
				{ actorId: SEED_ACTOR },
			);
			tally(summary, "created", "richVouchers");
		}
		const existingFlash = new Set(
			paginateAll((page) =>
				marketing.listFlashSaleItems(orgId, {}, { page, pageSize: 200 }),
			).map((item) => `${item.campaignId}|${item.sku}`),
		);
		for (const item of dataset.flashItems) {
			const campaignId = campaignIdByKey.get(item.campaignKey);
			if (!campaignId) continue;
			if (existingFlash.has(`${campaignId}|${item.sku}`)) {
				tally(summary, "skipped", "richFlashItems");
				continue;
			}
			marketing.createFlashSaleItem(
				orgId,
				{
					campaignId,
					sku: item.sku,
					campaignPrice: item.campaignPrice,
					quota: item.quota,
				},
				{ actorId: SEED_ACTOR },
			);
			tally(summary, "created", "richFlashItems");
		}
	} else {
		tallyState(summary, "unavailableServices", "marketing");
	}

	// ── Sales channels (omnichannel + social) ─────────────────────────
	const channelIdByKey = new Map<string, string>();
	const ensureOmniChannel = (
		key: string,
		type: "web-storefront" | "marketplace" | "social",
		name: string,
	): string => {
		const cached = channelIdByKey.get(key);
		if (cached) return cached;
		const existing = services.omnichannel
			.listChannels(orgId, { type }, { page: 1, pageSize: 200 })
			.items.find((channel) => channel.name === name);
		const channel =
			existing ??
			services.omnichannel.createChannel(orgId, {
				type,
				name,
				warehouseId: centralWarehouseId,
			});
		tally(summary, existing ? "skipped" : "created", "richChannels");
		channelIdByKey.set(key, channel.id);
		return channel.id;
	};
	const webChannelId = ensureOmniChannel("web", "web-storefront", "MER Web Store");
	const marketplaceChannelId = ensureOmniChannel(
		"marketplace",
		"marketplace",
		"MER Marketplace",
	);
	const socialOmniChannelId = ensureOmniChannel(
		"social",
		"social",
		"MER Social Shop",
	);
	// Channel price lists (marketplace drift vs master price).
	{
		const existingPrices = new Map(
			paginateAll((page) =>
				services.omnichannel.listChannelPrices(
					orgId,
					{ channelId: marketplaceChannelId },
					{ page, pageSize: 200 },
				),
			).map((price) => [price.sku, price.price]),
		);
		let priced = 0;
		for (const product of dataset.products) {
			if (priced >= 120) break;
			const variant = product.variants[0];
			if (!variant) continue;
			const price = Math.round(variant.price * 0.97 / 1000) * 1000;
			if (existingPrices.get(variant.sku) === price) {
				tally(summary, "skipped", "richChannelPrices");
			} else {
				services.omnichannel.setChannelPrice(orgId, marketplaceChannelId, {
					sku: variant.sku,
					price,
				});
				tally(summary, "created", "richChannelPrices");
			}
			priced += 1;
		}
	}
	const socialChannelIdByType = new Map<string, string>();
	if (services.social) {
		const existing = new Map(
			services.social
				.listChannels(orgId)
				.map((channel) => [`${channel.channelType}|${channel.externalId}`, channel]),
		);
		for (const [type, name] of [
			["facebook", "MER Facebook Page"],
			["zalo", "MER Zalo OA"],
			["tiktok", "MER TikTok Shop"],
		] as const) {
			const externalId = `seed-rich-${type}`;
			const found = existing.get(`${type}|${externalId}`);
			if (found) {
				socialChannelIdByType.set(type, found.id);
				tally(summary, "skipped", "richSocialChannels");
				continue;
			}
			const created = services.social.createChannel(orgId, {
				channelType: type,
				externalId,
				name,
			});
			socialChannelIdByType.set(type, created.id);
			tally(summary, "created", "richSocialChannels");
		}
	} else {
		tallyState(summary, "unavailableServices", "social");
	}

	// ── B2B price list & credit terms ─────────────────────────────────
	if (services.b2b) {
		const b2bSkus = new Set(
			dataset.orders
				.filter((order) => order.channel === "b2b")
				.flatMap((order) => order.lines.map((line) => line.sku)),
		);
		const existingPrices = new Map(
			paginateAll((page) =>
				services.b2b!.listPriceList(orgId, {}, { page, pageSize: 200 }),
			)
				.filter((entry) => !entry.customerId && !entry.segmentId)
				.map((entry) => [entry.sku, entry.unitPrice]),
		);
		for (const sku of b2bSkus) {
			const price = variantBySku.get(sku)?.variant.price;
			if (price === undefined) continue;
			if (existingPrices.get(sku) === price) {
				tally(summary, "skipped", "richB2bPriceList");
				continue;
			}
			services.b2b.setPriceListEntry(orgId, { sku, unitPrice: price });
			tally(summary, "created", "richB2bPriceList");
		}
		for (const customer of dataset.customers) {
			if (customer.type !== "business") continue;
			const customerId = customerIdByKey.get(customer.key);
			if (!customerId) continue;
			const creditSummary = services.b2b.getCreditSummary(orgId, customerId);
			if (creditSummary.terms && creditSummary.terms.creditLimit >= 5_000_000_000) {
				tally(summary, "skipped", "richB2bCreditTerms");
				continue;
			}
			services.b2b.setCreditTerms(orgId, customerId, {
				creditLimit: 5_000_000_000,
				paymentTermDays: 30,
				note: "Hạn mức seed MER",
			});
			tally(summary, "created", "richB2bCreditTerms");
		}
	} else {
		tallyState(summary, "unavailableServices", "b2b");
	}

	log.done("rich promotions/channels/b2b setup");

	// ── Orders ────────────────────────────────────────────────────────
	log.start("rich orders", `${dataset.orders.length} orders`);
	const customerByKey = new Map(
		dataset.customers.map((customer) => [customer.key, customer]),
	);
	// POS shift (one open seed shift; checkout dedupes by clientOrderId).
	let seedShiftId: string | undefined;
	const ensureShift = (): string => {
		if (seedShiftId) return seedShiftId;
		const open = services.pos.listShifts(
			orgId,
			{ cashierId: SEED_ACTOR, status: "open" },
			{ page: 1, pageSize: 1 },
		);
		seedShiftId =
			open.items[0]?.id ??
			services.pos.openShift(orgId, {
				cashierId: SEED_ACTOR,
				openingCash: 5_000_000,
			}).id;
		return seedShiftId;
	};
	// Existing pre-orders as a multiset on the business tuple.
	const preOrderQueues = new Map<string, { id: string; status: string; pickupCode: string }[]>();
	for (const preOrder of paginateAll((page) =>
		services.omnichannel.listPreOrders(orgId, {}, { page, pageSize: 200 }),
	)) {
		const key = `${preOrder.customerId}|${preOrder.warehouseId}|${preOrder.sku}|${preOrder.quantity}|${preOrder.unitPrice}|${preOrder.depositAmount}|${preOrder.fulfillment}`;
		const queue = preOrderQueues.get(key) ?? [];
		queue.push(preOrder);
		preOrderQueues.set(key, queue);
	}
	const marketplaceFeeRows: { externalOrderId: string; feeAmount: number; payoutAmount: number }[] = [];
	const redeemedOrderRefs = new Set<string>(
		services.marketing
			? paginateAll((page) =>
					services.marketing!.listRedemptions(orgId, {}, { page, pageSize: 200 }),
				).map((redemption) => redemption.orderReference)
			: [],
	);
	const existingPromotionUsageRefs = new Set<string>(
		services.marketing
			? [...campaignIdByKey.values()].flatMap((campaignId) =>
					services.marketing!.getCampaignBudgetLog(orgId, campaignId).usages.map(
						(usage) => usage.orderReference,
					),
				)
			: [],
	);
	// Existing POS orders by seed clientOrderId, preloaded once:
	// re-runs reconcile against them (see seedPosOrderMatchesPayload)
	// instead of dying on IDEMPOTENCY_CONFLICT when the org was
	// seeded with another profile or the seed shift was recreated.
	const existingPosOrderByClientId = new Map(
		paginateAll((page) =>
			services.pos.listOrders(orgId, {}, { page, pageSize: 200 }),
		)
			.filter((order) => order.clientOrderId !== undefined)
			.map((order) => [order.clientOrderId as string, order] as const),
	);
	const existingB2bClientOrderIds = new Set<string>(
		services.b2b
			? paginateAll((page) =>
					services.b2b!.listOrders(orgId, {}, { page, pageSize: 200 }),
				)
					.map((order) => order.clientOrderId)
					.filter((id): id is string => id !== undefined)
			: [],
	);
	// Pending/cancelled web/marketplace orders become pre-orders only
	// after stock-issuing orders and final reserve/damage adjustments.
	// This prevents preorder holds from blocking seeded issues or the
	// planned final reservation; tryReserve then holds whatever final
	// available stock remains, otherwise the preorder stays pending.
	const deferredPreOrders: {
		order: (typeof dataset.orders)[number];
		customerId: string;
		channelId: string;
	}[] = [];
	const processDeferredPreOrders = (): void => {
		for (const { order, customerId, channelId } of deferredPreOrders) {
			const firstLine = order.lines[0];
			if (!firstLine) continue;
			const depositAmount =
				order.status === "pending"
					? Math.min(
							Math.floor(order.total * 0.3),
							firstLine.quantity * firstLine.unitPrice,
						)
					: 0;
			const fulfillment = "delivery" as const;
			const key = `${customerId}|${centralWarehouseId}|${firstLine.sku}|${firstLine.quantity}|${firstLine.unitPrice}|${depositAmount}|${fulfillment}`;
			const queue = preOrderQueues.get(key) ?? [];
			let preOrder = queue.shift();
			if (!preOrder) {
				preOrder = services.omnichannel.createPreOrder(orgId, {
					customerId,
					channelId,
					sku: firstLine.sku,
					quantity: firstLine.quantity,
					unitPrice: firstLine.unitPrice,
					depositAmount,
					fulfillment,
					holdUntil: Math.max(anchor, Date.now()) + 5 * DAY_MS,
				});
				tally(summary, "created", "richPreOrders");
			} else {
				tally(summary, "skipped", "richPreOrders");
			}
			if (order.status === "cancelled" && preOrder.status !== "cancelled") {
				preOrder = services.omnichannel.cancelPreOrder(orgId, preOrder.id);
			}
			tallyState(summary, "preOrdersByStatus", preOrder.status);
		}
	};
	
/**
 * Stamp deterministic business date + fee/cost extension fields onto
 * a seeded order record (the CEO dashboard aggregate reads these
 * documented optional fields; order services stamp createdAt=now and
 * carry no fee/cost fields). Mutates the store record returned by the
 * domain service so snapshot flush persists it; idempotent because
 * values are deterministic per generated order.
 */
function stampSeedOrderEconomics(
	record: Record<string, unknown> | undefined,
	order: {
		businessDateMs: number;
		refundAmount: number;
		fees: { platform: number; affiliate: number; shipping: number; ads: number };
		lines: { sku: string; quantity: number; costPrice: number | null }[];
	},
): void {
	if (!record) return;
	record.createdAt = order.businessDateMs;
	record.platformFees = order.fees.platform;
	record.affiliateCommission = order.fees.affiliate;
	record.shippingCost = order.fees.shipping;
	record.adsCost = order.fees.ads;
	if (order.refundAmount > 0) record.refundAmount = order.refundAmount;
	const costBySku = new Map(
		order.lines.map((line) => [line.sku, line.costPrice]),
	);
	let cogs = 0;
	const lines = Array.isArray(record.lines) ? record.lines : [];
	for (const line of lines as Record<string, unknown>[]) {
		const cost = costBySku.get(String(line.sku));
		if (cost !== null && cost !== undefined) {
			line.unitCost = cost;
			cogs += cost * (typeof line.quantity === "number" ? line.quantity : 0);
		}
	}
	record.cogs = cogs;
}

let ordersSinceCheckpoint = 0;
	let ordersProcessed = 0;
	for (const order of dataset.orders) {
		ordersProcessed += 1;
		const customerId = customerIdByKey.get(order.customerKey);
		const warehouseId = warehouseIdByCode.get(order.warehouseCode);
		if (!customerId || !warehouseId) continue;
		let posPayloadConflict = false;
		if (order.channel === "pos") {
			const existingPosOrder = existingPosOrderByClientId.get(order.key);
			if (
				existingPosOrder &&
				!seedPosOrderMatchesPayload(existingPosOrder, {
					warehouseId,
					customerId,
					lines: order.lines,
				})
			) {
				// Same seed key, different payload (org seeded with
				// another profile, or a real order took the key):
				// leave the existing order untouched and keep
				// seeding — never fail the run, never duplicate.
				posPayloadConflict = true;
				tally(summary, "skipped", "richPosOrders");
				tallyState(
					summary,
					"richPosOrderConflicts",
					"skipped-different-payload",
				);
			} else {
				const result = await withSeedStockTopUp(
					services,
					summary,
					orgId,
					warehouseId,
					order.key,
					() =>
						services.checkout.checkout(orgId, {
							shiftId: existingPosOrder?.shiftId ?? ensureShift(),
							warehouseId,
							customerId,
							lines: order.lines.map((line) => ({
								sku: line.sku,
								quantity: line.quantity,
								unitPrice: line.unitPrice,
								discountAmount: line.discountAmount,
							})),
							paymentMethod:
								order.paymentMethod === "cod" ||
								order.paymentMethod === "credit"
									? "cash"
									: order.paymentMethod,
							vatRate: 0,
							clientOrderId: order.key,
							actorId: SEED_ACTOR,
						}),
				);
				stampSeedOrderEconomics(result.order as unknown as Record<string, unknown>, order);
				existingPosOrderByClientId.set(order.key, result.order);
				tally(summary, result.duplicated ? "skipped" : "created", "richPosOrders");
				if (order.returnLines.length > 0) {
					const alreadyReturned = services.pos.returnedQuantities(
						orgId,
						result.order.id,
					);
					const pendingReturn = order.returnLines
						.map((line) => ({
							sku: line.sku,
							quantity: line.quantity - (alreadyReturned.get(line.sku) ?? 0),
						}))
						.filter((line) => line.quantity > 0);
					if (pendingReturn.length > 0) {
						await services.checkout.processReturn(orgId, {
							orderId: result.order.id,
							lines: pendingReturn,
							reason: "Khách đổi/trả hàng theo chính sách MER (seed)",
							actorId: SEED_ACTOR,
						});
						tally(summary, "created", "richPosReturns");
					} else {
						tally(summary, "skipped", "richPosReturns");
					}
				}
			}
		} else if (order.channel === "web" || order.channel === "marketplace") {
			const channelId =
				order.channel === "web" ? webChannelId : marketplaceChannelId;
			if (order.status === "pending" || order.status === "cancelled") {
				deferredPreOrders.push({ order, customerId, channelId });
			} else {
				const result = await withSeedStockTopUp(
					services,
					summary,
					orgId,
					centralWarehouseId,
					order.key,
					() =>
						services.omnichannel.importOrder(orgId, {
							channelId,
							externalOrderId: order.key,
							customerId,
							lines: order.lines.map((line) => ({
								sku: line.sku,
								quantity: line.quantity,
								unitPrice: line.unitPrice,
								vatRate: 0,
							})),
						}),
				);
				stampSeedOrderEconomics(
					(result as { order?: unknown }).order as
						| Record<string, unknown>
						| undefined,
					order,
				);
				tally(
					summary,
					result.duplicated ? "skipped" : "created",
					"richOmnichannelOrders",
				);
				if (order.channel === "marketplace" && order.fees.platform > 0) {
					const discrepancy =
						order.key.charCodeAt(order.key.length - 1) % 10 === 0
							? 50_000
							: 0;
					marketplaceFeeRows.push({
						externalOrderId: order.key,
						feeAmount: order.fees.platform,
						payoutAmount: order.total - order.fees.platform + discrepancy,
					});
				}
			}
		} else if (order.channel === "social") {
			if (services.social) {
				const socialTypes = ["facebook", "zalo", "tiktok"] as const;
				const socialType =
					socialTypes[order.key.charCodeAt(order.key.length - 1) % 3] ??
					"facebook";
				const socialChannelId = socialChannelIdByType.get(socialType);
				if (socialChannelId) {
					const ingested = services.social.ingestWebhook(
						orgId,
						socialChannelId,
						{
							eventId: order.key,
							kind: "message",
							externalCustomerId: order.customerKey,
							customerName: customerByKey.get(order.customerKey)?.name,
							text: "Shop ơi, mình muốn đặt hàng này, tư vấn giúp mình nhé.",
							occurredAt: order.businessDateMs,
						},
					);
					tally(
						summary,
						ingested.duplicate ? "skipped" : "created",
						"richSocialConversations",
					);
					const draft = services.social.createDraftOrder(
						orgId,
						ingested.conversation.id,
						{
							lines: order.lines.map((line) => ({
								sku: line.sku,
								quantity: line.quantity,
								unitPrice: line.unitPrice,
							})),
							phone:
								order.status === "cancelled"
									? undefined
									: customerByKey.get(order.customerKey)?.phone,
							sourceMessageId: order.key,
						},
					);
					tallyState(summary, "socialDraftsByIntent", order.status);
					if (
						(order.status === "delivered" || order.status === "confirmed") &&
						draft.status !== "confirmed"
					) {
						const confirmed = await withSeedStockTopUp(
							services,
							summary,
							orgId,
							centralWarehouseId,
							order.key,
							() =>
								services.social!.confirmDraftOrder(orgId, draft.id, {
									channelId: socialOmniChannelId,
									customerId,
								}),
						);
						tally(
							summary,
							confirmed.duplicated ? "skipped" : "created",
							"richSocialOrders",
						);
					} else {
						tally(summary, "skipped", "richSocialOrders");
					}
				}
			}
		} else if (order.channel === "b2b" && services.b2b) {
			const b2bOrder = services.b2b.createDealerOrder(orgId, {
				customerId,
				warehouseId,
				lines: order.lines.map((line) => ({
					sku: line.sku,
					quantity: line.quantity,
					vatRate: 0,
				})),
				clientOrderId: order.key,
			});
			let record = b2bOrder;
			stampSeedOrderEconomics(
				record as unknown as Record<string, unknown>,
				order,
			);
			tally(
				summary,
				existingB2bClientOrderIds.has(order.key) ? "skipped" : "created",
				"richB2bOrders",
			);
			tallyState(summary, "b2bOrdersByIntent", order.status);
			if (
				(order.status === "delivered" || order.status === "invoiced") &&
				record.status === "confirmed"
			) {
				record = await withSeedStockTopUp(
					services,
					summary,
					orgId,
					warehouseId,
					order.key,
					() =>
						services.b2b!.deliverOrder(orgId, record.id, {
							actorId: SEED_ACTOR,
						}),
				);
				tally(summary, "created", "richB2bDeliveries");
			}
			if (order.status === "invoiced") {
				const alreadyInvoiced = record.invoiceId !== undefined;
				const invoice = services.b2b.issueInvoice(
					orgId,
					record.id,
					{ dueDays: 30 },
					{ actorId: SEED_ACTOR },
				);
				tally(
					summary,
					alreadyInvoiced ? "skipped" : "created",
					"richB2bInvoices",
				);
				if (services.finance && invoice.financeDocumentId) {
					const doc = services.finance.getDocument(
						orgId,
						invoice.financeDocumentId,
					);
					const tracked = financeDocBySource.get(
						`b2b-invoice|${invoice.id}`,
					) ?? { ...doc };
					financeDocBySource.set(`b2b-invoice|${invoice.id}`, tracked);
					payFinanceDoc(
						tracked,
						"in",
						order.paymentState === "paid"
							? 1
							: order.paymentState === "partial"
								? 0.4
								: 0,
						order.key,
					);
				}
			}
		}
		// Voucher redemption / campaign usage (idempotent by order ref).
		if (
			!posPayloadConflict &&
			services.marketing &&
			orderRecognizesRevenue(order)
		) {
			if (order.voucherCode && order.discountTotal > 0) {
				if (!redeemedOrderRefs.has(order.key)) {
					redeemedOrderRefs.add(order.key);
					services.marketing.redeemVoucher(orgId, {
						code: order.voucherCode,
						customerId,
						orderReference: order.key,
						discount: order.discountTotal,
						at: order.businessDateMs,
					});
					tally(summary, "created", "richVoucherRedemptions");
				} else {
					tally(summary, "skipped", "richVoucherRedemptions");
				}
			}
			if (order.campaignKey && order.discountTotal > 0) {
				const campaignId = campaignIdByKey.get(order.campaignKey);
				if (campaignId) {
					const alreadyRecorded = existingPromotionUsageRefs.has(order.key);
					services.marketing.recordPromotionUsage(orgId, {
						orderReference: order.key,
						usages: [{ campaignId, amount: order.discountTotal }],
					});
					existingPromotionUsageRefs.add(order.key);
					tally(
						summary,
						alreadyRecorded ? "skipped" : "created",
						"richPromotionUsages",
					);
				}
			}
		}
		if (ordersProcessed % 250 === 0) {
			log.progress("rich orders", ordersProcessed, dataset.orders.length);
		}
		// Checkpoint flush every 500 orders: an interrupted large run
		// keeps everything up to the last checkpoint, and re-running
		// completes idempotently (natural-key existence checks).
		ordersSinceCheckpoint += 1;
		if (options.onCheckpoint && ordersSinceCheckpoint >= 500) {
			ordersSinceCheckpoint = 0;
			await options.onCheckpoint();
			log.line(
				`rich orders: checkpoint flushed at ${ordersProcessed}/${dataset.orders.length}`,
			);
		}
	}
	log.done(
		"rich orders",
		`pos=${summary.created.richPosOrders ?? 0}+${summary.skipped.richPosOrders ?? 0} skipped, omnichannel=${summary.created.richOmnichannelOrders ?? 0}+${summary.skipped.richOmnichannelOrders ?? 0} skipped, b2b=${summary.created.richB2bOrders ?? 0}+${summary.skipped.richB2bOrders ?? 0} skipped, social=${summary.created.richSocialOrders ?? 0}+${summary.skipped.richSocialOrders ?? 0} skipped`,
	);
	if (marketplaceFeeRows.length > 0) {
		const result = services.omnichannel.importChannelFeeStatement(orgId, {
			channelId: marketplaceChannelId,
			rows: marketplaceFeeRows,
		});
		if (result.imported > 0) {
			summary.created.richFeeStatements =
				(summary.created.richFeeStatements ?? 0) + result.imported;
		}
		if (result.duplicated > 0) {
			summary.skipped.richFeeStatements =
				(summary.skipped.richFeeStatements ?? 0) + result.duplicated;
		}
		tallyState(summary, "feeStatementsByStatus", "matched", result.matched);
		tallyState(summary, "feeStatementsByStatus", "discrepancy", result.discrepancy);
		tallyState(summary, "feeStatementsByStatus", "unmatched", result.unmatched);
	}

	// ── Reserve / damage adjustments (final inventory states) ─────────
	log.start("rich adjustments/preorders");
	for (const entry of dataset.stockPlan) {
		const warehouseId = warehouseIdByCode.get(entry.warehouseCode);
		if (!warehouseId) continue;
		if (entry.reserveQty > 0) {
			const ref = `seed-rich-reserve:${entry.warehouseCode}:${entry.sku}`;
			if (movementRefs.has(ref)) {
				tally(summary, "skipped", "richStockReservations");
			} else {
				services.inventory.reserveStock(orgId, {
					warehouseId,
					sku: entry.sku,
					quantity: entry.reserveQty,
					referenceType: "seed-reservation",
					referenceId: ref,
					reason: "MER rich seed reserved stock",
					actorId: SEED_ACTOR,
				});
				movementRefs.add(ref);
				tally(summary, "created", "richStockReservations");
			}
		}
		if (entry.damagedQty > 0) {
			const ref = `seed-rich-damaged:${entry.warehouseCode}:${entry.sku}`;
			if (movementRefs.has(ref)) {
				tally(summary, "skipped", "richDamagedAdjustments");
			} else {
				services.inventory.adjustStock(orgId, {
					warehouseId,
					sku: entry.sku,
					delta: -entry.damagedQty,
					referenceType: "seed-damaged",
					referenceId: ref,
					reason: "Hàng hư hỏng khi kiểm kê (seed)",
					actorId: SEED_ACTOR,
				});
				movementRefs.add(ref);
				tally(summary, "created", "richDamagedAdjustments");
			}
		}
	}

	processDeferredPreOrders();
	log.done("rich adjustments/preorders");

	// ── Receivables for credit/COD orders ─────────────────────────────
	log.start("rich receivables/journals");
	if (services.finance) {
		for (const order of dataset.orders) {
			if (
				!orderRecognizesRevenue(order) ||
				order.channel === "pos" ||
				order.channel === "b2b" ||
				order.paymentState === "paid"
			) {
				continue;
			}
			const customerId = customerIdByKey.get(order.customerKey);
			if (!customerId) continue;
			const sourceKey = `seed-order|${order.key}`;
			let doc = financeDocBySource.get(sourceKey);
			if (!doc) {
				const dueDays =
					order.paymentState === "overdue" ? 7 : order.paymentState === "partial" ? 14 : 30;
				doc = services.finance.createReceivable(
					orgId,
					{
						sourceType: "seed-order",
						sourceId: order.key,
						counterpartyId: customerId,
						issueDate: order.businessDateMs,
						dueDate: order.businessDateMs + dueDays * DAY_MS,
						subtotal: order.total,
						vatAmount: 0,
					},
					{ actorId: SEED_ACTOR },
				);
				financeDocBySource.set(sourceKey, doc);
				tally(summary, "created", "richReceivables");
			} else {
				tally(summary, "skipped", "richReceivables");
			}
			{
				// Reclassify the bank receipt the import journal booked
				// into a receivable until the customer actually pays.
				postJournal({
					date: order.businessDateMs,
					memo: `[Seed] Công nợ đơn ${order.key}`,
					lines: [
						{ accountCode: "131", debit: order.total, credit: 0 },
						{ accountCode: "112", debit: 0, credit: order.total },
					],
					referenceType: "seed-credit",
					referenceId: order.key,
				});
			}
			payFinanceDoc(
				doc,
				"in",
				order.paymentState === "partial" ? 0.4 : 0,
				order.key,
			);
			tallyState(summary, "receivablesByPaymentState", order.paymentState);
		}
	} else {
		tallyState(summary, "unavailableServices", "finance");
	}

	// ── Historical journals: revenue, COGS, fees, cashflow ────────────
	// Order services stamp creation time (no backdating input), so the
	// revenue they recognize lands on the run date. To give dashboards a
	// true 90-day series, revenue is reclassified in aggregate: a
	// historical entry per day/channel/counterpart plus an offsetting
	// entry on the anchor date. Net revenue and cash are unchanged.
	if (services.accounting) {
		interface JournalBucket {
			dayOffset: number;
			channel: string;
			counterpart: string;
			revenue: number;
			cogs: number;
			fees: Record<string, number>;
		}
		const buckets = new Map<string, JournalBucket>();
		for (const order of dataset.orders) {
			if (!orderRecognizesRevenue(order)) continue;
			const counterpart =
				order.channel === "b2b"
					? "131"
					: order.channel === "pos" && order.paymentMethod === "cash"
						? "111"
						: "112";
			const key = `${order.dayOffset}|${order.channel}|${counterpart}`;
			const bucket = buckets.get(key) ?? {
				dayOffset: order.dayOffset,
				channel: order.channel,
				counterpart,
				revenue: 0,
				cogs: 0,
				fees: {},
			};
			bucket.revenue += order.total - order.refundAmount;
			const returnedQty = new Map(
				order.returnLines.map((line) => [line.sku, line.quantity]),
			);
			for (const line of order.lines) {
				if (line.costPrice !== null) {
					bucket.cogs +=
						(line.quantity - (returnedQty.get(line.sku) ?? 0)) *
						line.costPrice;
				}
			}
			for (const [feeType, amount] of Object.entries(order.fees)) {
				if (amount > 0) {
					bucket.fees[feeType] = (bucket.fees[feeType] ?? 0) + amount;
				}
			}
			buckets.set(key, bucket);
		}
		for (const bucket of buckets.values()) {
			const date = anchor - bucket.dayOffset * DAY_MS + 12 * 3_600_000;
			const refBase = `d${bucket.dayOffset}-${bucket.channel}-${bucket.counterpart}`;
			if (bucket.revenue > 0) {
				postJournal({
					date,
					memo: `[Seed] Doanh thu ${bucket.channel} ngày -${bucket.dayOffset}`,
					lines: [
						{ accountCode: bucket.counterpart, debit: bucket.revenue, credit: 0 },
						{ accountCode: "511", debit: 0, credit: bucket.revenue },
					],
					referenceType: "seed-revenue",
					referenceId: refBase,
				});
				postJournal({
					date: anchor + 12 * 3_600_000,
					memo: `[Seed] Kết chuyển doanh thu ${bucket.channel} ngày -${bucket.dayOffset} về ngày nghiệp vụ`,
					lines: [
						{ accountCode: "511", debit: bucket.revenue, credit: 0 },
						{ accountCode: bucket.counterpart, debit: 0, credit: bucket.revenue },
					],
					referenceType: "seed-revenue-reclass",
					referenceId: refBase,
				});
			}
			if (bucket.cogs > 0) {
				postJournal({
					date,
					memo: `[Seed] Giá vốn ${bucket.channel} ngày -${bucket.dayOffset}`,
					lines: [
						{ accountCode: "632", debit: bucket.cogs, credit: 0 },
						{ accountCode: "156", debit: 0, credit: bucket.cogs },
					],
					referenceType: "seed-cogs",
					referenceId: refBase,
				});
			}
			for (const [feeType, amount] of Object.entries(bucket.fees)) {
				postJournal({
					date,
					memo: `[Seed] Phí ${feeType} ${bucket.channel} ngày -${bucket.dayOffset}`,
					lines: [
						{ accountCode: "642", debit: amount, credit: 0 },
						{ accountCode: "112", debit: 0, credit: amount },
					],
					referenceType: "seed-fee",
					referenceId: `${refBase}-${feeType}`,
				});
			}
		}
		// Operating cashflow over the history window (rent, payroll,
		// utilities, tax) scaled by branch count.
		const branches = dataset.companies.length;
		const cashflow: { key: string; memo: string; amount: number; everyDays: number; startOffset: number }[] = [
			{ key: "rent", memo: "[Seed] Chi phí thuê mặt bằng", amount: 45_000_000 * branches, everyDays: 30, startOffset: 85 },
			{ key: "payroll", memo: "[Seed] Chi lương nhân viên", amount: 120_000_000 * branches, everyDays: 30, startOffset: 80 },
			{ key: "utilities", memo: "[Seed] Điện nước & viễn thông", amount: 8_000_000 * branches, everyDays: 30, startOffset: 78 },
			{ key: "tax", memo: "[Seed] Nộp thuế GTGT", amount: 60_000_000 * branches, everyDays: 30, startOffset: 70 },
			{ key: "logistics", memo: "[Seed] Chi phí vận chuyển nội bộ", amount: 12_000_000 * branches, everyDays: 15, startOffset: 88 },
		];
		for (const flow of cashflow) {
			for (
				let offset = flow.startOffset, i = 0;
				offset >= 0;
				offset -= flow.everyDays, i += 1
			) {
				postJournal({
					date: anchor - offset * DAY_MS + 9 * 3_600_000,
					memo: flow.memo,
					lines: [
						{ accountCode: "642", debit: flow.amount, credit: 0 },
						{ accountCode: "112", debit: 0, credit: flow.amount },
					],
					referenceType: "seed-cashflow",
					referenceId: `${flow.key}-${i}`,
				});
			}
		}
	} else {
		tallyState(summary, "unavailableServices", "accounting");
	}

	log.done(
		"rich receivables/journals",
		`journals created=${summary.created.richJournals ?? 0}, skipped=${summary.skipped.richJournals ?? 0}`,
	);

	// ── Extended modules hook (workstream 2) ──────────────────────────
	log.start("rich extended modules");
	summary.extended = await seedExtendedModulesIfAvailable(services, {
		orgId,
		profile,
		anchorMs: anchor,
		dataset,
		summary,
		customerIdByKey,
		warehouseIdByCode,
		companyIdByCode,
	});
	log.done("rich extended modules");
}

/**
 * Assemble SeedServices from a Nest context getter — shared by the
 * CLI seeder (main) and the API demo bootstrap auto-seed, so both
 * seed through the exact same domain services.
 */
export async function buildSeedServices(
	get: <T>(token: new (...args: never[]) => T) => T,
): Promise<SeedServices> {
	let seo: SeedSeoPort | undefined;
	try {
		const seoSpecifier =
			"../../../../packages/backend-modules/src/groups/ecommerce/modules/product-seo/application/product-seo.service";
		const seoModule = (await import(seoSpecifier)) as {
			ProductSeoService: new (...args: never[]) => SeedSeoPort;
		};
		seo = get(seoModule.ProductSeoService) as SeedSeoPort;
	} catch {
		seo = undefined;
	}
	return {
		platform: get(PlatformAdminService),
		companies: get(MultiCompanyService),
		catalog: get(ManageProducts),
		inventory: get(CatalogInventoryService),
		crm: get(CustomerCrmService),
		hrm: get(HrmPayrollService),
		pos: get(PosSalesService),
		checkout: get(PosCheckoutService),
		omnichannel: get(OmnichannelService),
		reporting: get(ReportingAlertsService),
		bi: get(BiBudgetingService),
		accounting: get(AccountingService),
		finance: get(FinanceReceivablesService),
		purchasing: get(PurchasingService),
		marketing: get(MarketingAutomationService),
		b2b: get(B2bSalesService),
		social: get(SocialLiveCommerceService),
		advancedWarehouse: get(AdvancedWarehouseService),
		seo,
		app: { get },
	};
}

export async function loadSeedData(): Promise<SeedData> {
	const read = async <T>(name: string): Promise<T> =>
		JSON.parse(
			await readFile(join(process.cwd(), "seed-data", name), "utf8"),
		) as T;
	return {
		company: await read("company.json"),
		products: await read("products.json"),
		inventory: await read("inventory.json"),
		customers: await read("customers.json"),
		employees: await read("employees.json"),
		orders: await read("orders.json"),
	};
}

async function main(): Promise<void> {
	if (!process.env.DATABASE_URL) {
		console.error("Refusing to seed: DATABASE_URL is not set.");
		process.exit(1);
	}
	if (
		process.env.NODE_ENV === "production" &&
		process.env.MER_SEED_ALLOW_PRODUCTION !== "yes"
	) {
		console.error(
			"Refusing to seed a production database: set MER_SEED_ALLOW_PRODUCTION=yes if this is really intended.",
		);
		process.exit(1);
	}
	const profile = resolveSeedProfile(process.env.MER_SEED_PROFILE);
	const app = await NestFactory.createApplicationContext(AppModule, {
		logger: ["error", "warn"],
	});
	try {
		const db = await app.get(DATABASE);
		// Hydrate existing snapshots first so existence checks see the
		// real persisted state, then flush everything back at the end
		// (plus periodic checkpoints during the rich order loop so a
		// large-profile run never holds everything only in memory).
		await initializePersistentStores(db, { flushIntervalMs: 0 });
		const summary = await seedDemoData(
			await buildSeedServices((token) => app.get(token)),
			await loadSeedData(),
			{
				orgSlug: process.env.MER_SEED_ORG_SLUG?.trim() || undefined,
				orgName: process.env.MER_SEED_ORG_NAME?.trim() || undefined,
				ownerEmail:
					process.env.MER_SEED_OWNER_EMAIL?.trim() || undefined,
				orgId: process.env.MER_SEED_ORG_ID?.trim() || undefined,
				profile,
				lockDatabase: db,
				lockMode: "wait",
				onCheckpoint: async () => {
					await flushPersistentStores(db);
				},
			},
		);
		// Public read-only demo account: only for the reserved demo
		// org, never for a real org seeded via MER_SEED_ORG_ID. The
		// API demo bootstrap re-asserts it on every start; ensuring
		// it here too means a seed run alone leaves a usable demo.
		const demoConfig = resolveDemoAdminConfig();
		if (demoConfig.enabled && summary.orgSlug === demoConfig.orgSlug) {
			const demo = app
				.get(UserAccountsService)
				.ensurePublicDemoAccount(summary.orgId, {
					email: demoConfig.email,
					displayName: "Khách xem demo (chỉ xem)",
					password: demoConfig.password,
				});
			console.log(
				`[seed] Public demo account ${demoConfig.email} ${demo.created ? "created" : demo.changed ? "reset" : "already present"} (read-only).`,
			);
		}
		const written = await flushPersistentStores(db);
		console.log(
			`Seed complete for org ${summary.orgId} (slug: ${summary.orgSlug}, profile: ${summary.profile}) in ${summary.runtimeMs}ms; ${written} store snapshots written.`,
		);
		console.log(`created: ${JSON.stringify(summary.created)}`);
		console.log(`skipped (already present): ${JSON.stringify(summary.skipped)}`);
		console.log(`countsByState: ${JSON.stringify(summary.countsByState)}`);
		console.log(
			`aggregates: ${JSON.stringify({ ...summary.aggregates, dailyNetRevenue: undefined })}`,
		);
	} finally {
		await stopStorePersistence().catch(() => undefined);
		await app.close();
	}
}

/**
 * Entry point for database/seed.ts (pnpm db:seed). The core lives
 * here, under apps/api, because that is where the @mer/* workspace
 * packages and @nestjs/core resolve; database/seed.ts is the thin
 * operator-facing wrapper, mirroring how database/migrate.ts
 * imports backend-platform relatively.
 */
export function runSeedMain(): void {
	void main().catch((error) => {
		console.error(error);
		process.exit(1);
	});
}
