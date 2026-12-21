import {
	Body,
	Controller,
	Get,
	Headers,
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
import { resolveSessionUserId } from "./session-identity";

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
 * accounts; supplier users act through their linked account.
 * Supplier-facing handlers resolve the caller from the trusted
 * `x-actor-id` session header whenever present (see
 * session-identity.ts); the service derives the supplier from that
 * user's linked account, so a client-sent supplierId can never widen
 * the scope (SUP-01). Admin `manage` handlers keep body
 * `userId`/`supplierId` as the target being administered.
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
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.portal.createAccount(orgId, body, {
				actorId: actorId?.trim() || body.actorId,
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
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.portal.deactivateAccount(orgId, accountId, {
				actorId: actorId?.trim() || body?.actorId,
			}),
		};
	}

	@Get("purchase-orders")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.read")
	async listOwnPurchaseOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Headers("x-actor-id") actorId?: string,
		@Query("status") status?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.portal.listOwnPurchaseOrders(
				orgId,
				resolveSessionUserId(actorId, userId),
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
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.portal.confirmPurchaseOrder(
				orgId,
				resolveSessionUserId(actorId, body?.userId),
				orderId,
				body,
				{
					actorId: actorId?.trim() || body.actorId,
				},
			),
		};
	}

	@Post("asn")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.act")
	async createAsn(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: AsnBody,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.portal.createAsn(
				orgId,
				resolveSessionUserId(actorId, body?.userId),
				body,
				{
					actorId: actorId?.trim() || body.actorId,
				},
			),
		};
	}

	@Get("asn")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.read")
	async listOwnAsns(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Headers("x-actor-id") actorId?: string,
		@Query("purchaseOrderId") purchaseOrderId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.portal.listOwnAsns(
				orgId,
				resolveSessionUserId(actorId, userId),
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
		@Headers("x-actor-id") actorId?: string,
		@Query("purchaseOrderId") purchaseOrderId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.portal.listOwnConfirmations(
				orgId,
				resolveSessionUserId(actorId, userId),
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
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.portal.uploadDocument(
				orgId,
				resolveSessionUserId(actorId, body?.userId),
				body,
				{
					actorId: actorId?.trim() || body.actorId,
				},
			),
		};
	}

	@Get("documents")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.read")
	async listDocuments(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId?: string,
		@Headers("x-actor-id") actorId?: string,
		@Query("supplierId") supplierId?: string,
		@Query("purchaseOrderId") purchaseOrderId?: string,
		@Query("status") status?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.portal.listDocuments(
				orgId,
				{ userId: resolveSessionUserId(actorId, userId), supplierId },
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
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.portal.updateDocumentStatus(orgId, documentId, body, {
				actorId: actorId?.trim() || body.actorId,
			}),
		};
	}

	@Get("payables")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.read")
	async getOwnPayables(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.portal.getOwnPayables(
				orgId,
				resolveSessionUserId(actorId, userId),
			),
		};
	}

	@Get("notifications")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.read")
	async listOwnNotifications(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Headers("x-actor-id") actorId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.portal.listOwnNotifications(
				orgId,
				resolveSessionUserId(actorId, userId),
				{
					page,
					pageSize,
				},
			),
		};
	}

	@Get("payment-schedule")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.read")
	async paymentSchedule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.portal.getPaymentSchedule(
				orgId,
				resolveSessionUserId(actorId, userId),
			),
		};
	}

	@Get("scorecard")
	@SetMetadata(SUPPLIER_PORTAL_PERMISSION, "supplier.read")
	async scorecard(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.portal.getSupplierScorecard(
				orgId,
				resolveSessionUserId(actorId, userId),
			),
		};
	}
}
