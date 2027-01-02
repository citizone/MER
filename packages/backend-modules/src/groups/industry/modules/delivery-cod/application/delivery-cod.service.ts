import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertNonEmptyString,
	createCorrelationId,
	paginate,
	parsePageQuery,
	normalizeSearchText,
	roundTo,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { HrmPayrollService } from "../../../../people/modules/hrm-payroll/public";
import type {
	CodRemittance,
	CodSummary,
	Delivery,
	DeliveryFeeTable,
	DeliverySlaWindow,
	DeliverySourceType,
	DeliveryStatus,
} from "../domain/delivery-cod";
import type { DeliveryCodStore } from "./delivery-cod-store";

export interface DeliveryCodServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	hrm?: HrmPayrollService;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

const SOURCE_TYPES: readonly DeliverySourceType[] = [
	"pos-order",
	"b2b-order",
	"omni-order",
];

function assertMoney(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
		throw new ApiError(
			"INVALID_AMOUNT",
			`${field} must be a non-negative integer amount (VND)`,
			400,
		);
	}
	return value;
}

function shipperMatches(
	delivery: Delivery,
	shipper: { shipperId?: string; shipperName?: string },
): boolean {
	if (shipper.shipperId !== undefined) {
		return delivery.shipperId === shipper.shipperId;
	}
	if (shipper.shipperName !== undefined) {
		return (
			normalizeSearchText(delivery.shipperName) ===
			normalizeSearchText(shipper.shipperName)
		);
	}
	return false;
}

/**
 * Delivery & COD application service (LOG). A delivery never owns
 * the sale — it references a POS, B2B or omnichannel order and drives
 * the transport lifecycle around it. Delivery is also the COD moment:
 * a successful drop on a COD order flips the cash to "collected" in
 * the shipper's hands, and remittances reconcile what the shipper
 * hands back against what the deliveries say they collected.
 */
export class DeliveryCodService {
	constructor(
		private readonly store: DeliveryCodStore,
		private readonly deps: DeliveryCodServiceDeps = {},
	) {}

	// ── Deliveries ──────────────────────────────────────────────────────

	createDelivery(
		tenantId: string,
		input: {
			sourceType: DeliverySourceType;
			sourceId: string;
			address: string;
			shippingFee?: number;
			codAmount?: number;
			shipperId?: string;
			shipperName?: string;
		},
		options: CallOptions = {},
	): Delivery {
		if (!SOURCE_TYPES.includes(input.sourceType)) {
			throw new ApiError(
				"INVALID_SOURCE_TYPE",
				"sourceType must be pos-order, b2b-order or omni-order",
				400,
			);
		}
		const sourceId = assertNonEmptyString(input.sourceId, "sourceId");
		const address = assertNonEmptyString(input.address, "address");
		const shippingFee = assertMoney(input.shippingFee ?? 0, "shippingFee");
		const codAmount = assertMoney(input.codAmount ?? 0, "codAmount");
		if (input.shipperId) this.assertShipper(tenantId, input.shipperId);
		const now = Date.now();
		const sequence = this.store.nextDeliverySequence(tenantId);
		const delivery: Delivery = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			number: `DL-${String(sequence).padStart(4, "0")}`,
			sourceType: input.sourceType,
			sourceId,
			shipperId: input.shipperId,
			shipperName: input.shipperName,
			address,
			shippingFee,
			codAmount,
			status: "created",
			codStatus: codAmount > 0 ? "pending" : "none",
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertDelivery(delivery);
		this.audit(
			tenantId,
			options,
			"delivery-cod.delivery-created",
			delivery.id,
			this.deliverySnapshot(delivery),
		);
		return delivery;
	}

	listDeliveries(
		tenantId: string,
		filter: {
			sourceType?: DeliverySourceType;
			sourceId?: string;
			status?: DeliveryStatus;
			shipperId?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<Delivery> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listDeliveries(tenantId)
			.filter((delivery) => {
				if (
					filter.sourceType !== undefined &&
					delivery.sourceType !== filter.sourceType
				)
					return false;
				if (
					filter.sourceId !== undefined &&
					delivery.sourceId !== filter.sourceId
				)
					return false;
				if (
					filter.status !== undefined &&
					delivery.status !== filter.status
				)
					return false;
				if (
					filter.shipperId !== undefined &&
					delivery.shipperId !== filter.shipperId
				)
					return false;
				return true;
			})
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getDelivery(tenantId: string, deliveryId: string): Delivery {
		const delivery = this.store.findDelivery(tenantId, deliveryId);
		if (!delivery) {
			throw new ApiError("DELIVERY_NOT_FOUND", "Delivery not found", 404);
		}
		return delivery;
	}

	assignShipper(
		tenantId: string,
		deliveryId: string,
		input: { shipperId?: string; shipperName?: string },
		options: CallOptions = {},
	): Delivery {
		const delivery = this.getDelivery(tenantId, deliveryId);
		if (delivery.status !== "created" && delivery.status !== "picked") {
			this.auditDenied(
				tenantId,
				options,
				"delivery-cod.shipper-assigned",
				delivery,
				"DELIVERY_NOT_ASSIGNABLE",
				{ shipperId: input.shipperId, shipperName: input.shipperName },
			);
			throw new ApiError(
				"DELIVERY_NOT_ASSIGNABLE",
				`Delivery in status ${delivery.status} cannot be reassigned`,
				409,
				{ deliveryId, status: delivery.status },
			);
		}
		if (!input.shipperId && !input.shipperName) {
			throw new ApiError(
				"SHIPPER_REQUIRED",
				"shipperId or shipperName is required",
				400,
			);
		}
		if (input.shipperId) this.assertShipper(tenantId, input.shipperId);
		const updated: Delivery = {
			...delivery,
			shipperId: input.shipperId,
			shipperName: input.shipperName,
			updatedAt: Date.now(),
		};
		this.store.updateDelivery(updated);
		this.audit(
			tenantId,
			options,
			"delivery-cod.shipper-assigned",
			updated.id,
			this.deliverySnapshot(updated),
			this.deliverySnapshot(delivery),
		);
		return updated;
	}

	markPicked(
		tenantId: string,
		deliveryId: string,
		options: CallOptions = {},
	): Delivery {
		const delivery = this.getDelivery(tenantId, deliveryId);
		if (delivery.status !== "created") {
			this.auditDenied(
				tenantId,
				options,
				"delivery-cod.picked",
				delivery,
				"DELIVERY_NOT_PICKABLE",
			);
			throw new ApiError(
				"DELIVERY_NOT_PICKABLE",
				`Delivery in status ${delivery.status} cannot be picked up`,
				409,
				{ deliveryId, status: delivery.status },
			);
		}
		const updated: Delivery = {
			...delivery,
			status: "picked",
			pickedAt: Date.now(),
			updatedAt: Date.now(),
		};
		this.store.updateDelivery(updated);
		this.audit(
			tenantId,
			options,
			"delivery-cod.picked",
			updated.id,
			this.deliverySnapshot(updated),
			this.deliverySnapshot(delivery),
		);
		return updated;
	}

	markDispatched(
		tenantId: string,
		deliveryId: string,
		options: CallOptions = {},
	): Delivery {
		const delivery = this.getDelivery(tenantId, deliveryId);
		if (delivery.status !== "picked") {
			this.auditDenied(
				tenantId,
				options,
				"delivery-cod.dispatched",
				delivery,
				"DELIVERY_NOT_DISPATCHABLE",
			);
			throw new ApiError(
				"DELIVERY_NOT_DISPATCHABLE",
				`Delivery in status ${delivery.status} cannot be dispatched`,
				409,
				{ deliveryId, status: delivery.status },
			);
		}
		const updated: Delivery = {
			...delivery,
			status: "in-transit",
			updatedAt: Date.now(),
		};
		this.store.updateDelivery(updated);
		this.audit(
			tenantId,
			options,
			"delivery-cod.dispatched",
			updated.id,
			this.deliverySnapshot(updated),
			this.deliverySnapshot(delivery),
		);
		return updated;
	}

	/**
	 * A successful delivery records its proof (who received the goods,
	 * when) and, on a COD order, flips the cash to collected in the
	 * shipper's hands. Delivering twice returns the delivery
	 * untouched, so neither event can fire twice.
	 */
	markDelivered(
		tenantId: string,
		deliveryId: string,
		input: { receiverName: string; note?: string },
		options: CallOptions = {},
	): Delivery {
		const delivery = this.getDelivery(tenantId, deliveryId);
		if (delivery.status === "delivered") return delivery;
		if (delivery.status !== "in-transit") {
			this.auditDenied(
				tenantId,
				options,
				"delivery-cod.delivered",
				delivery,
				"DELIVERY_NOT_DELIVERABLE",
			);
			throw new ApiError(
				"DELIVERY_NOT_DELIVERABLE",
				`Delivery in status ${delivery.status} cannot be delivered`,
				409,
				{ deliveryId, status: delivery.status },
			);
		}
		const receiverName = assertNonEmptyString(
			input.receiverName,
			"receiverName",
		);
		const now = Date.now();
		const correlationId = options.correlationId ?? createCorrelationId();
		const updated: Delivery = {
			...delivery,
			status: "delivered",
			deliveredAt: now,
			proof: { receiverName, receivedAt: now, note: input.note },
			codStatus: delivery.codAmount > 0 ? "collected" : "none",
			updatedAt: now,
		};
		this.store.updateDelivery(updated);
		if (options.emitSideEffects !== false) {
			this.audit(
				tenantId,
				options,
				"delivery-cod.delivered",
				updated.id,
				this.deliverySnapshot(updated),
				this.deliverySnapshot(delivery),
			);
			this.deps.outbox?.append({
				eventId: `log.delivery-completed:${updated.id}`,
				type: "log.delivery-completed",
				tenantId: updated.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					deliveryId: updated.id,
					sourceType: updated.sourceType,
					sourceId: updated.sourceId,
					codAmount: updated.codAmount,
				},
			});
			if (updated.codAmount > 0) {
				this.deps.outbox?.append({
					eventId: `log.cod-collected:${updated.id}`,
					type: "log.cod-collected",
					tenantId: updated.tenantId,
					correlationId,
					actorId: options.actorId,
					payload: {
						deliveryId: updated.id,
						shipperId: updated.shipperId,
						amount: updated.codAmount,
					},
				});
			}
		}
		return updated;
	}

	markFailed(
		tenantId: string,
		deliveryId: string,
		input: { reason: string },
		options: CallOptions = {},
	): Delivery {
		const delivery = this.getDelivery(tenantId, deliveryId);
		if (delivery.status !== "picked" && delivery.status !== "in-transit") {
			this.auditDenied(
				tenantId,
				options,
				"delivery-cod.failed",
				delivery,
				"DELIVERY_NOT_FAILABLE",
			);
			throw new ApiError(
				"DELIVERY_NOT_FAILABLE",
				`Delivery in status ${delivery.status} cannot be marked failed`,
				409,
				{ deliveryId, status: delivery.status },
			);
		}
		const updated: Delivery = {
			...delivery,
			status: "failed",
			failureReason: assertNonEmptyString(input.reason, "reason"),
			updatedAt: Date.now(),
		};
		this.store.updateDelivery(updated);
		this.audit(
			tenantId,
			options,
			"delivery-cod.failed",
			updated.id,
			this.deliverySnapshot(updated),
			this.deliverySnapshot(delivery),
		);
		return updated;
	}

	markReturned(
		tenantId: string,
		deliveryId: string,
		options: CallOptions = {},
	): Delivery {
		const delivery = this.getDelivery(tenantId, deliveryId);
		if (delivery.status !== "failed" && delivery.status !== "in-transit") {
			this.auditDenied(
				tenantId,
				options,
				"delivery-cod.returned",
				delivery,
				"DELIVERY_NOT_RETURNABLE",
			);
			throw new ApiError(
				"DELIVERY_NOT_RETURNABLE",
				`Delivery in status ${delivery.status} cannot be marked returned`,
				409,
				{ deliveryId, status: delivery.status },
			);
		}
		const updated: Delivery = {
			...delivery,
			status: "returned",
			updatedAt: Date.now(),
		};
		this.store.updateDelivery(updated);
		this.audit(
			tenantId,
			options,
			"delivery-cod.returned",
			updated.id,
			this.deliverySnapshot(updated),
			this.deliverySnapshot(delivery),
		);
		return updated;
	}

	// ── COD reconciliation ──────────────────────────────────────────────

	getCodSummary(
		tenantId: string,
		shipper: { shipperId?: string; shipperName?: string },
	): CodSummary {
		const deliveries = this.store
			.listDeliveries(tenantId)
			.filter((delivery) => shipperMatches(delivery, shipper));
		let collected = 0;
		let remitted = 0;
		for (const delivery of deliveries) {
			if (delivery.codStatus === "collected") {
				collected += delivery.codAmount;
			} else if (delivery.codStatus === "remitted") {
				collected += delivery.codAmount;
				remitted += delivery.codAmount;
			}
		}
		return {
			shipperId: shipper.shipperId,
			shipperName: shipper.shipperName,
			collected,
			remitted,
			outstanding: collected - remitted,
			deliveryCount: deliveries.length,
		};
	}

	/**
	 * Records one remittance: the shipper hands back the COD cash for
	 * a set of deliveries. Every listed delivery must be in the
	 * collected state for this shipper; the recorded difference
	 * (remitted - expected) is what the reconciliation must explain.
	 */
	createRemittance(
		tenantId: string,
		input: {
			shipperId?: string;
			shipperName?: string;
			deliveryIds: string[];
			remittedAmount: number;
		},
		options: CallOptions = {},
	): CodRemittance {
		if (!input.shipperId && !input.shipperName) {
			throw new ApiError(
				"SHIPPER_REQUIRED",
				"shipperId or shipperName is required",
				400,
			);
		}
		if (
			!Array.isArray(input.deliveryIds) ||
			input.deliveryIds.length === 0
		) {
			throw new ApiError(
				"REMITTANCE_EMPTY",
				"A remittance needs at least one delivery",
				400,
			);
		}
		const remittedAmount = assertMoney(
			input.remittedAmount,
			"remittedAmount",
		);
		const deliveries = input.deliveryIds.map((deliveryId) => {
			const delivery = this.getDelivery(tenantId, deliveryId);
			if (!shipperMatches(delivery, input)) {
				this.auditDenied(
					tenantId,
					options,
					"delivery-cod.cod-remitted",
					delivery,
					"DELIVERY_SHIPPER_MISMATCH",
					{ shipperId: input.shipperId, remittedAmount },
				);
				throw new ApiError(
					"DELIVERY_SHIPPER_MISMATCH",
					"Delivery does not belong to this shipper",
					409,
					{ deliveryId },
				);
			}
			if (delivery.codStatus !== "collected") {
				this.auditDenied(
					tenantId,
					options,
					"delivery-cod.cod-remitted",
					delivery,
					"COD_NOT_COLLECTED",
					{ remittedAmount },
				);
				throw new ApiError(
					"COD_NOT_COLLECTED",
					"Only collected COD can be remitted",
					409,
					{ deliveryId, codStatus: delivery.codStatus },
				);
			}
			return delivery;
		});
		const expectedAmount = deliveries.reduce(
			(sum, delivery) => sum + delivery.codAmount,
			0,
		);
		const remittance: CodRemittance = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			shipperId: input.shipperId,
			shipperName: input.shipperName,
			deliveryIds: [...input.deliveryIds],
			expectedAmount,
			remittedAmount,
			difference: remittedAmount - expectedAmount,
			createdAt: Date.now(),
		};
		for (const delivery of deliveries) {
			this.store.updateDelivery({
				...delivery,
				codStatus: "remitted",
				updatedAt: Date.now(),
			});
		}
		this.store.insertRemittance(remittance);
		this.audit(
			tenantId,
			options,
			"delivery-cod.cod-remitted",
			remittance.id,
			{
				shipperId: remittance.shipperId,
				shipperName: remittance.shipperName,
				deliveryIds: remittance.deliveryIds,
				expectedAmount,
				remittedAmount,
				difference: remittance.difference,
				codStatus: "remitted",
			},
			{
				deliveryIds: remittance.deliveryIds,
				codStatus: "collected",
				expectedAmount,
			},
		);
		return remittance;
	}

	listRemittances(
		tenantId: string,
		filter: { shipperId?: string; shipperName?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<CodRemittance> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listRemittances(tenantId)
			.filter((remittance) => {
				if (
					filter.shipperId !== undefined &&
					remittance.shipperId !== filter.shipperId
				)
					return false;
				if (
					filter.shipperName !== undefined &&
					normalizeSearchText(remittance.shipperName) !==
						normalizeSearchText(filter.shipperName)
				)
					return false;
				return true;
			})
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	// ── Fee tables & SLA windows (GAP-10) ───────────────────────────────

	createFeeTable(
		tenantId: string,
		input: {
			name: string;
			zone: string;
			minDistanceKm: number;
			maxDistanceKm: number;
			minOrderValue?: number;
			maxOrderValue?: number;
			baseFee: number;
			perKmFee?: number;
			bulkySurcharge?: number;
		},
		options: CallOptions = {},
	): DeliveryFeeTable {
		const now = Date.now();
		const row: DeliveryFeeTable = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			name: assertNonEmptyString(input.name, "name"),
			zone: assertNonEmptyString(input.zone, "zone"),
			minDistanceKm: input.minDistanceKm,
			maxDistanceKm: input.maxDistanceKm,
			minOrderValue: assertMoney(
				input.minOrderValue ?? 0,
				"minOrderValue",
			),
			maxOrderValue:
				input.maxOrderValue !== undefined
					? assertMoney(input.maxOrderValue, "maxOrderValue")
					: undefined,
			baseFee: assertMoney(input.baseFee, "baseFee"),
			perKmFee: input.perKmFee ?? 0,
			bulkySurcharge: assertMoney(
				input.bulkySurcharge ?? 0,
				"bulkySurcharge",
			),
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		if (
			!Number.isFinite(row.minDistanceKm) ||
			!Number.isFinite(row.maxDistanceKm) ||
			row.minDistanceKm < 0 ||
			row.maxDistanceKm < row.minDistanceKm
		) {
			throw new ApiError(
				"INVALID_FEE_RANGE",
				"distance band must satisfy 0 <= minDistanceKm <= maxDistanceKm",
				400,
			);
		}
		this.store.insertFeeTable(row);
		this.audit(
			tenantId,
			options,
			"delivery-cod.fee-table-created",
			row.id,
			this.feeSnapshot(row),
		);
		return row;
	}

	listFeeTables(tenantId: string, zone?: string): DeliveryFeeTable[] {
		return this.store
			.listFeeTables(tenantId)
			.filter(
				(row) =>
					zone === undefined ||
					normalizeSearchText(row.zone) === normalizeSearchText(zone),
			);
	}

	getFeeTable(tenantId: string, feeTableId: string): DeliveryFeeTable {
		const row = this.store.findFeeTable(tenantId, feeTableId);
		if (!row) {
			throw new ApiError(
				"FEE_TABLE_NOT_FOUND",
				"Fee table not found",
				404,
			);
		}
		return row;
	}

	updateFeeTable(
		tenantId: string,
		feeTableId: string,
		input: {
			name?: string;
			baseFee?: number;
			perKmFee?: number;
			bulkySurcharge?: number;
			active?: boolean;
		},
		options: CallOptions = {},
	): DeliveryFeeTable {
		const row = this.getFeeTable(tenantId, feeTableId);
		const updated: DeliveryFeeTable = {
			...row,
			name:
				input.name !== undefined
					? assertNonEmptyString(input.name, "name")
					: row.name,
			baseFee:
				input.baseFee !== undefined
					? assertMoney(input.baseFee, "baseFee")
					: row.baseFee,
			perKmFee: input.perKmFee ?? row.perKmFee,
			bulkySurcharge:
				input.bulkySurcharge !== undefined
					? assertMoney(input.bulkySurcharge, "bulkySurcharge")
					: row.bulkySurcharge,
			active: input.active ?? row.active,
			updatedAt: Date.now(),
		};
		this.store.updateFeeTable(updated);
		this.audit(
			tenantId,
			options,
			"delivery-cod.fee-table-updated",
			updated.id,
			this.feeSnapshot(updated),
			this.feeSnapshot(row),
		);
		return updated;
	}

	deleteFeeTable(
		tenantId: string,
		feeTableId: string,
		options: CallOptions = {},
	): DeliveryFeeTable {
		// Soft delete: historical deliveries keep their priced rows.
		return this.updateFeeTable(
			tenantId,
			feeTableId,
			{ active: false },
			options,
		);
	}

	createSlaWindow(
		tenantId: string,
		input: {
			name: string;
			zone: string;
			minDistanceKm: number;
			maxDistanceKm: number;
			promisedHours: number;
			cutoffHour?: number;
		},
		options: CallOptions = {},
	): DeliverySlaWindow {
		const now = Date.now();
		const window: DeliverySlaWindow = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			name: assertNonEmptyString(input.name, "name"),
			zone: assertNonEmptyString(input.zone, "zone"),
			minDistanceKm: input.minDistanceKm,
			maxDistanceKm: input.maxDistanceKm,
			promisedHours: input.promisedHours,
			cutoffHour: input.cutoffHour,
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		if (
			!Number.isFinite(window.minDistanceKm) ||
			!Number.isFinite(window.maxDistanceKm) ||
			window.minDistanceKm < 0 ||
			window.maxDistanceKm < window.minDistanceKm ||
			!Number.isFinite(window.promisedHours) ||
			window.promisedHours <= 0
		) {
			throw new ApiError(
				"INVALID_SLA_RANGE",
				"SLA window needs a valid distance band and promisedHours > 0",
				400,
			);
		}
		if (
			window.cutoffHour !== undefined &&
			(!Number.isInteger(window.cutoffHour) ||
				window.cutoffHour < 0 ||
				window.cutoffHour > 23)
		) {
			throw new ApiError(
				"INVALID_CUTOFF_HOUR",
				"cutoffHour must be an hour of day, 0-23",
				400,
			);
		}
		this.store.insertSlaWindow(window);
		this.audit(
			tenantId,
			options,
			"delivery-cod.sla-window-created",
			window.id,
			this.slaSnapshot(window),
		);
		return window;
	}

	listSlaWindows(tenantId: string, zone?: string): DeliverySlaWindow[] {
		return this.store
			.listSlaWindows(tenantId)
			.filter(
				(window) =>
					zone === undefined ||
					normalizeSearchText(window.zone) ===
						normalizeSearchText(zone),
			);
	}

	getSlaWindow(tenantId: string, slaWindowId: string): DeliverySlaWindow {
		const window = this.store.findSlaWindow(tenantId, slaWindowId);
		if (!window) {
			throw new ApiError(
				"SLA_WINDOW_NOT_FOUND",
				"SLA window not found",
				404,
			);
		}
		return window;
	}

	updateSlaWindow(
		tenantId: string,
		slaWindowId: string,
		input: { name?: string; promisedHours?: number; active?: boolean },
		options: CallOptions = {},
	): DeliverySlaWindow {
		const window = this.getSlaWindow(tenantId, slaWindowId);
		const updated: DeliverySlaWindow = {
			...window,
			name:
				input.name !== undefined
					? assertNonEmptyString(input.name, "name")
					: window.name,
			promisedHours: input.promisedHours ?? window.promisedHours,
			active: input.active ?? window.active,
			updatedAt: Date.now(),
		};
		this.store.updateSlaWindow(updated);
		this.audit(
			tenantId,
			options,
			"delivery-cod.sla-window-updated",
			updated.id,
			this.slaSnapshot(updated),
			this.slaSnapshot(window),
		);
		return updated;
	}

	deleteSlaWindow(
		tenantId: string,
		slaWindowId: string,
		options: CallOptions = {},
	): DeliverySlaWindow {
		return this.updateSlaWindow(
			tenantId,
			slaWindowId,
			{ active: false },
			options,
		);
	}

	/**
	 * Prices one parcel against the GAP-10 tables: the cheapest active
	 * fee row whose zone (or "*"), distance band and order-value band
	 * all match, plus the tightest matching SLA promise. This is the
	 * read the logistics-fulfilment rate quotes consume.
	 */
	quoteFee(
		tenantId: string,
		input: {
			zone: string;
			distanceKm: number;
			orderValue: number;
			bulky?: boolean;
		},
	):
		| {
				feeTableId: string;
				fee: number;
				slaWindowId?: string;
				promisedHours?: number;
		  }
		| undefined {
		const matches = this.store
			.listFeeTables(tenantId)
			.filter((row) => {
				if (!row.active) return false;
				if (
					row.zone !== "*" &&
					normalizeSearchText(row.zone) !==
						normalizeSearchText(input.zone)
				)
					return false;
				if (
					input.distanceKm < row.minDistanceKm ||
					input.distanceKm > row.maxDistanceKm
				)
					return false;
				if (input.orderValue < row.minOrderValue) return false;
				if (
					row.maxOrderValue !== undefined &&
					input.orderValue >= row.maxOrderValue
				)
					return false;
				return true;
			})
			.map((row) => ({
				row,
				fee:
					row.baseFee +
					row.perKmFee * input.distanceKm +
					(input.bulky ? row.bulkySurcharge : 0),
			}))
			.sort((a, b) => a.fee - b.fee);
		const best = matches[0];
		if (!best) return undefined;
		const sla = this.store
			.listSlaWindows(tenantId)
			.filter((window) => {
				if (!window.active) return false;
				if (
					window.zone !== "*" &&
					normalizeSearchText(window.zone) !==
						normalizeSearchText(input.zone)
				)
					return false;
				return (
					input.distanceKm >= window.minDistanceKm &&
					input.distanceKm <= window.maxDistanceKm
				);
			})
			.sort((a, b) => a.promisedHours - b.promisedHours)[0];
		return {
			feeTableId: best.row.id,
			fee: roundTo(best.fee),
			slaWindowId: sla?.id,
			promisedHours: sla?.promisedHours,
		};
	}

	// ── Internals ───────────────────────────────────────────────────────

	private assertShipper(tenantId: string, shipperId: string): void {
		// In-house shippers are HRM employees; a bad id fails here with
		// the HRM module's own not-found error.
		this.deps.hrm?.getEmployee(tenantId, shipperId);
	}

	/** Allowlist snapshot: never the street address or proof receiver. */
	private deliverySnapshot(delivery: Delivery): Record<string, unknown> {
		return {
			number: delivery.number,
			sourceType: delivery.sourceType,
			sourceId: delivery.sourceId,
			shipperId: delivery.shipperId,
			shipperName: delivery.shipperName,
			shippingFee: delivery.shippingFee,
			codAmount: delivery.codAmount,
			status: delivery.status,
			codStatus: delivery.codStatus,
			failureReason: delivery.failureReason,
		};
	}

	private feeSnapshot(row: DeliveryFeeTable) {
		return {
			name: row.name,
			zone: row.zone,
			minDistanceKm: row.minDistanceKm,
			maxDistanceKm: row.maxDistanceKm,
			minOrderValue: row.minOrderValue,
			maxOrderValue: row.maxOrderValue,
			baseFee: row.baseFee,
			perKmFee: row.perKmFee,
			bulkySurcharge: row.bulkySurcharge,
			active: row.active,
		};
	}

	private slaSnapshot(window: DeliverySlaWindow) {
		return {
			name: window.name,
			zone: window.zone,
			minDistanceKm: window.minDistanceKm,
			maxDistanceKm: window.maxDistanceKm,
			promisedHours: window.promisedHours,
			cutoffHour: window.cutoffHour,
			active: window.active,
		};
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: options.actorId ?? "system",
			action,
			objectType: "delivery-cod",
			objectId,
			module: "delivery-cod",
			result,
			correlationId: options.correlationId,
			before,
			after,
		});
	}

	private auditDenied(
		tenantId: string,
		options: CallOptions,
		action: string,
		delivery: Delivery,
		reasonCode: string,
		attempted: Record<string, unknown> = {},
	): void {
		this.audit(
			tenantId,
			options,
			action,
			delivery.id,
			{ ...attempted, reasonCode },
			this.deliverySnapshot(delivery),
			"denied",
		);
	}
}
