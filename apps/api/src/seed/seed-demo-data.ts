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
	BiBudgetingService,
	CatalogInventoryService,
	CustomerCrmService,
	HrmPayrollService,
	ManageProducts,
	MultiCompanyService,
	OmnichannelService,
	PLATFORM_PERMISSIONS,
	PlatformAdminService,
	PosCheckoutService,
	PosSalesService,
	ReportingAlertsService,
} from "@mer/backend-modules";
import { AppModule } from "../app.module";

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
 * re-running creates nothing twice.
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

function tally(
	summary: SeedSummary,
	bucket: "created" | "skipped",
	key: string,
): void {
	summary[bucket][key] = (summary[bucket][key] ?? 0) + 1;
}

export async function seedDemoData(
	services: SeedServices,
	data: SeedData,
	options: {
		orgSlug?: string;
		orgName?: string;
		ownerEmail?: string;
		/** Seed into this existing tenant instead of provisioning mer-demo. */
		orgId?: string;
	} = {},
): Promise<SeedSummary> {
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
		return seedIntoOrg(services, data, summary, tenant.id);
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
	return seedIntoOrg(services, data, summary, orgId);
}

async function seedIntoOrg(
	services: SeedServices,
	data: SeedData,
	summary: SeedSummary,
	orgId: string,
): Promise<SeedSummary> {

	// ── Companies (multi-company) ─────────────────────────────────────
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

	// ── Catalog products + variants (Postgres catalog tables) ────────
	const existingProducts = new Map<string, string>(); // sku -> product id
	for (let page = 1; ; page += 1) {
		const result = await services.catalog.list(
			orgId,
			{},
			{ page, pageSize: 200 },
		);
		for (const product of result.items) {
			existingProducts.set(product.sku, product.id);
		}
		if (page >= result.totalPages || result.items.length === 0) break;
	}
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
			const created = await services.catalog.create(orgId, {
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
			tally(summary, "created", "products");
		} else {
			tally(summary, "skipped", "products");
		}
		const existingVariantSkus = new Set(
			(await services.catalog.listVariants(orgId, productId)).map(
				(variant) => variant.sku,
			),
		);
		for (const variant of seedProduct.variants) {
			if (existingVariantSkus.has(variant.sku.toUpperCase())) {
				tally(summary, "skipped", "variants");
				continue;
			}
			const attributes: Record<string, string> = {};
			if (variant.storage) attributes.storage = variant.storage;
			if (variant.color) attributes.color = variant.color;
			await services.catalog.createVariant(orgId, productId, {
				sku: variant.sku,
				attributes,
				price: variant.price,
				compareAtPrice: variant.originalPrice,
			});
			tally(summary, "created", "variants");
		}
	}

	// ── Warehouses + opening balances (movement ledger) ──────────────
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
	for (const balance of data.inventory.balances) {
		const warehouseId = warehouseIdBySeedId.get(balance.warehouseId);
		if (!warehouseId || balance.onHand <= 0) {
			tally(summary, "skipped", "balances");
			continue;
		}
		// The seed receipt itself is the idempotency marker: it is
		// recorded in the movement ledger under a stable reference.
		const referenceId = `seed:opening:${balance.warehouseId}:${balance.sku}`;
		const already = services.inventory.listMovements(
			orgId,
			{ referenceId },
			{ page: 1, pageSize: 1 },
		);
		if (already.total > 0) {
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
		tally(summary, "created", "balances");
	}

	// ── CRM customers (deduped by phone in the service) ──────────────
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

	// ── HRM departments / positions / employees ──────────────────────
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

	// ── Orders ────────────────────────────────────────────────────────
	const firstWarehouseId = warehouseIdBySeedId.get(
		data.inventory.warehouses[0]?.id ?? "",
	);
	// POS orders go through the real checkout orchestration.
	let seedShiftId: string | undefined;
	for (const order of data.orders.filter((o) => o.channel === "pos")) {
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
		const warehouseId =
			(order.storeId
				? warehouseIdBySeedId.get(order.storeId)
				: undefined) ?? firstWarehouseId;
		if (!warehouseId) {
			tally(summary, "skipped", "posOrders");
			continue;
		}
		const result = await services.checkout.checkout(orgId, {
			shiftId: seedShiftId,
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
		});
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
		let channelId = channelIdByType.get(channelType);
		if (!channelId) {
			const existing = services.omnichannel
				.listChannels(orgId, { type: channelType }, { page: 1, pageSize: 50 })
				.items.find((channel) => channel.name === `MER Demo ${channelType}`);
			channelId =
				existing?.id ??
				services.omnichannel.createChannel(orgId, {
					type: channelType,
					name: `MER Demo ${channelType}`,
					warehouseId: firstWarehouseId ?? "",
				}).id;
			channelIdByType.set(channelType, channelId as string);
			tally(summary, existing ? "skipped" : "created", "channels");
		}
		const result = services.omnichannel.importOrder(orgId, {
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
		tally(
			summary,
			result.duplicated ? "skipped" : "created",
			"omnichannelOrders",
		);
	}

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
		{ code: "SALES-TOTAL", name: "Doanh thu bán hàng", category: "sales", metric: "sales.total" as const },
		{ code: "SALES-ORDERS", name: "Số đơn bán hàng", category: "sales", metric: "sales.orders" as const },
		{ code: "INV-AVAILABLE", name: "Tồn kho khả dụng", category: "inventory", metric: "inventory.availableUnits" as const },
		{ code: "INV-LOW-STOCK", name: "Mặt hàng sắp hết", category: "inventory", metric: "inventory.lowStockCount" as const },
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
		{ key: "doanh-thu", name: "Doanh thu", kind: "sales.total" as const },
		{ key: "so-don-hang", name: "Số đơn hàng", kind: "sales.orders" as const },
		{ key: "mat-hang-sap-het", name: "Mặt hàng sắp hết", kind: "inventory.lowStockCount" as const },
		{ key: "doanh-thu-511", name: "Doanh thu TK 511", kind: "ledger.balance" as const, accountCode: "511" },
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

	return summary;
}

async function loadSeedData(): Promise<SeedData> {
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
	const app = await NestFactory.createApplicationContext(AppModule, {
		logger: ["error", "warn"],
	});
	try {
		const db = await app.get(DATABASE);
		// Hydrate existing snapshots first so existence checks see the
		// real persisted state, then flush everything back at the end.
		await initializePersistentStores(db, { flushIntervalMs: 0 });
		const summary = await seedDemoData(
			{
				platform: app.get(PlatformAdminService),
				companies: app.get(MultiCompanyService),
				catalog: app.get(ManageProducts),
				inventory: app.get(CatalogInventoryService),
				crm: app.get(CustomerCrmService),
				hrm: app.get(HrmPayrollService),
				pos: app.get(PosSalesService),
				checkout: app.get(PosCheckoutService),
				omnichannel: app.get(OmnichannelService),
				reporting: app.get(ReportingAlertsService),
				bi: app.get(BiBudgetingService),
			},
			await loadSeedData(),
			{
				orgSlug: process.env.MER_SEED_ORG_SLUG?.trim() || undefined,
				orgName: process.env.MER_SEED_ORG_NAME?.trim() || undefined,
				ownerEmail:
					process.env.MER_SEED_OWNER_EMAIL?.trim() || undefined,
				orgId: process.env.MER_SEED_ORG_ID?.trim() || undefined,
			},
		);
		const written = await flushPersistentStores(db);
		console.log(
			`Seed complete for org ${summary.orgId} (slug: ${summary.orgSlug}); ${written} store snapshots written.`,
		);
		console.log(`created: ${JSON.stringify(summary.created)}`);
		console.log(`skipped (already present): ${JSON.stringify(summary.skipped)}`);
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
