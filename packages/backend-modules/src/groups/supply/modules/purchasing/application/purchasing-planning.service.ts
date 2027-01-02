import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	FieldValidator,
	assertNonEmptyString,
	assertNumber,
	paginate,
	parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { CatalogInventoryService } from "../../catalog-inventory/public";
import { priceLine } from "../domain/purchasing";
import type {
	PurchaseSuggestion,
	PurchaseSuggestionReport,
	QuoteComparisonRow,
	Supplier,
	SupplierInvoice,
	SupplierInvoiceLine,
	SupplierPriceAlert,
	SupplierQuote,
	ThreeWayMatchDiscrepancy,
	ThreeWayMatchLine,
	ThreeWayMatchResult,
} from "../domain/purchasing";
import type { PurchasingStore } from "./purchasing-store";
import type { CallOptions } from "./purchasing.service";

export interface PurchasingPlanningServiceDeps {
	audit?: AuditStore;
	/** Stock / usage forecast comes only through the inventory ledger. */
	inventory: CatalogInventoryService;
}

export interface DemandForecastLine {
	sku: string;
	warehouseId?: string;
	/** Forecast demand in units per day (must be > 0). */
	dailyDemand: number;
	leadTimeDays?: number;
}

function normalizeTenant(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function normalizeSku(value: unknown): string {
	const sku = assertNonEmptyString(value, "sku").trim().toUpperCase();
	if (!/^[A-Z0-9_-]{1,64}$/.test(sku)) {
		throw new ApiError(
			"INVALID_SKU",
			"sku may only contain letters, digits, '-' and '_'",
			400,
		);
	}
	return sku;
}

function round2(value: number): number {
	return Math.round(value * 100) / 100;
}

/**
 * Purchasing planning (PUR-UP26): automatic purchase suggestions,
 * supplier quote comparison + price-increase alerts, and supplier
 * invoices with three-way (PO / goods receipt / invoice) matching.
 *
 * It shares the purchasing store with PurchasingService — seed data
 * through PurchasingService (suppliers, orders, receipts) and this
 * service (quotes, invoices) on the SAME store instance. Demand
 * comes from inventory replenishment (trailing usage) or an
 * explicit caller forecast; prices come from recorded quotes or
 * the last purchase order. Nothing here invents stock or prices.
 */
export class PurchasingPlanningService {
	constructor(
		private readonly store: PurchasingStore,
		private readonly deps: PurchasingPlanningServiceDeps,
	) {}

	// ── Supplier quotes ─────────────────────────────────────────────────

	createQuote(
		tenantId: string,
		input: {
			supplierId: string;
			sku: string;
			unitCost: number;
			vatRate?: number;
			minQuantity?: number;
			leadTimeDays?: number;
			validUntil?: number;
			note?: string;
		},
		options: CallOptions = {},
	): SupplierQuote {
		const supplier = this.requireSupplier(tenantId, input.supplierId);
		if (!supplier.active) {
			throw new ApiError(
				"SUPPLIER_INACTIVE",
				"Supplier is inactive",
				409,
				{ supplierId: supplier.id },
			);
		}
		const validator = new FieldValidator();
		let unitCost = 0;
		let vatRate = getNumberSetting(tenantId, "tax.defaultVatRate", 0.1);
		let minQuantity = 1;
		let leadTimeDays =
			supplier.leadTimeDays ??
			getNumberSetting(tenantId, "inventory.defaultLeadTimeDays", 7);
		validator.check(() => {
			unitCost = assertNumber(input.unitCost, "unitCost", {
				integer: true,
				min: 0,
			});
		});
		if (input.vatRate !== undefined)
			validator.check(() => {
				vatRate = assertNumber(input.vatRate, "vatRate", {
					min: 0,
					max: 1,
				});
			});
		if (input.minQuantity !== undefined)
			validator.check(() => {
				minQuantity = assertNumber(input.minQuantity, "minQuantity", {
					integer: true,
					min: 1,
				});
			});
		if (input.leadTimeDays !== undefined)
			validator.check(() => {
				leadTimeDays = assertNumber(
					input.leadTimeDays,
					"leadTimeDays",
					{
						integer: true,
						min: 0,
						max: 365,
					},
				);
			});
		if (input.validUntil !== undefined)
			validator.check(() => {
				assertNumber(input.validUntil, "validUntil", { min: 1 });
			});
		validator.throwIfInvalid();
		const quote: SupplierQuote = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			supplierId: supplier.id,
			sku: normalizeSku(input.sku),
			unitCost,
			vatRate,
			minQuantity,
			leadTimeDays,
			validUntil: input.validUntil,
			note: input.note,
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertQuote(quote);
		this.audit(
			options,
			quote.tenantId,
			"purchasing.quote-created",
			"supplier-quote",
			quote.id,
			this.quoteSnapshot(quote),
		);
		return quote;
	}

	listQuotes(
		tenantId: string,
		filter: { sku?: string; supplierId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<SupplierQuote> {
		const query = parsePageQuery(pageInput ?? {});
		const sku = filter.sku ? normalizeSku(filter.sku) : undefined;
		const matched = this.store
			.listQuotes(tenantId)
			.filter(
				(quote) =>
					(sku === undefined || quote.sku === sku) &&
					(filter.supplierId === undefined ||
						quote.supplierId === filter.supplierId),
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	/**
	 * Ranks each supplier's latest quote for one SKU. Eligible
	 * quotes (not expired, minimum quantity met) rank first by
	 * ex-VAT unit cost, then lead time.
	 */
	compareQuotes(
		tenantId: string,
		input: { sku: string; quantity?: number; includeExpired?: boolean },
		now: number = Date.now(),
	): { sku: string; quantity: number; rows: QuoteComparisonRow[] } {
		const sku = normalizeSku(input.sku);
		const quantity =
			input.quantity === undefined
				? 1
				: assertNumber(input.quantity, "quantity", {
						integer: true,
						min: 1,
					});
		const latest = this.latestQuotes(tenantId).filter(
			(quote) => quote.sku === sku,
		);
		const rows: QuoteComparisonRow[] = [];
		for (const quote of latest) {
			const expired =
				quote.validUntil !== undefined && quote.validUntil < now;
			if (expired && input.includeExpired !== true) continue;
			const supplier = this.store.findSupplier(
				tenantId,
				quote.supplierId,
			);
			const previous = this.previousPrice(tenantId, quote);
			const priced = priceLine(quantity, quote.unitCost, quote.vatRate);
			rows.push({
				quoteId: quote.id,
				supplierId: quote.supplierId,
				supplierCode: supplier?.code ?? "",
				supplierName: supplier?.name ?? "",
				sku,
				unitCost: quote.unitCost,
				vatRate: quote.vatRate,
				unitCostWithVat: Math.round(
					quote.unitCost * (1 + quote.vatRate),
				),
				minQuantity: quote.minQuantity,
				leadTimeDays: quote.leadTimeDays,
				validUntil: quote.validUntil,
				expired,
				meetsMinQuantity: quantity >= quote.minQuantity,
				totalForQuantity: priced.subtotal + priced.vatAmount,
				premiumPercentVsCheapest: 0,
				priceChangePercent:
					previous && previous.unitCost > 0
						? round2(
								((quote.unitCost - previous.unitCost) /
									previous.unitCost) *
									100,
							)
						: undefined,
				createdAt: quote.createdAt,
			});
		}
		const eligible = rows.filter(
			(row) => !row.expired && row.meetsMinQuantity,
		);
		const cheapest = eligible.length
			? Math.min(...eligible.map((row) => row.unitCost))
			: undefined;
		for (const row of rows) {
			row.premiumPercentVsCheapest =
				cheapest !== undefined && cheapest > 0
					? round2(((row.unitCost - cheapest) / cheapest) * 100)
					: 0;
		}
		rows.sort((a, b) => {
			const rank = (row: QuoteComparisonRow) =>
				row.expired ? 2 : row.meetsMinQuantity ? 0 : 1;
			return (
				rank(a) - rank(b) ||
				a.unitCost - b.unitCost ||
				a.leadTimeDays - b.leadTimeDays
			);
		});
		return { sku, quantity, rows };
	}

	/**
	 * Price-increase alerts: each supplier+SKU's latest unexpired
	 * quote vs its previous quote, or vs the last PO price from
	 * that supplier when there is no previous quote.
	 */
	priceAlerts(
		tenantId: string,
		input: { thresholdPercent?: number } = {},
		now: number = Date.now(),
	): { thresholdPercent: number; alerts: SupplierPriceAlert[] } {
		const thresholdPercent =
			input.thresholdPercent === undefined
				? 5
				: assertNumber(input.thresholdPercent, "thresholdPercent", {
						min: 0,
						max: 1000,
					});
		const alerts: SupplierPriceAlert[] = [];
		for (const quote of this.latestQuotes(tenantId)) {
			if (quote.validUntil !== undefined && quote.validUntil < now)
				continue;
			const previous = this.previousPrice(tenantId, quote);
			if (!previous || previous.unitCost <= 0) continue;
			const increasePercent = round2(
				((quote.unitCost - previous.unitCost) / previous.unitCost) *
					100,
			);
			if (increasePercent < thresholdPercent || increasePercent <= 0)
				continue;
			const supplier = this.store.findSupplier(
				tenantId,
				quote.supplierId,
			);
			alerts.push({
				supplierId: quote.supplierId,
				supplierCode: supplier?.code ?? "",
				supplierName: supplier?.name ?? "",
				sku: quote.sku,
				previousUnitCost: previous.unitCost,
				currentUnitCost: quote.unitCost,
				increasePercent,
				basis: previous.basis,
				quoteId: quote.id,
				quotedAt: quote.createdAt,
			});
		}
		alerts.sort((a, b) => b.increasePercent - a.increasePercent);
		return { thresholdPercent, alerts };
	}

	// ── Purchase suggestions ────────────────────────────────────────────

	/**
	 * Automatic purchase suggestions (PUR-UP26). Demand basis is
	 * inventory replenishment over trailing usage; caller forecast
	 * lines replace/add demand for their warehouse+SKU. Quantities
	 * already on approved POs are netted out, and each row is
	 * priced from the cheapest eligible valid quote, else the
	 * last purchase-order price.
	 */
	purchaseSuggestions(
		tenantId: string,
		input: {
			warehouseId?: string;
			leadTimeDays?: number;
			coverDays?: number;
			forecast?: DemandForecastLine[];
			now?: number;
		} = {},
	): PurchaseSuggestionReport {
		const now = input.now ?? Date.now();
		const validator = new FieldValidator();
		let leadTimeDays = getNumberSetting(tenantId, "inventory.defaultLeadTimeDays", 7);
		let coverDays = getNumberSetting(tenantId, "inventory.replenishmentCoverDays", 14);
		if (input.leadTimeDays !== undefined)
			validator.check(() => {
				leadTimeDays = assertNumber(
					input.leadTimeDays,
					"leadTimeDays",
					{
						integer: true,
						min: 0,
						max: 90,
					},
				);
			});
		if (input.coverDays !== undefined)
			validator.check(() => {
				coverDays = assertNumber(input.coverDays, "coverDays", {
					integer: true,
					min: 1,
					max: 180,
				});
			});
		const forecast = input.forecast ?? [];
		if (!Array.isArray(forecast))
			validator.add("forecast", "INVALID", "forecast must be a list");
		forecast.forEach((line, index) => {
			validator.check(() =>
				assertNumber(
					line?.dailyDemand,
					`forecast[${index}].dailyDemand`,
					{
						min: 0.0001,
					},
				),
			);
			if (!line?.warehouseId && !input.warehouseId)
				validator.add(
					`forecast[${index}].warehouseId`,
					"REQUIRED",
					`forecast[${index}].warehouseId is required when does not have warehouseId chung`,
				);
			if (line?.leadTimeDays !== undefined)
				validator.check(() =>
					assertNumber(
						line.leadTimeDays,
						`forecast[${index}].leadTimeDays`,
						{
							integer: true,
							min: 0,
							max: 90,
						},
					),
				);
		});
		validator.throwIfInvalid();

		interface DemandRow {
			warehouseId: string;
			sku: string;
			available: number;
			dailyDemand: number;
			leadTimeDays: number;
			suggestedQuantity: number;
			demandSource: PurchaseSuggestion["demandSource"];
		}
		const demand = new Map<string, DemandRow>();
		const replenishment = this.deps.inventory.getReplenishmentSuggestions(
			tenantId,
			{ warehouseId: input.warehouseId, leadTimeDays, coverDays },
			now,
		);
		for (const row of replenishment.rows) {
			demand.set(`${row.warehouseId}:${row.sku}`, {
				warehouseId: row.warehouseId,
				sku: row.sku,
				available: row.available,
				dailyDemand: row.dailyUsage,
				leadTimeDays,
				suggestedQuantity: row.suggestedQuantity,
				demandSource: "usage-history",
			});
		}
		for (const line of forecast) {
			const warehouseId = (line.warehouseId ?? input.warehouseId)!;
			const sku = normalizeSku(line.sku);
			const lineLead = line.leadTimeDays ?? leadTimeDays;
			const balance = this.deps.inventory.getBalance(
				tenantId,
				warehouseId,
				sku,
			);
			const daysUntilStockout = balance.available / line.dailyDemand;
			const key = `${warehouseId}:${sku}`;
			if (daysUntilStockout > lineLead) {
				demand.delete(key);
				continue;
			}
			demand.set(key, {
				warehouseId,
				sku,
				available: balance.available,
				dailyDemand: line.dailyDemand,
				leadTimeDays: lineLead,
				suggestedQuantity: Math.max(
					1,
					Math.ceil(
						line.dailyDemand * (lineLead + coverDays) -
							balance.available,
					),
				),
				demandSource: "forecast",
			});
		}

		const onOrder = this.onOrderQuantities(tenantId);
		const rows: PurchaseSuggestion[] = [];
		for (const row of demand.values()) {
			const onOrderQuantity =
				onOrder.get(`${row.warehouseId}:${row.sku}`) ?? 0;
			const suggestedQuantity = row.suggestedQuantity - onOrderQuantity;
			if (suggestedQuantity <= 0) continue;
			const daysUntilStockout =
				row.dailyDemand > 0 ? row.available / row.dailyDemand : 0;
			const suggestion: PurchaseSuggestion = {
				warehouseId: row.warehouseId,
				sku: row.sku,
				available: row.available,
				dailyDemand: Math.round(row.dailyDemand * 10_000) / 10_000,
				daysUntilStockout: round2(daysUntilStockout),
				estimatedStockoutAt: Math.round(
					now + daysUntilStockout * 86_400_000,
				),
				leadTimeDays: row.leadTimeDays,
				coverDays,
				onOrderQuantity,
				suggestedQuantity,
				demandSource: row.demandSource,
			};
			const price = this.bestPrice(
				tenantId,
				row.sku,
				suggestedQuantity,
				now,
			);
			if (price) {
				const priced = priceLine(
					suggestedQuantity,
					price.unitCost,
					price.vatRate,
				);
				suggestion.supplierId = price.supplierId;
				suggestion.supplierCode = price.supplierCode;
				suggestion.unitCost = price.unitCost;
				suggestion.vatRate = price.vatRate;
				suggestion.estimatedTotal = priced.subtotal + priced.vatAmount;
				suggestion.priceSource = price.source;
			}
			rows.push(suggestion);
		}
		rows.sort(
			(a, b) =>
				a.daysUntilStockout - b.daysUntilStockout ||
				a.sku.localeCompare(b.sku),
		);
		const grouped = new Map<
			string,
			PurchaseSuggestionReport["bySupplier"][number]
		>();
		for (const row of rows) {
			if (!row.supplierId) continue;
			const bucket = grouped.get(row.supplierId) ?? {
				supplierId: row.supplierId,
				supplierCode: row.supplierCode,
				lineCount: 0,
				estimatedTotal: 0,
			};
			bucket.lineCount += 1;
			bucket.estimatedTotal += row.estimatedTotal ?? 0;
			grouped.set(row.supplierId, bucket);
		}
		return {
			generatedAt: now,
			leadTimeDays,
			coverDays,
			rows,
			bySupplier: [...grouped.values()],
		};
	}

	// ── Supplier invoices + three-way match ─────────────────────────────

	/**
	 * Records a supplier invoice and immediately runs the
	 * three-way match (auto-match). A mismatched supplier or any
	 * quantity/price discrepancy is reported, not hidden.
	 */
	createInvoice(
		tenantId: string,
		input: {
			supplierId: string;
			purchaseOrderId: string;
			invoiceNumber: string;
			lines: SupplierInvoiceLine[];
			issuedAt?: number;
			priceTolerancePercent?: number;
		},
		options: CallOptions = {},
	): { invoice: SupplierInvoice; match: ThreeWayMatchResult } {
		const supplier = this.requireSupplier(tenantId, input.supplierId);
		const order = this.store.findOrder(tenantId, input.purchaseOrderId);
		if (!order)
			throw new ApiError(
				"PURCHASE_ORDER_NOT_FOUND",
				"Purchase order not found",
				404,
			);
		const invoiceNumber = assertNonEmptyString(
			input.invoiceNumber,
			"invoiceNumber",
		);
		if (
			this.store
				.listInvoices(tenantId)
				.some(
					(invoice) =>
						invoice.supplierId === supplier.id &&
						invoice.invoiceNumber === invoiceNumber,
				)
		)
			throw new ApiError(
				"INVOICE_NUMBER_TAKEN",
				`Invoice number already recorded for this supplier: ${invoiceNumber}`,
				409,
			);
		if (!Array.isArray(input.lines) || input.lines.length === 0)
			throw new ApiError(
				"EMPTY_INVOICE",
				"A supplier invoice needs at least one line",
				400,
			);
		const validator = new FieldValidator();
		const lines: SupplierInvoiceLine[] = input.lines.map((line, index) => {
			let quantity = 0;
			let unitCost = 0;
			let vatRate = getNumberSetting(tenantId, "tax.defaultVatRate", 0.1);
			validator.check(() => {
				quantity = assertNumber(
					line?.quantity,
					`lines[${index}].quantity`,
					{
						integer: true,
						min: 1,
					},
				);
			});
			validator.check(() => {
				unitCost = assertNumber(
					line?.unitCost,
					`lines[${index}].unitCost`,
					{
						integer: true,
						min: 0,
					},
				);
			});
			if (line?.vatRate !== undefined)
				validator.check(() => {
					vatRate = assertNumber(
						line.vatRate,
						`lines[${index}].vatRate`,
						{
							min: 0,
							max: 1,
						},
					);
				});
			return {
				sku: normalizeSku(line?.sku),
				quantity,
				unitCost,
				vatRate,
			};
		});
		validator.throwIfInvalid();
		let subtotal = 0;
		let vatAmount = 0;
		for (const line of lines) {
			const priced = priceLine(
				line.quantity,
				line.unitCost,
				line.vatRate,
			);
			subtotal += priced.subtotal;
			vatAmount += priced.vatAmount;
		}
		const invoice: SupplierInvoice = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			supplierId: supplier.id,
			purchaseOrderId: order.id,
			invoiceNumber,
			lines,
			subtotal,
			vatAmount,
			total: subtotal + vatAmount,
			issuedAt: input.issuedAt,
			matchStatus: "unmatched",
			createdBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertInvoice(invoice);
		this.audit(
			options,
			invoice.tenantId,
			"purchasing.invoice-recorded",
			"supplier-invoice",
			invoice.id,
			this.invoiceSnapshot(invoice),
		);
		const match = this.matchInvoice(
			tenantId,
			invoice.id,
			{ priceTolerancePercent: input.priceTolerancePercent },
			options,
		);
		return { invoice: this.getInvoice(tenantId, invoice.id), match };
	}

	getInvoice(tenantId: string, invoiceId: string): SupplierInvoice {
		const invoice = this.store.findInvoice(tenantId, invoiceId);
		if (!invoice)
			throw new ApiError(
				"SUPPLIER_INVOICE_NOT_FOUND",
				"Supplier invoice not found",
				404,
			);
		return invoice;
	}

	listInvoices(
		tenantId: string,
		filter: {
			supplierId?: string;
			purchaseOrderId?: string;
			matchStatus?: SupplierInvoice["matchStatus"];
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<SupplierInvoice> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listInvoices(tenantId)
			.filter(
				(invoice) =>
					(filter.supplierId === undefined ||
						invoice.supplierId === filter.supplierId) &&
					(filter.purchaseOrderId === undefined ||
						invoice.purchaseOrderId === filter.purchaseOrderId) &&
					(filter.matchStatus === undefined ||
						invoice.matchStatus === filter.matchStatus),
			)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	/**
	 * Three-way match: invoiced quantity must not exceed received
	 * (or ordered) quantity per SKU, and invoiced unit price must
	 * equal the PO price within priceTolerancePercent (default 0).
	 * Partial invoices (invoiced < received) match. The verdict
	 * is stored on the invoice.
	 */
	matchInvoice(
		tenantId: string,
		invoiceId: string,
		input: { priceTolerancePercent?: number } = {},
		options: CallOptions = {},
	): ThreeWayMatchResult {
		const invoice = this.getInvoice(tenantId, invoiceId);
		const priceTolerancePercent =
			input.priceTolerancePercent === undefined
				? 0
				: assertNumber(
						input.priceTolerancePercent,
						"priceTolerancePercent",
						{ min: 0, max: 100 },
					);
		const order = this.store.findOrder(tenantId, invoice.purchaseOrderId);
		if (!order)
			throw new ApiError(
				"PURCHASE_ORDER_NOT_FOUND",
				"Purchase order not found",
				404,
			);
		const receipts = this.store
			.listReceipts(tenantId)
			.filter((receipt) => receipt.purchaseOrderId === order.id);
		const receivedBySku = new Map<string, number>();
		for (const receipt of receipts)
			for (const line of receipt.lines)
				receivedBySku.set(
					line.sku,
					(receivedBySku.get(line.sku) ?? 0) + line.quantity,
				);
		// Cumulative across every invoice recorded against this PO:
		// matching each invoice in isolation let the same received
		// goods be invoiced (and matched) twice.
		const invoicedBySku = new Map<
			string,
			{ quantity: number; unitCost: number }
		>();
		for (const other of this.store.listInvoices(tenantId)) {
			if (other.purchaseOrderId !== order.id || other.id === invoice.id)
				continue;
			for (const line of other.lines) {
				const existing = invoicedBySku.get(line.sku);
				invoicedBySku.set(line.sku, {
					quantity: (existing?.quantity ?? 0) + line.quantity,
					unitCost: line.unitCost,
				});
			}
		}
		for (const line of invoice.lines) {
			const existing = invoicedBySku.get(line.sku);
			invoicedBySku.set(line.sku, {
				quantity: (existing?.quantity ?? 0) + line.quantity,
				unitCost: line.unitCost,
			});
		}
		const discrepancies: ThreeWayMatchDiscrepancy[] = [];
		if (invoice.supplierId !== order.supplierId)
			discrepancies.push({
				code: "SUPPLIER_MISMATCH",
				message: `Invoice supplier ${invoice.supplierId} differs from purchase order supplier ${order.supplierId}`,
				messageKey: "mer.system.purchasing.supplierMismatch",
				messageParams: { v0: invoice.supplierId, v1: order.supplierId },
			});
		const skus = new Set([
			...order.lines.map((line) => line.sku),
			...invoicedBySku.keys(),
		]);
		const lines: ThreeWayMatchLine[] = [];
		for (const sku of [...skus].sort()) {
			// Duplicate PO lines for one SKU aggregate; the price check
			// accepts any of that SKU's PO line costs.
			const orderLines = order.lines.filter((entry) => entry.sku === sku);
			const orderLine = orderLines[0];
			const orderedQuantity = orderLines.reduce(
				(sum, entry) => sum + entry.quantity,
				0,
			);
			const invoiced = invoicedBySku.get(sku);
			const line: ThreeWayMatchLine = {
				sku,
				orderedQuantity,
				receivedQuantity: receivedBySku.get(sku) ?? 0,
				invoicedQuantity: invoiced?.quantity ?? 0,
				orderUnitCost: orderLine?.unitCost,
				invoiceUnitCost: invoiced?.unitCost,
				priceDifference:
					orderLine && invoiced
						? invoiced.unitCost - orderLine.unitCost
						: undefined,
				status: "matched",
			};
			const flag = (
				code: ThreeWayMatchDiscrepancy["code"],
				message: string,
			) => {
				line.status = "discrepancy";
				discrepancies.push({ code, sku, message });
			};
			if (invoiced && !orderLine) {
				flag(
					"SKU_NOT_IN_ORDER",
					`Invoiced SKU ${sku} is not on purchase order ${order.number}`,
				);
			} else if (invoiced && orderLine) {
				if (invoiced.quantity > line.receivedQuantity)
					flag(
						"INVOICE_QTY_EXCEEDS_RECEIVED",
						`Invoiced ${invoiced.quantity} of ${sku} but only ${line.receivedQuantity} received`,
					);
				if (invoiced.quantity > orderedQuantity)
					flag(
						"INVOICE_QTY_EXCEEDS_ORDERED",
						`Invoiced ${invoiced.quantity} of ${sku} but only ${orderedQuantity} ordered`,
					);
				const priceMatches = invoice.lines
					.filter((entry) => entry.sku === sku)
					.every((entry) =>
						orderLines.some(
							(poLine) =>
								Math.abs(entry.unitCost - poLine.unitCost) <=
								(poLine.unitCost * priceTolerancePercent) / 100,
						),
					);
				if (!priceMatches)
					flag(
						"INVOICE_PRICE_DIFFERS",
						`Invoiced unit cost ${invoiced.unitCost} for ${sku} differs from PO unit cost ${orderLine.unitCost}`,
					);
			}
			lines.push(line);
		}
		const status = discrepancies.length === 0 ? "matched" : "discrepancy";
		const matchedAt = Date.now();
		const updatedInvoice: SupplierInvoice = {
			...invoice,
			matchStatus: status,
			matchedAt,
		};
		this.store.updateInvoice(updatedInvoice);
		this.audit(
			options,
			invoice.tenantId,
			"purchasing.invoice-matched",
			"supplier-invoice",
			invoice.id,
			{
				...this.invoiceSnapshot(updatedInvoice),
				// mismatch*: "discrepancy*" keys trip the /pan/i redactor.
				mismatchCount: discrepancies.length,
				mismatchCodes: discrepancies.map((entry) => entry.code),
				priceTolerancePercent,
			},
			this.invoiceSnapshot(invoice),
		);
		return {
			invoiceId: invoice.id,
			invoiceNumber: invoice.invoiceNumber,
			purchaseOrderId: order.id,
			purchaseOrderNumber: order.number,
			status,
			autoMatched: status === "matched",
			lines,
			discrepancies,
			totals: {
				orderTotal: order.total,
				receivedTotal: receipts.reduce(
					(sum, receipt) => sum + receipt.total,
					0,
				),
				invoiceTotal: invoice.total,
			},
			priceTolerancePercent,
			matchedAt,
		};
	}

	// ── Internals ───────────────────────────────────────────────────────

	private requireSupplier(tenantId: string, supplierId: string): Supplier {
		const supplier = this.store.findSupplier(tenantId, supplierId);
		if (!supplier)
			throw new ApiError("SUPPLIER_NOT_FOUND", "Supplier not found", 404);
		return supplier;
	}

	/** Newest quote per supplier+SKU. */
	private latestQuotes(tenantId: string): SupplierQuote[] {
		const latest = new Map<string, SupplierQuote>();
		for (const quote of this.store.listQuotes(tenantId)) {
			const key = `${quote.supplierId}:${quote.sku}`;
			const existing = latest.get(key);
			if (!existing || quote.createdAt >= existing.createdAt)
				latest.set(key, quote);
		}
		return [...latest.values()];
	}

	private previousPrice(
		tenantId: string,
		quote: SupplierQuote,
	): { unitCost: number; basis: SupplierPriceAlert["basis"] } | undefined {
		// Insertion order breaks same-millisecond ties: the quote
		// recorded immediately before this one is the previous price.
		const all = this.store.listQuotes(tenantId);
		const quoteIndex = all.findIndex((entry) => entry.id === quote.id);
		const previousQuote = all
			.slice(0, quoteIndex < 0 ? all.length : quoteIndex)
			.filter(
				(entry) =>
					entry.supplierId === quote.supplierId &&
					entry.sku === quote.sku,
			)
			.at(-1);
		if (previousQuote)
			return {
				unitCost: previousQuote.unitCost,
				basis: "previous-quote",
			};
		const lastOrder = this.store
			.listOrders(tenantId)
			.filter(
				(order) =>
					order.supplierId === quote.supplierId &&
					order.status !== "cancelled" &&
					order.lines.some((line) => line.sku === quote.sku),
			)
			.sort((a, b) => b.createdAt - a.createdAt)[0];
		const line = lastOrder?.lines.find((entry) => entry.sku === quote.sku);
		return line
			? { unitCost: line.unitCost, basis: "last-purchase-order" }
			: undefined;
	}

	private onOrderQuantities(tenantId: string): Map<string, number> {
		const onOrder = new Map<string, number>();
		for (const order of this.store.listOrders(tenantId)) {
			if (
				order.status !== "approved" &&
				order.status !== "partially-received"
			)
				continue;
			for (const line of order.lines) {
				const remaining = line.quantity - line.receivedQuantity;
				if (remaining <= 0) continue;
				const key = `${order.warehouseId}:${line.sku}`;
				onOrder.set(key, (onOrder.get(key) ?? 0) + remaining);
			}
		}
		return onOrder;
	}

	private bestPrice(
		tenantId: string,
		sku: string,
		quantity: number,
		now: number,
	):
		| {
				supplierId: string;
				supplierCode?: string;
				unitCost: number;
				vatRate: number;
				source: "quote" | "last-purchase-order";
		  }
		| undefined {
		const quotes = this.latestQuotes(tenantId)
			.filter(
				(quote) =>
					quote.sku === sku &&
					(quote.validUntil === undefined ||
						quote.validUntil >= now) &&
					quantity >= quote.minQuantity &&
					this.store.findSupplier(tenantId, quote.supplierId)?.active,
			)
			.sort(
				(a, b) =>
					a.unitCost - b.unitCost || a.leadTimeDays - b.leadTimeDays,
			);
		if (quotes[0]) {
			const supplier = this.store.findSupplier(
				tenantId,
				quotes[0].supplierId,
			);
			return {
				supplierId: quotes[0].supplierId,
				supplierCode: supplier?.code,
				unitCost: quotes[0].unitCost,
				vatRate: quotes[0].vatRate,
				source: "quote",
			};
		}
		const lastOrder = this.store
			.listOrders(tenantId)
			.filter(
				(order) =>
					order.status !== "cancelled" &&
					order.lines.some((line) => line.sku === sku),
			)
			.sort((a, b) => b.createdAt - a.createdAt)[0];
		const line = lastOrder?.lines.find((entry) => entry.sku === sku);
		if (!lastOrder || !line) return undefined;
		const supplier = this.store.findSupplier(
			tenantId,
			lastOrder.supplierId,
		);
		return {
			supplierId: lastOrder.supplierId,
			supplierCode: supplier?.code,
			unitCost: line.unitCost,
			vatRate: line.vatRate,
			source: "last-purchase-order",
		};
	}

	/** Allowlist snapshots for the audit trail (no tenant/timestamps). */
	private quoteSnapshot(quote: SupplierQuote): Record<string, unknown> {
		return {
			supplierId: quote.supplierId,
			sku: quote.sku,
			unitCost: quote.unitCost,
			vatRate: quote.vatRate,
			minQuantity: quote.minQuantity,
			leadTimeDays: quote.leadTimeDays,
			validUntil: quote.validUntil ?? null,
			note: quote.note ?? null,
		};
	}

	private invoiceSnapshot(invoice: SupplierInvoice): Record<string, unknown> {
		return {
			supplierId: invoice.supplierId,
			purchaseOrderId: invoice.purchaseOrderId,
			invoiceNumber: invoice.invoiceNumber,
			lines: invoice.lines.map((line) => ({ ...line })),
			subtotal: invoice.subtotal,
			vatAmount: invoice.vatAmount,
			total: invoice.total,
			issuedAt: invoice.issuedAt ?? null,
			matchStatus: invoice.matchStatus,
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
			module: "purchasing",
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
