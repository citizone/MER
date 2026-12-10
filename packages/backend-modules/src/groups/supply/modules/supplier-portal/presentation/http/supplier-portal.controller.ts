import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { SupplierPortalService } from "../../application/supplier-portal.service";
import type {
	PoConfirmationMode,
	SupplierDocumentKind,
} from "../../domain/supplier-portal";
import { SUPPLIER_PORTAL_PERMISSION } from "./permission";

interface AccountBody {
	userId: string;
	supplierId: string;
	displayName?: string;
	email?: string;
	actorId?: string;
}

interface ConfirmBody {
	userId: string;
	mode?: PoConfirmationMode;
	lines?: { sku: string; quantity: number }[];
	newExpectedDate?: number;
	reason?: string;
	actorId?: string;
}

interface AsnBody {
	userId: string;
	purchaseOrderId: string;
	packageCount: number;
	lines: {
		sku: string;
		quantity: number;
		lot?: string;
		expiryDate?: number;
	}[];
	expectedArrivalDate?: number;
	note?: string;
	actorId?: string;
}

interface DocumentBody {
	userId: string;
	kind: SupplierDocumentKind;
	fileName: string;
	contentType: string;
	sizeBytes: number;
	purchaseOrderId?: string;
	actorId?: string;
}

/**
 * Supplier portal API (SUP): the tenant admin manages portal
 * accounts; supplier users act through their linked account. Every
 * supplier-facing handler carries the caller's user id and the
 * service scopes the call to that account's supplier — the supplier
 * id itself is never accepted from the client (SUP-01).
 */
@Controller({ path: "orgs/:orgId/supplier-portal", version: "1" })
export class SupplierPortalController {
	constructor(
		@Inject(SupplierPortalService)
		private readonly portal: SupplierPortalService,
	) {}

	@Post("accounts")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.manage")
	async createAccount(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: AccountBody,
	) {
		return {
			data: this.portal.createAccount(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("accounts")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.read")
	async listAccounts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("supplierId") supplierId?: string,
		@Query("active") active?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.portal.listAccounts(
				orgId,
				{
					supplierId,
					active:
						active === undefined ? undefined : active === "true",
				},
				{ page, pageSize },
			),
		};
	}

	@Post("accounts/:accountId/deactivate")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.manage")
	async deactivateAccount(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.portal.deactivateAccount(orgId, accountId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("purchase-orders")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.read")
	async listOwnPurchaseOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Query("status") status?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.portal.listOwnPurchaseOrders(
				orgId,
				userId,
				{
					status: status as
						| "approved"
						| "partially-received"
						| "received"
						| undefined,
				},
				{ page, pageSize },
			),
		};
	}

	@Post("purchase-orders/:orderId/confirm")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.act")
	async confirmPurchaseOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body() body: ConfirmBody,
	) {
		return {
			data: this.portal.confirmPurchaseOrder(
				orgId,
				body.userId,
				orderId,
				body,
				{
					actorId: body.actorId,
				},
			),
		};
	}

	@Post("asn")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.act")
	async createAsn(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: AsnBody,
	) {
		return {
			data: this.portal.createAsn(orgId, body.userId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("asn")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.read")
	async listOwnAsns(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Query("purchaseOrderId") purchaseOrderId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.portal.listOwnAsns(
				orgId,
				userId,
				{ purchaseOrderId },
				{ page, pageSize },
			),
		};
	}

	@Get("confirmations")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.read")
	async listOwnConfirmations(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Query("purchaseOrderId") purchaseOrderId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.portal.listOwnConfirmations(
				orgId,
				userId,
				{ purchaseOrderId },
				{ page, pageSize },
			),
		};
	}

	@Post("documents")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.act")
	async uploadDocument(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: DocumentBody,
	) {
		return {
			data: this.portal.uploadDocument(orgId, body.userId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("documents")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.read")
	async listDocuments(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId?: string,
		@Query("supplierId") supplierId?: string,
		@Query("purchaseOrderId") purchaseOrderId?: string,
		@Query("status") status?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.portal.listDocuments(
				orgId,
				{ userId, supplierId },
				{ purchaseOrderId, status },
				{ page, pageSize },
			),
		};
	}

	@Patch("documents/:documentId/status")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.manage")
	async updateDocumentStatus(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("documentId", new ParseUUIDPipe()) documentId: string,
		@Body()
		body: {
			status: "verified" | "rejected";
			note?: string;
			actorId?: string;
		},
	) {
		return {
			data: this.portal.updateDocumentStatus(orgId, documentId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("payables")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.read")
	async getOwnPayables(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
	) {
		return { data: this.portal.getOwnPayables(orgId, userId) };
	}

	@Get("notifications")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.read")
	async listOwnNotifications(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.portal.listOwnNotifications(orgId, userId, {
				page,
				pageSize,
			}),
		};
	}

	@Get("payment-schedule")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.read")
	async paymentSchedule(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string) {
		return { data: this.portal.getPaymentSchedule(orgId, userId) };
	}

	@Get("scorecard")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.read")
	async scorecard(@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string) {
		return { data: this.portal.getSupplierScorecard(orgId, userId) };
	}
}
