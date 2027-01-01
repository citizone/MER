/**
 * Module classification & catalog taxonomy (CORE-11).
 *
 * Every backend module declares its classification here: the product
 * group (A–H; H is Platform & Website, the MER Platform FW group), its tier (core / extended / industry), the package tiers
 * that include it, the other catalog modules it depends on, and the code
 * folder (ARCH-18) that physically contains it under
 * src/groups/<folder>/modules/<slug>. GROUP_FOLDERS below is the single
 * source of truth for the slug -> folder mapping; validateModuleCatalog
 * rejects any entry whose declared folder disagrees with it. Tenant
 * enablement is resolved through entitlements (CORE-05): a module is on
 * for a tenant when the tenant's package includes it and every declared
 * dependency is also enabled. See docs/module-classification.md.
 */
export type ModuleGroup = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H";

export type ModuleTier = "core" | "extended" | "industry";

export type PackageTier = "starter" | "growth" | "business" | "enterprise";

export const ALL_PACKAGE_TIERS: readonly PackageTier[] = [
	"starter",
	"growth",
	"business",
	"enterprise",
];

/**
 * Code folders (ARCH-18): the physical group directory a module lives in,
 * src/groups/<folder>/modules/<slug>. `system`, `ecommerce`, `sales`,
 * `supply` and `finance` exist today (batch-1 added sales, supply and
 * finance); batch-3 added `people` (group B) and `operations` (group F),
 * and `multi-company` joined `system`. Batch-4 populated the last
 * reserved folder, `industry`, with the five trade verticals.
 */
export type ModuleFolder =
	| "system"
	| "ecommerce"
	| "operations"
	| "people"
	| "finance"
	| "sales"
	| "supply"
	| "industry";

export const MODULE_FOLDERS: readonly ModuleFolder[] = [
	"system",
	"ecommerce",
	"operations",
	"people",
	"finance",
	"sales",
	"supply",
	"industry",
];

/** Single source of truth for which folder each catalog module lives in. */
export const GROUP_FOLDERS: Readonly<Record<string, ModuleFolder>> = {
	"architecture-operations": "system",
	"ai-copilot": "system",
	"user-accounts": "system",
	"audit-activity": "system",
	catalog: "ecommerce",
	"product-seo": "ecommerce",
	"catalog-inventory": "supply",
	purchasing: "supply",
	"advanced-warehouse": "supply",
	"logistics-fulfilment": "supply",
	"supplier-portal": "supply",
	"customer-crm": "sales",
	"pos-sales": "sales",
	"b2b-sales": "sales",
	"trade-in": "sales",
	"social-live-commerce": "sales",
	"customer-self-service": "sales",
	accounting: "finance",
	"finance-receivables": "finance",
	omnichannel: "ecommerce",
	multivendor: "ecommerce",
	"hrm-payroll": "people",
	performance: "people",
	"projects-tasks": "operations",
	"documents-approvals": "operations",
	"reporting-alerts": "operations",
	"bi-budgeting": "operations",
	"strategy-okr": "operations",
	"executive-workspace": "operations",
	"release-progress": "operations",
	"multi-company": "system",
	"services-booking": "industry",
	"fnb-kitchen": "industry",
	"manufacturing-quality": "industry",
	"assets-maintenance": "industry",
	"delivery-cod": "industry",
	"marketing-automation": "sales",
	"support-warranty": "operations",
	"integrations-invoicing": "finance",
	"product-pim": "ecommerce",
	"industry-packs": "system",
	"automation-api": "system",
	"platform-admin": "system",
	"dev-console": "system",
	"platform-seo": "system",
	"growth-ai": "system",
	"platform-core": "system",
	"site-builder": "system",
	"content-cms": "system",
	"headless-api": "system",
	"website-packs": "system",
	"customization-engine": "system",
	"site-operations": "system",
	"media-publishing": "system",
	"real-estate": "system",
	"classifieds": "system",
	"extension-sdk": "system",
	"payment-gateways": "finance",
	"wallet-payments": "finance",
	"bank-qr-payments": "finance",
	notifications: "system",
	"mer-platform": "system",
	"customer-delivery": "system",
	"data-migration": "system",
	"frontend-delivery-kit": "system",
	"product-insights": "system",
	"commerce-cart": "ecommerce",
	"commerce-checkout": "ecommerce",
	"commerce-orders": "ecommerce",
	"commerce-transactions": "ecommerce",
	"commerce-shipping-tax": "ecommerce",
	"commerce-promotions": "ecommerce",
	"commerce-reviews": "ecommerce",
};

export interface ModuleClassification {
	slug: string;
	name: string;
	group: ModuleGroup;
	tier: ModuleTier;
	packageTiers: readonly PackageTier[];
	dependencies: readonly string[];
	/** Code folder under src/groups/ that contains this module (ARCH-18). */
	folder: ModuleFolder;
}

const CORE_PLATFORM: Pick<
	ModuleClassification,
	"group" | "tier" | "packageTiers"
> = {
	group: "G",
	tier: "core",
	packageTiers: ALL_PACKAGE_TIERS,
};

export const MODULE_CATALOG: readonly ModuleClassification[] = [
	{
		slug: "architecture-operations",
		name: "Architecture & Operations",
		...CORE_PLATFORM,
		dependencies: [],
		folder: "system",
	},
	{
		slug: "catalog",
		name: "Catalog & Inventory",
		group: "E",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: [],
		folder: "ecommerce",
	},
	{
		slug: "product-seo",
		name: "Product SEO",
		group: "E",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["catalog"],
		folder: "ecommerce",
	},
	{
		slug: "audit-activity",
		name: "Audit & Activity",
		...CORE_PLATFORM,
		dependencies: ["architecture-operations"],
		folder: "system",
	},
	{
		slug: "user-accounts",
		name: "User Accounts",
		...CORE_PLATFORM,
		dependencies: ["audit-activity"],
		folder: "system",
	},
	{
		slug: "catalog-inventory",
		name: "Catalog Inventory",
		group: "E",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["catalog"],
		folder: "supply",
	},
	{
		slug: "customer-crm",
		name: "Customer CRM",
		group: "D",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: [],
		folder: "sales",
	},
	{
		slug: "pos-sales",
		name: "POS Sales",
		group: "D",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: [
			"catalog-inventory",
			"customer-crm",
			"accounting",
			"catalog",
			"hrm-payroll",
			"performance",
		],
		folder: "sales",
	},
	{
		slug: "accounting",
		name: "Accounting",
		group: "C",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: [],
		folder: "finance",
	},
	{
		slug: "purchasing",
		name: "Purchasing",
		group: "E",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["catalog-inventory"],
		folder: "supply",
	},
	{
		slug: "advanced-warehouse",
		name: "Advanced Warehouse",
		group: "E",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["catalog-inventory"],
		folder: "supply",
	},
	{
		slug: "logistics-fulfilment",
		name: "Logistics & Fulfilment",
		group: "E",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: [
			"catalog-inventory",
			"delivery-cod",
			"omnichannel",
			"finance-receivables",
		],
		folder: "supply",
	},
	{
		slug: "supplier-portal",
		name: "Supplier Portal",
		group: "E",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["purchasing", "finance-receivables"],
		folder: "supply",
	},
	{
		slug: "finance-receivables",
		name: "Finance Receivables",
		group: "C",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["accounting"],
		folder: "finance",
	},
	{
		slug: "omnichannel",
		name: "Omnichannel",
		group: "D",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["catalog-inventory", "product-seo"],
		folder: "ecommerce",
	},
	{
		slug: "multivendor",
		name: "Multivendor Marketplace",
		group: "D",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["catalog", "commerce-orders", "finance-receivables"],
		folder: "ecommerce",
	},
	{
		slug: "b2b-sales",
		name: "B2B Sales",
		group: "D",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: [
			"customer-crm",
			"catalog-inventory",
			"finance-receivables",
			"accounting",
		],
		folder: "sales",
	},
	{
		slug: "hrm-payroll",
		name: "HRM & Payroll",
		group: "B",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["user-accounts"],
		folder: "people",
	},
	{
		slug: "performance",
		name: "Performance",
		group: "B",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["hrm-payroll"],
		folder: "people",
	},
	{
		slug: "projects-tasks",
		name: "Projects & Tasks",
		group: "F",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["hrm-payroll"],
		folder: "operations",
	},
	{
		slug: "documents-approvals",
		name: "Documents & Approvals",
		group: "F",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: [],
		folder: "operations",
	},
	{
		slug: "multi-company",
		name: "Multi-Company",
		group: "G",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["accounting"],
		folder: "system",
	},
	{
		slug: "services-booking",
		name: "Services & Booking",
		group: "D",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["hrm-payroll", "customer-crm", "accounting"],
		folder: "industry",
	},
	{
		slug: "fnb-kitchen",
		name: "F&B & Kitchen",
		group: "D",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["pos-sales", "catalog-inventory"],
		folder: "industry",
	},
	{
		slug: "manufacturing-quality",
		name: "Manufacturing & Quality",
		group: "E",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["catalog-inventory"],
		folder: "industry",
	},
	{
		slug: "assets-maintenance",
		name: "Assets & Maintenance",
		group: "F",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["hrm-payroll"],
		folder: "industry",
	},
	{
		slug: "delivery-cod",
		name: "Delivery & COD",
		group: "D",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["b2b-sales", "omnichannel"],
		folder: "industry",
	},
	{
		slug: "marketing-automation",
		name: "Marketing Automation",
		group: "D",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["customer-crm"],
		folder: "sales",
	},
	{
		slug: "support-warranty",
		name: "Support & Warranty",
		group: "F",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["catalog-inventory", "customer-crm"],
		folder: "operations",
	},
	{
		slug: "integrations-invoicing",
		name: "Integrations & Invoicing",
		group: "C",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["accounting", "finance-receivables"],
		folder: "finance",
	},
	{
		slug: "product-pim",
		name: "Product PIM",
		group: "E",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["catalog"],
		folder: "ecommerce",
	},
	{
		slug: "industry-packs",
		name: "Industry Packs",
		group: "G",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: [],
		folder: "system",
	},
	{
		slug: "automation-api",
		name: "Automation & API",
		group: "G",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["audit-activity"],
		folder: "system",
	},
	{
		slug: "trade-in",
		name: "Trade-In & Device Buy-Back",
		group: "D",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["customer-crm", "catalog-inventory", "pos-sales"],
		folder: "sales",
	},
	{
		slug: "social-live-commerce",
		name: "Social & Live Commerce",
		group: "D",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["customer-crm", "omnichannel", "support-warranty"],
		folder: "sales",
	},
	{
		slug: "customer-self-service",
		name: "Customer Self-Service",
		group: "D",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: [
			"customer-crm",
			"pos-sales",
			"omnichannel",
			"b2b-sales",
			"logistics-fulfilment",
			"support-warranty",
			"services-booking",
		],
		folder: "sales",
	},
	{
		slug: "ai-copilot",
		name: "AI Copilot",
		group: "G",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: [
			"accounting",
			"pos-sales",
			"catalog-inventory",
			"purchasing",
		],
		folder: "system",
	},
	{
		slug: "reporting-alerts",
		name: "Reporting & Alerts",
		group: "F",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: [
			"pos-sales",
			"catalog-inventory",
			"purchasing",
			"accounting",
		],
		folder: "operations",
	},
	{
		slug: "bi-budgeting",
		name: "BI & Budgeting",
		group: "F",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["accounting", "pos-sales", "catalog-inventory"],
		folder: "operations",
	},
	{
		slug: "strategy-okr",
		name: "Strategy & OKR",
		group: "A",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["bi-budgeting"],
		folder: "operations",
	},
	{
		slug: "executive-workspace",
		name: "Executive Workspace",
		group: "A",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: [
			"reporting-alerts",
			"bi-budgeting",
			"documents-approvals",
			"strategy-okr",
		],
		folder: "operations",
	},
	{
		slug: "release-progress",
		name: "Release Progress",
		group: "A",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: [],
		folder: "operations",
	},
	{
		slug: "platform-admin",
		name: "Platform Admin",
		...CORE_PLATFORM,
		dependencies: ["user-accounts", "audit-activity"],
		folder: "system",
	},
	{
		slug: "dev-console",
		name: "Dev Console",
		...CORE_PLATFORM,
		dependencies: ["platform-admin"],
		folder: "system",
	},
	{
		slug: "platform-seo",
		name: "Platform SEO",
		group: "G",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["product-seo", "audit-activity"],
		folder: "system",
	},
	{
		slug: "growth-ai",
		name: "Growth AI & Smart Commerce",
		group: "G",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["ai-copilot", "automation-api", "audit-activity"],
		folder: "system",
	},
	{
		slug: "platform-core",
		name: "MER Platform Core",
		group: "H",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: [],
		folder: "system",
	},
	{
		slug: "site-builder",
		name: "Site & Theme Engine",
		group: "H",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["platform-core"],
		folder: "system",
	},
	{
		slug: "content-cms",
		name: "Content CMS",
		group: "H",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["platform-core", "site-builder"],
		folder: "system",
	},
	{
		slug: "headless-api",
		name: "Headless Delivery API",
		group: "H",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["platform-core", "site-builder", "content-cms"],
		folder: "system",
	},
	{
		slug: "website-packs",
		name: "Website Packs & Blueprints",
		group: "H",
		tier: "extended",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["platform-core", "site-builder", "content-cms", "headless-api"],
		folder: "system",
	},
	{
		slug: "customization-engine",
		name: "Customization Engine",
		group: "H",
		tier: "extended",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["platform-core"],
		folder: "system",
	},
	{
		slug: "site-operations",
		name: "Site Operations",
		group: "H",
		tier: "extended",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["platform-core", "site-builder", "website-packs", "customization-engine"],
		folder: "system",
	},
	{
		slug: "media-publishing",
		name: "Media Publishing",
		group: "H",
		tier: "industry",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["platform-core", "site-builder", "content-cms", "headless-api", "website-packs"],
		folder: "system",
	},
	{
		slug: "real-estate",
		name: "Real Estate",
		group: "H",
		tier: "industry",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["platform-core", "site-builder", "content-cms", "headless-api", "website-packs"],
		folder: "system",
	},
	{
		slug: "classifieds",
		name: "Classifieds",
		group: "H",
		tier: "industry",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["platform-core", "site-builder", "content-cms", "headless-api", "website-packs"],
		folder: "system",
	},
	{
		slug: "extension-sdk",
		name: "Extension SDK",
		group: "H",
		tier: "extended",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["platform-core"],
		folder: "system",
	},
	{
		slug: "payment-gateways",
		name: "Payment Gateways",
		group: "C",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["accounting", "finance-receivables"],
		folder: "finance",
	},
	{
		slug: "wallet-payments",
		name: "Wallet Payments",
		group: "C",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["payment-gateways"],
		folder: "finance",
	},
	{
		slug: "bank-qr-payments",
		name: "Bank QR Payments",
		group: "C",
		tier: "extended",
		packageTiers: ["growth", "business", "enterprise"],
		dependencies: ["payment-gateways"],
		folder: "finance",
	},
	{
		slug: "mer-platform",
		name: "MER Platform",
		group: "H",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["platform-core", "content-cms", "platform-seo"],
		folder: "system",
	},
	{
		slug: "commerce-cart",
		name: "Commerce Cart",
		group: "D",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["catalog"],
		folder: "ecommerce",
	},
	{
		slug: "commerce-checkout",
		name: "Commerce Checkout",
		group: "D",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: [
			"commerce-cart",
			"commerce-orders",
			"commerce-transactions",
			"commerce-shipping-tax",
			"commerce-promotions",
		],
		folder: "ecommerce",
	},
	{
		slug: "commerce-orders",
		name: "Commerce Orders",
		group: "D",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["customer-crm"],
		folder: "ecommerce",
	},
	{
		slug: "commerce-transactions",
		name: "Commerce Transactions",
		group: "D",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["commerce-orders", "payment-gateways"],
		folder: "ecommerce",
	},
	{
		slug: "commerce-shipping-tax",
		name: "Commerce Shipping & Tax",
		group: "E",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["catalog"],
		folder: "ecommerce",
	},
	{
		slug: "commerce-promotions",
		name: "Commerce Promotions",
		group: "E",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["catalog"],
		folder: "ecommerce",
	},
	{
		slug: "commerce-reviews",
		name: "Commerce Reviews",
		group: "E",
		tier: "core",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["catalog", "commerce-orders"],
		folder: "ecommerce",
	},
	{
		slug: "notifications",
		name: "Notifications",
		...CORE_PLATFORM,
		dependencies: ["user-accounts"],
		folder: "system",
	},
	{
		slug: "customer-delivery",
		name: "Customer Delivery",
		group: "H",
		tier: "extended",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["platform-core", "customer-crm"],
		folder: "system",
	},
	{
		slug: "data-migration",
		name: "Data Migration",
		group: "H",
		tier: "extended",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["platform-core", "catalog"],
		folder: "system",
	},
	{
		slug: "frontend-delivery-kit",
		name: "Frontend Delivery Kit",
		group: "H",
		tier: "extended",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["platform-core", "site-builder"],
		folder: "system",
	},
	{
		slug: "product-insights",
		name: "Product Insights",
		group: "H",
		tier: "extended",
		packageTiers: ALL_PACKAGE_TIERS,
		dependencies: ["platform-core"],
		folder: "system",
	},
];

export function getModuleClassification(
	slug: string,
): ModuleClassification | undefined {
	return MODULE_CATALOG.find((entry) => entry.slug === slug);
}

export function listModulesByGroup(group: ModuleGroup): ModuleClassification[] {
	return MODULE_CATALOG.filter((entry) => entry.group === group);
}

export function listModulesByTier(tier: ModuleTier): ModuleClassification[] {
	return MODULE_CATALOG.filter((entry) => entry.tier === tier);
}

export function listModulesByFolder(
	folder: ModuleFolder,
): ModuleClassification[] {
	return MODULE_CATALOG.filter((entry) => entry.folder === folder);
}

/**
 * Entitlement check used with CORE-05: a module is available to a tenant
 * when the tenant's package tier includes the module. Dependency modules
 * must be checked the same way before the module is switched on.
 */
export function isModuleEnabledForPackage(
	slug: string,
	packageTier: PackageTier,
): boolean {
	const entry = getModuleClassification(slug);
	return entry !== undefined && entry.packageTiers.includes(packageTier);
}

const VALID_GROUPS: readonly string[] = [
	"A",
	"B",
	"C",
	"D",
	"E",
	"F",
	"G",
	"H",
];
const VALID_TIERS: readonly string[] = ["core", "extended", "industry"];

/**
 * Structural validation of a catalog: unique slugs, valid group/tier,
 * at least one package tier, every dependency present in the catalog, and
 * a folder that is valid and matches GROUP_FOLDERS (ARCH-18). Returns a
 * list of problems (empty when the catalog is sound).
 */
export function validateModuleCatalog(
	catalog: readonly ModuleClassification[] = MODULE_CATALOG,
): string[] {
	const problems: string[] = [];
	const slugs = new Set<string>();
	for (const entry of catalog) {
		if (slugs.has(entry.slug))
			problems.push(`Duplicate module slug: ${entry.slug}`);
		slugs.add(entry.slug);
		if (!VALID_GROUPS.includes(entry.group))
			problems.push(
				`Module ${entry.slug} has invalid group: ${entry.group}`,
			);
		if (!VALID_TIERS.includes(entry.tier))
			problems.push(
				`Module ${entry.slug} has invalid tier: ${entry.tier}`,
			);
		if (entry.packageTiers.length === 0)
			problems.push(`Module ${entry.slug} has no package tiers`);
		if (!MODULE_FOLDERS.includes(entry.folder)) {
			problems.push(
				`Module ${entry.slug} has invalid folder: ${entry.folder}`,
			);
		} else if (GROUP_FOLDERS[entry.slug] === undefined) {
			problems.push(
				`Module ${entry.slug} has no folder declared in GROUP_FOLDERS`,
			);
		} else if (GROUP_FOLDERS[entry.slug] !== entry.folder) {
			problems.push(
				`Module ${entry.slug} declares folder ${entry.folder} but GROUP_FOLDERS places it in ${GROUP_FOLDERS[entry.slug]}`,
			);
		}
	}
	for (const entry of catalog) {
		for (const dependency of entry.dependencies) {
			if (!slugs.has(dependency))
				problems.push(
					`Module ${entry.slug} depends on unknown module: ${dependency}`,
				);
		}
	}
	return problems;
}
