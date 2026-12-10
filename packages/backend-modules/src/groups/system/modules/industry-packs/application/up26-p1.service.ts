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
	) {}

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
				title: `Áp gói ngành ${pack.name}`,
				estimatedMinutes: 2,
				done: true,
			},
			{
				code: "import-data",
				title: "Chuyển dữ liệu Excel/phần mềm cũ (xem trước lỗi)",
				estimatedMinutes: 6,
				done: imports.some((entry) => entry.status === "committed"),
			},
			{
				code: "enable-features",
				title: "Bật tính năng riêng ngành cho gian hàng",
				estimatedMinutes: 3,
				done:
					this.store.up26List<FeatureToggle>(
						tenantId,
						"feature-toggles",
					).length > 0,
			},
			{
				code: "first-sale",
				title: "Bán thử đơn đầu tiên và in chứng từ mẫu ngành",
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
				"rows phải là mảng có ít nhất một dòng dữ liệu",
				400,
			);
		}
		if (input.rows.length > 5000) {
			throw new ApiError(
				"IMPORT_TOO_LARGE",
				"Mỗi đợt xem trước tối đa 5000 dòng",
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
				if (!sku) fail("sku", "Thiếu mã SKU");
				else if (seenSku.has(sku.toLowerCase()))
					fail("sku", `SKU ${sku} trùng trong file`);
				else seenSku.add(sku.toLowerCase());
			}
			if (entity === "product") {
				if (typeof row.name !== "string" || !row.name.trim())
					fail("name", "Thiếu tên sản phẩm");
				if (
					typeof row.price !== "number" ||
					!Number.isFinite(row.price) ||
					row.price < 0
				)
					fail("price", "Giá phải là số không âm");
			}
			if (entity === "inventory") {
				if (
					typeof row.quantity !== "number" ||
					!Number.isInteger(row.quantity) ||
					row.quantity < 0
				)
					fail("quantity", "Số lượng tồn phải là số nguyên không âm");
			}
			if (entity === "customer") {
				if (typeof row.name !== "string" || !row.name.trim())
					fail("name", "Thiếu tên khách hàng");
				try {
					assertOptionalPhoneVN(row.phone, "phone");
				} catch {
					fail("phone", "Số điện thoại không hợp lệ");
				}
				try {
					assertOptionalEmail(row.email, "email");
				} catch {
					fail("email", "Email không hợp lệ");
				}
				if (!row.phone && !row.email)
					fail("phone", "Khách hàng cần số điện thoại hoặc email");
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
				"Không tìm thấy bản xem trước",
				404,
			);
		if (preview.status === "committed")
			throw new ApiError(
				"IMPORT_ALREADY_COMMITTED",
				"Bản xem trước đã được chốt",
				409,
			);
		if (preview.validRows.length === 0)
			throw new ApiError(
				"IMPORT_NO_VALID_ROWS",
				"Không có dòng hợp lệ để chuyển dữ liệu",
				400,
			);
		preview.status = "committed";
		preview.committedAt = Date.now();
		this.store.up26Update(tenantId, "import-previews", preview);
		return {
			id: preview.id,
			entity: preview.entity,
			status: preview.status,
			acceptedRows: preview.validRows.length,
			rejectedRows: preview.totalRows - preview.validRows.length,
			nextStep:
				"Dữ liệu hợp lệ đã sẵn sàng cho bộ nhập của module sở hữu (catalog/CRM/kho)",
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
			"Bật bán đa kênh",
			orders,
			1000,
			"Đơn/tháng đã vượt ngưỡng bán một kênh",
		);
		add(
			"advanced-warehouse",
			"Nâng cấp kho nâng cao",
			products,
			5000,
			"Danh mục lớn cần vị trí kho và kiểm kê theo khu",
		);
		add(
			"hrm-payroll",
			"Bật nhân sự & lương",
			users,
			10,
			"Đội ngũ từ 10 người nên chấm công/tính lương tự động",
		);
		add(
			"multi-company",
			"Quản lý đa chi nhánh/pháp nhân",
			branches,
			2,
			"Từ 2 chi nhánh cần báo cáo hợp nhất và phân quyền từng đơn vị",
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
		if (!(FEATURES[pack.code] ?? []).includes(feature))
			throw new ApiError(
				"FEATURE_NOT_IN_PACK",
				`Tính năng ${feature} không thuộc gói ${pack.code}`,
				400,
				{ available: FEATURES[pack.code] ?? [] },
			);
		if (typeof input.enabled !== "boolean")
			throw new ApiError(
				"FEATURE_ENABLED_INVALID",
				"enabled phải là boolean",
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
		toggle.enabled = input.enabled;
		toggle.updatedAt = Date.now();
		this.store.up26Update(tenantId, "feature-toggles", toggle);
		return toggle;
	}

	listFeatures(tenantId: string, storeId?: string) {
		return this.store
			.up26List<FeatureToggle>(tenantId, "feature-toggles")
			.filter((entry) => !storeId || entry.storeId === storeId);
	}
}
