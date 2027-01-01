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
import { B2bSalesService } from "../../application/b2b-sales.service";
import type {
	B2bInvoiceStatus,
	B2bOrderStatus,
	QuotationStatus,
} from "../../domain/b2b-sales";
import { B2B_SALES_PERMISSION } from "./permission";

interface QuotationBody {
	customerId: string;
	warehouseId: string;
	lines: {
		sku: string;
		quantity: number;
		unitPrice?: number;
		vatRate?: number;
	}[];
	validUntil?: number;
	validityDays?: number;
	actorId?: string;
	correlationId?: string;
}

/**
 * B2B sales API (SAL): segment price list, quotations, orders and
 * credit invoices for business customers.
 */
@Controller({ path: "orgs/:orgId/b2b", version: "1" })
export class B2bSalesController {
	constructor(
		@Inject(B2bSalesService) private readonly b2b: B2bSalesService,
	) {}

	@Post("price-list")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
	async setPrice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			segmentId?: string | null;
			customerId?: string | null;
			sku: string;
			unitPrice: number;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.b2b.setPriceListEntry(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("price-list")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
	async listPrices(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("sku") sku?: string,
		@Query("customerId") customerId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.b2b.listPriceList(
				orgId,
				{ sku, customerId },
				{ page, pageSize },
			),
		};
	}

	@Post("quotations")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
	async createQuotation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: QuotationBody,
	) {
		return {
			data: this.b2b.createQuotation(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("quotations")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
	async listQuotations(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("customerId") customerId?: string,
		@Query("status") status?: QuotationStatus,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.b2b.listQuotations(
				orgId,
				{ customerId, status },
				{ page, pageSize },
			),
		};
	}

	@Get("quotations/:quotationId")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
	async getQuotation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("quotationId", new ParseUUIDPipe()) quotationId: string,
	) {
		return { data: this.b2b.getQuotation(orgId, quotationId) };
	}

	@Post("quotations/:quotationId/send")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
	async sendQuotation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("quotationId", new ParseUUIDPipe()) quotationId: string,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.b2b.sendQuotation(orgId, quotationId, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Post("quotations/:quotationId/accept")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
	async acceptQuotation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("quotationId", new ParseUUIDPipe()) quotationId: string,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.b2b.acceptQuotation(orgId, quotationId, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Post("quotations/:quotationId/orders")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
	async createOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("quotationId", new ParseUUIDPipe()) quotationId: string,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.b2b.createOrderFromQuotation(orgId, quotationId, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Get("orders")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
	async listOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("customerId") customerId?: string,
		@Query("status") status?: B2bOrderStatus,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.b2b.listOrders(
				orgId,
				{ customerId, status },
				{ page, pageSize },
			),
		};
	}

	@Get("orders/:orderId")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
	async getOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
	) {
		return { data: this.b2b.getOrder(orgId, orderId) };
	}

	@Post("orders/:orderId/deliver")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
	async deliverOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.b2b.deliverOrder(orgId, orderId, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Post("orders/:orderId/invoices")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
	async issueInvoice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body()
		body: { dueDays?: number; actorId?: string; correlationId?: string },
	) {
		return {
			data: this.b2b.issueInvoice(
				orgId,
				orderId,
				{ dueDays: body?.dueDays },
				{
					actorId: body?.actorId,
					correlationId: body?.correlationId,
				},
			),
		};
	}

	@Get("invoices")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
	async listInvoices(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("customerId") customerId?: string,
		@Query("status") status?: B2bInvoiceStatus,
		@Query("orderId") orderId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.b2b.listInvoices(
				orgId,
				{ customerId, status, orderId },
				{ page, pageSize },
			),
		};
	}

	@Get("invoices/:invoiceId")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
	async getInvoice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("invoiceId", new ParseUUIDPipe()) invoiceId: string,
	) {
		return { data: this.b2b.getInvoice(orgId, invoiceId) };
	}

	@Post("quotations/:quotationId/customer-decision")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
	async recordCustomerDecision(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("quotationId", new ParseUUIDPipe()) quotationId: string,
		@Body()
		body: {
			decision: "approved" | "rejected";
			decidedBy: string;
			comment?: string;
			requireSignature?: boolean;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.b2b.recordCustomerDecision(orgId, quotationId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Post("quotations/:quotationId/signature-request")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
	async requestQuotationSignature(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("quotationId", new ParseUUIDPipe()) quotationId: string,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.b2b.requestQuotationSignature(orgId, quotationId, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Post("customers/:customerId/credit-terms")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
	async setCreditTerms(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Body()
		body: {
			creditLimit: number;
			paymentTermDays?: number;
			status?: "active" | "suspended";
			note?: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.b2b.setCreditTerms(orgId, customerId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("customers/:customerId/credit")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
	async getCreditSummary(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
	) {
		return { data: this.b2b.getCreditSummary(orgId, customerId) };
	}

	@Get("dealer/catalog")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
	async getDealerCatalog(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("customerId") customerId: string,
	) {
		return { data: this.b2b.getDealerCatalog(orgId, customerId) };
	}

	@Post("dealer/orders")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.manage")
	async createDealerOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			customerId: string;
			warehouseId: string;
			lines: { sku: string; quantity: number; vatRate?: number }[];
			clientOrderId?: string;
			actorId?: string;
			correlationId?: string;
		},
	) {
		return {
			data: this.b2b.createDealerOrder(orgId, body, {
				actorId: body.actorId,
				correlationId: body.correlationId,
			}),
		};
	}

	@Get("dealer/orders")
	@SetMetadata(B2B_SALES_PERMISSION, "b2b-sales.read")
	async listDealerOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("customerId") customerId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.b2b.listOrders(
				orgId,
				{ customerId },
				{ page, pageSize },
			),
		};
	}
}
