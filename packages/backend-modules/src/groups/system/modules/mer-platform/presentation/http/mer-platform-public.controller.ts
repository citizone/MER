import {
	Body,
	Controller,
	Delete,
	Get,
	Headers,
	Inject,
	Param,
	Patch,
	Post,
	Query,
	Req,
	Res,
	SetMetadata,
} from "@nestjs/common";
import { PUBLIC_ROUTE } from "@mer/backend-platform";
import { MerPlatformService } from "../../application/mer-platform.service";
import { MER_PLATFORM_PERMISSION } from "./permission";

/**
 * Public MER Platform delivery: the published settings snapshot and
 * published items for a site key, read-only and session-free so the
 * public frontend (apps/web) can render admin-managed content with a
 * static fallback when this API is unreachable. Drafts, unpublished
 * settings and tenant identity are never exposed. The writes here
 * are the customer form intake (booking/contact/estimate/order/
 * listing, honeypot + rate limited in the service, CRM lead captured
 * downstream), Rao Vặt listing posting/reporting and order tracking;
 * P0-3MANG also serves the MER Tech public catalog, approved
 * classified listings and dynamic sitemap slugs — all scoped to the
 * published site key's tenant, never a client-supplied org id.
 */

/** Structural subset of the Express request/response (no express types dep). */
interface PublicRequest {
	ip?: string;
	socket?: { remoteAddress?: string };
}
interface PublicResponse {
	setHeader(name: string, value: string): void;
	status(code: number): { send(body: Buffer): void };
}
@Controller({ path: "public/mer-platform/:siteKey", version: "1" })
export class MerPlatformPublicController {
	constructor(
		@Inject(MerPlatformService)
		private readonly platform: MerPlatformService,
	) {}

	@Get("content")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async content(
		@Param("siteKey") siteKey: string,
		@Query("locale") locale?: string,
	) {
		// Async variant: concurrent ISR revalidation misses coalesce
		// onto one compute in the service cache (see
		// public-content-cache.ts); response shape is unchanged.
		return { data: await this.platform.publicContentAsync(siteKey, locale) };
	}

	@Get("items/:kind")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async items(
		@Param("siteKey") siteKey: string,
		@Param("kind") kind: string,
		@Query("locale") locale?: string,
	) {
		return { data: await this.platform.publicItemsAsync(siteKey, kind, locale) };
	}

	@Post("submissions")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async submit(
		@Param("siteKey") siteKey: string,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		// req.ip already honours X-Forwarded-For only when the API's
		// trust-proxy setting is on; never parse the header by hand.
		const ip = req.ip ?? req.socket?.remoteAddress ?? "unknown";
		return {
			data: this.platform.submitPublic(siteKey, body ?? {}, { ip }),
		};
	}

	@Get("media/:mediaId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async media(
		@Param("siteKey") siteKey: string,
		@Param("mediaId") mediaId: string,
		@Res() res: PublicResponse,
	) {
		const asset = this.platform.publicMedia(siteKey, mediaId);
		res.setHeader("Content-Type", asset.mime);
		res.setHeader("Content-Length", String(asset.bytes.length));
		// Asset ids are immutable UUIDs; a replaced image is a new id.
		res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
		res.setHeader("X-Content-Type-Options", "nosniff");
		res.setHeader(
			"Content-Disposition",
			`inline; filename="${asset.filename}"`,
		);
		res.status(200).send(asset.bytes);
	}

	/** Public solution composer inputs (packs/scales/modules/packages). */
	@Get("composer/options")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async composerOptions(@Param("siteKey") siteKey: string) {
		return { data: this.platform.publicComposerOptions(siteKey) };
	}

	/** Public compose: configuration + tier + waves, never a price. */
	@Post("composer/compose")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async composerCompose(
		@Param("siteKey") siteKey: string,
		@Body() body: unknown,
	) {
		return { data: this.platform.publicCompose(siteKey, body ?? {}) };
	}

	@Get("seo")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async seo(
		@Param("siteKey") siteKey: string,
		@Query("path") path?: string,
		@Query("locale") locale?: string,
	) {
		return { data: await this.platform.publicSeoAsync(siteKey, path, locale) };
	}

	private ip(req: PublicRequest): string {
		return req.ip ?? req.socket?.remoteAddress ?? "unknown";
	}

	/** MER Tech public catalog: published/active products only. */
	@Get("catalog/products")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async catalogProducts(
		@Param("siteKey") siteKey: string,
		@Req() req: PublicRequest,
		@Query("q") q?: string,
		@Query("category") category?: string,
		@Query("brand") brand?: string,
		@Query("condition") condition?: string,
		@Query("priceMin") priceMin?: string,
		@Query("priceMax") priceMax?: string,
		@Query("inStock") inStock?: string,
		@Query("sort") sort?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: await this.platform.publicCatalog(
				siteKey,
				{
					q,
					category,
					brand,
					condition,
					priceMin,
					priceMax,
					inStock: inStock === "true" ? true : undefined,
					sort,
					page,
					pageSize,
				},
				{ ip: this.ip(req) },
			),
		};
	}

	@Get("catalog/products/:slug")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async catalogProduct(
		@Param("siteKey") siteKey: string,
		@Param("slug") slug: string,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform.publicCatalogDetail(siteKey, slug, {
				ip: this.ip(req),
			}),
		};
	}

	/** MER Tech taxonomy tree (categories/brands/tags) for filters. */
	@Get("catalog/taxonomy")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async catalogTaxonomy(
		@Param("siteKey") siteKey: string,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform.publicCatalogTaxonomy(siteKey, {
				ip: this.ip(req),
			}),
		};
	}

	@Get("classifieds/categories")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async classifiedCategories(
		@Param("siteKey") siteKey: string,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform.publicClassifiedCategories(siteKey, {
				ip: this.ip(req),
			}),
		};
	}

	/** MER Rao Vặt public board: approved listings only. */
	@Get("classifieds/listings")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async classifiedListings(
		@Param("siteKey") siteKey: string,
		@Req() req: PublicRequest,
		@Query("categoryCode") categoryCode?: string,
		@Query("province") province?: string,
		@Query("search") search?: string,
		@Query("priceMin") priceMin?: string,
		@Query("priceMax") priceMax?: string,
		@Query("sort") sort?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.platform.publicClassifiedListings(
				siteKey,
				{
					categoryCode,
					province,
					search,
					priceMin,
					priceMax,
					sort,
					page,
					pageSize,
				},
				{ ip: this.ip(req) },
			),
		};
	}

	@Get("classifieds/listings/:slug")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async classifiedListing(
		@Param("siteKey") siteKey: string,
		@Param("slug") slug: string,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform.publicClassifiedListing(siteKey, slug, {
				ip: this.ip(req),
			}),
		};
	}

	/** Post a listing: pending moderation, CRM lead + inbox record. */
	@Post("classifieds/listings")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async createClassifiedListing(
		@Param("siteKey") siteKey: string,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform.publicCreateClassifiedListing(
				siteKey,
				body ?? {},
				{ ip: this.ip(req) },
			),
		};
	}

	@Post("classifieds/listings/:slug/report")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async reportClassifiedListing(
		@Param("siteKey") siteKey: string,
		@Param("slug") slug: string,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform.publicReportClassifiedListing(
				siteKey,
				slug,
				body ?? {},
				{ ip: this.ip(req) },
			),
		};
	}

	/**
	 * Order tracking by code + checkout phone. POST so the phone
	 * never lands in URL/access logs.
	 */
	@Post("orders/track")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async trackOrder(
		@Param("siteKey") siteKey: string,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform.publicOrderTrack(siteKey, body ?? {}, {
				ip: this.ip(req),
			}),
		};
	}

	// ── TECH-P0-2112: MER Tech public commerce ─────────────────────
	// Server cart / checkout / reviews / wishlist / compare, scoped
	// by the published site key only. Guest ownership tokens travel
	// in headers (x-cart-token / x-checkout-token / x-guest-token),
	// never in URLs. Prices, shipping, tax and discounts are all
	// server-computed; the client sends slug + quantity + details.

	@Post("tech/cart")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techCreateCart(
		@Param("siteKey") siteKey: string,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform
				.techCommerce()
				.createCart(siteKey, body ?? {}, { ip: this.ip(req) }),
		};
	}

	@Get("tech/cart/:cartId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techGetCart(
		@Param("siteKey") siteKey: string,
		@Param("cartId") cartId: string,
		@Headers("x-cart-token") token: string | undefined,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform
				.techCommerce()
				.getCart(siteKey, cartId, token, { ip: this.ip(req) }),
		};
	}

	@Post("tech/cart/:cartId/items")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techAddCartItem(
		@Param("siteKey") siteKey: string,
		@Param("cartId") cartId: string,
		@Headers("x-cart-token") token: string | undefined,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform
				.techCommerce()
				.addCartItem(siteKey, cartId, token, body ?? {}, {
					ip: this.ip(req),
				}),
		};
	}

	@Patch("tech/cart/:cartId/items/:itemId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techUpdateCartItem(
		@Param("siteKey") siteKey: string,
		@Param("cartId") cartId: string,
		@Param("itemId") itemId: string,
		@Headers("x-cart-token") token: string | undefined,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform
				.techCommerce()
				.updateCartItem(siteKey, cartId, itemId, token, body ?? {}, {
					ip: this.ip(req),
				}),
		};
	}

	@Delete("tech/cart/:cartId/items/:itemId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techRemoveCartItem(
		@Param("siteKey") siteKey: string,
		@Param("cartId") cartId: string,
		@Param("itemId") itemId: string,
		@Headers("x-cart-token") token: string | undefined,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform
				.techCommerce()
				.removeCartItem(siteKey, cartId, itemId, token, {
					ip: this.ip(req),
				}),
		};
	}

	@Post("tech/cart/:cartId/clear")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techClearCart(
		@Param("siteKey") siteKey: string,
		@Param("cartId") cartId: string,
		@Headers("x-cart-token") token: string | undefined,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform
				.techCommerce()
				.clearCart(siteKey, cartId, token, { ip: this.ip(req) }),
		};
	}

	@Post("tech/cart/:cartId/coupon")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techApplyCoupon(
		@Param("siteKey") siteKey: string,
		@Param("cartId") cartId: string,
		@Headers("x-cart-token") token: string | undefined,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform
				.techCommerce()
				.applyCoupon(siteKey, cartId, token, body ?? {}, {
					ip: this.ip(req),
				}),
		};
	}

	@Delete("tech/cart/:cartId/coupon")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techRemoveCoupon(
		@Param("siteKey") siteKey: string,
		@Param("cartId") cartId: string,
		@Headers("x-cart-token") token: string | undefined,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform
				.techCommerce()
				.removeCoupon(siteKey, cartId, token, { ip: this.ip(req) }),
		};
	}

	@Post("tech/checkout/quote")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techCheckoutQuote(
		@Param("siteKey") siteKey: string,
		@Headers("x-cart-token") token: string | undefined,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform
				.techCommerce()
				.quoteCheckout(siteKey, token, body ?? {}, {
					ip: this.ip(req),
				}),
		};
	}

	@Post("tech/checkout")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techCreateCheckout(
		@Param("siteKey") siteKey: string,
		@Headers("x-cart-token") token: string | undefined,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform
				.techCommerce()
				.createCheckout(siteKey, token, body ?? {}, {
					ip: this.ip(req),
				}),
		};
	}

	@Get("tech/checkout/:sessionId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techGetCheckout(
		@Param("siteKey") siteKey: string,
		@Param("sessionId") sessionId: string,
		@Headers("x-checkout-token") token: string | undefined,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform
				.techCommerce()
				.getCheckout(siteKey, sessionId, token, { ip: this.ip(req) }),
		};
	}

	@Patch("tech/checkout/:sessionId")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techUpdateCheckout(
		@Param("siteKey") siteKey: string,
		@Param("sessionId") sessionId: string,
		@Headers("x-checkout-token") token: string | undefined,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform
				.techCommerce()
				.updateCheckout(siteKey, sessionId, token, body ?? {}, {
					ip: this.ip(req),
				}),
		};
	}

	@Post("tech/checkout/:sessionId/place-order")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techPlaceOrder(
		@Param("siteKey") siteKey: string,
		@Param("sessionId") sessionId: string,
		@Headers("x-checkout-token") token: string | undefined,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform
				.techCommerce()
				.placeOrder(siteKey, sessionId, token, body ?? {}, {
					ip: this.ip(req),
				}),
		};
	}

	@Post("tech/checkout/:sessionId/cancel")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techCancelCheckout(
		@Param("siteKey") siteKey: string,
		@Param("sessionId") sessionId: string,
		@Headers("x-checkout-token") token: string | undefined,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform
				.techCommerce()
				.cancelCheckout(siteKey, sessionId, token, {
					ip: this.ip(req),
				}),
		};
	}

	@Get("tech/products/:slug/reviews")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techListReviews(
		@Param("siteKey") siteKey: string,
		@Param("slug") slug: string,
		@Query("page") page: string | undefined,
		@Query("pageSize") pageSize: string | undefined,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform
				.techCommerce()
				.listReviews(
					siteKey,
					slug,
					{ page, pageSize },
					{ ip: this.ip(req) },
				),
		};
	}

	@Post("tech/products/:slug/reviews")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techCreateReview(
		@Param("siteKey") siteKey: string,
		@Param("slug") slug: string,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform
				.techCommerce()
				.createReview(siteKey, slug, body ?? {}, { ip: this.ip(req) }),
		};
	}

	@Get("tech/wishlist")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techListWishlist(
		@Param("siteKey") siteKey: string,
		@Headers("x-guest-token") token: string | undefined,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform
				.techCommerce()
				.listWishlist(siteKey, token, { ip: this.ip(req) }),
		};
	}

	@Post("tech/wishlist")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techAddWishlist(
		@Param("siteKey") siteKey: string,
		@Headers("x-guest-token") token: string | undefined,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform
				.techCommerce()
				.addWishlist(siteKey, token, body ?? {}, { ip: this.ip(req) }),
		};
	}

	@Post("tech/wishlist/remove")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techRemoveWishlist(
		@Param("siteKey") siteKey: string,
		@Headers("x-guest-token") token: string | undefined,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform
				.techCommerce()
				.removeWishlist(siteKey, token, body ?? {}, {
					ip: this.ip(req),
				}),
		};
	}

	@Post("tech/wishlist/move-to-cart")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techMoveWishlistToCart(
		@Param("siteKey") siteKey: string,
		@Headers("x-guest-token") guestToken: string | undefined,
		@Headers("x-cart-token") cartToken: string | undefined,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform
				.techCommerce()
				.moveWishlistToCart(
					siteKey,
					guestToken,
					cartToken,
					body ?? {},
					{
						ip: this.ip(req),
					},
				),
		};
	}

	@Get("tech/compare")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techListCompare(
		@Param("siteKey") siteKey: string,
		@Headers("x-guest-token") token: string | undefined,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform
				.techCommerce()
				.listCompare(siteKey, token, { ip: this.ip(req) }),
		};
	}

	@Post("tech/compare")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techAddCompare(
		@Param("siteKey") siteKey: string,
		@Headers("x-guest-token") token: string | undefined,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform
				.techCommerce()
				.addCompare(siteKey, token, body ?? {}, { ip: this.ip(req) }),
		};
	}

	@Post("tech/compare/remove")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techRemoveCompare(
		@Param("siteKey") siteKey: string,
		@Headers("x-guest-token") token: string | undefined,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform
				.techCommerce()
				.removeCompare(siteKey, token, body ?? {}, {
					ip: this.ip(req),
				}),
		};
	}

	@Post("tech/compare/clear")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async techClearCompare(
		@Param("siteKey") siteKey: string,
		@Headers("x-guest-token") token: string | undefined,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform
				.techCommerce()
				.clearCompare(siteKey, token, { ip: this.ip(req) }),
		};
	}

	/** Dynamic sitemap slugs (tech/food/classified/articles). */
	@Get("sitemap-slugs")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async sitemapSlugs(
		@Param("siteKey") siteKey: string,
		@Req() req: PublicRequest,
	) {
		return {
			data: await this.platform.publicSitemapSlugs(siteKey, {
				ip: this.ip(req),
			}),
		};
	}

	// ── MARK3: MER Ăn Vặt cart / kitchen tracking ──────────────────

	/** Active delivery zones with real admin-configured fees. */
	@Get("food/delivery-zones")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async foodDeliveryZones(
		@Param("siteKey") siteKey: string,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform.publicDeliveryZones(siteKey, { ip: this.ip(req) }),
		};
	}

	/** Price a multi-dish cart; fee is null when no zone is configured. */
	@Post("food/quote")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async foodQuote(
		@Param("siteKey") siteKey: string,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform.publicFoodQuote(siteKey, body ?? {}, { ip: this.ip(req) }),
		};
	}

	/** Place a food order (pending kitchen confirmation). */
	@Post("food/orders")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async createFoodOrder(
		@Param("siteKey") siteKey: string,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform.publicCreateFoodOrder(siteKey, body ?? {}, { ip: this.ip(req) }),
		};
	}

	/** Track a food order by code + phone (POST: phone stays out of logs). */
	@Post("food/orders/track")
	@SetMetadata(MER_PLATFORM_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async trackFoodOrder(
		@Param("siteKey") siteKey: string,
		@Body() body: unknown,
		@Req() req: PublicRequest,
	) {
		return {
			data: this.platform.publicTrackFoodOrder(siteKey, body ?? {}, { ip: this.ip(req) }),
		};
	}
}
