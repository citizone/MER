import {
	Body,
	Controller,
	Delete,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { CommercePromotionsService } from "../../application/commerce-promotions.service";
import type {
	ClaimFlashSaleInput,
	CouponInput,
	FlashSaleInput,
	PromotionInput,
	RedeemCouponInput,
	ValidateCouponInput,
} from "../../application/commerce-promotions.service";
import { COMMERCE_PROMOTIONS_PERMISSION } from "./permission";
import { ManageProducts } from "../../../catalog/application/manage-products";
import { validateCatalogRefs } from "../../../../shared/catalog-ref-validation";

type WithActor<T> = T & { actorId?: string };

/**
 * Commerce promotions API (Botble-style coupons, automatic promotions,
 * flash sales). Admin CRUD plus checkout operations: coupon
 * validate/redeem (redeem idempotent per order), promotion evaluate,
 * flash-sale claim/release (claim idempotent per order, never
 * oversells). Literal routes are declared before `:id` routes.
 */
@Controller({ path: "orgs/:orgId/commerce-promotions", version: "1" })
export class CommercePromotionsController {
	constructor(
		@Inject(CommercePromotionsService)
		private readonly promotions: CommercePromotionsService,
		@Inject(ManageProducts)
		private readonly catalog: ManageProducts,
	) {}

	/**
	 * Picker refs must exist in this tenant's catalog (Platform P0):
	 * promotion scope product/category/brand/variant refs and the
	 * flash-sale product are re-validated server-side.
	 */
	private async validateScopeRefs(
		orgId: string,
		scope: PromotionInput["scope"] | undefined,
	): Promise<void> {
		if (!scope || scope.type === "all" || !Array.isArray(scope.refs)) return;
		const refs = scope.refs.filter(
			(ref): ref is string => typeof ref === "string" && ref.trim().length > 0,
		);
		if (refs.length === 0) return;
		await validateCatalogRefs(this.catalog, orgId, {
			productIds: scope.type === "product" ? refs : undefined,
			categorySlugs: scope.type === "category" ? refs : undefined,
			brandSlugs: scope.type === "brand" ? refs : undefined,
			variantSkus: scope.type === "variant" ? refs : undefined,
		});
	}

	private async validateFlashProduct(
		orgId: string,
		productId: unknown,
		variantSku: unknown,
	): Promise<void> {
		if (typeof productId === "string" && productId.trim())
			await validateCatalogRefs(
				this.catalog,
				orgId,
				{ productIds: [productId.trim()] },
				"productId",
			);
		if (typeof variantSku === "string" && variantSku.trim())
			await validateCatalogRefs(
				this.catalog,
				orgId,
				{ variantSkus: [variantSku.trim()] },
				"variantSku",
			);
	}

	@Get("dashboard")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.read")
	async dashboard(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.promotions.dashboard(orgId) };
	}

	// ── Coupons ───────────────────────────────────────────────────────

	@Post("coupons/validate")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.read")
	async validateCoupon(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: ValidateCouponInput,
	) {
		return {
			data: this.promotions.validateCoupon(
				orgId,
				body ?? ({} as ValidateCouponInput),
			),
		};
	}

	@Post("coupons/redeem")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.manage")
	async redeemCoupon(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: WithActor<RedeemCouponInput>,
	) {
		return {
			data: this.promotions.redeemCoupon(
				orgId,
				body ?? ({} as RedeemCouponInput),
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	@Get("coupons/redemptions")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.read")
	async listRedemptions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("couponId") couponId?: string,
	) {
		return { data: this.promotions.listRedemptions(orgId, couponId) };
	}

	@Post("coupons")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.manage")
	async createCoupon(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: WithActor<CouponInput>,
	) {
		return {
			data: this.promotions.createCoupon(
				orgId,
				body ?? ({} as CouponInput),
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	@Get("coupons")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.read")
	async listCoupons(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("search") search?: string,
	) {
		return { data: this.promotions.listCoupons(orgId, { search }) };
	}

	@Get("coupons/:id")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.read")
	async getCoupon(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.promotions.getCoupon(orgId, id) };
	}

	@Patch("coupons/:id")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.manage")
	async updateCoupon(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: WithActor<Partial<CouponInput>>,
	) {
		return {
			data: this.promotions.updateCoupon(orgId, id, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Delete("coupons/:id")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.manage")
	async deleteCoupon(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.promotions.deleteCoupon(orgId, id) };
	}

	// ── Automatic promotions ──────────────────────────────────────────

	@Post("promotions/evaluate")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.read")
	async evaluatePromotions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { subtotalVnd: number },
	) {
		return {
			data: this.promotions.evaluatePromotions(
				orgId,
				body ?? ({} as { subtotalVnd: number }),
			),
		};
	}

	@Post("promotions")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.manage")
	async createPromotion(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: WithActor<PromotionInput>,
	) {
		await this.validateScopeRefs(orgId, body?.scope);
		return {
			data: this.promotions.createPromotion(
				orgId,
				body ?? ({} as PromotionInput),
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	@Get("promotions")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.read")
	async listPromotions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("search") search?: string,
	) {
		return { data: this.promotions.listPromotions(orgId, { search }) };
	}

	@Get("promotions/:id")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.read")
	async getPromotion(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.promotions.getPromotion(orgId, id) };
	}

	@Patch("promotions/:id")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.manage")
	async updatePromotion(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: WithActor<Partial<PromotionInput>>,
	) {
		await this.validateScopeRefs(orgId, body?.scope);
		return {
			data: this.promotions.updatePromotion(orgId, id, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Delete("promotions/:id")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.manage")
	async deletePromotion(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.promotions.deletePromotion(orgId, id) };
	}

	// ── Flash sales ───────────────────────────────────────────────────

	@Post("flash-sales")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.manage")
	async createFlashSale(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: WithActor<FlashSaleInput>,
	) {
		await this.validateFlashProduct(orgId, body?.productId, body?.variantSku);
		// Picker sends only the catalog id; display name comes from the
		// catalog record, never free text.
		const input = { ...(body ?? ({} as FlashSaleInput)) };
		if (!input.productName && typeof input.productId === "string") {
			input.productName = (
				await this.catalog.get(orgId, input.productId.trim())
			).name;
		}
		return {
			data: this.promotions.createFlashSale(
				orgId,
				input,
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	@Get("flash-sales")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.read")
	async listFlashSales(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("search") search?: string,
		@Query("productId") productId?: string,
	) {
		return {
			data: this.promotions.listFlashSales(orgId, { search, productId }),
		};
	}

	@Get("flash-sales/:id")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.read")
	async getFlashSale(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.promotions.getFlashSale(orgId, id) };
	}

	@Patch("flash-sales/:id")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.manage")
	async updateFlashSale(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: WithActor<Partial<FlashSaleInput>>,
	) {
		await this.validateFlashProduct(orgId, body?.productId, body?.variantSku);
		return {
			data: this.promotions.updateFlashSale(orgId, id, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Delete("flash-sales/:id")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.manage")
	async deleteFlashSale(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.promotions.deleteFlashSale(orgId, id) };
	}

	@Post("flash-sales/:id/claim")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.manage")
	async claimFlashSale(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: WithActor<ClaimFlashSaleInput>,
	) {
		return {
			data: this.promotions.claimFlashSale(
				orgId,
				id,
				body ?? ({} as ClaimFlashSaleInput),
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	@Post("flash-sales/:id/release")
	@SetMetadata(COMMERCE_PROMOTIONS_PERMISSION, "commerce-promotions.manage")
	async releaseFlashSaleClaim(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: WithActor<{ orderId: string }>,
	) {
		return {
			data: this.promotions.releaseFlashSaleClaim(
				orgId,
				id,
				body ?? ({} as { orderId: string }),
				{
					actorId: body?.actorId,
				},
			),
		};
	}
}
