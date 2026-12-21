import type {
	ChannelFeeStatement,
	ChannelPrice,
	ImportedOrder,
	PreOrder,
	PriceChangeLogEntry,
	PriceSyncPolicy,
	PriceSyncRun,
	SalesChannel,
} from "../domain/omnichannel";

/**
 * Storage contract for the omnichannel module. Imported orders are
 * uniquely identified per tenant by (channelId, externalOrderId) —
 * that pair is the import idempotency key. The same interface is what
 * a persistent (PostgreSQL) implementation must honour.
 */
export interface OmnichannelStore {
	insertChannel(channel: SalesChannel): void;
	updateChannel(channel: SalesChannel): void;
	listChannels(tenantId: string): SalesChannel[];
	findChannel(tenantId: string, channelId: string): SalesChannel | undefined;
	insertOrder(order: ImportedOrder): void;
	removeOrder(tenantId: string, orderId: string): void;
	listOrders(tenantId: string): ImportedOrder[];
	findOrder(tenantId: string, orderId: string): ImportedOrder | undefined;
	findOrderByExternal(
		tenantId: string,
		channelId: string,
		externalOrderId: string,
	): ImportedOrder | undefined;
	insertPreOrder(preOrder: PreOrder): void;
	updatePreOrder(preOrder: PreOrder): void;
	listPreOrders(tenantId: string): PreOrder[];
	findPreOrder(tenantId: string, preOrderId: string): PreOrder | undefined;
	/** OMNI-PRICE-01 channel prices, sync runs, change log and policy. */
	upsertChannelPrice(price: ChannelPrice): void;
	listChannelPrices(tenantId: string): ChannelPrice[];
	findChannelPrice(
		tenantId: string,
		channelId: string,
		sku: string,
	): ChannelPrice | undefined;
	insertPriceSyncRun(run: PriceSyncRun): void;
	listPriceSyncRuns(tenantId: string): PriceSyncRun[];
	insertPriceChangeLog(entry: PriceChangeLogEntry): void;
	listPriceChangeLog(tenantId: string): PriceChangeLogEntry[];
	/** OMNI-UP26: marketplace fee statements. */
	insertFeeStatement(statement: ChannelFeeStatement): void;
	listFeeStatements(tenantId: string): ChannelFeeStatement[];
	findFeeStatement(
		tenantId: string,
		channelId: string,
		externalOrderId: string,
	): ChannelFeeStatement | undefined;
	getPriceSyncPolicy(tenantId: string): PriceSyncPolicy | undefined;
	setPriceSyncPolicy(tenantId: string, policy: PriceSyncPolicy): void;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory OmnichannelStore keyed by tenant. */
export class InMemoryOmnichannelStore implements OmnichannelStore {
	private readonly channels = new Map<string, SalesChannel[]>();
	private readonly orders = new Map<string, ImportedOrder[]>();
	private readonly preOrders = new Map<string, PreOrder[]>();
	private readonly channelPrices = new Map<string, ChannelPrice[]>();
	private readonly priceSyncRuns = new Map<string, PriceSyncRun[]>();
	private readonly priceChangeLog = new Map<string, PriceChangeLogEntry[]>();
	private readonly feeStatements = new Map<string, ChannelFeeStatement[]>();
	private readonly priceSyncPolicies = new Map<string, PriceSyncPolicy>();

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

	insertChannel(channel: SalesChannel): void {
		this.push(this.channels, channel.tenantId, channel);
	}
	updateChannel(channel: SalesChannel): void {
		this.replace(this.channels, channel.tenantId, channel);
	}
	listChannels(tenantId: string): SalesChannel[] {
		return this.all(this.channels, tenantId);
	}
	findChannel(tenantId: string, channelId: string): SalesChannel | undefined {
		return this.listChannels(tenantId).find(
			(channel) => channel.id === channelId,
		);
	}

	insertOrder(order: ImportedOrder): void {
		this.push(this.orders, order.tenantId, order);
	}
	removeOrder(tenantId: string, orderId: string): void {
		const key = tenantKey(tenantId);
		this.orders.set(
			key,
			(this.orders.get(key) ?? []).filter(
				(order) => order.id !== orderId,
			),
		);
	}
	listOrders(tenantId: string): ImportedOrder[] {
		return this.all(this.orders, tenantId);
	}
	findOrder(tenantId: string, orderId: string): ImportedOrder | undefined {
		return this.listOrders(tenantId).find((order) => order.id === orderId);
	}
	findOrderByExternal(
		tenantId: string,
		channelId: string,
		externalOrderId: string,
	): ImportedOrder | undefined {
		return this.listOrders(tenantId).find(
			(order) =>
				order.channelId === channelId &&
				order.externalOrderId === externalOrderId,
		);
	}

	insertPreOrder(preOrder: PreOrder): void {
		this.push(this.preOrders, preOrder.tenantId, preOrder);
	}
	updatePreOrder(preOrder: PreOrder): void {
		this.replace(this.preOrders, preOrder.tenantId, preOrder);
	}
	listPreOrders(tenantId: string): PreOrder[] {
		return this.all(this.preOrders, tenantId);
	}
	findPreOrder(tenantId: string, preOrderId: string): PreOrder | undefined {
		return this.listPreOrders(tenantId).find(
			(preOrder) => preOrder.id === preOrderId,
		);
	}

	upsertChannelPrice(price: ChannelPrice): void {
		const key = tenantKey(price.tenantId);
		const list = this.channelPrices.get(key) ?? [];
		const index = list.findIndex((entry) => entry.id === price.id);
		if (index >= 0) list[index] = price;
		else list.push(price);
		this.channelPrices.set(key, list);
	}
	listChannelPrices(tenantId: string): ChannelPrice[] {
		return this.all(this.channelPrices, tenantId);
	}
	findChannelPrice(
		tenantId: string,
		channelId: string,
		sku: string,
	): ChannelPrice | undefined {
		return this.listChannelPrices(tenantId).find(
			(entry) => entry.channelId === channelId && entry.sku === sku,
		);
	}

	insertPriceSyncRun(run: PriceSyncRun): void {
		this.push(this.priceSyncRuns, run.tenantId, run);
	}
	listPriceSyncRuns(tenantId: string): PriceSyncRun[] {
		return this.all(this.priceSyncRuns, tenantId);
	}

	insertPriceChangeLog(entry: PriceChangeLogEntry): void {
		this.push(this.priceChangeLog, entry.tenantId, entry);
	}
	listPriceChangeLog(tenantId: string): PriceChangeLogEntry[] {
		return this.all(this.priceChangeLog, tenantId);
	}

	insertFeeStatement(statement: ChannelFeeStatement): void {
		this.push(this.feeStatements, statement.tenantId, statement);
	}
	listFeeStatements(tenantId: string): ChannelFeeStatement[] {
		return this.all(this.feeStatements, tenantId);
	}
	findFeeStatement(
		tenantId: string,
		channelId: string,
		externalOrderId: string,
	): ChannelFeeStatement | undefined {
		return this.listFeeStatements(tenantId).find(
			(entry) =>
				entry.channelId === channelId &&
				entry.externalOrderId === externalOrderId,
		);
	}

	getPriceSyncPolicy(tenantId: string): PriceSyncPolicy | undefined {
		return this.priceSyncPolicies.get(tenantKey(tenantId));
	}
	setPriceSyncPolicy(tenantId: string, policy: PriceSyncPolicy): void {
		this.priceSyncPolicies.set(tenantKey(tenantId), policy);
	}
}
