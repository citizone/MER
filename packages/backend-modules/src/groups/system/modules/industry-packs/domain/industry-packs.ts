/**
 * Industry packs domain model (ENT).
 *
 * An industry pack is a data template that turns the generic ERP into a
 * trade-specific starting point: the modules a business of that trade
 * typically enables, the default operating settings observed in that
 * trade (exchange windows, free-shipping thresholds, membership tiers,
 * warranty terms) and the seed datasets that bootstrap its master data
 * — the electronics-retail pack points straight at the `seed-data/`
 * folder built from the three benchmark retailers.
 *
 * Applying a pack is a registry act, not a mutation spree: the module
 * records which pack a tenant applied and the exact settings snapshot
 * it carried, and other modules read their defaults from that record.
 * Nothing here reaches into another module's store.
 */

export interface IndustryPack {
	/** Stable template code, e.g. "retail-electronics". */
	code: string;
	name: string;
	/** Locale keys (mer.system.industryPack.<code>.*). */
	nameKey?: string;
	industry: string;
	description: string;
	descriptionKey?: string;
	/** Catalog slugs the pack recommends enabling. */
	recommendedModules: string[];
	/** Default operating settings for the trade (free-form by design). */
	settings: Record<string, unknown>;
	/** Seed-data files (under `seed-data/`) that bootstrap the trade. */
	seedDatasets: string[];
}

export type PackApplicationStatus = "applied" | "superseded";

export interface PackApplication {
	id: string;
	tenantId: string;
	packCode: string;
	status: PackApplicationStatus;
	/** Snapshot of the pack's recommended modules at apply time. */
	enabledModules: string[];
	/** Snapshot of the pack's settings at apply time. */
	appliedSettings: Record<string, unknown>;
	appliedBy?: string;
	createdAt: number;
}

export interface PackComparison {
	a: string;
	b: string;
	modulesOnlyInA: string[];
	modulesOnlyInB: string[];
	commonModules: string[];
	settingDiffs: { key: string; a: unknown; b: unknown }[];
}

/** The built-in trade templates shipped with the platform. */
export const INDUSTRY_PACKS: readonly IndustryPack[] = [
	{
		code: "retail-electronics",
		nameKey: "mer.system.industryPack.retail-electronics.name",
		name: "Retail — Electronics & Appliances",
		industry: "retail",
		descriptionKey: "mer.system.industryPack.retail-electronics.description",
		description:
			"Phone/laptop/appliance retail as benchmarked from the three large Vietnamese chains: variant-heavy catalog, consumer installments, trade-in, serial warranty and COD delivery.",
		recommendedModules: [
			"catalog",
			"product-pim",
			"product-seo",
			"catalog-inventory",
			"purchasing",
			"advanced-warehouse",
			"customer-crm",
			"pos-sales",
			"b2b-sales",
			"omnichannel",
			"accounting",
			"finance-receivables",
			"integrations-invoicing",
			"marketing-automation",
			"delivery-cod",
			"support-warranty",
		],
		settings: {
			exchangeWindowDays: 30,
			freeShipThreshold: 5_000_000,
			membershipTierThresholds: [3_000_000, 15_000_000, 50_000_000],
			defaultWarrantyMonths: 12,
			codEnabled: true,
			tradeInEnabled: true,
			installmentEnabled: true,
		},
		seedDatasets: [
			"categories.json",
			"brands.json",
			"products.json",
			"customers.json",
			"inventory.json",
			"orders.json",
			"promotions.json",
			"employees.json",
			"cashflow.json",
			"company.json",
		],
	},
	{
		code: "fnb",
		nameKey: "mer.system.industryPack.fnb.name",
		name: "Food & Beverage",
		industry: "fnb",
		descriptionKey: "mer.system.industryPack.fnb.description",
		description:
			"Restaurants and cafés: table service with kitchen tickets and recipe-driven stock, counter sales, delivery and shift-based staff.",
		recommendedModules: [
			"catalog",
			"catalog-inventory",
			"pos-sales",
			"fnb-kitchen",
			"customer-crm",
			"accounting",
			"marketing-automation",
			"delivery-cod",
			"hrm-payroll",
		],
		settings: {
			exchangeWindowDays: 0,
			freeShipThreshold: 300_000,
			tableServiceEnabled: true,
			kitchenTicketing: true,
			codEnabled: true,
			tradeInEnabled: false,
			installmentEnabled: false,
		},
		seedDatasets: ["categories.json", "products.json", "promotions.json"],
	},
	{
		code: "services",
		nameKey: "mer.system.industryPack.services.name",
		name: "Services & Booking",
		industry: "services",
		descriptionKey: "mer.system.industryPack.services.description",
		description:
			"Salons, clinics, repair and field services: sell time through bookings, remind customers, and follow up with warranty on the work done.",
		recommendedModules: [
			"services-booking",
			"customer-crm",
			"hrm-payroll",
			"performance",
			"accounting",
			"marketing-automation",
			"support-warranty",
		],
		settings: {
			exchangeWindowDays: 7,
			freeShipThreshold: 0,
			bookingReminderMinutes: 60,
			codEnabled: false,
			tradeInEnabled: false,
			installmentEnabled: true,
		},
		seedDatasets: ["customers.json", "employees.json", "promotions.json"],
	},
	{
		code: "fashion",
		nameKey: "mer.system.industryPack.fashion.name",
		name: "Thời trang",
		industry: "fashion",
		descriptionKey: "mer.system.industryPack.fashion.description",
		description:
			"Bán lẻ thời trang: biến thể size/màu, đổi trả theo mùa, bán đa kênh và khách hàng thân thiết.",
		recommendedModules: [
			"catalog",
			"product-pim",
			"catalog-inventory",
			"pos-sales",
			"omnichannel",
			"customer-crm",
			"marketing-automation",
			"delivery-cod",
			"accounting",
		],
		settings: {
			exchangeWindowDays: 15,
			freeShipThreshold: 500_000,
			sizeColorVariants: true,
			seasonalClearance: true,
			codEnabled: true,
		},
		seedDatasets: [
			"categories.json",
			"products.json",
			"customers.json",
			"promotions.json",
		],
	},
	{
		code: "pharmacy",
		nameKey: "mer.system.industryPack.pharmacy.name",
		name: "Nhà thuốc",
		industry: "pharmacy",
		descriptionKey: "mer.system.industryPack.pharmacy.description",
		description:
			"Nhà thuốc: quản lý lô/hạn dùng, cảnh báo sắp hết hạn, bán theo đơn và tra cứu tương tác cơ bản.",
		recommendedModules: [
			"catalog",
			"catalog-inventory",
			"pos-sales",
			"customer-crm",
			"purchasing",
			"accounting",
			"integrations-invoicing",
			"reporting-alerts",
		],
		settings: {
			exchangeWindowDays: 0,
			lotExpiryTracking: true,
			expiryAlertDays: 90,
			prescriptionRequired: true,
			codEnabled: false,
		},
		seedDatasets: ["categories.json", "products.json", "inventory.json"],
	},
	{
		code: "spa",
		nameKey: "mer.system.industryPack.spa.name",
		name: "Spa & làm đẹp",
		industry: "spa",
		descriptionKey: "mer.system.industryPack.spa.description",
		description:
			"Spa/salon: đặt lịch theo kỹ thuật viên, gói liệu trình, nhắc lịch và hoa hồng dịch vụ.",
		recommendedModules: [
			"services-booking",
			"customer-crm",
			"hrm-payroll",
			"performance",
			"pos-sales",
			"marketing-automation",
			"accounting",
		],
		settings: {
			bookingReminderMinutes: 120,
			treatmentPackages: true,
			commissionEnabled: true,
			codEnabled: false,
		},
		seedDatasets: ["customers.json", "employees.json", "promotions.json"],
	},
	{
		code: "building-materials",
		nameKey: "mer.system.industryPack.building-materials.name",
		name: "Vật liệu xây dựng",
		industry: "building-materials",
		descriptionKey: "mer.system.industryPack.building-materials.description",
		description:
			"Vật liệu xây dựng: báo giá theo công trình, giao hàng cồng kềnh, công nợ nhà thầu và chiết khấu theo khối lượng.",
		recommendedModules: [
			"catalog",
			"catalog-inventory",
			"b2b-sales",
			"purchasing",
			"advanced-warehouse",
			"logistics-fulfilment",
			"finance-receivables",
			"accounting",
		],
		settings: {
			exchangeWindowDays: 7,
			projectQuotation: true,
			contractorCredit: true,
			bulkyDelivery: true,
			codEnabled: true,
		},
		seedDatasets: [
			"categories.json",
			"products.json",
			"inventory.json",
			"customers.json",
		],
	},
	{
		code: "manufacturing",
		nameKey: "mer.system.industryPack.manufacturing.name",
		name: "Light Manufacturing",
		industry: "manufacturing",
		descriptionKey: "mer.system.industryPack.manufacturing.description",
		description:
			"Make-to-stock and make-to-order shops: BOMs, production orders with a quality gate, asset care and project-style costing.",
		recommendedModules: [
			"manufacturing-quality",
			"catalog-inventory",
			"purchasing",
			"advanced-warehouse",
			"accounting",
			"assets-maintenance",
			"projects-tasks",
			"hrm-payroll",
		],
		settings: {
			exchangeWindowDays: 0,
			freeShipThreshold: 0,
			qcRequired: true,
			depreciationDefaultMonths: 36,
			codEnabled: false,
			tradeInEnabled: false,
			installmentEnabled: false,
		},
		seedDatasets: ["products.json", "inventory.json", "employees.json"],
	},
];

export function findIndustryPack(code: string): IndustryPack | undefined {
	return INDUSTRY_PACKS.find((pack) => pack.code === code);
}
