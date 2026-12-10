import {
	Body,
	Controller,
	Get,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { CustomerSelfServiceService } from "../../application/customer-self-service.service";
import type {
	NotificationChannel,
	NotificationTopic,
	SelfServiceOrderSource,
} from "../../domain/customer-self-service";
import { Up26SelfServiceService } from "../../application/up26-self-service.service";
import { CUSTOMER_SELF_SERVICE_PERMISSION } from "./permission";
import { resolveSessionUserId } from "./session-identity";

interface AccountBody {
	userId: string;
	customerId: string;
	displayName?: string;
	email?: string;
	actorId?: string;
}

interface NotificationPreferencesBody {
	userId: string;
	preferences: Partial<Record<NotificationTopic, NotificationChannel[]>>;
}

interface ReturnBody {
	userId: string;
	source: SelfServiceOrderSource;
	orderId: string;
	lines?: {
		sku: string;
		quantity: number;
		unitPrice: number;
		total: number;
	}[];
	reason: string;
	actorId?: string;
}

interface BookingBody {
	userId: string;
	serviceId: string;
	employeeId: string;
	startsAt: number;
	resourceId?: string;
	notes?: string;
	actorId?: string;
}

/**
 * Customer self-service API (CSS): the tenant admin manages
 * self-service accounts; customers act through their linked account.
 * Customer-facing handlers resolve the caller from the trusted
 * `x-actor-id` session header whenever present (see
 * session-identity.ts) and the service scopes the call to that
 * account's CRM customer — the customer id itself is never accepted
 * from the client (CSS-01). Admin `manage` handlers keep body
 * `userId`/`customerId` as the target account being administered.
 */
@Controller({ path: "orgs/:orgId/self-service", version: "1" })
export class CustomerSelfServiceController {
	constructor(
		@Inject(CustomerSelfServiceService)
		private readonly selfService: CustomerSelfServiceService,
		@Inject(Up26SelfServiceService)
		private readonly up26: Up26SelfServiceService,
	) {}

	@Post("accounts")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.manage")
	async createAccount(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: AccountBody,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.selfService.createAccount(orgId, body, {
				actorId: actorId?.trim() || body.actorId,
			}),
		};
	}

	@Get("accounts")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.read")
	async listAccounts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("customerId") customerId?: string,
		@Query("active") active?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.selfService.listAccounts(
				orgId,
				{
					customerId,
					active:
						active === undefined ? undefined : active === "true",
				},
				{ page, pageSize },
			),
		};
	}

	@Put("notification-preferences")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.act")
	async setNotificationPreferences(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: NotificationPreferencesBody,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.selfService.setNotificationPreferences(
				orgId,
				resolveSessionUserId(actorId, body?.userId),
				body.preferences ?? {},
			),
		};
	}

	@Post("accounts/:accountId/deactivate")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.manage")
	async deactivateAccount(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: { actorId?: string },
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.selfService.deactivateAccount(orgId, accountId, {
				actorId: actorId?.trim() || body?.actorId,
			}),
		};
	}

	@Get("orders")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.read")
	async listOwnOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Headers("x-actor-id") actorId?: string,
		@Query("source") source?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.selfService.listOwnOrders(
				orgId,
				resolveSessionUserId(actorId, userId),
				{ source: source as SelfServiceOrderSource | undefined },
				{ page, pageSize },
			),
		};
	}

	@Get("orders/:source/:orderId")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.read")
	async getOwnOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("source") source: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Query("userId") userId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.selfService.getOwnOrder(
				orgId,
				resolveSessionUserId(actorId, userId),
				source as SelfServiceOrderSource,
				orderId,
			),
		};
	}

	@Get("orders/:source/:orderId/tracking")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.read")
	async getOwnOrderTracking(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("source") source: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Query("userId") userId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.selfService.getOwnOrderTracking(
				orgId,
				resolveSessionUserId(actorId, userId),
				source as SelfServiceOrderSource,
				orderId,
			),
		};
	}

	@Post("returns")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.act")
	async createReturnRequest(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: ReturnBody,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.selfService.createReturnRequest(
				orgId,
				resolveSessionUserId(actorId, body?.userId),
				body,
				{
					actorId: actorId?.trim() || body.actorId,
				},
			),
		};
	}

	@Get("returns")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.read")
	async listOwnReturnRequests(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Headers("x-actor-id") actorId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.selfService.listOwnReturnRequests(
				orgId,
				resolveSessionUserId(actorId, userId),
				{
					page,
					pageSize,
				},
			),
		};
	}

	@Get("loyalty")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.read")
	async getOwnLoyalty(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.selfService.getOwnLoyalty(
				orgId,
				resolveSessionUserId(actorId, userId),
			),
		};
	}

	@Get("warranty")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.read")
	async getOwnWarranty(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Headers("x-actor-id") actorId?: string,
		@Query("serial") serial?: string,
	) {
		return {
			data: this.selfService.getOwnWarranty(
				orgId,
				resolveSessionUserId(actorId, userId),
				serial,
			),
		};
	}

	@Post("bookings")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.act")
	async createOwnBooking(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: BookingBody,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.selfService.createOwnBooking(
				orgId,
				resolveSessionUserId(actorId, body?.userId),
				body,
				{
					actorId: actorId?.trim() || body.actorId,
				},
			),
		};
	}

	@Get("bookings")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.read")
	async listOwnBookings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Headers("x-actor-id") actorId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.selfService.listOwnBookings(
				orgId,
				resolveSessionUserId(actorId, userId),
				{
					page,
					pageSize,
				},
			),
		};
	}

	// ── CSS-UP26 ──────────────────────────────────────────────────────

	@Get("portal-summary")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.read")
	async portalSummary(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.up26.portalSummary(
				orgId,
				resolveSessionUserId(actorId, userId),
			),
		};
	}

	@Post("orders/:source/:orderId/reorder")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.act")
	async createReorder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("source") source: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
		@Body() body: { userId: string },
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.up26.createReorder(
				orgId,
				resolveSessionUserId(actorId, body?.userId),
				source as SelfServiceOrderSource,
				orderId,
			),
		};
	}

	@Get("reorders")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.read")
	async listReorders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.up26.listReorders(
				orgId,
				resolveSessionUserId(actorId, userId),
			),
		};
	}

	@Post("reorders/:reorderId/confirm")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.act")
	async confirmReorder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("reorderId", new ParseUUIDPipe()) reorderId: string,
		@Body() body: { userId: string; actorId?: string },
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.up26.confirmReorder(
				orgId,
				resolveSessionUserId(actorId, body?.userId),
				reorderId,
				{
					actorId: actorId?.trim() || body.actorId,
				},
			),
		};
	}

	@Get("wallet")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.read")
	async getWallet(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("userId") userId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.up26.getWallet(
				orgId,
				resolveSessionUserId(actorId, userId),
			),
		};
	}

	@Post("wallet/balances")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.manage")
	async issueBenefit(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Parameters<Up26SelfServiceService["issueBenefit"]>[1],
	) {
		return { data: this.up26.issueBenefit(orgId, body) };
	}

	@Post("wallet/balances/:balanceId/use")
	@SetMetadata(CUSTOMER_SELF_SERVICE_PERMISSION, "self-service.act")
	async useBenefit(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("balanceId", new ParseUUIDPipe()) balanceId: string,
		@Body()
		body: Parameters<Up26SelfServiceService["useBenefit"]>[3] & {
			userId: string;
		},
		@Headers("x-actor-id") actorId?: string,
	) {
		return {
			data: this.up26.useBenefit(
				orgId,
				resolveSessionUserId(actorId, body?.userId),
				balanceId,
				body,
			),
		};
	}
}
