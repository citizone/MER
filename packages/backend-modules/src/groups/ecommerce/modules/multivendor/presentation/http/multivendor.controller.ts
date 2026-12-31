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
import {
	MultivendorRepository,
	type SellerInput,
} from "../../infrastructure/multivendor-repository";
import { PUBLIC_ROUTE } from "@mer/backend-platform";
import { MULTIVENDOR_PERMISSION } from "./permission";

/**
 * Multivendor marketplace API: sellers with KYC, commission rules,
 * sale split ledger, payouts and the marketplace report.
 */
@Controller({ path: "orgs/:orgId/multivendor", version: "1" })
export class MultivendorController {
	constructor(
		@Inject(MultivendorRepository)
		private readonly mv: MultivendorRepository,
	) {}

	@Get("sellers")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async listSellers(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("kycStatus") kycStatus?: string,
	) {
		return { data: await this.mv.listSellers(orgId, kycStatus) };
	}

	@Post("sellers")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async registerSeller(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: SellerInput,
	) {
		return { data: await this.mv.registerSeller(orgId, body) };
	}

	@Post("sellers/:code/kyc")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async decideKyc(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body()
		body: { decision: "approved" | "rejected" | "suspended"; note?: string },
	) {
		return {
			data: await this.mv.decideKyc(orgId, code, body.decision, body.note),
		};
	}

	@Get("sellers/:code/balance")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async sellerBalance(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
	) {
		return { data: await this.mv.sellerBalance(orgId, code) };
	}

	@Get("sellers/:code/ledger")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async listLedger(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
	) {
		return { data: await this.mv.listLedger(orgId, code) };
	}

	@Get("commission-rules")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async listCommissionRules(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: await this.mv.listCommissionRules(orgId) };
	}

	@Put("commission-rules")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async setCommissionRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { categorySlug: string; commissionPercent: number },
	) {
		return {
			data: await this.mv.setCommissionRule(
				orgId,
				body.categorySlug,
				body.commissionPercent,
			),
		};
	}

	@Post("sales")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async recordSale(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			sellerCode: string;
			orderCode: string;
			grossVnd: number;
			categorySlug?: string;
		},
	) {
		return { data: await this.mv.recordSale(orgId, body) };
	}

	@Post("refunds")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async recordRefund(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { sellerCode: string; orderCode: string; amountVnd: number },
	) {
		return { data: await this.mv.recordRefund(orgId, body) };
	}

	@Get("payouts")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async listPayouts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
	) {
		return { data: await this.mv.listPayouts(orgId, status) };
	}

	@Post("payouts")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async requestPayout(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { sellerCode: string; code: string; amountVnd: number },
	) {
		return { data: await this.mv.requestPayout(orgId, body) };
	}

	@Post("payouts/:code/decision")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async decidePayout(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body() body: { decision: "approved" | "paid" | "rejected" },
	) {
		return { data: await this.mv.decidePayout(orgId, code, body.decision) };
	}

	@Get("reports/summary")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async report(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: await this.mv.report(orgId) };
	}

	// ── Seller listings, sub-orders, returns, disputes ─────────────

	@Get("seller-products")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async listSellerProducts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("sellerCode") sellerCode?: string,
		@Query("status") status?: string,
	) {
		return {
			data: await this.mv.listSellerProducts(orgId, {
				sellerCode,
				status,
			}),
		};
	}

	@Post("seller-products")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async submitSellerProduct(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { sellerCode: string; productSku: string },
	) {
		return { data: await this.mv.submitSellerProduct(orgId, body) };
	}

	@Post("seller-products/:sku/decision")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async decideSellerProduct(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("sku") sku: string,
		@Body()
		body: {
			decision: "approved" | "rejected" | "suspended";
			note?: string;
			actorId?: string;
		},
	) {
		const data = await this.mv.decideSellerProduct(
			orgId,
			sku,
			body.decision,
			body.note,
		);
		if (data) {
			await this.mv.audit(
				orgId,
				body.actorId ?? "",
				`seller-product.${body.decision}`,
				"seller-product",
				sku,
			);
		}
		return { data };
	}

	@Post("sub-orders/split")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async splitOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			parentOrderCode: string;
			items: { sku: string; quantity: number }[];
			buyerName?: string;
			buyerPhone?: string;
			shippingAddress?: string;
		},
	) {
		return { data: await this.mv.splitOrder(orgId, body) };
	}

	@Get("sub-orders")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async listSubOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("sellerCode") sellerCode?: string,
		@Query("status") status?: string,
	) {
		return {
			data: await this.mv.listSubOrders(orgId, { sellerCode, status }),
		};
	}

	@Get("sub-orders/:code")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async subOrderDetail(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
	) {
		return { data: await this.mv.subOrderDetail(orgId, code) };
	}

	@Post("sub-orders/:code/transition")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async transitionSubOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body()
		body: { to: string; carrier?: string; trackingCode?: string },
	) {
		return {
			data: await this.mv.transitionSubOrder(orgId, code, body.to, {
				carrier: body.carrier,
				trackingCode: body.trackingCode,
			}),
		};
	}

	@Get("returns")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async listReturns(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
	) {
		return { data: await this.mv.listReturns(orgId, status) };
	}

	@Post("returns")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async requestReturn(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			code: string;
			subOrderCode: string;
			reason?: string;
			amountVnd: number;
		},
	) {
		return { data: await this.mv.requestReturn(orgId, body) };
	}

	@Post("returns/:code/decision")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async decideReturn(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body()
		body: {
			decision: "approved" | "received" | "refunded" | "rejected";
			note?: string;
			actorId?: string;
		},
	) {
		const data = await this.mv.decideReturn(
			orgId,
			code,
			body.decision,
			body.note,
		);
		if (data) {
			await this.mv.audit(
				orgId,
				body.actorId ?? "",
				`return.${body.decision}`,
				"return",
				code,
			);
		}
		return { data };
	}

	@Get("disputes")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async listDisputes(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
	) {
		return { data: await this.mv.listDisputes(orgId, status) };
	}

	@Post("disputes")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async openDispute(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			code: string;
			subOrderCode: string;
			openedBy?: string;
			reason?: string;
			amountVnd?: number;
		},
	) {
		return { data: await this.mv.openDispute(orgId, body) };
	}

	@Post("disputes/:code/resolve")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async resolveDispute(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body()
		body: {
			decision: "resolved_buyer" | "resolved_seller" | "closed";
			note?: string;
			actorId?: string;
		},
	) {
		const data = await this.mv.resolveDispute(
			orgId,
			code,
			body.decision,
			body.note,
		);
		if (data) {
			await this.mv.audit(
				orgId,
				body.actorId ?? "",
				`dispute.${body.decision}`,
				"dispute",
				code,
			);
		}
		return { data };
	}

	@Post("reviews")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async reviewSeller(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			subOrderCode: string;
			rating: number;
			comment?: string;
			buyerName?: string;
		},
	) {
		return { data: await this.mv.reviewSeller(orgId, body) };
	}

	@Get("sellers/:code/reviews")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async listSellerReviews(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
	) {
		return { data: await this.mv.listSellerReviews(orgId, code) };
	}

	@Get("settlements")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async listSettlements(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
	) {
		return { data: await this.mv.listSettlements(orgId, status) };
	}

	@Post("settlements/generate")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async generateSettlements(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { periodStart: string; periodEnd: string },
	) {
		return {
			data: await this.mv.generateSettlements(
				orgId,
				body.periodStart,
				body.periodEnd,
			),
		};
	}

	@Post("settlements/:code/decision")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async decideSettlement(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body()
		body: { decision: "finalized" | "paid"; actorId?: string },
	) {
		const data = await this.mv.decideSettlement(
			orgId,
			code,
			body.decision,
		);
		if (data) {
			await this.mv.audit(
				orgId,
				body.actorId ?? "",
				`settlement.${body.decision}`,
				"settlement",
				code,
			);
		}
		return { data };
	}

	@Get("audit-log")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async listAuditLog(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: await this.mv.listAuditLog(orgId) };
	}

	// ── Seller center: own shop only, resolved from the session ────
	// actorId is overwritten by ActorIdentityInterceptor with the
	// authenticated account; a seller can never name another seller.

	@Get("seller-center/me")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.seller")
	async sellerCenter(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorId?: string,
	) {
		return { data: await this.mv.sellerCenter(orgId, actorId ?? "") };
	}

	@Post("seller-center/products")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.seller")
	async sellerSubmitProduct(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { productSku: string; actorId?: string },
	) {
		const seller = await this.mv.sellerByAccount(
			orgId,
			body.actorId ?? "",
		);
		if (!seller) return { data: null };
		return {
			data: await this.mv.submitSellerProduct(orgId, {
				sellerCode: String(seller.code),
				productSku: body.productSku,
			}),
		};
	}

	@Post("seller-center/sub-orders/:code/transition")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.seller")
	async sellerTransitionSubOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body()
		body: {
			to: string;
			carrier?: string;
			trackingCode?: string;
			actorId?: string;
		},
	) {
		const seller = await this.mv.sellerByAccount(
			orgId,
			body.actorId ?? "",
		);
		if (!seller) return { data: null };
		return {
			data: await this.mv.transitionSubOrder(orgId, code, body.to, {
				sellerCode: String(seller.code),
				carrier: body.carrier,
				trackingCode: body.trackingCode,
			}),
		};
	}

	@Post("seller-center/disputes/:code/respond")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.seller")
	async sellerRespondDispute(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body() body: { response: string; actorId?: string },
	) {
		const seller = await this.mv.sellerByAccount(
			orgId,
			body.actorId ?? "",
		);
		if (!seller) return { data: null };
		return {
			data: await this.mv.respondDispute(
				orgId,
				code,
				String(seller.code),
				body.response,
			),
		};
	}

	@Post("seller-center/payouts")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.seller")
	async sellerRequestPayout(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: { code: string; amountVnd: number; actorId?: string },
	) {
		const seller = await this.mv.sellerByAccount(
			orgId,
			body.actorId ?? "",
		);
		if (!seller) return { data: null };
		return {
			data: await this.mv.requestPayout(orgId, {
				sellerCode: String(seller.code),
				code: body.code,
				amountVnd: body.amountVnd,
			}),
		};
	}

	// ── Public shop storefront (fail-closed allowlist) ─────────────

	@Get("public/shops")
	@SetMetadata(MULTIVENDOR_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async listPublicShops(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: await this.mv.listPublicShops(orgId) };
	}

	@Get("public/shops/:slug")
	@SetMetadata(MULTIVENDOR_PERMISSION, "public")
	@SetMetadata(PUBLIC_ROUTE, true)
	async publicShop(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("slug") slug: string,
	) {
		return { data: await this.mv.publicShop(orgId, slug) };
	}
}
