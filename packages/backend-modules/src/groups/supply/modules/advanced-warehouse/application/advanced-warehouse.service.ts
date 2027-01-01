import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertNonEmptyString,
	assertNumber as assertValidNumber,
	createCorrelationId,
	paginate,
	parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type {
	InventoryStockAdjustedPayload,
	OmniOrderImportedPayload,
} from "@mer/backend-platform/src/events/event-registry";
import { CatalogInventoryService } from "../../catalog-inventory/public";
import type {
	BinAssignment,
	CountSession,
	PickTask,
	PickWave,
	PutawaySuggestion,
	StorageBin,
	WarehouseZone,
} from "../domain/advanced-warehouse";
import type { AdvancedWarehouseStore } from "./advanced-warehouse-store";

export interface AdvancedWarehouseServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	/** Quantities are always read from the inventory ledger (INV). */
	inventory: CatalogInventoryService;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

function normalizeSku(value: unknown): string {
	return assertNonEmptyString(value, "sku").toUpperCase();
}

function assertPositiveQuantity(value: unknown, field = "quantity"): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
		throw new ApiError(
			"INVALID_QUANTITY",
			`${field} must be a positive integer`,
			400,
		);
	}
	return value;
}

const registeredOutboxes = new WeakSet<OutboxStore>();

/**
 * Advanced warehouse application service (WMS). Owns warehouse layout
 * (zones, bins, SKU placements), putaway suggestions, picking tasks and
 * cycle counts. It deliberately keeps no stock numbers of its own:
 * availability checks and count expectations are read live from the
 * inventory ledger, and count variances are settled through INV
 * adjustments — never by editing a local balance.
 */
export class AdvancedWarehouseService {
	constructor(
		private readonly store: AdvancedWarehouseStore,
		private readonly deps: AdvancedWarehouseServiceDeps,
	) {}

	/**
	 * Subscribes the event-driven warehouse work: receipts announced by
	 * INV become putaway suggestions, and imported omnichannel orders
	 * become picking tasks. Registration is idempotent per outbox
	 * instance (the POS checkout pattern).
	 */
	registerOutboxHandlers(outbox: OutboxStore): void {
		if (registeredOutboxes.has(outbox)) return;
		registeredOutboxes.add(outbox);

		outbox.subscribe("inventory.stock-adjusted", (envelope) => {
			const payload = envelope.payload as InventoryStockAdjustedPayload;
			if (payload.movementType !== "receipt") return;
			this.recordPutawaySuggestion(
				envelope.tenantId,
				{
					warehouseId: payload.warehouseId,
					sku: payload.sku,
					quantity: payload.quantityDelta,
					movementId: payload.movementId,
				},
				{
					actorId: envelope.actorId,
					correlationId: envelope.correlationId,
				},
			);
		});

		outbox.subscribe("omni.order-imported", (envelope) => {
			const payload = envelope.payload as OmniOrderImportedPayload;
			this.createPickTask(
				envelope.tenantId,
				{
					warehouseId: payload.warehouseId,
					referenceType: "omni-order",
					referenceId: payload.orderId,
					lines: payload.lines.map((line) => ({
						sku: line.sku,
						quantity: line.quantity,
					})),
				},
				{
					actorId: envelope.actorId,
					correlationId: envelope.correlationId,
					emitSideEffects: false,
				},
			);
		});
	}

	// ── Layout: zones, bins, assignments ────────────────────────────────

	createZone(
		tenantId: string,
		input: { warehouseId: string; code: string; name: string },
		options: CallOptions = {},
	): WarehouseZone {
		this.deps.inventory.getWarehouse(tenantId, input.warehouseId);
		const code = assertNonEmptyString(input.code, "code").toUpperCase();
		if (
			this.store
				.listZones(tenantId)
				.some(
					(zone) =>
						zone.warehouseId === input.warehouseId &&
						zone.code === code,
				)
		) {
			throw new ApiError(
				"ZONE_CODE_TAKEN",
				`Zone code already exists in this warehouse: ${code}`,
				409,
			);
		}
		const zone: WarehouseZone = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			warehouseId: input.warehouseId,
			code,
			name: assertNonEmptyString(input.name, "name"),
			createdAt: Date.now(),
		};
		this.store.insertZone(zone);
		this.audit(
			options,
			zone.tenantId,
			"warehouse.zone-created",
			"warehouse-zone",
			zone.id,
			this.zoneSnapshot(zone),
		);
		return zone;
	}

	listZones(
		tenantId: string,
		filter: { warehouseId?: string } = {},
	): WarehouseZone[] {
		return this.store
			.listZones(tenantId)
			.filter(
				(zone) =>
					filter.warehouseId === undefined ||
					zone.warehouseId === filter.warehouseId,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	getZone(tenantId: string, zoneId: string): WarehouseZone {
		const zone = this.store.findZone(tenantId, zoneId);
		if (!zone) throw new ApiError("ZONE_NOT_FOUND", "Zone not found", 404);
		return zone;
	}

	updateZone(
		tenantId: string,
		zoneId: string,
		patch: { code?: string; name?: string },
		options: CallOptions = {},
	): WarehouseZone {
		const zone = this.getZone(tenantId, zoneId);
		const code =
			patch.code === undefined
				? zone.code
				: assertNonEmptyString(patch.code, "code").toUpperCase();
		if (
			this.store
				.listZones(tenantId)
				.some(
					(other) =>
						other.id !== zone.id &&
						other.warehouseId === zone.warehouseId &&
						other.code === code,
				)
		) {
			throw new ApiError(
				"ZONE_CODE_TAKEN",
				`Zone code already exists in this warehouse: ${code}`,
				409,
			);
		}
		const updated: WarehouseZone = {
			...zone,
			code,
			name:
				patch.name === undefined
					? zone.name
					: assertNonEmptyString(patch.name, "name"),
		};
		this.store.updateZone(updated);
		this.audit(
			options,
			updated.tenantId,
			"warehouse.zone-updated",
			"warehouse-zone",
			updated.id,
			this.zoneSnapshot(updated),
			this.zoneSnapshot(zone),
		);
		return updated;
	}

	deleteZone(
		tenantId: string,
		zoneId: string,
		options: CallOptions = {},
	): WarehouseZone {
		const zone = this.getZone(tenantId, zoneId);
		if (
			this.store.listBins(tenantId).some((bin) => bin.zoneId === zone.id)
		) {
			throw new ApiError(
				"ZONE_IN_USE",
				"Zone still has bins and cannot be deleted",
				409,
			);
		}
		this.store.deleteZone(tenantId, zone.id);
		this.audit(
			options,
			zone.tenantId,
			"warehouse.zone-deleted",
			"warehouse-zone",
			zone.id,
			{ ...this.zoneSnapshot(zone), deleted: true },
			this.zoneSnapshot(zone),
		);
		return zone;
	}

	createBin(
		tenantId: string,
		input: { zoneId: string; code: string },
		options: CallOptions = {},
	): StorageBin {
		const zone = this.getZone(tenantId, input.zoneId);
		const code = assertNonEmptyString(input.code, "code").toUpperCase();
		if (
			this.store
				.listBins(tenantId)
				.some((bin) => bin.zoneId === zone.id && bin.code === code)
		) {
			throw new ApiError(
				"BIN_CODE_TAKEN",
				`Bin code already exists in this zone: ${code}`,
				409,
			);
		}
		const bin: StorageBin = {
			id: randomUUID(),
			tenantId: zone.tenantId,
			warehouseId: zone.warehouseId,
			zoneId: zone.id,
			code,
			createdAt: Date.now(),
		};
		this.store.insertBin(bin);
		this.audit(
			options,
			bin.tenantId,
			"warehouse.bin-created",
			"storage-bin",
			bin.id,
			this.binSnapshot(bin),
		);
		return bin;
	}

	listBins(
		tenantId: string,
		filter: { warehouseId?: string; zoneId?: string } = {},
	): StorageBin[] {
		return this.store
			.listBins(tenantId)
			.filter((bin) => {
				if (
					filter.warehouseId !== undefined &&
					bin.warehouseId !== filter.warehouseId
				)
					return false;
				if (filter.zoneId !== undefined && bin.zoneId !== filter.zoneId)
					return false;
				return true;
			})
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	getBin(tenantId: string, binId: string): StorageBin {
		const bin = this.store.findBin(tenantId, binId);
		if (!bin) throw new ApiError("BIN_NOT_FOUND", "Bin not found", 404);
		return bin;
	}

	updateBin(
		tenantId: string,
		binId: string,
		patch: { code?: string; zoneId?: string },
		options: CallOptions = {},
	): StorageBin {
		const bin = this.getBin(tenantId, binId);
		const zone =
			patch.zoneId === undefined
				? undefined
				: this.getZone(tenantId, patch.zoneId);
		const zoneId = zone?.id ?? bin.zoneId;
		const code =
			patch.code === undefined
				? bin.code
				: assertNonEmptyString(patch.code, "code").toUpperCase();
		if (
			this.store
				.listBins(tenantId)
				.some(
					(other) =>
						other.id !== bin.id &&
						other.zoneId === zoneId &&
						other.code === code,
				)
		) {
			throw new ApiError(
				"BIN_CODE_TAKEN",
				`Bin code already exists in this zone: ${code}`,
				409,
			);
		}
		const updated: StorageBin = {
			...bin,
			code,
			zoneId,
			warehouseId: zone?.warehouseId ?? bin.warehouseId,
		};
		this.store.updateBin(updated);
		this.audit(
			options,
			updated.tenantId,
			"warehouse.bin-updated",
			"storage-bin",
			updated.id,
			this.binSnapshot(updated),
			this.binSnapshot(bin),
		);
		return updated;
	}

	deleteBin(
		tenantId: string,
		binId: string,
		options: CallOptions = {},
	): StorageBin {
		const bin = this.getBin(tenantId, binId);
		if (
			this.store
				.listAssignments(tenantId)
				.some((assignment) => assignment.binId === bin.id)
		) {
			throw new ApiError(
				"BIN_IN_USE",
				"Bin still has SKU assignments and cannot be deleted",
				409,
			);
		}
		this.store.deleteBin(tenantId, bin.id);
		this.audit(
			options,
			bin.tenantId,
			"warehouse.bin-deleted",
			"storage-bin",
			bin.id,
			{ ...this.binSnapshot(bin), deleted: true },
			this.binSnapshot(bin),
		);
		return bin;
	}

	assignBin(
		tenantId: string,
		input: { binId: string; sku: string },
		options: CallOptions = {},
	): BinAssignment {
		const bin = this.getBin(tenantId, input.binId);
		const sku = normalizeSku(input.sku);
		const existing = this.store
			.listAssignments(tenantId)
			.find(
				(assignment) =>
					assignment.binId === bin.id && assignment.sku === sku,
			);
		if (existing) return existing;
		const assignment: BinAssignment = {
			id: randomUUID(),
			tenantId: bin.tenantId,
			warehouseId: bin.warehouseId,
			binId: bin.id,
			sku,
			assignedAt: Date.now(),
		};
		this.store.insertAssignment(assignment);
		this.audit(
			options,
			assignment.tenantId,
			"warehouse.bin-assigned",
			"bin-assignment",
			assignment.id,
			{
				warehouseId: assignment.warehouseId,
				binId: assignment.binId,
				sku: assignment.sku,
			},
		);
		return assignment;
	}

	listAssignments(
		tenantId: string,
		filter: { warehouseId?: string; sku?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<BinAssignment> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listAssignments(tenantId)
			.filter((assignment) => {
				if (
					filter.warehouseId !== undefined &&
					assignment.warehouseId !== filter.warehouseId
				)
					return false;
				if (
					filter.sku !== undefined &&
					assignment.sku !== normalizeSku(filter.sku)
				)
					return false;
				return true;
			})
			.sort((a, b) => a.assignedAt - b.assignedAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	/** The bin a SKU should be picked from / put away to, when known. */
	findBinForSku(
		tenantId: string,
		warehouseId: string,
		sku: string,
	): StorageBin | undefined {
		const normalized = normalizeSku(sku);
		const assignment = this.store
			.listAssignments(tenantId)
			.find(
				(entry) =>
					entry.warehouseId === warehouseId &&
					entry.sku === normalized,
			);
		return assignment
			? this.store.findBin(tenantId, assignment.binId)
			: undefined;
	}

	// ── Putaway ─────────────────────────────────────────────────────────

	suggestPutaway(
		tenantId: string,
		warehouseId: string,
		sku: string,
	): {
		sku: string;
		binId?: string;
		zoneId?: string;
		source: "assignment" | "first-bin" | "none";
	} {
		const normalized = normalizeSku(sku);
		const assigned = this.findBinForSku(tenantId, warehouseId, normalized);
		if (assigned)
			return {
				sku: normalized,
				binId: assigned.id,
				zoneId: assigned.zoneId,
				source: "assignment",
			};
		const firstBin = this.listBins(tenantId, { warehouseId })[0];
		if (firstBin)
			return {
				sku: normalized,
				binId: firstBin.id,
				zoneId: firstBin.zoneId,
				source: "first-bin",
			};
		return { sku: normalized, source: "none" };
	}

	recordPutawaySuggestion(
		tenantId: string,
		input: {
			warehouseId: string;
			sku: string;
			quantity: number;
			movementId: string;
		},
		options: CallOptions = {},
	): PutawaySuggestion {
		const suggestion: PutawaySuggestion = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			warehouseId: input.warehouseId,
			sku: normalizeSku(input.sku),
			quantity: input.quantity,
			suggestedBinId: this.findBinForSku(
				tenantId,
				input.warehouseId,
				input.sku,
			)?.id,
			movementId: input.movementId,
			createdAt: Date.now(),
		};
		this.store.insertPutawaySuggestion(suggestion);
		this.audit(
			options,
			suggestion.tenantId,
			"warehouse.putaway-suggested",
			"putaway-suggestion",
			suggestion.id,
			{
				warehouseId: suggestion.warehouseId,
				sku: suggestion.sku,
				quantity: suggestion.quantity,
				suggestedBinId: suggestion.suggestedBinId ?? null,
				movementId: suggestion.movementId,
			},
		);
		return suggestion;
	}

	listPutawaySuggestions(
		tenantId: string,
		filter: { warehouseId?: string; sku?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PutawaySuggestion> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listPutawaySuggestions(tenantId)
			.filter((suggestion) => {
				if (
					filter.warehouseId !== undefined &&
					suggestion.warehouseId !== filter.warehouseId
				)
					return false;
				if (
					filter.sku !== undefined &&
					suggestion.sku !== normalizeSku(filter.sku)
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

	// ── Picking ─────────────────────────────────────────────────────────

	/**
	 * Creates a picking task for an order. Quantities are checked against
	 * live INV availability — a task can never promise more than the
	 * ledger says can be picked. Confirming a pick does not move stock:
	 * the sales flow's INV issue remains the only stock mutation.
	 */
	createPickTask(
		tenantId: string,
		input: {
			warehouseId: string;
			referenceType: string;
			referenceId: string;
			lines: { sku: string; quantity: number }[];
		},
		options: CallOptions = {},
	): PickTask {
		this.deps.inventory.getWarehouse(tenantId, input.warehouseId);
		if (!Array.isArray(input.lines) || input.lines.length === 0) {
			throw new ApiError(
				"EMPTY_PICK_TASK",
				"A picking task needs at least one line",
				400,
			);
		}
		const required = new Map<string, number>();
		for (const line of input.lines) {
			const sku = normalizeSku(line.sku);
			required.set(
				sku,
				(required.get(sku) ?? 0) +
					assertPositiveQuantity(line.quantity),
			);
		}
		for (const [sku, quantity] of required) {
			const balance = this.deps.inventory.getBalance(
				tenantId,
				input.warehouseId,
				sku,
			);
			if (balance.available < quantity) {
				throw new ApiError(
					"PICK_EXCEEDS_AVAILABLE",
					`Pick quantity exceeds available stock for SKU ${sku}`,
					409,
					{
						sku,
						warehouseId: input.warehouseId,
						available: balance.available,
						requested: quantity,
					},
				);
			}
		}
		const existing = this.store
			.listPickTasks(tenantId)
			.find(
				(task) =>
					task.referenceType === input.referenceType &&
					task.referenceId === input.referenceId &&
					task.status !== "cancelled",
			);
		if (existing) return existing;
		const task: PickTask = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			warehouseId: input.warehouseId,
			referenceType: assertNonEmptyString(
				input.referenceType,
				"referenceType",
			),
			referenceId: assertNonEmptyString(input.referenceId, "referenceId"),
			lines: [...required.entries()].map(([sku, quantity]) => ({
				sku,
				quantity,
				binId: this.findBinForSku(tenantId, input.warehouseId, sku)?.id,
			})),
			status: "pending",
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertPickTask(task);
		this.audit(
			options,
			task.tenantId,
			"warehouse.pick-task-created",
			"pick-task",
			task.id,
			this.pickTaskSnapshot(task),
		);
		return task;
	}

	getPickTask(tenantId: string, taskId: string): PickTask {
		const task = this.store.findPickTask(tenantId, taskId);
		if (!task)
			throw new ApiError(
				"PICK_TASK_NOT_FOUND",
				"Pick task not found",
				404,
			);
		return task;
	}

	listPickTasks(
		tenantId: string,
		filter: {
			warehouseId?: string;
			status?: PickTask["status"];
			referenceId?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PickTask> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listPickTasks(tenantId)
			.filter((task) => {
				if (
					filter.warehouseId !== undefined &&
					task.warehouseId !== filter.warehouseId
				)
					return false;
				if (
					filter.status !== undefined &&
					task.status !== filter.status
				)
					return false;
				if (
					filter.referenceId !== undefined &&
					task.referenceId !== filter.referenceId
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

	confirmPickTask(
		tenantId: string,
		taskId: string,
		options: CallOptions = {},
	): PickTask {
		const task = this.getPickTask(tenantId, taskId);
		if (task.status === "picked") return task;
		if (task.status !== "pending") {
			throw new ApiError(
				"INVALID_PICK_STATUS",
				`Pick task is ${task.status}`,
				409,
			);
		}
		const updated: PickTask = {
			...task,
			status: "picked",
			pickedBy: options.actorId,
			pickedAt: Date.now(),
		};
		this.store.updatePickTask(updated);
		this.audit(
			options,
			task.tenantId,
			"warehouse.pick-task-confirmed",
			"pick-task",
			task.id,
			this.pickTaskSnapshot(updated),
			this.pickTaskSnapshot(task),
		);
		return updated;
	}

	cancelPickTask(
		tenantId: string,
		taskId: string,
		options: CallOptions = {},
	): PickTask {
		const task = this.getPickTask(tenantId, taskId);
		if (task.status !== "pending") {
			throw new ApiError(
				"INVALID_PICK_STATUS",
				`Only a pending pick task can be cancelled (current: ${task.status})`,
				409,
			);
		}
		const updated: PickTask = { ...task, status: "cancelled" };
		this.store.updatePickTask(updated);
		this.audit(
			options,
			task.tenantId,
			"warehouse.pick-task-cancelled",
			"pick-task",
			task.id,
			this.pickTaskSnapshot(updated),
			this.pickTaskSnapshot(task),
		);
		return updated;
	}

	// ── Cycle counts ────────────────────────────────────────────────────

	/**
	 * Opens a cycle count session. Expected quantities are snapshotted
	 * from the INV ledger at creation time; SKUs default to everything
	 * the warehouse has ever held.
	 */
	createCountSession(
		tenantId: string,
		input: { warehouseId: string; skus?: string[] },
		options: CallOptions = {},
	): CountSession {
		this.deps.inventory.getWarehouse(tenantId, input.warehouseId);
		let skus: string[];
		if (input.skus && input.skus.length > 0) {
			skus = [...new Set(input.skus.map((sku) => normalizeSku(sku)))];
		} else {
			const balances = this.deps.inventory.listBalances(
				tenantId,
				{ warehouseId: input.warehouseId },
				{ page: 1, pageSize: 200 },
			);
			skus = balances.items.map((balance) => balance.sku);
		}
		const sequence = this.store.nextCountSequence(tenantId);
		const session: CountSession = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			number: `CC-${String(sequence).padStart(4, "0")}`,
			warehouseId: input.warehouseId,
			status: "open",
			lines: skus.map((sku) => ({
				sku,
				binId: this.findBinForSku(tenantId, input.warehouseId, sku)?.id,
				expectedQuantity: this.deps.inventory.getBalance(
					tenantId,
					input.warehouseId,
					sku,
				).onHand,
			})),
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertCountSession(session);
		this.audit(
			options,
			session.tenantId,
			"warehouse.count-session-created",
			"count-session",
			session.id,
			this.countSessionSnapshot(session),
		);
		return session;
	}

	getCountSession(tenantId: string, sessionId: string): CountSession {
		const session = this.store.findCountSession(tenantId, sessionId);
		if (!session)
			throw new ApiError(
				"COUNT_SESSION_NOT_FOUND",
				"Count session not found",
				404,
			);
		return session;
	}

	listCountSessions(
		tenantId: string,
		filter: { warehouseId?: string; status?: CountSession["status"] } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<CountSession> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listCountSessions(tenantId)
			.filter((session) => {
				if (
					filter.warehouseId !== undefined &&
					session.warehouseId !== filter.warehouseId
				)
					return false;
				if (
					filter.status !== undefined &&
					session.status !== filter.status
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

	recordCount(
		tenantId: string,
		sessionId: string,
		input: { sku: string; countedQuantity: number },
		options: CallOptions = {},
	): CountSession {
		const session = this.getCountSession(tenantId, sessionId);
		if (session.status !== "open") {
			throw new ApiError(
				"COUNT_SESSION_CLOSED",
				"Count session is already closed",
				409,
			);
		}
		if (
			!Number.isInteger(input.countedQuantity) ||
			input.countedQuantity < 0
		) {
			throw new ApiError(
				"INVALID_QUANTITY",
				"countedQuantity must be a non-negative integer",
				400,
			);
		}
		const sku = normalizeSku(input.sku);
		if (!session.lines.some((line) => line.sku === sku)) {
			throw new ApiError(
				"COUNT_LINE_NOT_IN_SESSION",
				`SKU was not part of the count session: ${sku}`,
				400,
			);
		}
		const updated: CountSession = {
			...session,
			lines: session.lines.map((line) =>
				line.sku === sku
					? {
							...line,
							countedQuantity: input.countedQuantity,
							variance:
								input.countedQuantity - line.expectedQuantity,
						}
					: line,
			),
		};
		this.store.updateCountSession(updated);
		this.audit(
			options,
			session.tenantId,
			"warehouse.count-recorded",
			"count-session",
			session.id,
			this.countSessionSnapshot(updated),
			this.countSessionSnapshot(session),
		);
		return updated;
	}

	/**
	 * Closes a session and settles every variance through the INV ledger
	 * as a reasoned adjustment (reference `cycle-count` / session id), so
	 * the correction is itself auditable stock history. Each variance
	 * also emits `warehouse.count-variance`. Closing twice is a no-op.
	 */
	closeCountSession(
		tenantId: string,
		sessionId: string,
		options: CallOptions = {},
	): CountSession {
		const session = this.getCountSession(tenantId, sessionId);
		if (session.status === "closed") return session;
		const uncounted = session.lines
			.filter((line) => line.countedQuantity === undefined)
			.map((line) => line.sku);
		if (uncounted.length > 0) {
			throw new ApiError(
				"COUNT_INCOMPLETE",
				"Every line must be counted before the session can close",
				409,
				{
					uncountedSkus: uncounted,
				},
			);
		}
		const correlationId = options.correlationId ?? createCorrelationId();
		for (const line of session.lines) {
			if (line.variance === undefined || line.variance === 0) continue;
			this.deps.inventory.adjustStock(tenantId, {
				warehouseId: session.warehouseId,
				sku: line.sku,
				delta: line.variance,
				reason: `Cycle count ${session.number}`,
				referenceType: "cycle-count",
				referenceId: session.id,
				actorId: options.actorId,
				correlationId,
			});
			if (options.emitSideEffects !== false) {
				this.deps.outbox?.append({
					eventId: `warehouse.count-variance:${session.id}:${line.sku}`,
					type: "warehouse.count-variance",
					tenantId: session.tenantId,
					correlationId,
					actorId: options.actorId,
					payload: {
						countSessionId: session.id,
						warehouseId: session.warehouseId,
						sku: line.sku,
						binId: line.binId,
						expectedQuantity: line.expectedQuantity,
						countedQuantity: line.countedQuantity!,
						variance: line.variance,
					},
				});
			}
		}
		const closed: CountSession = {
			...session,
			status: "closed",
			closedAt: Date.now(),
		};
		this.store.updateCountSession(closed);
		this.audit(
			{ ...options, correlationId },
			session.tenantId,
			"warehouse.count-session-closed",
			"count-session",
			session.id,
			{
				...this.countSessionSnapshot(closed),
				variances: session.lines.filter(
					(line) => (line.variance ?? 0) !== 0,
				).length,
			},
			this.countSessionSnapshot(session),
		);
		return closed;
	}

	// ── WMS-UP26-P1 ────────────────────────────────────────────────────

	/** Wave picking: group pending pick tasks, route sorted by location code. */
	createPickWave(
		tenantId: string,
		input: { warehouseId: string; taskIds?: string[] },
		options: CallOptions = {},
	): PickWave {
		this.deps.inventory.getWarehouse(tenantId, input.warehouseId);
		const tasks = this.store
			.listPickTasks(tenantId)
			.filter(
				(t) =>
					t.warehouseId === input.warehouseId &&
					t.status === "pending" &&
					(!input.taskIds || input.taskIds.includes(t.id)),
			);
		if (!tasks.length)
			throw new ApiError(
				"NO_PENDING_PICK_TASKS",
				"There is no pending pick task",
				409,
			);
		const bins = new Map(
			this.store.listBins(tenantId).map((b) => [b.id, b]),
		);
		const stops = new Map<string, PickWave["route"][number]>();
		for (const task of tasks)
			for (const line of task.lines) {
				const bin = line.binId
					? bins.get(line.binId)
					: this.findBinForSku(tenantId, input.warehouseId, line.sku);
				const key = `${bin?.id ?? "-"}:${line.sku}`;
				const stop = stops.get(key) ?? {
					seq: 0,
					binId: bin?.id,
					binCode: bin?.code,
					sku: line.sku,
					quantity: 0,
					taskIds: [],
					picked: false,
				};
				stop.quantity += line.quantity;
				if (!stop.taskIds.includes(task.id)) stop.taskIds.push(task.id);
				stops.set(key, stop);
			}
		const route = [...stops.values()]
			.sort(
				(a, b) =>
					(a.binCode ?? "￿").localeCompare(b.binCode ?? "￿") ||
					a.sku.localeCompare(b.sku),
			)
			.map((stop, i) => ({ ...stop, seq: i + 1 }));
		const wave: PickWave = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			warehouseId: input.warehouseId,
			taskIds: tasks.map((t) => t.id),
			route,
			status: "open",
			createdAt: Date.now(),
		};
		this.store.insertPickWave(wave);
		this.audit(
			options,
			wave.tenantId,
			"warehouse.pick-wave-created",
			"pick-wave",
			wave.id,
			this.pickWaveSnapshot(wave),
		);
		return wave;
	}

	/** Scan codes (SKU or location code) to confirm each stop; complete the wave when done. */
	scanPickWave(
		tenantId: string,
		waveId: string,
		input: { scannedCode: string },
		options: CallOptions = {},
	) {
		const wave = this.store.findPickWave(tenantId, waveId);
		if (!wave)
			throw new ApiError(
				"PICK_WAVE_NOT_FOUND",
				"Pick wave not found",
				404,
			);
		if (wave.status === "picked") return wave;
		const before = this.pickWaveSnapshot(wave);
		const code = assertNonEmptyString(input.scannedCode, "scannedCode")
			.trim()
			.toUpperCase();
		const stop = wave.route.find(
			(r) =>
				!r.picked &&
				(r.sku.toUpperCase() === code ||
					r.binCode?.toUpperCase() === code),
		);
		if (!stop)
			throw new ApiError(
				"SCAN_MISMATCH",
				`Scanned code ${code} does not match any remaining stop`,
				409,
			);
		stop.picked = true;
		if (wave.route.every((r) => r.picked)) {
			for (const taskId of wave.taskIds)
				this.confirmPickTask(tenantId, taskId, options);
			wave.status = "picked";
		}
		this.store.updatePickWave(wave);
		this.audit(
			options,
			wave.tenantId,
			"warehouse.pick-wave-scanned",
			"pick-wave",
			wave.id,
			{ ...this.pickWaveSnapshot(wave), scannedCode: code },
			before,
		);
		return wave;
	}

	/** Prioritize soon-to-expire lots (FEFO) + suggest promotion % by days left. */
	fefoPromotionSuggestions(
		tenantId: string,
		input: { warehouseId: string; withinDays?: number; at?: number },
	) {
		const at = input.at ?? Date.now();
		const withinDays =
			input.withinDays === undefined
				? 60
				: assertValidNumber(input.withinDays, "withinDays", { min: 0 });
		const DAY = 86_400_000;
		const rows = this.deps.inventory
			.listLots(tenantId, { warehouseId: input.warehouseId })
			.filter(
				(lot) =>
					lot.remainingQuantity > 0 &&
					lot.expiryDate <= at + withinDays * DAY,
			)
			.map((lot) => {
				const daysToExpiry = Math.floor((lot.expiryDate - at) / DAY);
				return {
					lotId: lot.id,
					sku: lot.sku,
					lotCode: lot.lotCode,
					expiryDate: lot.expiryDate,
					daysToExpiry,
					remainingQuantity: lot.remainingQuantity,
					expired: daysToExpiry < 0,
					suggestedDiscountPct:
						daysToExpiry < 0
							? null
							: daysToExpiry <= 7
								? 30
								: daysToExpiry <= 30
									? 15
									: 10,
					action:
						daysToExpiry < 0
							? "quarantine-expired"
							: "promote-fefo",
				};
			});
		return { generatedAt: at, warehouseId: input.warehouseId, rows };
	}

	/**
	 * Cycle counting by location: pick the bins not counted for longest,
	 * create a count session with only the SKUs there — sales are not locked.
	 */
	createCycleCountByLocation(
		tenantId: string,
		input: { warehouseId: string; binCount?: number },
		options: CallOptions = {},
	) {
		const bins = this.store
			.listBins(tenantId)
			.filter((b) => b.warehouseId === input.warehouseId);
		if (!bins.length)
			throw new ApiError(
				"NO_BINS",
				"Warehouse has no bin locations",
				409,
			);
		const lastCounted = new Map<string, number>();
		for (const session of this.store.listCountSessions(tenantId))
			for (const line of session.lines)
				if (line.binId)
					lastCounted.set(
						line.binId,
						Math.max(
							lastCounted.get(line.binId) ?? 0,
							session.createdAt,
						),
					);
		const binCount =
			input.binCount === undefined
				? 5
				: assertValidNumber(input.binCount, "binCount", {
						min: 1,
						integer: true,
					});
		const chosen = [...bins]
			.sort(
				(a, b) =>
					(lastCounted.get(a.id) ?? 0) - (lastCounted.get(b.id) ?? 0),
			)
			.slice(0, binCount);
		const chosenIds = new Set(chosen.map((b) => b.id));
		const skus = [
			...new Set(
				this.store
					.listAssignments(tenantId)
					.filter(
						(a) =>
							a.warehouseId === input.warehouseId &&
							chosenIds.has(a.binId),
					)
					.map((a) => a.sku),
			),
		];
		if (!skus.length)
			throw new ApiError(
				"NO_ASSIGNMENTS",
				"The selected locations have no SKU assigned",
				409,
			);
		const session = this.createCountSession(
			tenantId,
			{ warehouseId: input.warehouseId, skus },
			options,
		);
		return {
			session,
			locations: chosen.map((b) => ({ binId: b.id, binCode: b.code })),
			salesBlocked: false,
		};
	}

	// ── Audit (allowlist snapshots, before/after) ─────────────────────

	private zoneSnapshot(zone: WarehouseZone): Record<string, unknown> {
		return {
			warehouseId: zone.warehouseId,
			code: zone.code,
			name: zone.name,
		};
	}

	private binSnapshot(bin: StorageBin): Record<string, unknown> {
		return {
			warehouseId: bin.warehouseId,
			zoneId: bin.zoneId,
			code: bin.code,
		};
	}

	private pickTaskSnapshot(task: PickTask): Record<string, unknown> {
		return {
			warehouseId: task.warehouseId,
			referenceType: task.referenceType,
			referenceId: task.referenceId,
			status: task.status,
			lineCount: task.lines.length,
			lines: task.lines.map((line) => ({
				sku: line.sku,
				quantity: line.quantity,
				binId: line.binId ?? null,
			})),
			pickedBy: task.pickedBy ?? null,
		};
	}

	private countSessionSnapshot(
		session: CountSession,
	): Record<string, unknown> {
		return {
			number: session.number,
			warehouseId: session.warehouseId,
			status: session.status,
			lineCount: session.lines.length,
			lines: session.lines.map((line) => ({
				sku: line.sku,
				binId: line.binId ?? null,
				expectedQuantity: line.expectedQuantity,
				countedQuantity: line.countedQuantity ?? null,
				variance: line.variance ?? null,
			})),
		};
	}

	private pickWaveSnapshot(wave: PickWave): Record<string, unknown> {
		return {
			warehouseId: wave.warehouseId,
			status: wave.status,
			taskIds: [...wave.taskIds],
			stopCount: wave.route.length,
			pickedStopCount: wave.route.filter((stop) => stop.picked).length,
			route: wave.route.map((stop) => ({
				seq: stop.seq,
				binId: stop.binId ?? null,
				binCode: stop.binCode ?? null,
				sku: stop.sku,
				quantity: stop.quantity,
				picked: stop.picked,
			})),
		};
	}

	private audit(
		options: CallOptions,
		tenantId: string,
		action: string,
		objectType: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType,
			objectId,
			module: "advanced-warehouse",
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
