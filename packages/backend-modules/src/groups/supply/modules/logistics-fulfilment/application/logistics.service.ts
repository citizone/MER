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
import type { DomainEventEnvelope } from "@mer/backend-platform/src/events/event-registry";
import { CatalogInventoryService } from "../../catalog-inventory/application/catalog-inventory.service";
import type { DeliveryCodService } from "../../../../industry/modules/delivery-cod/application/delivery-cod.service";
import type {
	Carrier,
	CarrierService,
	CodReconciliation,
	CodReconciliationStatus,
	DeliveryPromise,
	LabelBatch,
	RateQuote,
	RateTable,
	Shipment,
	ShipmentEvent,
	ShipmentLine,
	ShipmentSourceType,
	ShipmentStatus,
	WarehouseRoutingRule,
} from "../domain/logistics";
import type { LogisticsStore } from "./logistics-store";

export interface LogisticsServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	/** Stock reads for warehouse routing — by service, never direct DB. */
	inventory?: CatalogInventoryService;
	/** GAP-10 platform fee/SLA tables living in delivery-cod. */
	deliveryCod?: DeliveryCodService;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

export interface RateQuoteInput {
	zone: string;
	distanceKm: number;
	weightGrams: number;
	bulky?: boolean;
	orderValue?: number;
	carrierId?: string;
}

export interface PlatformFeeQuote {
	feeTableId: string;
	fee: number;
	slaWindowId?: string;
	promisedHours?: number;
}

const SOURCE_TYPES: readonly ShipmentSourceType[] = [
	"pos-order",
	"omni-order",
	"manual",
];

const TERMINAL_STATUSES: readonly ShipmentStatus[] = [
	"delivered",
	"returned",
	"cancelled",
];

/**
 * Carrier status vocabulary → standardized journey status (LOG-02 /
 * LOG-05). Carriers report in their own words; the translation happens
 * exactly once, here, so every consumer reads the same statuses.
 */
const CARRIER_STATUS_MAP: Readonly<Record<string, ShipmentStatus>> = {
	created: "created",
	"label-created": "created",
	label_created: "created",
	"picked-up": "dispatched",
	picked_up: "dispatched",
	dispatched: "dispatched",
	"in-transit": "in-transit",
	in_transit: "in-transit",
	transporting: "in-transit",
	"out-for-delivery": "out-for-delivery",
	out_for_delivery: "out-for-delivery",
	delivering: "out-for-delivery",
	delivered: "delivered",
	failed: "failed",
	exception: "failed",
	delivery_failed: "failed",
	returned: "returned",
	returning: "returned",
	cancelled: "cancelled",
	canceled: "cancelled",
};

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

function assertPositiveNumber(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
		throw new ApiError(
			"INVALID_MEASURE",
			`${field} must be a non-negative number`,
			400,
		);
	}
	return value;
}

const registeredOutboxes = new WeakSet<OutboxStore>();

/**
 * Logistics & Fulfilment application service (LOG). The module owns
 * the carrier relationship — rate tables, dispatch, tracking, labels
 * and COD reconciliation — while the sale itself stays with POS /
 * omnichannel and is referenced by id. Warehouse routing reads stock
 * through the catalog-inventory service (master data by reference,
 * never a second stock ledger).
 */
export class LogisticsService {
	constructor(
		private readonly store: LogisticsStore,
		private readonly deps: LogisticsServiceDeps = {},
	) {}

	/**
	 * Subscribes the order-event handlers that open draft shipments.
	 * The current registry emits `omni.order-imported` for what the
	 * product spec calls omnichannel.order-confirmed; POS orders only
	 * become shipments when they are COD (phone / delivery orders) —
	 * walk-in POS sales never leave the store. Handlers are idempotent:
	 * a source order that already has a shipment is skipped.
	 * Registration is idempotent per outbox instance (the POS pattern).
	 */
	registerOutboxHandlers(outbox: OutboxStore): void {
		if (registeredOutboxes.has(outbox)) return;
		registeredOutboxes.add(outbox);
		outbox.subscribe("omni.order-imported", (envelope) => {
			const payload = (
				envelope as DomainEventEnvelope<"omni.order-imported">
			).payload;
			this.openDraftShipment(envelope.tenantId, {
				sourceType: "omni-order",
				sourceId: payload.orderId,
				warehouseId: payload.warehouseId,
				lines: payload.lines,
				correlationId: envelope.correlationId,
			});
		});
		outbox.subscribe("pos.order-completed", (envelope) => {
			const payload = (
				envelope as DomainEventEnvelope<"pos.order-completed">
			).payload;
			if (payload.paymentMethod !== "cod") return;
			this.openDraftShipment(envelope.tenantId, {
				sourceType: "pos-order",
				sourceId: payload.orderId,
				warehouseId: payload.warehouseId,
				codAmount: payload.total,
				correlationId: envelope.correlationId,
			});
		});
	}

	// ── Carriers & services (LOG-02) ────────────────────────────────────

	createCarrier(
		tenantId: string,
		input: { code: string; name: string },
		options: CallOptions = {},
	): Carrier {
		const code = assertNonEmptyString(input.code, "code", { maxLength: 64 })
			.trim()
			.toLowerCase();
		if (!/^[a-z0-9][a-z0-9_-]*$/.test(code)) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"code must contain only letters, digits, '-' or '_'",
				400,
			);
		}
		const name = assertNonEmptyString(input.name, "name", {
			maxLength: 255,
		});
		if (this.store.findCarrierByCode(tenantId, code)) {
			throw new ApiError(
				"CARRIER_CODE_TAKEN",
				`Carrier code ${code} already exists`,
				409,
			);
		}
		const now = Date.now();
		const carrier: Carrier = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			code,
			name,
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertCarrier(carrier);
		this.audit(tenantId, options, "logistics.carrier-created", carrier.id, {
			code,
			name,
		});
		return carrier;
	}

	listCarriers(tenantId: string): Carrier[] {
		return this.store
			.listCarriers(tenantId)
			.sort((a, b) => a.code.localeCompare(b.code));
	}

	getCarrier(tenantId: string, carrierId: string): Carrier {
		const carrier = this.store.findCarrier(tenantId, carrierId);
		if (!carrier) {
			throw new ApiError("CARRIER_NOT_FOUND", "Carrier not found", 404);
		}
		return carrier;
	}

	updateCarrier(
		tenantId: string,
		carrierId: string,
		input: { name?: string; active?: boolean },
		options: CallOptions = {},
	): Carrier {
		const carrier = this.getCarrier(tenantId, carrierId);
		if (input.active !== undefined && typeof input.active !== "boolean") {
			throw new ApiError(
				"VALIDATION_FAILED",
				"active must be a boolean",
				400,
			);
		}
		const updated: Carrier = {
			...carrier,
			name:
				input.name !== undefined
					? assertNonEmptyString(input.name, "name")
					: carrier.name,
			active: input.active ?? carrier.active,
			updatedAt: Date.now(),
		};
		this.store.updateCarrier(updated);
		this.audit(tenantId, options, "logistics.carrier-updated", updated.id, {
			name: updated.name,
			active: updated.active,
		});
		return updated;
	}

	deleteCarrier(
		tenantId: string,
		carrierId: string,
		options: CallOptions = {},
	): Carrier {
		// Soft delete: shipments keep referencing the carrier by id.
		return this.updateCarrier(
			tenantId,
			carrierId,
			{ active: false },
			options,
		);
	}

	createCarrierService(
		tenantId: string,
		carrierId: string,
		input: { code: string; name: string; estimatedTransitHours: number },
		options: CallOptions = {},
	): CarrierService {
		this.getCarrier(tenantId, carrierId);
		const code = assertNonEmptyString(input.code, "code")
			.trim()
			.toLowerCase();
		if (
			this.store
				.listServices(tenantId, carrierId)
				.some((existing) => existing.code === code)
		) {
			throw new ApiError(
				"CARRIER_SERVICE_CODE_TAKEN",
				`Carrier service code ${code} already exists for this carrier`,
				409,
			);
		}
		const now = Date.now();
		const service: CarrierService = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			carrierId,
			code,
			name: assertNonEmptyString(input.name, "name"),
			estimatedTransitHours: assertPositiveNumber(
				input.estimatedTransitHours,
				"estimatedTransitHours",
			),
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertService(service);
		this.audit(
			tenantId,
			options,
			"logistics.carrier-service-created",
			service.id,
			{ carrierId, code: service.code },
		);
		return service;
	}

	listCarrierServices(
		tenantId: string,
		carrierId?: string,
	): CarrierService[] {
		return this.store.listServices(tenantId, carrierId);
	}

	// ── Rate tables, promises & quotes (LOG-01 / LOG-03) ────────────────

	createRateTable(
		tenantId: string,
		input: {
			carrierId: string;
			serviceId?: string;
			zone: string;
			minDistanceKm: number;
			maxDistanceKm: number;
			minWeightGrams?: number;
			maxWeightGrams?: number;
			baseFee: number;
			perKmFee?: number;
			perKgFee?: number;
			bulkySurcharge?: number;
		},
		options: CallOptions = {},
	): RateTable {
		this.getCarrier(tenantId, input.carrierId);
		if (
			input.serviceId &&
			!this.store.findService(tenantId, input.serviceId)
		) {
			throw new ApiError(
				"CARRIER_SERVICE_NOT_FOUND",
				"Carrier service not found",
				404,
			);
		}
		const now = Date.now();
		const row: RateTable = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			carrierId: input.carrierId,
			serviceId: input.serviceId,
			zone: assertNonEmptyString(input.zone, "zone"),
			minDistanceKm: assertPositiveNumber(
				input.minDistanceKm,
				"minDistanceKm",
			),
			maxDistanceKm: assertPositiveNumber(
				input.maxDistanceKm,
				"maxDistanceKm",
			),
			minWeightGrams: input.minWeightGrams ?? 0,
			maxWeightGrams: input.maxWeightGrams ?? Number.MAX_SAFE_INTEGER,
			baseFee: assertMoney(input.baseFee, "baseFee"),
			perKmFee: input.perKmFee ?? 0,
			perKgFee: input.perKgFee ?? 0,
			bulkySurcharge: input.bulkySurcharge ?? 0,
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		if (row.maxDistanceKm < row.minDistanceKm) {
			throw new ApiError(
				"INVALID_RATE_RANGE",
				"maxDistanceKm must not be below minDistanceKm",
				400,
			);
		}
		this.store.insertRateTable(row);
		this.audit(tenantId, options, "logistics.rate-table-created", row.id, {
			carrierId: row.carrierId,
			zone: row.zone,
		});
		return row;
	}

	listRateTables(tenantId: string, carrierId?: string): RateTable[] {
		return this.store
			.listRateTables(tenantId)
			.filter(
				(row) => carrierId === undefined || row.carrierId === carrierId,
			);
	}

	createPromise(
		tenantId: string,
		input: {
			carrierId: string;
			zone: string;
			minHours: number;
			maxHours: number;
		},
		options: CallOptions = {},
	): DeliveryPromise {
		this.getCarrier(tenantId, input.carrierId);
		const now = Date.now();
		const promise: DeliveryPromise = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			carrierId: input.carrierId,
			zone: assertNonEmptyString(input.zone, "zone"),
			minHours: assertPositiveNumber(input.minHours, "minHours"),
			maxHours: assertPositiveNumber(input.maxHours, "maxHours"),
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		if (promise.maxHours < promise.minHours) {
			throw new ApiError(
				"INVALID_PROMISE_RANGE",
				"maxHours must not be below minHours",
				400,
			);
		}
		this.store.insertPromise(promise);
		this.audit(tenantId, options, "logistics.promise-created", promise.id, {
			carrierId: promise.carrierId,
			zone: promise.zone,
		});
		return promise;
	}

	/**
	 * Deterministic multi-carrier fee comparison (LOG-03): every active
	 * rate row that matches zone/distance/weight produces one quote,
	 * priced by the row's formula and sorted cheapest first. When the
	 * delivery-cod GAP-10 tables are wired in, the platform fee for the
	 * same parcel rides along for comparison.
	 */
	quoteRates(
		tenantId: string,
		input: RateQuoteInput,
	): { quotes: RateQuote[]; platformFee?: PlatformFeeQuote } {
		const zone = assertNonEmptyString(input.zone, "zone");
		const distanceKm = assertPositiveNumber(input.distanceKm, "distanceKm");
		const weightGrams = assertPositiveNumber(
			input.weightGrams,
			"weightGrams",
		);
		const quotes: RateQuote[] = [];
		for (const row of this.store.listRateTables(tenantId)) {
			if (!row.active) continue;
			if (input.carrierId && row.carrierId !== input.carrierId) continue;
			if (
				row.zone !== "*" &&
				normalizeSearchText(row.zone) !== normalizeSearchText(zone)
			)
				continue;
			if (
				distanceKm < row.minDistanceKm ||
				distanceKm > row.maxDistanceKm
			)
				continue;
			if (
				weightGrams < row.minWeightGrams ||
				weightGrams > row.maxWeightGrams
			)
				continue;
			const carrier = this.store.findCarrier(tenantId, row.carrierId);
			if (!carrier || !carrier.active) continue;
			const service = row.serviceId
				? this.store.findService(tenantId, row.serviceId)
				: undefined;
			const fee =
				row.baseFee +
				row.perKmFee * distanceKm +
				row.perKgFee * Math.ceil(weightGrams / 1000) +
				(input.bulky ? row.bulkySurcharge : 0);
			const promise = this.store
				.listPromises(tenantId)
				.find(
					(p) =>
						p.active &&
						p.carrierId === row.carrierId &&
						normalizeSearchText(p.zone) ===
							normalizeSearchText(zone),
				);
			quotes.push({
				carrierId: row.carrierId,
				carrierCode: carrier.code,
				serviceId: row.serviceId,
				serviceCode: service?.code,
				fee: roundTo(fee),
				estimatedTransitHours: service?.estimatedTransitHours,
				promiseMinHours: promise?.minHours,
				promiseMaxHours: promise?.maxHours,
				rateTableId: row.id,
			});
		}
		quotes.sort(
			(a, b) =>
				a.fee - b.fee || a.carrierCode.localeCompare(b.carrierCode),
		);
		let platformFee: PlatformFeeQuote | undefined;
		if (this.deps.deliveryCod) {
			const platform = this.deps.deliveryCod.quoteFee(tenantId, {
				zone,
				distanceKm,
				orderValue: input.orderValue ?? 0,
				bulky: input.bulky ?? false,
			});
			if (platform) platformFee = platform;
		}
		return { quotes, platformFee };
	}

	// ── Warehouse routing (LOG-06) ──────────────────────────────────────

	createRoutingRule(
		tenantId: string,
		input: {
			zone: string;
			warehouseId: string;
			distanceKm: number;
			priority?: number;
		},
		options: CallOptions = {},
	): WarehouseRoutingRule {
		const now = Date.now();
		const rule: WarehouseRoutingRule = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			zone: assertNonEmptyString(input.zone, "zone"),
			warehouseId: assertNonEmptyString(input.warehouseId, "warehouseId"),
			distanceKm: assertPositiveNumber(input.distanceKm, "distanceKm"),
			priority: input.priority ?? 100,
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertRoutingRule(rule);
		this.audit(
			tenantId,
			options,
			"logistics.routing-rule-created",
			rule.id,
			{
				zone: rule.zone,
				warehouseId: rule.warehouseId,
			},
		);
		return rule;
	}

	listRoutingRules(tenantId: string, zone?: string): WarehouseRoutingRule[] {
		return this.store
			.listRoutingRules(tenantId)
			.filter(
				(rule) =>
					zone === undefined ||
					normalizeSearchText(rule.zone) ===
						normalizeSearchText(zone),
			)
			.sort(
				(a, b) =>
					a.distanceKm - b.distanceKm || a.priority - b.priority,
			);
	}

	updateRoutingRule(
		tenantId: string,
		ruleId: string,
		input: { distanceKm?: number; priority?: number; active?: boolean },
		options: CallOptions = {},
	): WarehouseRoutingRule {
		const rule = this.store.findRoutingRule(tenantId, ruleId);
		if (!rule) {
			throw new ApiError(
				"ROUTING_RULE_NOT_FOUND",
				"Warehouse routing rule not found",
				404,
			);
		}
		if (input.active !== undefined && typeof input.active !== "boolean") {
			throw new ApiError(
				"VALIDATION_FAILED",
				"active must be a boolean",
				400,
			);
		}
		if (
			input.priority !== undefined &&
			(!Number.isInteger(input.priority) || input.priority < 0)
		) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"priority must be a non-negative integer",
				400,
			);
		}
		const updated: WarehouseRoutingRule = {
			...rule,
			distanceKm:
				input.distanceKm !== undefined
					? assertPositiveNumber(input.distanceKm, "distanceKm")
					: rule.distanceKm,
			priority: input.priority ?? rule.priority,
			active: input.active ?? rule.active,
			updatedAt: Date.now(),
		};
		this.store.updateRoutingRule(updated);
		this.audit(
			tenantId,
			options,
			"logistics.routing-rule-updated",
			updated.id,
			{ active: updated.active },
		);
		return updated;
	}

	deleteRoutingRule(
		tenantId: string,
		ruleId: string,
		options: CallOptions = {},
	): WarehouseRoutingRule {
		// Soft delete, like carriers: history keeps its references.
		return this.updateRoutingRule(
			tenantId,
			ruleId,
			{ active: false },
			options,
		);
	}

	/**
	 * Picks the source warehouse for a zone: active rules ordered by
	 * distance, then configured priority; the first warehouse whose
	 * available stock covers every shipment line wins. With no lines
	 * (or no inventory wiring) the nearest rule wins outright.
	 */
	chooseWarehouse(
		tenantId: string,
		zone: string,
		lines: ShipmentLine[] = [],
	): WarehouseRoutingRule | undefined {
		const candidates = this.listRoutingRules(tenantId, zone).filter(
			(rule) => rule.active,
		);
		for (const rule of candidates) {
			if (lines.length === 0 || !this.deps.inventory) return rule;
			const covered = lines.every((line) => {
				const balance = this.deps.inventory!.getBalance(
					tenantId,
					rule.warehouseId,
					line.sku,
				);
				return balance.available >= line.quantity;
			});
			if (covered) return rule;
		}
		return undefined;
	}

	// ── Shipments (LOG-01 / LOG-04) ─────────────────────────────────────

	createShipment(
		tenantId: string,
		input: {
			sourceType?: ShipmentSourceType;
			sourceId?: string;
			carrierId?: string;
			serviceId?: string;
			warehouseId?: string;
			zone: string;
			distanceKm?: number;
			weightGrams?: number;
			bulky?: boolean;
			lines?: ShipmentLine[];
			address: string;
			codAmount?: number;
			shippingFee?: number;
		},
		options: CallOptions = {},
	): Shipment {
		const sourceType = input.sourceType ?? "manual";
		if (!SOURCE_TYPES.includes(sourceType)) {
			throw new ApiError(
				"INVALID_SOURCE_TYPE",
				"sourceType must be pos-order, omni-order or manual",
				400,
			);
		}
		const zone = assertNonEmptyString(input.zone, "zone");
		// Draft shipments opened from order events carry no address yet
		// (the order module owns it); API-created shipments must have one.
		const address =
			sourceType === "manual"
				? assertNonEmptyString(input.address, "address")
				: (input.address ?? "");
		// Relation integrity: the service must belong to the carrier,
		// the carrier must be active, and a named warehouse must exist
		// in this tenant (previously all three could be orphans).
		let carrierId = input.carrierId;
		if (input.serviceId) {
			const service = this.store.findService(tenantId, input.serviceId);
			if (!service) {
				throw new ApiError(
					"CARRIER_SERVICE_NOT_FOUND",
					"Carrier service not found",
					404,
				);
			}
			if (carrierId && service.carrierId !== carrierId) {
				throw new ApiError(
					"CARRIER_SERVICE_MISMATCH",
					"Carrier service does not belong to this carrier",
					409,
					{ carrierId, serviceId: input.serviceId },
				);
			}
			carrierId = service.carrierId;
		}
		if (carrierId) {
			const carrier = this.getCarrier(tenantId, carrierId);
			if (!carrier.active) {
				throw new ApiError(
					"CARRIER_INACTIVE",
					"Carrier is inactive and cannot take new shipments",
					409,
					{ carrierId },
				);
			}
		}
		if (
			input.warehouseId &&
			sourceType === "manual" &&
			this.deps.inventory
		) {
			this.deps.inventory.getWarehouse(tenantId, input.warehouseId);
		}
		const distanceKm = assertPositiveNumber(
			input.distanceKm ?? 0,
			"distanceKm",
		);
		const weightGrams = assertPositiveNumber(
			input.weightGrams ?? 0,
			"weightGrams",
		);
		if (input.bulky !== undefined && typeof input.bulky !== "boolean") {
			throw new ApiError(
				"VALIDATION_FAILED",
				"bulky must be a boolean",
				400,
			);
		}
		if (input.lines !== undefined && !Array.isArray(input.lines)) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"lines must be an array",
				400,
			);
		}
		const lines = (input.lines ?? []).map((line) => {
			if (!line || typeof line !== "object") {
				throw new ApiError(
					"VALIDATION_FAILED",
					"each line must be an object",
					400,
				);
			}
			const quantity = (line as ShipmentLine).quantity;
			if (!Number.isInteger(quantity) || quantity <= 0) {
				throw new ApiError(
					"INVALID_QUANTITY",
					"line quantity must be a positive integer",
					400,
				);
			}
			return {
				sku: assertNonEmptyString((line as ShipmentLine).sku, "sku"),
				quantity,
			};
		});
		let warehouseId = input.warehouseId;
		if (!warehouseId) {
			warehouseId = this.chooseWarehouse(
				tenantId,
				zone,
				lines,
			)?.warehouseId;
		}
		let shippingFee =
			input.shippingFee !== undefined
				? assertMoney(input.shippingFee, "shippingFee")
				: undefined;
		if (shippingFee === undefined && carrierId) {
			const { quotes } = this.quoteRates(tenantId, {
				zone,
				distanceKm,
				weightGrams,
				bulky: input.bulky,
				carrierId: carrierId,
			});
			const own = quotes.find(
				(q) => q.serviceId === input.serviceId || !input.serviceId,
			);
			shippingFee = own?.fee ?? 0;
		}
		const now = Date.now();
		const sequence = this.store.nextShipmentSequence(tenantId);
		const shipment: Shipment = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			number: `SH-${String(sequence).padStart(4, "0")}`,
			sourceType,
			sourceId: input.sourceId,
			carrierId: carrierId,
			serviceId: input.serviceId,
			warehouseId,
			zone,
			distanceKm,
			weightGrams,
			bulky: input.bulky ?? false,
			lines,
			address,
			shippingFee: shippingFee ?? 0,
			codAmount: assertMoney(input.codAmount ?? 0, "codAmount"),
			status: "created",
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertShipment(shipment);
		this.recordEvent(tenantId, shipment, "created", { source: "api" });
		this.audit(
			tenantId,
			options,
			"logistics.shipment-created",
			shipment.id,
			{
				number: shipment.number,
				sourceType: shipment.sourceType,
				sourceId: shipment.sourceId,
				carrierId: shipment.carrierId,
			},
		);
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `logistics.shipment-created:${shipment.id}`,
				type: "logistics.shipment-created",
				tenantId: shipment.tenantId,
				correlationId: options.correlationId ?? createCorrelationId(),
				actorId: options.actorId,
				payload: {
					shipmentId: shipment.id,
					sourceType: shipment.sourceType,
					sourceId: shipment.sourceId,
					carrierId: shipment.carrierId,
					warehouseId: shipment.warehouseId,
					codAmount: shipment.codAmount,
					shippingFee: shipment.shippingFee,
				},
			});
			void this.deps.outbox?.dispatchPending();
		}
		return shipment;
	}

	/** Opens (or returns) the draft shipment for an order event. */
	openDraftShipment(
		tenantId: string,
		input: {
			sourceType: ShipmentSourceType;
			sourceId: string;
			warehouseId?: string;
			lines?: ShipmentLine[];
			codAmount?: number;
			correlationId?: string;
		},
	): Shipment {
		const existing = this.store.findShipmentBySource(
			tenantId,
			input.sourceType,
			input.sourceId,
		);
		if (existing) return existing;
		const shipment = this.createShipment(
			tenantId,
			{
				sourceType: input.sourceType,
				sourceId: input.sourceId,
				warehouseId: input.warehouseId,
				zone: "*",
				address: "",
				lines: input.lines ?? [],
				codAmount: input.codAmount ?? 0,
			},
			{ correlationId: input.correlationId },
		);
		return shipment;
	}

	listShipments(
		tenantId: string,
		filter: {
			status?: ShipmentStatus;
			carrierId?: string;
			sourceType?: ShipmentSourceType;
			sourceId?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<Shipment> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listShipments(tenantId)
			.filter((shipment) => {
				if (
					filter.status !== undefined &&
					shipment.status !== filter.status
				)
					return false;
				if (
					filter.carrierId !== undefined &&
					shipment.carrierId !== filter.carrierId
				)
					return false;
				if (
					filter.sourceType !== undefined &&
					shipment.sourceType !== filter.sourceType
				)
					return false;
				if (
					filter.sourceId !== undefined &&
					shipment.sourceId !== filter.sourceId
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

	getShipment(tenantId: string, shipmentId: string): Shipment {
		const shipment = this.store.findShipment(tenantId, shipmentId);
		if (!shipment) {
			throw new ApiError("SHIPMENT_NOT_FOUND", "Shipment not found", 404);
		}
		return shipment;
	}

	/**
	 * Bulk dispatch (LOG-04): every listed shipment must be in the
	 * created state; each gets its tracking code and moves to
	 * dispatched. One bad shipment fails the whole batch before any
	 * write, so a batch never dispatches half-way.
	 */
	bulkDispatch(
		tenantId: string,
		input: { shipmentIds: string[] },
		options: CallOptions = {},
	): Shipment[] {
		if (
			!Array.isArray(input.shipmentIds) ||
			input.shipmentIds.length === 0
		) {
			throw new ApiError(
				"DISPATCH_EMPTY",
				"A dispatch batch needs at least one shipment",
				400,
			);
		}
		const shipments = [...new Set(input.shipmentIds)].map((shipmentId) => {
			const shipment = this.getShipment(tenantId, shipmentId);
			if (shipment.status !== "created") {
				throw new ApiError(
					"SHIPMENT_NOT_DISPATCHABLE",
					`Shipment in status ${shipment.status} cannot be dispatched`,
					409,
					{ shipmentId, status: shipment.status },
				);
			}
			if (!shipment.carrierId) {
				throw new ApiError(
					"SHIPMENT_CARRIER_REQUIRED",
					"Shipment has no carrier assigned",
					409,
					{ shipmentId },
				);
			}
			return shipment;
		});
		return shipments.map((shipment) => {
			const carrier = this.getCarrier(tenantId, shipment.carrierId!);
			const updated: Shipment = {
				...shipment,
				status: "dispatched",
				trackingCode:
					shipment.trackingCode ??
					`${carrier.code.toUpperCase()}-${shipment.number}`,
				dispatchedAt: Date.now(),
				updatedAt: Date.now(),
			};
			this.store.updateShipment(updated);
			this.recordEvent(tenantId, updated, "dispatched", {
				source: "api",
			});
			this.audit(
				tenantId,
				options,
				"logistics.shipment-dispatched",
				updated.id,
				{ trackingCode: updated.trackingCode },
			);
			return updated;
		});
	}

	cancelShipment(
		tenantId: string,
		shipmentId: string,
		options: CallOptions = {},
	): Shipment {
		const shipment = this.getShipment(tenantId, shipmentId);
		if (TERMINAL_STATUSES.includes(shipment.status)) {
			throw new ApiError(
				"SHIPMENT_NOT_CANCELLABLE",
				`Shipment in status ${shipment.status} cannot be cancelled`,
				409,
				{ shipmentId, status: shipment.status },
			);
		}
		const updated: Shipment = {
			...shipment,
			status: "cancelled",
			updatedAt: Date.now(),
		};
		this.store.updateShipment(updated);
		this.recordEvent(tenantId, updated, "cancelled", { source: "api" });
		this.audit(
			tenantId,
			options,
			"logistics.shipment-cancelled",
			updated.id,
			{},
		);
		this.emitException(tenantId, updated, options, "cancelled");
		return updated;
	}

	getTracking(
		tenantId: string,
		shipmentId: string,
	): { shipment: Shipment; events: ShipmentEvent[] } {
		const shipment = this.getShipment(tenantId, shipmentId);
		return {
			shipment,
			events: this.store.listEvents(tenantId, shipmentId),
		};
	}

	/**
	 * Carrier webhook ingress (LOG-05): translates the carrier status
	 * into the standardized journey and appends one ShipmentEvent.
	 * Idempotent by the carrier's event id — a replayed webhook returns
	 * the shipment untouched and records nothing twice. Shipments in a
	 * terminal state ignore late webhooks the same way.
	 */
	ingestCarrierWebhook(
		tenantId: string,
		carrierCode: string,
		input: {
			eventId: string;
			trackingCode: string;
			status: string;
			note?: string;
			actualFee?: number;
			occurredAt?: number;
		},
		options: CallOptions = {},
	): Shipment {
		const code = carrierCode.trim().toLowerCase();
		const carrier = this.store.findCarrierByCode(tenantId, code);
		if (!carrier) {
			throw new ApiError("CARRIER_NOT_FOUND", "Carrier not found", 404);
		}
		const eventId = assertNonEmptyString(input.eventId, "eventId");
		if (this.store.hasWebhookEvent(tenantId, code, eventId)) {
			const existing = this.store.findShipmentByTracking(
				tenantId,
				input.trackingCode,
			);
			if (existing) return existing;
		}
		const status = CARRIER_STATUS_MAP[input.status.trim().toLowerCase()];
		if (!status) {
			throw new ApiError(
				"UNKNOWN_CARRIER_STATUS",
				`Carrier status ${input.status} has no standardized mapping`,
				400,
			);
		}
		const shipment = this.store.findShipmentByTracking(
			tenantId,
			input.trackingCode,
		);
		if (!shipment) {
			throw new ApiError("SHIPMENT_NOT_FOUND", "Shipment not found", 404);
		}
		// A carrier may only move its own shipments, statuses may not
		// regress along the journey, and every field is validated
		// before the event id is marked seen — otherwise a rejected
		// webhook is swallowed as a "duplicate" on redelivery.
		if (shipment.carrierId !== carrier.id) {
			throw new ApiError(
				"SHIPMENT_CARRIER_MISMATCH",
				"Shipment does not belong to this carrier",
				409,
				{ shipmentId: shipment.id },
			);
		}
		const actualFee =
			input.actualFee !== undefined
				? assertMoney(input.actualFee, "actualFee")
				: shipment.actualFee;
		if (TERMINAL_STATUSES.includes(shipment.status)) {
			this.store.markWebhookEvent(tenantId, code, eventId);
			return shipment;
		}
		const RANK: Partial<Record<ShipmentStatus, number>> = {
			created: 0,
			dispatched: 1,
			"in-transit": 2,
			"out-for-delivery": 3,
			delivered: 4,
		};
		const currentRank = RANK[shipment.status];
		const nextRank = RANK[status];
		if (
			currentRank !== undefined &&
			nextRank !== undefined &&
			nextRank < currentRank
		) {
			throw new ApiError(
				"SHIPMENT_STATUS_REGRESSION",
				`Shipment status cannot regress from ${shipment.status} to ${status}`,
				409,
				{ shipmentId: shipment.id, status: shipment.status },
			);
		}
		this.store.markWebhookEvent(tenantId, code, eventId);
		const now = Date.now();
		const updated: Shipment = {
			...shipment,
			status,
			actualFee,
			deliveredAt: status === "delivered" ? now : shipment.deliveredAt,
			exceptionReason:
				status === "failed"
					? (input.note ?? shipment.exceptionReason)
					: shipment.exceptionReason,
			updatedAt: now,
		};
		this.store.updateShipment(updated);
		this.recordEvent(tenantId, updated, status, {
			source: "webhook",
			rawStatus: input.status,
			note: input.note,
			externalEventId: eventId,
			occurredAt: input.occurredAt,
		});
		this.audit(
			tenantId,
			options,
			"logistics.tracking-updated",
			updated.id,
			{
				status,
				rawStatus: input.status,
			},
		);
		if (status === "delivered" && options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `logistics.shipment-delivered:${updated.id}`,
				type: "logistics.shipment-delivered",
				tenantId: updated.tenantId,
				correlationId: options.correlationId ?? createCorrelationId(),
				actorId: options.actorId,
				payload: {
					shipmentId: updated.id,
					carrierId: updated.carrierId,
					codAmount: updated.codAmount,
					deliveredAt: updated.deliveredAt ?? now,
				},
			});
		}
		if (status === "failed" || status === "returned") {
			this.emitException(tenantId, updated, options, status);
		}
		void this.deps.outbox?.dispatchPending();
		return updated;
	}

	// ── Labels (LOG-04) ─────────────────────────────────────────────────

	createLabelBatch(
		tenantId: string,
		input: { shipmentIds: string[] },
		options: CallOptions = {},
	): LabelBatch {
		if (
			!Array.isArray(input.shipmentIds) ||
			input.shipmentIds.length === 0
		) {
			throw new ApiError(
				"LABEL_BATCH_EMPTY",
				"A label batch needs at least one shipment",
				400,
			);
		}
		const shipments = input.shipmentIds.map((shipmentId) => {
			const shipment = this.getShipment(tenantId, shipmentId);
			if (!shipment.trackingCode) {
				throw new ApiError(
					"SHIPMENT_NOT_DISPATCHED",
					"Labels are printed for dispatched shipments with a tracking code",
					409,
					{ shipmentId },
				);
			}
			return shipment;
		});
		const batch: LabelBatch = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			shipmentIds: shipments.map((s) => s.id),
			labels: shipments.map((s) => ({
				shipmentId: s.id,
				trackingCode: s.trackingCode!,
				carrierCode: s.carrierId
					? this.store.findCarrier(tenantId, s.carrierId)?.code
					: undefined,
			})),
			createdAt: Date.now(),
		};
		this.store.insertLabelBatch(batch);
		for (const shipment of shipments) {
			this.store.updateShipment({ ...shipment, labelBatchId: batch.id });
		}
		this.audit(
			tenantId,
			options,
			"logistics.label-batch-created",
			batch.id,
			{
				labelCount: batch.labels.length,
			},
		);
		return batch;
	}

	getLabelBatch(tenantId: string, batchId: string): LabelBatch {
		const batch = this.store.findLabelBatch(tenantId, batchId);
		if (!batch) {
			throw new ApiError(
				"LABEL_BATCH_NOT_FOUND",
				"Label batch not found",
				404,
			);
		}
		return batch;
	}

	// ── COD reconciliation (LOG-07) ─────────────────────────────────────

	/**
	 * Reconciles one carrier's COD cash: expected is the sum of COD on
	 * the listed delivered shipments, remitted is what the carrier
	 * handed back. Emits `logistics.cod-reconciled`, which
	 * finance-receivables consumes to open the carrier receivable.
	 */
	createCodReconciliation(
		tenantId: string,
		input: {
			carrierId: string;
			shipmentIds: string[];
			remittedAmount: number;
		},
		options: CallOptions = {},
	): CodReconciliation {
		this.getCarrier(tenantId, input.carrierId);
		if (
			!Array.isArray(input.shipmentIds) ||
			input.shipmentIds.length === 0
		) {
			throw new ApiError(
				"RECONCILIATION_EMPTY",
				"A reconciliation needs at least one shipment",
				400,
			);
		}
		const remittedAmount = assertMoney(
			input.remittedAmount,
			"remittedAmount",
		);
		// Duplicate ids count once, and a shipment already reconciled
		// can never be reconciled again — each reconciliation opens a
		// finance receivable, so a repeat would double-count the COD.
		const shipmentIds = [...new Set(input.shipmentIds)];
		const alreadyReconciled = new Set(
			this.store
				.listReconciliations(tenantId)
				.flatMap((entry) => entry.shipmentIds),
		);
		const shipments = shipmentIds.map((shipmentId) => {
			if (alreadyReconciled.has(shipmentId)) {
				throw new ApiError(
					"SHIPMENT_ALREADY_RECONCILED",
					"Shipment was already included in a COD reconciliation",
					409,
					{ shipmentId },
				);
			}
			const shipment = this.getShipment(tenantId, shipmentId);
			if (shipment.carrierId !== input.carrierId) {
				throw new ApiError(
					"SHIPMENT_CARRIER_MISMATCH",
					"Shipment does not belong to this carrier",
					409,
					{ shipmentId },
				);
			}
			if (shipment.status !== "delivered") {
				throw new ApiError(
					"SHIPMENT_NOT_DELIVERED",
					"Only delivered shipments carry collectible COD",
					409,
					{ shipmentId, status: shipment.status },
				);
			}
			return shipment;
		});
		const expectedAmount = shipments.reduce(
			(sum, shipment) => sum + shipment.codAmount,
			0,
		);
		const reconciliation: CodReconciliation = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			carrierId: input.carrierId,
			shipmentIds,
			expectedAmount,
			remittedAmount,
			difference: remittedAmount - expectedAmount,
			status: "open",
			createdAt: Date.now(),
		};
		this.store.insertReconciliation(reconciliation);
		this.audit(
			tenantId,
			options,
			"logistics.cod-reconciled",
			reconciliation.id,
			{
				expectedAmount,
				remittedAmount,
				difference: reconciliation.difference,
			},
		);
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `logistics.cod-reconciled:${reconciliation.id}`,
				type: "logistics.cod-reconciled",
				tenantId: reconciliation.tenantId,
				correlationId: options.correlationId ?? createCorrelationId(),
				actorId: options.actorId,
				payload: {
					reconciliationId: reconciliation.id,
					carrierId: reconciliation.carrierId,
					shipmentIds: reconciliation.shipmentIds,
					expectedAmount,
					remittedAmount,
					difference: reconciliation.difference,
				},
			});
			void this.deps.outbox?.dispatchPending();
		}
		return reconciliation;
	}

	listCodReconciliations(
		tenantId: string,
		filter: { carrierId?: string; status?: CodReconciliationStatus } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<CodReconciliation> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listReconciliations(tenantId)
			.filter((reconciliation) => {
				if (
					filter.carrierId !== undefined &&
					reconciliation.carrierId !== filter.carrierId
				)
					return false;
				if (
					filter.status !== undefined &&
					reconciliation.status !== filter.status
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

	/**
	 * Closes a reconciliation (LOG-07 difference handling). A clean
	 * reconciliation (difference 0) resolves without a note; a
	 * difference must be explained — the note is the explanation the
	 * finance team will read.
	 */
	resolveCodReconciliation(
		tenantId: string,
		reconciliationId: string,
		input: { note?: string },
		options: CallOptions = {},
	): CodReconciliation {
		const reconciliation = this.store.findReconciliation(
			tenantId,
			reconciliationId,
		);
		if (!reconciliation) {
			throw new ApiError(
				"RECONCILIATION_NOT_FOUND",
				"COD reconciliation not found",
				404,
			);
		}
		if (reconciliation.status === "resolved") return reconciliation;
		if (reconciliation.difference !== 0 && !input.note) {
			throw new ApiError(
				"RECONCILIATION_NOTE_REQUIRED",
				"A reconciliation with a difference needs an explanation note",
				400,
			);
		}
		const updated: CodReconciliation = {
			...reconciliation,
			status: "resolved",
			resolutionNote: input.note,
			resolvedAt: Date.now(),
		};
		this.store.updateReconciliation(updated);
		this.audit(
			tenantId,
			options,
			"logistics.cod-reconciliation-resolved",
			updated.id,
			{ difference: updated.difference, note: input.note },
		);
		return updated;
	}

	// ── Internals ───────────────────────────────────────────────────────

	private recordEvent(
		tenantId: string,
		shipment: Shipment,
		status: ShipmentStatus,
		extra: {
			source: ShipmentEvent["source"];
			rawStatus?: string;
			note?: string;
			externalEventId?: string;
			occurredAt?: number;
		},
	): void {
		this.store.insertEvent({
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			shipmentId: shipment.id,
			status,
			rawStatus: extra.rawStatus,
			note: extra.note,
			source: extra.source,
			externalEventId: extra.externalEventId,
			occurredAt: extra.occurredAt ?? Date.now(),
		});
	}

	private emitException(
		tenantId: string,
		shipment: Shipment,
		options: CallOptions,
		status: string,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.outbox?.append({
			eventId: `logistics.shipment-exception:${shipment.id}:${status}`,
			type: "logistics.shipment-exception",
			tenantId: tenantId.trim().toLowerCase(),
			correlationId: options.correlationId ?? createCorrelationId(),
			actorId: options.actorId,
			payload: {
				shipmentId: shipment.id,
				carrierId: shipment.carrierId,
				status,
				reason: shipment.exceptionReason,
			},
		});
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: options.actorId ?? "system",
			action,
			objectType: "logistics-fulfilment",
			objectId,
			correlationId: options.correlationId,
			after,
		});
	}
}
