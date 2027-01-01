import type { AuditStore } from "@mer/backend-platform";
import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertEnum,
	assertNumber,
	assertOptionalEmail,
	assertOptionalPhoneVN,
	assertString,
} from "@mer/backend-platform";
import type { IndustryPacksService } from "./industry-packs.service";

/**
 * UP26 P1 (DEC+ENT): 15-minute industry starter kit, legacy-data import
 * with an error preview, usage-threshold upgrade suggestions, per-store
 * industry feature toggles and per-industry report/document templates.
 * Import commit records the accepted dataset for the owning module's
 * importer; it never writes another module's master data directly.
 */
export interface Up26Store {
	up26List<T>(tenantId: string, kind: string): T[];
	up26Insert<T>(tenantId: string, kind: string, row: T): T;
	up26Update<T extends { id: string }>(
		tenantId: string,
		kind: string,
		row: T,
	): T;
}

const FEATURES: Record<string, string[]> = {
	fashion: ["size-color-variants", "seasonal-clearance", "exchange-15d"],
	pharmacy: ["lot-expiry-tracking", "expiry-alerts", "prescription-sale"],
	spa: ["treatment-packages", "technician-booking", "service-commission"],
	"building-materials": [
		"project-quotation",
		"contractor-credit",
		"bulky-delivery",
	],
	fnb: ["table-service", "kitchen-ticketing", "recipe-stock"],
	"retail-electronics": ["trade-in", "installments", "serial-warranty"],
	services: ["booking-reminders", "service-warranty"],
	manufacturing: ["bom-costing", "qc-gate"],
};

const TEMPLATES: Record<string, { reports: string[]; documents: string[] }> = {
	fashion: {
		reports: ["doanh-thu-theo-size-mau", "ton-kho-theo-mua"],
		documents: ["phieu-doi-tra", "tem-gia-khuyen-mai"],
	},
	pharmacy: {
		reports: ["thuoc-sap-het-han", "ban-theo-don"],
		documents: ["phieu-xuat-thuoc", "bien-ban-huy-thuoc-het-han"],
	},
	spa: {
		reports: ["lich-ky-thuat-vien", "goi-lieu-trinh-con-lai"],
		documents: ["the-lieu-trinh", "phieu-hen"],
	},
	"building-materials": {
		reports: ["cong-no-nha-thau", "giao-hang-theo-cong-trinh"],
		documents: ["bao-gia-cong-trinh", "phieu-giao-vat-tu"],
	},
	fnb: {
		reports: ["doanh-thu-theo-ban", "mon-ban-chay"],
		documents: ["phieu-bep", "hoa-don-ban"],
	},
};

interface ImportPreview {
	id: string;
	tenantId: string;
	source: string;
	entity: string;
	status: "previewed" | "committed";
	totalRows: number;
	validRows: Record<string, unknown>[];
	errors: { row: number; field: string; message: string }[];
	createdAt: number;
	committedAt?: number;
}

interface FeatureToggle {
	id: string;
	tenantId: string;
	storeId: string;
	packCode: string;
	feature: string;
	enabled: boolean;
	updatedAt: number;
}

export class IndustryPacksUp26Service {
	constructor(
		private readonly store: Up26Store,
		private readonly packs: IndustryPacksService,
		private readonly auditStore?: AuditStore,
	) {}
	private snapshot(value: unknown): Record<string, unknown> {
		if (!value || typeof value !== "object") return { value };
		const out: Record<string, unknown> = {};
		for (const [key, entry] of Object.entries(
			value as Record<string, unknown>,
		)) {
			if (
				[
					"tenantId",
					"createdAt",
					"updatedAt",
					"address",
					"name",
					"partnerName",
					"message",
					"text",
					"body",
					"content",
					"caption",
					"note",
					"reason",
					"description",
					"secret",
					"token",
					"password",
					"apiKey",
					"keyHash",
					"webhookUrl",
					"url",
					"qrPayload",
					"errors",
				].includes(key)
			)
				continue;
			if (key === "phone" && typeof entry === "string") {
				out.phoneLast4 = entry.slice(-4);
				continue;
			}
			if (key === "email") {
				out.hasEmail = Boolean(entry);
				continue;
			}
			if (key === "payload" && entry && typeof entry === "object") {
				out.payloadKeys = Object.keys(entry as Record<string, unknown>);
				continue;
			}
			if (key === "validRows" && Array.isArray(entry)) {
				out.validRowCount = entry.length;
				continue;
			}
			out[key] = entry;
		}
		return out;
	}

	private audit(
		tenantId: string,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
		actorId?: string,
	): void {
		this.auditStore?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: actorId ?? "",
			action,
			objectType: "industry-packs",
			objectId,
			module: "industry-packs",
			result,
			before,
			after,
		});
	}

	/** Starter kit: applies the pack and returns the 15-minute checklist. */
	starterKit(tenantId: string, code: string, actorId?: string) {
		const pack = this.packs.getPack(assertString(code, "code"));
		const application = this.packs.applyPack(tenantId, pack.code, {
			actorId,
		});
		const imports = this.store.up26List<ImportPreview>(
			tenantId,
			"import-previews",
		);
		const steps = [
			{
				code: "apply-pack",
				title: `Apply industry package ${pack.name}`,
				titleKey: "mer.system.industryPack.starterApplyPack",
				titleParams: { v0: pack.name },
				estimatedMinutes: 2,
				done: true,
			},
			{
				code: "import-data",
				title: "Migrate Excel/legacy software data (preview errors)",
				titleKey: "mer.system.industryPack.starterImportData",
				estimatedMinutes: 6,
				done: imports.some((entry) => entry.status === "committed"),
			},
			{
				code: "enable-features",
				title: "Enable industry-specific features for the store",
				titleKey: "mer.system.industryPack.starterEnableFeatures",
				estimatedMinutes: 3,
				done:
					this.store.up26List<FeatureToggle>(
						tenantId,
						"feature-toggles",
					).length > 0,
			},
			{
				code: "first-sale",
				title: "Sell a trial first order and print sample industry documents",
				titleKey: "mer.system.industryPack.starterFirstSale",
				estimatedMinutes: 4,
				done: false,
			},
		];
		return {
			packCode: pack.code,
			applicationId: application.id,
			enabledModules: application.enabledModules,
			features: FEATURES[pack.code] ?? [],
			templates: this.templates(pack.code),
			steps,
			totalEstimatedMinutes: steps.reduce(
				(sum, step) => sum + step.estimatedMinutes,
				0,
			),
		};
	}

	templates(code: string) {
		const pack = this.packs.getPack(assertString(code, "code"));
		return (
			TEMPLATES[pack.code] ?? {
				reports: ["doanh-thu-tong-hop"],
				documents: ["hoa-don-ban-hang"],
			}
		);
	}

	/** Validates legacy rows and stores the preview; nothing is imported yet. */
	previewImport(
		tenantId: string,
		input: { source?: string; entity: string; rows: unknown },
	) {
		const entity = assertEnum(input.entity, "entity", [
			"product",
			"customer",
			"inventory",
		] as const);
		if (!Array.isArray(input.rows) || input.rows.length === 0) {
			throw new ApiError(
				"IMPORT_ROWS_REQUIRED",
				"rows must be an array with at least one data row",
				400,
			);
		}
		if (input.rows.length > 5000) {
			throw new ApiError(
				"IMPORT_TOO_LARGE",
				"Each preview batch is limited to 5000 rows",
				400,
			);
		}
		const errors: ImportPreview["errors"] = [];
		const validRows: Record<string, unknown>[] = [];
		const seenSku = new Set<string>();
		input.rows.forEach((raw, index) => {
			const row = (raw ?? {}) as Record<string, unknown>;
			const rowErrors: ImportPreview["errors"] = [];
			const fail = (field: string, message: string) =>
				rowErrors.push({ row: index + 1, field, message });
			if (entity === "product" || entity === "inventory") {
				const sku = typeof row.sku === "string" ? row.sku.trim() : "";
				if (!sku) fail("sku", "Missing SKU code");
				else if (seenSku.has(sku.toLowerCase()))
					fail("sku", `SKU ${sku} is duplicated in the file`);
				else seenSku.add(sku.toLowerCase());
			}
			if (entity === "product") {
				if (typeof row.name !== "string" || !row.name.trim())
					fail("name", "Missing product name");
				if (
					typeof row.price !== "number" ||
					!Number.isFinite(row.price) ||
					row.price < 0
				)
					fail("price", "price must be a non-negative number");
			}
			if (entity === "inventory") {
				if (
					typeof row.quantity !== "number" ||
					!Number.isInteger(row.quantity) ||
					row.quantity < 0
				)
					fail(
						"quantity",
						"stock quantity must be a non-negative integer",
					);
			}
			if (entity === "customer") {
				if (typeof row.name !== "string" || !row.name.trim())
					fail("name", "Missing customer name");
				try {
					assertOptionalPhoneVN(row.phone, "phone");
				} catch {
					fail("phone", "Invalid phone number");
				}
				try {
					assertOptionalEmail(row.email, "email");
				} catch {
					fail("email", "Invalid email");
				}
				if (!row.phone && !row.email)
					fail(
						"phone",
						"The customer needs a phone number or an email",
					);
			}
			if (rowErrors.length > 0) errors.push(...rowErrors);
			else validRows.push(row);
		});
		const preview: ImportPreview = {
			id: randomUUID(),
			tenantId,
			source: input.source?.trim() || "excel",
			entity,
			status: "previewed",
			totalRows: input.rows.length,
			validRows,
			errors,
			createdAt: Date.now(),
		};
		this.store.up26Insert(tenantId, "import-previews", preview);
		this.audit(tenantId, "industry-packs.import-previewed", preview.id, {
			...this.snapshot(preview),
			validCount: validRows.length,
			errorCount: errors.length,
			errorFields: [...new Set(errors.map((e) => e.field))],
		});
		return {
			id: preview.id,
			entity,
			source: preview.source,
			status: preview.status,
			totalRows: preview.totalRows,
			validCount: validRows.length,
			errorCount: errors.length,
			errors,
		};
	}

	/** Accepts the valid rows of a preview for the owning module importer. */
	commitImport(tenantId: string, previewId: string) {
		const preview = this.store
			.up26List<ImportPreview>(tenantId, "import-previews")
			.find((entry) => entry.id === previewId);
		if (!preview)
			throw new ApiError(
				"IMPORT_PREVIEW_NOT_FOUND",
				"Preview not found",
				404,
			);
		if (preview.status === "committed") {
			this.audit(
				tenantId,
				"industry-packs.import-committed",
				preview.id,
				{ status: "committed", reasonCode: "IMPORT_ALREADY_COMMITTED" },
				{
					...this.snapshot(preview),
					validCount: preview.validRows.length,
					errorCount: preview.errors.length,
				},
				"denied",
			);
			throw new ApiError(
				"IMPORT_ALREADY_COMMITTED",
				"The preview has already been committed",
				409,
			);
		}
		if (preview.validRows.length === 0) {
			this.audit(
				tenantId,
				"industry-packs.import-committed",
				preview.id,
				{ status: "committed", reasonCode: "IMPORT_NO_VALID_ROWS" },
				{
					...this.snapshot(preview),
					validCount: 0,
					errorCount: preview.errors.length,
				},
				"denied",
			);
			throw new ApiError(
				"IMPORT_NO_VALID_ROWS",
				"There are no valid rows to migrate",
				400,
			);
		}
		const beforePreview = {
			...this.snapshot(preview),
			validCount: preview.validRows.length,
			errorCount: preview.errors.length,
		};
		preview.status = "committed";
		preview.committedAt = Date.now();
		this.store.up26Update(tenantId, "import-previews", preview);
		this.audit(
			tenantId,
			"industry-packs.import-committed",
			preview.id,
			{
				...this.snapshot(preview),
				validCount: preview.validRows.length,
				errorCount: preview.errors.length,
			},
			beforePreview,
		);
		return {
			id: preview.id,
			entity: preview.entity,
			status: preview.status,
			acceptedRows: preview.validRows.length,
			rejectedRows: preview.totalRows - preview.validRows.length,
			nextStep:
				"Valid data is ready for the owning module importer (catalog/CRM/inventory)",
		};
	}

	/** Upgrade hints when usage crosses the next tier's thresholds. */
	upgradeSuggestions(
		tenantId: string,
		usage: {
			ordersPerMonth?: number;
			products?: number;
			users?: number;
			branches?: number;
		},
	) {
		const orders = assertNumber(
			usage.ordersPerMonth ?? 0,
			"ordersPerMonth",
			{
				min: 0,
				integer: true,
			},
		);
		const products = assertNumber(usage.products ?? 0, "products", {
			min: 0,
			integer: true,
		});
		const users = assertNumber(usage.users ?? 0, "users", {
			min: 0,
			integer: true,
		});
		const branches = assertNumber(usage.branches ?? 1, "branches", {
			min: 1,
			integer: true,
		});
		const configuration = this.packs.getTenantConfiguration(tenantId);
		const suggestions: {
			code: string;
			title: string;
			reason: string;
			threshold: number;
			current: number;
		}[] = [];
		const add = (
			code: string,
			title: string,
			current: number,
			threshold: number,
			reason: string,
		) => {
			if (current >= threshold)
				suggestions.push({ code, title, reason, threshold, current });
		};
		add(
			"omnichannel",
			"Enable multichannel selling",
			orders,
			1000,
			"Orders/month already exceed the single-channel selling threshold",
		);
		add(
			"advanced-warehouse",
			"Upgrade to advanced warehouse",
			products,
			5000,
			"Large categories need warehouse locations and zone-based stock counts",
		);
		add(
			"hrm-payroll",
			"Enable HR & payroll",
			users,
			10,
			"Teams of 10+ people should automate attendance/payroll",
		);
		add(
			"multi-company",
			"Manage multiple branches/legal entities",
			branches,
			2,
			"From 2 branches, consolidated reporting and per-unit permissions are needed",
		);
		return {
			tenantId,
			appliedPacks: configuration.applications.map((a) => a.packCode),
			usage: { ordersPerMonth: orders, products, users, branches },
			suggestions,
		};
	}

	setFeature(
		tenantId: string,
		input: {
			storeId: string;
			packCode: string;
			feature: string;
			enabled: boolean;
		},
	) {
		const pack = this.packs.getPack(
			assertString(input.packCode, "packCode"),
		);
		const storeId = assertString(input.storeId, "storeId");
		const feature = assertString(input.feature, "feature");
		if (!(FEATURES[pack.code] ?? []).includes(feature)) {
			this.audit(
				tenantId,
				"industry-packs.feature-set",
				storeId,
				{
					storeId,
					packCode: pack.code,
					feature,
					enabled: input.enabled,
					reasonCode: "FEATURE_NOT_IN_PACK",
				},
				{
					packCode: pack.code,
					availableFeatures: FEATURES[pack.code] ?? [],
				},
				"denied",
			);
			throw new ApiError(
				"FEATURE_NOT_IN_PACK",
				`Feature ${feature} is not included in the package ${pack.code}`,
				400,
				{ available: FEATURES[pack.code] ?? [] },
			);
		}
		if (typeof input.enabled !== "boolean")
			throw new ApiError(
				"FEATURE_ENABLED_INVALID",
				"enabled must be a boolean",
				400,
			);
		const existing = this.store
			.up26List<FeatureToggle>(tenantId, "feature-toggles")
			.find(
				(entry) =>
					entry.storeId === storeId &&
					entry.packCode === pack.code &&
					entry.feature === feature,
			);
		const toggle: FeatureToggle = existing ?? {
			id: randomUUID(),
			tenantId,
			storeId,
			packCode: pack.code,
			feature,
			enabled: input.enabled,
			updatedAt: Date.now(),
		};
		const beforeToggle = existing ? this.snapshot(existing) : undefined;
		toggle.enabled = input.enabled;
		toggle.updatedAt = Date.now();
		this.store.up26Update(tenantId, "feature-toggles", toggle);
		this.audit(
			tenantId,
			"industry-packs.feature-set",
			toggle.id,
			this.snapshot(toggle),
			beforeToggle,
		);
		return toggle;
	}

	listFeatures(tenantId: string, storeId?: string) {
		return this.store
			.up26List<FeatureToggle>(tenantId, "feature-toggles")
			.filter((entry) => !storeId || entry.storeId === storeId);
	}
}
