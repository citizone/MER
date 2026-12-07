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
} from "@nestjs/common"
import { CustomerCrmService } from "../../application/customer-crm.service"
import type { CustomerAudience, CustomerType } from "../../domain/customer"
import { CUSTOMER_CRM_PERMISSION } from "./permission"

interface CreateCustomerBody {
	type: CustomerType
	name: string
	phone?: string
	email?: string
	taxCode?: string
	address?: string
	birthDate?: string
	audience?: CustomerAudience
	actorId?: string
}

/**
 * Customer API (CRM): master record, segments, loyalty and purchase
 * history. Static routes (segments, merge) are declared before the
 * :customerId routes so they are never captured as an id.
 */
@Controller({ path: "orgs/:orgId/customers", version: "1" })
export class CustomerCrmController {
	constructor(
		@Inject(CustomerCrmService)
		private readonly customers: CustomerCrmService,
	) {}

	@Post()
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async create(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: CreateCustomerBody,
	) {
		return {
			data: this.customers.createCustomer(orgId, body, {
				actorId: body.actorId,
			}),
		}
	}

	@Get()
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async list(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("segmentId") segmentId?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.customers.listCustomers(
				orgId,
				{ segmentId, search },
				{ page, pageSize },
			),
		}
	}

	@Post("segments")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async createSegment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { name: string; description?: string },
	) {
		return { data: this.customers.createSegment(orgId, body) }
	}

	@Get("segments")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async listSegments(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.customers.listSegments(orgId) }
	}

	@Post("merge")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async merge(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: { primaryId: string; duplicateId: string; actorId?: string },
	) {
		return {
			data: this.customers.mergeCustomers(orgId, body, {
				actorId: body.actorId,
			}),
		}
	}

	// ── CRM-WINBACK-01: winback campaigns (static routes, before :customerId) ──

	@Post("winback-campaigns")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async createWinbackCampaign(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			name: string
			inactiveDays: number
			channel?: "sms" | "email" | "zalo" | "in-app"
			messageTemplate: string
			actorId?: string
		},
	) {
		return {
			data: this.customers.createWinbackCampaign(orgId, body, {
				actorId: body.actorId,
			}),
		}
	}

	@Get("winback-campaigns")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async listWinbackCampaigns(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.customers.listWinbackCampaigns(orgId) }
	}

	@Post("winback-campaigns/:campaignId/run")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async runWinbackCampaign(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("campaignId", new ParseUUIDPipe()) campaignId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.customers.runWinbackCampaign(orgId, campaignId, {
				actorId: body?.actorId,
			}),
		}
	}

	@Get("winback-campaigns/:campaignId/outreaches")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async listWinbackOutreaches(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("campaignId", new ParseUUIDPipe()) campaignId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.customers.listWinbackOutreaches(orgId, campaignId, {
				page,
				pageSize,
			}),
		}
	}

	@Get(":customerId")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async get(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
	) {
		return { data: this.customers.getCustomer(orgId, customerId) }
	}

	@Patch(":customerId")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async update(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Body()
		body: {
			name?: string
			phone?: string
			email?: string
			taxCode?: string
			address?: string
			birthDate?: string
			audience?: CustomerAudience
			actorId?: string
		},
	) {
		return {
			data: this.customers.updateCustomer(orgId, customerId, body, {
				actorId: body.actorId,
			}),
		}
	}

	@Post(":customerId/segments")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async assignSegment(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Body() body: { segmentId: string },
	) {
		return {
			data: this.customers.assignSegment(
				orgId,
				customerId,
				body.segmentId,
			),
		}
	}

	@Get(":customerId/purchases")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async purchases(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.customers.getPurchaseHistory(orgId, customerId, {
				page,
				pageSize,
			}),
		}
	}

	// ── CRM-CLV-01: lifetime value ──────────────────────────────────────

	@Get(":customerId/clv")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async clv(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
	) {
		return { data: this.customers.getCustomerClv(orgId, customerId) }
	}

	// ── GAP-05: spend tiers & benefits ──────────────────────────────────

	@Get(":customerId/benefits")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async benefits(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Query("categoryId") categoryId?: string,
	) {
		return {
			data: this.customers.getCustomerBenefits(
				orgId,
				customerId,
				categoryId,
			),
		}
	}

	@Post(":customerId/benefits/birthday-voucher")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async claimBirthdayVoucher(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Body() body: { year?: number; actorId?: string },
	) {
		return {
			data: this.customers.claimBirthdayVoucher(
				orgId,
				customerId,
				body.year,
				{ actorId: body.actorId },
			),
		}
	}

	// ── GAP-06: points ledger ───────────────────────────────────────────

	@Get(":customerId/points")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async pointsBalance(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
	) {
		return {
			data: {
				...this.customers.getPointsBalance(orgId, customerId),
				lots: this.customers.listPointLots(orgId, customerId),
			},
		}
	}

	@Get(":customerId/points/transactions")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async pointTransactions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.customers.getPointTransactions(orgId, customerId, {
				page,
				pageSize,
			}),
		}
	}

	@Post(":customerId/points/spend")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async spendPoints(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Body()
		body: { points: number; reference: string; actorId?: string },
	) {
		return {
			data: this.customers.spendPoints(
				orgId,
				{
					customerId,
					points: body.points,
					reference: body.reference,
				},
				{ actorId: body.actorId },
			),
		}
	}

	@Post(":customerId/points/adjust")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async adjustPoints(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Body()
		body: {
			points: number
			reference: string
			reason?: string
			actorId?: string
		},
	) {
		return {
			data: this.customers.adjustPoints(
				orgId,
				{
					customerId,
					points: body.points,
					reference: body.reference,
					reason: body.reason,
				},
				{ actorId: body.actorId },
			),
		}
	}

	@Post(":customerId/points/expire")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async expirePoints(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.customers.expirePoints(orgId, customerId, Date.now(), {
				actorId: body.actorId,
			}),
		}
	}
}
