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
import { MarketingAutomationService } from "../../application/marketing-automation.service";
import { MarketingUp26Service } from "../../application/up26-p1.service";
import type {
	BasketLine,
	CampaignStatus,
	CampaignType,
	CartSessionStatus,
	PromoRule,
} from "../../domain/marketing-automation";
import { MARKETING_AUTOMATION_PERMISSION } from "./permission";

interface CampaignBody {
	name: string;
	type?: CampaignType;
	channels?: string[];
	startsAt: number;
	endsAt: number;
	priority?: number;
	stackable?: boolean;
	budgetCap?: number;
	rules: PromoRule[];
	actorId?: string;
}

interface VoucherBody {
	code: string;
	campaignId?: string;
	discountKind: "percent" | "fixed";
	percentOff?: number;
	fixedOff?: number;
	maxDiscount?: number;
	minSubtotal?: number;
	maxUses: number;
	perCustomerLimit?: number;
	startsAt?: number;
	endsAt?: number;
	actorId?: string;
}

interface EvaluateBody {
	lines: BasketLine[];
	channel?: string;
	paymentMethod?: string;
	customerId?: string;
	customerSegmentIds?: string[];
	voucherCode?: string;
	at?: number;
}

/**
 * Marketing automation API (MKT): campaigns and their promotion rules,
 * vouchers, the basket evaluation the sales channels call, and flash
 * sales with slot quotas (GAP-04 + GAP-07).
 */
@Controller({ path: "orgs/:orgId/marketing", version: "1" })
export class MarketingAutomationController {
	constructor(
		@Inject(MarketingAutomationService)
		private readonly marketing: MarketingAutomationService,
		@Inject(MarketingUp26Service)
		private readonly up26: MarketingUp26Service,
	) {}

	@Post("journeys")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async up26CreateJourney(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			name: string;
			trigger: string;
			steps: { delayHours: number; channel: string; template: string }[];
		},
	) {
		return { data: this.up26.createJourney(orgId, body) };
	}

	@Get("journeys")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.read")
	async up26ListJourneys(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.up26.listJourneys(orgId) };
	}

	@Post("journeys/trigger")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async up26Trigger(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			trigger: string;
			customerId: string;
			consents?: Record<string, boolean>;
			at?: number;
		},
	) {
		return { data: this.up26.triggerJourney(orgId, body as never) };
	}

	@Post("journeys/run-due")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async up26RunDue(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { at?: number },
	) {
		return { data: this.up26.runDueSteps(orgId, body?.at) };
	}

	@Post("messages/dispatch")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async up26Dispatch(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			customerId: string;
			channels: string[];
			content: string;
			dedupeKey: string;
			consents?: Record<string, boolean>;
		},
	) {
		return { data: this.up26.dispatchMultiChannel(orgId, body as never) };
	}

	@Get("messages")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.read")
	async up26Messages(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.up26.listMessages(orgId) };
	}

	@Post("personal-offers")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async up26PersonalOffer(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			customerId: string;
			percentOff: number;
			maxDiscount?: number;
			baselineRevenue?: number;
			validDays?: number;
		},
	) {
		return { data: this.up26.createPersonalOffer(orgId, body) };
	}

	@Get("personal-offers")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.read")
	async up26ListOffers(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.up26.listOffers(orgId) };
	}

	@Post("personal-offers/:offerId/revenue")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async up26OfferRevenue(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("offerId") offerId: string,
		@Body() body: { orderRevenue: number; discountGranted?: number },
	) {
		return { data: this.up26.recordOfferRevenue(orgId, offerId, body) };
	}

	@Post("campaigns")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async createCampaign(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CampaignBody,
	) {
		return {
			data: this.marketing.createCampaign(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("campaigns")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.read")
	async listCampaigns(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: CampaignStatus,
		@Query("type") type?: CampaignType,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.marketing.listCampaigns(
				orgId,
				{ status, type },
				{ page, pageSize },
			),
		};
	}

	@Get("campaigns/:campaignId")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.read")
	async getCampaign(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("campaignId", new ParseUUIDPipe()) campaignId: string,
	) {
		return { data: this.marketing.getCampaign(orgId, campaignId) };
	}

	@Patch("campaigns/:campaignId")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async updateCampaign(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("campaignId", new ParseUUIDPipe()) campaignId: string,
		@Body() body: Partial<CampaignBody>,
	) {
		return {
			data: this.marketing.updateCampaign(orgId, campaignId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("campaigns/:campaignId/activate")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async activateCampaign(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("campaignId", new ParseUUIDPipe()) campaignId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.marketing.activateCampaign(orgId, campaignId, {
				actorId: body?.actorId,
			}),
		};
	}

	// ── Campaign budget (MKT-PROMO-01) ──────────────────────────────────

	@Post("campaigns/record-usage")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async recordPromotionUsage(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			orderReference: string;
			usages: { campaignId: string; amount: number }[];
			actorId?: string;
		},
	) {
		return {
			data: this.marketing.recordPromotionUsage(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("campaigns/:campaignId/budget-log")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.read")
	async campaignBudgetLog(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("campaignId", new ParseUUIDPipe()) campaignId: string,
	) {
		return { data: this.marketing.getCampaignBudgetLog(orgId, campaignId) };
	}

	@Post("campaigns/:campaignId/pause")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async pauseCampaign(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("campaignId", new ParseUUIDPipe()) campaignId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.marketing.pauseCampaign(orgId, campaignId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("campaigns/:campaignId/end")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async endCampaign(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("campaignId", new ParseUUIDPipe()) campaignId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.marketing.endCampaign(orgId, campaignId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("vouchers")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async createVoucher(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: VoucherBody,
	) {
		return {
			data: this.marketing.createVoucher(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("vouchers")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.read")
	async listVouchers(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.marketing.listVouchers(
				orgId,
				{
					status:
						status === "active" || status === "disabled"
							? status
							: undefined,
				},
				{ page, pageSize },
			),
		};
	}

	@Get("vouchers/:voucherId")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.read")
	async getVoucher(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("voucherId", new ParseUUIDPipe()) voucherId: string,
	) {
		return { data: this.marketing.getVoucher(orgId, voucherId) };
	}

	@Post("vouchers/:voucherId/disable")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async disableVoucher(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("voucherId", new ParseUUIDPipe()) voucherId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.marketing.disableVoucher(orgId, voucherId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("vouchers/redeem")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async redeemVoucher(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			code: string;
			customerId?: string;
			orderReference: string;
			discount: number;
			at?: number;
			actorId?: string;
		},
	) {
		return {
			data: this.marketing.redeemVoucher(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("redemptions")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.read")
	async listRedemptions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("voucherId") voucherId?: string,
		@Query("customerId") customerId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.marketing.listRedemptions(
				orgId,
				{ voucherId, customerId },
				{ page, pageSize },
			),
		};
	}

	@Post("evaluate")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.read")
	async evaluate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: EvaluateBody,
	) {
		return {
			data: this.marketing.evaluatePromotions(orgId, body.lines, body),
		};
	}

	@Post("flash-sales")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async createFlashSaleItem(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			campaignId: string;
			sku: string;
			campaignPrice: number;
			quota: number;
			actorId?: string;
		},
	) {
		return {
			data: this.marketing.createFlashSaleItem(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("flash-sales")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.read")
	async listFlashSaleItems(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("campaignId") campaignId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.marketing.listFlashSaleItems(
				orgId,
				{ campaignId },
				{ page, pageSize },
			),
		};
	}

	@Get("flash-sales/:itemId")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.read")
	async getFlashSaleItem(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("itemId", new ParseUUIDPipe()) itemId: string,
	) {
		return { data: this.marketing.getFlashSaleItem(orgId, itemId) };
	}

	// ── Abandoned carts (MKT-ABANDON-01) ────────────────────────────────

	@Post("carts/activity")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async recordCartActivity(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			customerId?: string;
			channel: string;
			externalCartId?: string;
			lines: BasketLine[];
			at?: number;
			actorId?: string;
		},
	) {
		return {
			data: this.marketing.recordCartActivity(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("carts")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.read")
	async listCarts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: CartSessionStatus,
		@Query("customerId") customerId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.marketing.listCarts(
				orgId,
				{ status, customerId },
				{ page, pageSize },
			),
		};
	}

	@Post("carts/run-reminders")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async runAbandonedCartReminders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			at?: number;
			idleMs?: number;
			maxReminders?: number;
			minIntervalMs?: number;
			actorId?: string;
		},
	) {
		return {
			data: this.marketing.runAbandonedCartReminders(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("flash-sales/:itemId/reserve")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async reserveFlashSale(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("itemId", new ParseUUIDPipe()) itemId: string,
		@Body()
		body: { quantity: number; orderReference: string; actorId?: string },
	) {
		return {
			data: this.marketing.reserveFlashSale(orgId, itemId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("flash-sales/reservations/:reservationId/confirm")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async confirmFlashSaleReservation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("reservationId", new ParseUUIDPipe()) reservationId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.marketing.confirmFlashSaleReservation(
				orgId,
				reservationId,
				{ actorId: body?.actorId },
			),
		};
	}

	@Post("flash-sales/reservations/:reservationId/release")
	@SetMetadata(MARKETING_AUTOMATION_PERMISSION, "marketing-automation.manage")
	async releaseFlashSaleReservation(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("reservationId", new ParseUUIDPipe()) reservationId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.marketing.releaseFlashSaleReservation(
				orgId,
				reservationId,
				{ actorId: body?.actorId },
			),
		};
	}
}
