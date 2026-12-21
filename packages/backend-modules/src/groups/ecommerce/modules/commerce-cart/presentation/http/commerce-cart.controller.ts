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
import { CommerceCartService } from "../../application/commerce-cart.service";
import type {
	ApplyCouponInput,
	CartItemInput,
	CreateCartInput,
} from "../../application/commerce-cart.service";
import type { CartStatus } from "../../domain/commerce-cart";
import { COMMERCE_CART_PERMISSION } from "./permission";

/**
 * Commerce Cart API. Storefront routes are public and owned by the
 * cart access token (`x-cart-token` header issued at creation) so
 * guests can shop without a session; admin routes (list, abandoned,
 * dashboard, sweep) require a session with commerce-cart permissions.
 */
@Controller({ path: "orgs/:orgId/commerce-cart", version: "1" })
export class CommerceCartController {
	constructor(
		@Inject(CommerceCartService)
		private readonly carts: CommerceCartService,
	) {}

	// ── Storefront (public, token-owned) ───────────────────────────────

	@Post("carts")
	@SetMetadata(COMMERCE_CART_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async createCart(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateCartInput,
	) {
		return { data: await this.carts.createCart(orgId, body ?? {}) };
	}

	@Get("carts/:cartId")
	@SetMetadata(COMMERCE_CART_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async getCart(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("cartId", new ParseUUIDPipe()) cartId: string,
		@Headers("x-cart-token") accessToken?: string,
	) {
		return {
			data: this.carts.requireOwnedCart(orgId, cartId, accessToken),
		};
	}

	@Post("carts/:cartId/items")
	@SetMetadata(COMMERCE_CART_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async addItem(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("cartId", new ParseUUIDPipe()) cartId: string,
		@Headers("x-cart-token") accessToken: string | undefined,
		@Body() body: CartItemInput,
	) {
		return {
			data: await this.carts.addItem(orgId, cartId, body, { accessToken }),
		};
	}

	@Patch("carts/:cartId/items/:itemId")
	@SetMetadata(COMMERCE_CART_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async updateItem(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("cartId", new ParseUUIDPipe()) cartId: string,
		@Param("itemId", new ParseUUIDPipe()) itemId: string,
		@Headers("x-cart-token") accessToken: string | undefined,
		@Body() body: { quantity: number },
	) {
		return {
			data: this.carts.updateItemQuantity(
				orgId,
				cartId,
				itemId,
				body?.quantity,
				{ accessToken },
			),
		};
	}

	@Delete("carts/:cartId/items/:itemId")
	@SetMetadata(COMMERCE_CART_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async removeItem(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("cartId", new ParseUUIDPipe()) cartId: string,
		@Param("itemId", new ParseUUIDPipe()) itemId: string,
		@Headers("x-cart-token") accessToken?: string,
	) {
		return {
			data: this.carts.removeItem(orgId, cartId, itemId, { accessToken }),
		};
	}

	@Post("carts/:cartId/clear")
	@SetMetadata(COMMERCE_CART_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async clearCart(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("cartId", new ParseUUIDPipe()) cartId: string,
		@Headers("x-cart-token") accessToken?: string,
	) {
		return { data: this.carts.clearCart(orgId, cartId, { accessToken }) };
	}

	@Post("carts/:cartId/coupon")
	@SetMetadata(COMMERCE_CART_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async applyCoupon(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("cartId", new ParseUUIDPipe()) cartId: string,
		@Headers("x-cart-token") accessToken: string | undefined,
		@Body() body: ApplyCouponInput,
	) {
		return {
			data: this.carts.applyCoupon(orgId, cartId, body, { accessToken }),
		};
	}

	@Delete("carts/:cartId/coupon")
	@SetMetadata(COMMERCE_CART_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async removeCoupon(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("cartId", new ParseUUIDPipe()) cartId: string,
		@Headers("x-cart-token") accessToken?: string,
	) {
		return {
			data: this.carts.removeCoupon(orgId, cartId, { accessToken }),
		};
	}

	@Post("carts/:cartId/merge")
	@SetMetadata(COMMERCE_CART_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async mergeGuestCart(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("cartId", new ParseUUIDPipe()) cartId: string,
		@Headers("x-cart-token") accessToken: string | undefined,
		@Body() body: { customerId: string },
	) {
		return {
			data: await this.carts.mergeGuestCart(orgId, cartId, body?.customerId, {
				accessToken,
			}),
		};
	}

	@Post("carts/recover")
	@SetMetadata(COMMERCE_CART_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async recoverCart(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { recoveryToken: string },
	) {
		return { data: this.carts.recoverCart(orgId, body?.recoveryToken) };
	}

	// ── Admin ──────────────────────────────────────────────────────────

	@Get("admin/carts")
	@SetMetadata(COMMERCE_CART_PERMISSION, "commerce-cart.read")
	async listCarts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: CartStatus,
		@Query("customerId") customerId?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.carts.listCarts(
				orgId,
				{ status, customerId, search },
				{ page, pageSize },
			),
		};
	}

	@Get("admin/carts/:cartId")
	@SetMetadata(COMMERCE_CART_PERMISSION, "commerce-cart.read")
	async getCartAdmin(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("cartId", new ParseUUIDPipe()) cartId: string,
	) {
		return { data: this.carts.getCart(orgId, cartId) };
	}

	@Get("admin/abandoned")
	@SetMetadata(COMMERCE_CART_PERMISSION, "commerce-cart.read")
	async listAbandoned(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return { data: this.carts.listAbandoned(orgId, { page, pageSize }) };
	}

	@Get("admin/dashboard")
	@SetMetadata(COMMERCE_CART_PERMISSION, "commerce-cart.read")
	async dashboard(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.carts.dashboard(orgId) };
	}

	@Post("admin/sweep-abandoned")
	@SetMetadata(COMMERCE_CART_PERMISSION, "commerce-cart.manage")
	async sweepAbandoned(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { abandonAfterHours?: number; actorId?: string },
	) {
		const marked = this.carts.sweepAbandoned(
			orgId,
			body?.abandonAfterHours,
			{ actorId: body?.actorId },
		);
		return { data: { marked: marked.length, carts: marked } };
	}
}
