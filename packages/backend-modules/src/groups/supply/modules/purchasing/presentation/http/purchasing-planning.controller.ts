import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { PurchasingPlanningService } from "../../application/purchasing-planning.service";
import type { DemandForecastLine } from "../../application/purchasing-planning.service";
import type {
	SupplierInvoice,
	SupplierInvoiceLine,
} from "../../domain/purchasing";
import { PURCHASING_PERMISSION } from "./permission";

function optionalNumber(value?: string): number | undefined {
	return value === undefined ? undefined : Number(value);
}

/**
 * Purchasing planning API (PUR-UP26): automatic purchase
 * suggestions, supplier quotes + comparison + price-increase
 * alerts, and supplier invoices with three-way matching. Reads
 * need purchasing.read; writes need purchasing.manage.
 */
@Controller({ path: "orgs/:orgId/purchasing", version: "1" })
export class PurchasingPlanningController {
	constructor(
		@Inject(PurchasingPlanningService)
		private readonly planning: PurchasingPlanningService,
	) {}

	@Get("suggestions")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async suggestions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("warehouseId") warehouseId?: string,
		@Query("leadTimeDays") leadTimeDays?: string,
		@Query("coverDays") coverDays?: string,
	) {
		return {
			data: this.planning.purchaseSuggestions(orgId, {
				warehouseId,
				leadTimeDays: optionalNumber(leadTimeDays),
				coverDays: optionalNumber(coverDays),
			}),
		};
	}

	@Post("suggestions")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async suggestionsWithForecast(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			warehouseId?: string;
			leadTimeDays?: number;
			coverDays?: number;
			forecast?: DemandForecastLine[];
		},
	) {
		return { data: this.planning.purchaseSuggestions(orgId, body ?? {}) };
	}

	@Post("quotes")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.manage")
	async createQuote(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			supplierId: string;
			sku: string;
			unitCost: number;
			vatRate?: number;
			minQuantity?: number;
			leadTimeDays?: number;
			validUntil?: number;
			note?: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.planning.createQuote(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("quotes")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async listQuotes(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("sku") sku?: string,
		@Query("supplierId") supplierId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.planning.listQuotes(
				orgId,
				{ sku, supplierId },
				{ page, pageSize },
			),
		};
	}

	@Get("quotes/compare")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async compareQuotes(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("sku") sku: string,
		@Query("quantity") quantity?: string,
		@Query("includeExpired") includeExpired?: string,
	) {
		return {
			data: this.planning.compareQuotes(orgId, {
				sku,
				quantity: optionalNumber(quantity),
				includeExpired: includeExpired === "true",
			}),
		};
	}

	@Get("price-alerts")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async priceAlerts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("thresholdPercent") thresholdPercent?: string,
	) {
		return {
			data: this.planning.priceAlerts(orgId, {
				thresholdPercent: optionalNumber(thresholdPercent),
			}),
		};
	}

	@Post("invoices")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.manage")
	async createInvoice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			supplierId: string;
			purchaseOrderId: string;
			invoiceNumber: string;
			lines: SupplierInvoiceLine[];
			issuedAt?: number;
			priceTolerancePercent?: number;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.planning.createInvoice(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("invoices")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async listInvoices(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("supplierId") supplierId?: string,
		@Query("purchaseOrderId") purchaseOrderId?: string,
		@Query("matchStatus") matchStatus?: SupplierInvoice["matchStatus"],
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.planning.listInvoices(
				orgId,
				{ supplierId, purchaseOrderId, matchStatus },
				{ page, pageSize },
			),
		};
	}

	@Get("invoices/:invoiceId")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.read")
	async getInvoice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("invoiceId", new ParseUUIDPipe()) invoiceId: string,
	) {
		return { data: this.planning.getInvoice(orgId, invoiceId) };
	}

	@Post("invoices/:invoiceId/match")
	@SetMetadata(PURCHASING_PERMISSION, "purchasing.manage")
	async matchInvoice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("invoiceId", new ParseUUIDPipe()) invoiceId: string,
		@Body()
		body: {
			priceTolerancePercent?: number;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.planning.matchInvoice(
				orgId,
				invoiceId,
				{ priceTolerancePercent: body?.priceTolerancePercent },
				{
					actorId: body?.actorId,
					correlationId: body?.correlationId,
				},
			),
		};
	}
}
