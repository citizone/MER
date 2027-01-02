import type { AuditStore } from "@mer/backend-platform";
import { randomUUID } from "node:crypto";
import { ApiError, assertNumber, assertString, applyRate, divideTo } from "@mer/backend-platform";
import type { ManufacturingQualityService } from "./manufacturing-quality.service";
import type { Up26Store } from "../../../../system/modules/industry-packs/application/up26-p1.service";

/**
 * UP26 P1 (MRP): multi-level BOM explosion with substitute materials
 * and real-time unit costing, capacity-balanced production planning
 * over the real production orders, and finished-lot traceability back
 * to raw-material lots.
 */
interface LotTrace {
	id: string;
	tenantId: string;
	finishedLot: string;
	productSku: string;
	productionOrderId?: string;
	materials: { sku: string; lot: string; quantity: number }[];
	createdAt: number;
}

export class ManufacturingUp26Service {
	constructor(
		private readonly store: Up26Store,
		private readonly manufacturing: ManufacturingQualityService,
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
					"qrPayload",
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
			objectType: "manufacturing-quality",
			objectId,
			module: "manufacturing-quality",
			result,
			before,
			after,
		});
	}

	/**
	 * Explodes a BOM recursively: a line whose SKU has its own active
	 * BOM is a sub-assembly and expands further. Substitutes swap a
	 * material SKU (with a quantity factor); prices give real-time cost.
	 */
	explodeBom(
		tenantId: string,
		input: {
			productSku: string;
			quantity?: number;
			materialPrices?: Record<string, number>;
			substitutes?: Record<string, { sku: string; factor?: number }>;
		},
	) {
		const productSku = assertString(input.productSku, "productSku");
		const quantity = assertNumber(input.quantity ?? 1, "quantity", {
			min: 0.0001,
		});
		const boms = this.manufacturing
			.listBoms(tenantId)
			.filter((bom) => bom.active);
		const bySku = new Map(boms.map((bom) => [bom.productSku, bom]));
		if (!bySku.has(productSku))
			throw new ApiError(
				"BOM_NOT_FOUND",
				`No active norm for ${productSku}`,
				404,
			);
		const requirements = new Map<
			string,
			{
				sku: string;
				quantity: number;
				level: number;
				substitutedFrom?: string;
			}
		>();
		const walk = (
			sku: string,
			factor: number,
			level: number,
			path: string[],
		) => {
			if (path.includes(sku))
				throw new ApiError(
					"BOM_CYCLE",
					`Circular norm: ${[...path, sku].join(" → ")}`,
					400,
				);
			const bom = bySku.get(sku);
			if (!bom) return;
			for (const line of bom.lines) {
				const substitute = input.substitutes?.[line.sku];
				const effectiveSku = substitute?.sku ?? line.sku;
				const effectiveQty =
					line.quantity * factor * (substitute?.factor ?? 1);
				if (bySku.has(effectiveSku) && !substitute) {
					walk(effectiveSku, effectiveQty, level + 1, [...path, sku]);
				} else {
					const existing = requirements.get(effectiveSku);
					if (existing) existing.quantity += effectiveQty;
					else
						requirements.set(effectiveSku, {
							sku: effectiveSku,
							quantity: effectiveQty,
							level,
							substitutedFrom: substitute ? line.sku : undefined,
						});
				}
			}
		};
		walk(productSku, quantity, 1, []);
		const lines = [...requirements.values()].map((line) => {
			const unitPrice = input.materialPrices?.[line.sku];
			return {
				...line,
				quantity: Math.round(line.quantity * 10000) / 10000,
				unitPrice,
				lineCost:
					unitPrice === undefined
						? undefined
						: applyRate(unitPrice, line.quantity),
			};
		});
		const priced = lines.filter((line) => line.lineCost !== undefined);
		const totalCost = priced.reduce(
			(sum, line) => sum + (line.lineCost ?? 0),
			0,
		);
		return {
			productSku,
			quantity,
			lines,
			totalMaterialCost: totalCost,
			unitMaterialCost: divideTo(totalCost, quantity),
			unpricedSkus: lines
				.filter((line) => line.unitPrice === undefined)
				.map((line) => line.sku),
		};
	}

	/**
	 * Capacity-balanced plan: planned production orders are scheduled
	 * day by day against machine capacity (units/day), earliest due
	 * first; overload days and completion dates are reported.
	 */
	productionPlan(
		tenantId: string,
		input: {
			capacityPerDay: number;
			startDate?: string;
			dueDates?: Record<string, string>;
		},
	) {
		const capacity = assertNumber(input.capacityPerDay, "capacityPerDay", {
			min: 1,
			integer: true,
		});
		const orders = this.manufacturing
			.listOrders(
				tenantId,
				{ status: "planned" },
				{ page: 1, pageSize: 200 },
			)
			.items.sort((a, b) => {
				const dueA = input.dueDates?.[a.id] ?? "9999-12-31";
				const dueB = input.dueDates?.[b.id] ?? "9999-12-31";
				return dueA < dueB
					? -1
					: dueA > dueB
						? 1
						: a.createdAt - b.createdAt;
			});
		const start = input.startDate
			? new Date(`${input.startDate}T00:00:00`)
			: new Date(new Date().toDateString());
		if (Number.isNaN(start.getTime()))
			throw new ApiError(
				"PLAN_START_INVALID",
				"startDate must be in the form YYYY-MM-DD",
				400,
			);
		let dayOffset = 0;
		let remainingToday = capacity;
		const schedule = orders.map((order) => {
			let left = order.plannedQuantity;
			const startOffset = dayOffset;
			while (left > 0) {
				const take = Math.min(left, remainingToday);
				left -= take;
				remainingToday -= take;
				if (remainingToday === 0 && left > 0) {
					dayOffset += 1;
					remainingToday = capacity;
				}
			}
			const finish = new Date(start);
			finish.setDate(finish.getDate() + dayOffset);
			const begin = new Date(start);
			begin.setDate(begin.getDate() + startOffset);
			const due = input.dueDates?.[order.id];
			return {
				orderId: order.id,
				number: order.number,
				productSku: order.productSku,
				plannedQuantity: order.plannedQuantity,
				startDate: isoDate(begin),
				finishDate: isoDate(finish),
				dueDate: due,
				late: due !== undefined && isoDate(finish) > due,
			};
		});
		const totalUnits = orders.reduce(
			(sum, order) => sum + order.plannedQuantity,
			0,
		);
		return {
			capacityPerDay: capacity,
			orderCount: orders.length,
			totalUnits,
			workingDaysNeeded: Math.ceil(totalUnits / capacity),
			lateCount: schedule.filter((entry) => entry.late).length,
			schedule,
		};
	}

	registerLotTrace(
		tenantId: string,
		input: {
			finishedLot: string;
			productSku: string;
			productionOrderId?: string;
			materials: { sku: string; lot: string; quantity: number }[];
		},
	) {
		if (!Array.isArray(input.materials) || input.materials.length === 0)
			throw new ApiError(
				"LOT_MATERIALS_REQUIRED",
				"Required: declare lot-based materials for the finished product",
				400,
			);
		if (input.productionOrderId)
			this.manufacturing.getOrder(tenantId, input.productionOrderId);
		const trace: LotTrace = {
			id: randomUUID(),
			tenantId,
			finishedLot: assertString(input.finishedLot, "finishedLot"),
			productSku: assertString(input.productSku, "productSku"),
			productionOrderId: input.productionOrderId,
			materials: input.materials.map((material) => ({
				sku: assertString(material.sku, "materials[].sku"),
				lot: assertString(material.lot, "materials[].lot"),
				quantity: assertNumber(
					material.quantity,
					"materials[].quantity",
					{
						min: 0.0001,
					},
				),
			})),
			createdAt: Date.now(),
		};
		this.store.up26Insert(tenantId, "lot-traces", trace);
		this.audit(
			tenantId,
			"manufacturing-quality.lot-trace-registered",
			trace.id,
			this.snapshot(trace),
		);
		return trace;
	}

	/** Backward trace: finished lot → raw-material lots. */
	traceFinishedLot(tenantId: string, finishedLot: string) {
		const trace = this.traces(tenantId).find(
			(entry) => entry.finishedLot === finishedLot,
		);
		if (!trace)
			throw new ApiError(
				"LOT_NOT_FOUND",
				"Not found: finished product lot",
				404,
			);
		return trace;
	}

	/** Forward trace: raw-material lot → affected finished lots (recall). */
	traceMaterialLot(tenantId: string, materialLot: string) {
		const affected = this.traces(tenantId).filter((entry) =>
			entry.materials.some((material) => material.lot === materialLot),
		);
		return {
			materialLot,
			affectedCount: affected.length,
			finishedLots: affected.map((entry) => ({
				finishedLot: entry.finishedLot,
				productSku: entry.productSku,
				productionOrderId: entry.productionOrderId,
			})),
		};
	}

	private traces(tenantId: string) {
		return this.store.up26List<LotTrace>(tenantId, "lot-traces");
	}
}

function isoDate(date: Date) {
	const pad = (value: number) => String(value).padStart(2, "0");
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
