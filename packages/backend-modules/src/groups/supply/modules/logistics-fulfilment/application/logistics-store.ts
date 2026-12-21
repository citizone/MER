import type {
	Carrier,
	CarrierService,
	CodReconciliation,
	DeliveryPromise,
	LabelBatch,
	RateTable,
	Shipment,
	ShipmentEvent,
	WarehouseRoutingRule,
} from "../domain/logistics";

/**
 * Storage contract for the logistics-fulfilment module. The same
 * interface is what a persistent (PostgreSQL) implementation must
 * honour.
 */
export interface LogisticsStore {
	insertCarrier(carrier: Carrier): void;
	updateCarrier(carrier: Carrier): void;
	listCarriers(tenantId: string): Carrier[];
	findCarrier(tenantId: string, carrierId: string): Carrier | undefined;
	findCarrierByCode(tenantId: string, code: string): Carrier | undefined;
	insertService(service: CarrierService): void;
	listServices(tenantId: string, carrierId?: string): CarrierService[];
	findService(
		tenantId: string,
		serviceId: string,
	): CarrierService | undefined;
	insertRateTable(row: RateTable): void;
	listRateTables(tenantId: string): RateTable[];
	insertPromise(promise: DeliveryPromise): void;
	listPromises(tenantId: string): DeliveryPromise[];
	insertShipment(shipment: Shipment): void;
	updateShipment(shipment: Shipment): void;
	listShipments(tenantId: string): Shipment[];
	findShipment(tenantId: string, shipmentId: string): Shipment | undefined;
	findShipmentBySource(
		tenantId: string,
		sourceType: string,
		sourceId: string,
	): Shipment | undefined;
	findShipmentByTracking(
		tenantId: string,
		trackingCode: string,
	): Shipment | undefined;
	insertEvent(event: ShipmentEvent): void;
	listEvents(tenantId: string, shipmentId: string): ShipmentEvent[];
	/** True when this carrier webhook event was already ingested. */
	hasWebhookEvent(
		tenantId: string,
		carrierCode: string,
		externalEventId: string,
	): boolean;
	markWebhookEvent(
		tenantId: string,
		carrierCode: string,
		externalEventId: string,
	): void;
	insertLabelBatch(batch: LabelBatch): void;
	findLabelBatch(tenantId: string, batchId: string): LabelBatch | undefined;
	insertReconciliation(reconciliation: CodReconciliation): void;
	updateReconciliation(reconciliation: CodReconciliation): void;
	listReconciliations(tenantId: string): CodReconciliation[];
	findReconciliation(
		tenantId: string,
		reconciliationId: string,
	): CodReconciliation | undefined;
	insertRoutingRule(rule: WarehouseRoutingRule): void;
	updateRoutingRule(rule: WarehouseRoutingRule): void;
	deleteRoutingRule(tenantId: string, ruleId: string): void;
	listRoutingRules(tenantId: string): WarehouseRoutingRule[];
	findRoutingRule(
		tenantId: string,
		ruleId: string,
	): WarehouseRoutingRule | undefined;
	/** Next per-tenant shipment sequence (1-based). */
	nextShipmentSequence(tenantId: string): number;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory LogisticsStore keyed by tenant. */
export class InMemoryLogisticsStore implements LogisticsStore {
	private readonly carriers = new Map<string, Carrier[]>();
	private readonly services = new Map<string, CarrierService[]>();
	private readonly rateTables = new Map<string, RateTable[]>();
	private readonly promises = new Map<string, DeliveryPromise[]>();
	private readonly shipments = new Map<string, Shipment[]>();
	private readonly events = new Map<string, ShipmentEvent[]>();
	private readonly webhookEvents = new Set<string>();
	private readonly labelBatches = new Map<string, LabelBatch[]>();
	private readonly reconciliations = new Map<string, CodReconciliation[]>();
	private readonly routingRules = new Map<string, WarehouseRoutingRule[]>();
	private readonly sequences = new Map<string, number>();

	private push<T>(map: Map<string, T[]>, tenantId: string, row: T): void {
		const key = tenantKey(tenantId);
		const list = map.get(key) ?? [];
		list.push(row);
		map.set(key, list);
	}

	private replace<T extends { id: string }>(
		map: Map<string, T[]>,
		tenantId: string,
		row: T,
	): void {
		const list = map.get(tenantKey(tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === row.id);
		if (index >= 0) list[index] = row;
	}

	private all<T>(map: Map<string, T[]>, tenantId: string): T[] {
		return [...(map.get(tenantKey(tenantId)) ?? [])];
	}

	insertCarrier(carrier: Carrier): void {
		this.push(this.carriers, carrier.tenantId, carrier);
	}
	updateCarrier(carrier: Carrier): void {
		this.replace(this.carriers, carrier.tenantId, carrier);
	}
	listCarriers(tenantId: string): Carrier[] {
		return this.all(this.carriers, tenantId);
	}
	findCarrier(tenantId: string, carrierId: string): Carrier | undefined {
		return this.listCarriers(tenantId).find((c) => c.id === carrierId);
	}
	findCarrierByCode(tenantId: string, code: string): Carrier | undefined {
		return this.listCarriers(tenantId).find((c) => c.code === code);
	}

	insertService(service: CarrierService): void {
		this.push(this.services, service.tenantId, service);
	}
	listServices(tenantId: string, carrierId?: string): CarrierService[] {
		return this.all(this.services, tenantId).filter(
			(s) => carrierId === undefined || s.carrierId === carrierId,
		);
	}
	findService(
		tenantId: string,
		serviceId: string,
	): CarrierService | undefined {
		return this.all(this.services, tenantId).find(
			(s) => s.id === serviceId,
		);
	}

	insertRateTable(row: RateTable): void {
		this.push(this.rateTables, row.tenantId, row);
	}
	listRateTables(tenantId: string): RateTable[] {
		return this.all(this.rateTables, tenantId);
	}

	insertPromise(promise: DeliveryPromise): void {
		this.push(this.promises, promise.tenantId, promise);
	}
	listPromises(tenantId: string): DeliveryPromise[] {
		return this.all(this.promises, tenantId);
	}

	insertShipment(shipment: Shipment): void {
		this.push(this.shipments, shipment.tenantId, shipment);
	}
	updateShipment(shipment: Shipment): void {
		this.replace(this.shipments, shipment.tenantId, shipment);
	}
	listShipments(tenantId: string): Shipment[] {
		return this.all(this.shipments, tenantId);
	}
	findShipment(tenantId: string, shipmentId: string): Shipment | undefined {
		return this.listShipments(tenantId).find((s) => s.id === shipmentId);
	}
	findShipmentBySource(
		tenantId: string,
		sourceType: string,
		sourceId: string,
	): Shipment | undefined {
		return this.listShipments(tenantId).find(
			(s) => s.sourceType === sourceType && s.sourceId === sourceId,
		);
	}
	findShipmentByTracking(
		tenantId: string,
		trackingCode: string,
	): Shipment | undefined {
		return this.listShipments(tenantId).find(
			(s) => s.trackingCode === trackingCode,
		);
	}

	insertEvent(event: ShipmentEvent): void {
		this.push(this.events, event.tenantId, event);
	}
	listEvents(tenantId: string, shipmentId: string): ShipmentEvent[] {
		return this.all(this.events, tenantId)
			.filter((e) => e.shipmentId === shipmentId)
			.sort((a, b) => a.occurredAt - b.occurredAt);
	}

	hasWebhookEvent(
		tenantId: string,
		carrierCode: string,
		externalEventId: string,
	): boolean {
		return this.webhookEvents.has(
			`${tenantKey(tenantId)}:${carrierCode}:${externalEventId}`,
		);
	}
	markWebhookEvent(
		tenantId: string,
		carrierCode: string,
		externalEventId: string,
	): void {
		this.webhookEvents.add(
			`${tenantKey(tenantId)}:${carrierCode}:${externalEventId}`,
		);
	}

	insertLabelBatch(batch: LabelBatch): void {
		this.push(this.labelBatches, batch.tenantId, batch);
	}
	findLabelBatch(tenantId: string, batchId: string): LabelBatch | undefined {
		return this.all(this.labelBatches, tenantId).find(
			(b) => b.id === batchId,
		);
	}

	insertReconciliation(reconciliation: CodReconciliation): void {
		this.push(
			this.reconciliations,
			reconciliation.tenantId,
			reconciliation,
		);
	}
	updateReconciliation(reconciliation: CodReconciliation): void {
		this.replace(
			this.reconciliations,
			reconciliation.tenantId,
			reconciliation,
		);
	}
	listReconciliations(tenantId: string): CodReconciliation[] {
		return this.all(this.reconciliations, tenantId);
	}
	findReconciliation(
		tenantId: string,
		reconciliationId: string,
	): CodReconciliation | undefined {
		return this.listReconciliations(tenantId).find(
			(r) => r.id === reconciliationId,
		);
	}

	insertRoutingRule(rule: WarehouseRoutingRule): void {
		this.push(this.routingRules, rule.tenantId, rule);
	}
	updateRoutingRule(rule: WarehouseRoutingRule): void {
		this.replace(this.routingRules, rule.tenantId, rule);
	}
	deleteRoutingRule(tenantId: string, ruleId: string): void {
		const key = tenantKey(tenantId);
		const list = this.routingRules.get(key) ?? [];
		this.routingRules.set(
			key,
			list.filter((r) => r.id !== ruleId),
		);
	}
	listRoutingRules(tenantId: string): WarehouseRoutingRule[] {
		return this.all(this.routingRules, tenantId);
	}
	findRoutingRule(
		tenantId: string,
		ruleId: string,
	): WarehouseRoutingRule | undefined {
		return this.listRoutingRules(tenantId).find((r) => r.id === ruleId);
	}

	nextShipmentSequence(tenantId: string): number {
		const key = tenantKey(tenantId);
		const next = (this.sequences.get(key) ?? 0) + 1;
		this.sequences.set(key, next);
		return next;
	}

	/** UP26 P1 records (journeys, seams, batches) kept in this store so
	 * the snapshot persistence layer durably saves them with the module. */
	private readonly up26Records = new Map<string, unknown[]>();

	up26List<T>(tenantId: string, kind: string): T[] {
		return [
			...((this.up26Records.get(
				`${tenantId.trim().toLowerCase()}|${kind}`,
			) ?? []) as T[]),
		];
	}

	up26Insert<T>(tenantId: string, kind: string, row: T): T {
		const key = `${tenantId.trim().toLowerCase()}|${kind}`;
		const list = this.up26Records.get(key) ?? [];
		list.push(row);
		this.up26Records.set(key, list);
		return row;
	}

	up26Update<T extends { id: string }>(
		tenantId: string,
		kind: string,
		row: T,
	): T {
		const key = `${tenantId.trim().toLowerCase()}|${kind}`;
		const list = (this.up26Records.get(key) ?? []) as T[];
		const index = list.findIndex((entry) => entry.id === row.id);
		if (index >= 0) list[index] = row;
		else list.push(row);
		this.up26Records.set(key, list as unknown[]);
		return row;
	}
}
