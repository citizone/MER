import {
	Body,
	Controller,
	Delete,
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
import { PUBLIC_ROUTE } from "@mer/backend-platform";
import { CommerceCheckoutService } from "../../application/commerce-checkout.service";
import type {
	CheckoutDetailsInput,
	CreateSessionInput,
} from "../../application/commerce-checkout.service";
import type { CheckoutSessionStatus } from "../../domain/commerce-checkout";
import { COMMERCE_CHECKOUT_PERMISSION } from "./permission";

/**
 * Commerce Checkout API: one-step checkout sessions. Storefront
 * routes are public and owned by the session access token
 * (`x-checkout-token` header) so guests can check out; admin routes
 * (list/dashboard) require commerce-checkout permissions.
 */
@Controller({ path: "orgs/:orgId/commerce-checkout", version: "1" })
export class CommerceCheckoutController {
	constructor(
		@Inject(CommerceCheckoutService)
		private readonly checkout: CommerceCheckoutService,
	) {}

	@Post("sessions")
	@SetMetadata(COMMERCE_CHECKOUT_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async createSession(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateSessionInput,
	) {
		return { data: await this.checkout.createSession(orgId, body ?? {}) };
	}

	@Get("sessions/:sessionId")
	@SetMetadata(COMMERCE_CHECKOUT_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async getSession(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Headers("x-checkout-token") accessToken?: string,
	) {
		return {
			data: this.checkout.requireOwnedSession(
				orgId,
				sessionId,
				accessToken,
			),
		};
	}

	@Patch("sessions/:sessionId")
	@SetMetadata(COMMERCE_CHECKOUT_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async updateSession(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Headers("x-checkout-token") accessToken: string | undefined,
		@Body() body: CheckoutDetailsInput,
	) {
		return {
			data: this.checkout.updateSession(orgId, sessionId, body ?? {}, {
				accessToken,
			}),
		};
	}

	@Post("sessions/:sessionId/place-order")
	@SetMetadata(COMMERCE_CHECKOUT_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async placeOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Headers("x-checkout-token") accessToken: string | undefined,
		@Body()
		body: { idempotencyKey: string } & CheckoutDetailsInput,
	) {
		return {
			data: await this.checkout.placeOrder(orgId, sessionId, body, {
				accessToken,
			}),
		};
	}

	@Post("sessions/:sessionId/cancel")
	@SetMetadata(COMMERCE_CHECKOUT_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async cancelSession(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Headers("x-checkout-token") accessToken?: string,
	) {
		return {
			data: this.checkout.cancelSession(orgId, sessionId, {
				accessToken,
			}),
		};
	}

	@Get("admin/sessions")
	@SetMetadata(COMMERCE_CHECKOUT_PERMISSION, "commerce-checkout.read")
	async listSessions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: CheckoutSessionStatus,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			// Strip guest access tokens: a viewer with
			// commerce-checkout.read must not lift a session token and
			// place/cancel the order through the public guest routes.
			data: stripSessionTokens(
				this.checkout.listSessions(
					orgId,
					{ status, search },
					{ page, pageSize },
				),
			),
		};
	}

	// ── Admin CRUD (staff channel, commerce-checkout.manage) ─────────
	// Detail/update/cancel/delete for the admin detail page; staff act
	// through the internal staff channel, never the guest token, and
	// every response strips the session access token. DELETE is the
	// soft-delete form of cancel (placed/expired sessions untouched).

	@Post("admin/sessions")
	@SetMetadata(COMMERCE_CHECKOUT_PERMISSION, "commerce-checkout.manage")
	async createSessionAdmin(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorId: string | undefined,
		@Body() body: CreateSessionInput,
	) {
		return {
			data: stripSessionTokens(
				await this.checkout.createSession(orgId, body ?? {}, {
					actorId,
					channel: "staff",
				}),
			),
		};
	}

	@Get("admin/sessions/:sessionId")
	@SetMetadata(COMMERCE_CHECKOUT_PERMISSION, "commerce-checkout.read")
	async getSessionAdmin(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
	) {
		return {
			data: stripSessionTokens(
				this.checkout.getSession(orgId, sessionId),
			),
		};
	}

	@Patch("admin/sessions/:sessionId")
	@SetMetadata(COMMERCE_CHECKOUT_PERMISSION, "commerce-checkout.manage")
	async updateSessionAdmin(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Headers("x-actor-id") actorId: string | undefined,
		@Body() body: CheckoutDetailsInput,
	) {
		return {
			data: stripSessionTokens(
				this.checkout.updateSession(orgId, sessionId, body ?? {}, {
					actorId,
					channel: "staff",
				}),
			),
		};
	}

	@Post("admin/sessions/:sessionId/cancel")
	@SetMetadata(COMMERCE_CHECKOUT_PERMISSION, "commerce-checkout.manage")
	async cancelSessionAdmin(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Headers("x-actor-id") actorId: string | undefined,
	) {
		return {
			data: stripSessionTokens(
				this.checkout.cancelSession(orgId, sessionId, {
					actorId,
					channel: "staff",
				}),
			),
		};
	}

	@Delete("admin/sessions/:sessionId")
	@SetMetadata(COMMERCE_CHECKOUT_PERMISSION, "commerce-checkout.manage")
	async deleteSessionAdmin(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Headers("x-actor-id") actorId: string | undefined,
	) {
		return {
			data: stripSessionTokens(
				this.checkout.cancelSession(orgId, sessionId, {
					actorId,
					channel: "staff",
				}),
			),
		};
	}

	@Get("admin/dashboard")
	@SetMetadata(COMMERCE_CHECKOUT_PERMISSION, "commerce-checkout.read")
	async dashboard(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.checkout.dashboard(orgId) };
	}
}

function stripSessionTokens<T>(value: T): T {
	if (Array.isArray(value)) return value.map(stripSessionTokens) as T;
	if (value && typeof value === "object") {
		const record = value as Record<string, unknown>;
		if ("accessToken" in record && Array.isArray(record.items)) {
			const { accessToken: _access, ...rest } = record;
			return rest as T;
		}
		if (Array.isArray(record.items)) {
			return {
				...record,
				items: record.items.map(stripSessionTokens),
			} as T;
		}
	}
	return value;
}
