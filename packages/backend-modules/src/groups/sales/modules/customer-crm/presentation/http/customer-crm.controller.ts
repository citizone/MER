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
} from "@nestjs/common"
import { CustomerCrmService } from "../../application/customer-crm.service"
import type {
	ConsentChannel,
	CustomerAudience,
	CustomerConsent,
	CustomerType,
} from "../../domain/customer"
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
	consent?: CustomerConsent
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


	// P0-3MANG: CRM leads captured from public submissions (static
	// routes, before :customerId). Admin works them here; creation is
	// internal (public intake), never a public write on this surface.
	@Get("leads")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async listLeads(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
		@Query("pillar") pillar?: string,
		@Query("kind") kind?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.customers.listLeads(orgId, {
				status,
				pillar,
				kind,
				search,
				page,
				pageSize,
			}),
		}
	}

	/** Leads chart series by day/week/month/quarter/year, split by pillar. */
	@Get("leads/charts/time-series")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async getLeadTimeSeries(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("granularity") granularity?: string,
		@Query("from") from?: string,
		@Query("to") to?: string,
		@Query("pillar") pillar?: string,
		@Query("status") status?: string,
		@Query("kind") kind?: string,
	) {
		return {
			data: this.customers.getLeadTimeSeries(orgId, {
				granularity,
				from,
				to,
				pillar,
				status,
				kind,
			}),
		}
	}

	/** Lead breakdown by status/pillar/kind/channel for donut/funnel. */
	@Get("leads/charts/breakdown")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async getLeadBreakdown(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("groupBy") groupBy?: string,
		@Query("from") from?: string,
		@Query("to") to?: string,
		@Query("pillar") pillar?: string,
	) {
		return {
			data: this.customers.getLeadBreakdown(orgId, {
				groupBy,
				from,
				to,
				pillar,
			}),
		}
	}

	@Get("leads/:leadId")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async getLead(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("leadId") leadId: string,
	) {
		return { data: this.customers.getLead(orgId, leadId) }
	}

	@Patch("leads/:leadId")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async updateLead(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("leadId") leadId: string,
		@Body() body: { status?: unknown; note?: unknown; actorId?: string },
	) {
		return {
			data: this.customers.updateLead(orgId, leadId, body ?? {}, {
				actorId: body?.actorId,
			}),
		}
	}

	// CRM-UP26: churn-risk list (static route, before :customerId).
	@Get("at-risk")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async atRisk(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("minRiskScore") minRiskScore?: string,
		@Query("limit") limit?: string,
	) {
		return {
			data: this.customers.listAtRiskCustomers(orgId, {
				minRiskScore:
					minRiskScore === undefined ? undefined : Number(minRiskScore),
				limit: limit === undefined ? undefined : Number(limit),
			}),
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

	// ── GAP-17: chain configuration (static routes, before :customerId) ──

	@Post("chains")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async configureChain(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			chainId: string
			memberTenantIds: string[]
			pointsToVnd?: number
			enabled?: boolean
			actorId?: string
		},
	) {
		return {
			data: this.customers.configureChain(orgId, body, {
				actorId: body.actorId,
			}),
		}
	}

	@Get("chains/:chainId")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async getChain(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("chainId") chainId: string,
	) {
		return { data: this.customers.getChainConfig(orgId, chainId) }
	}

	@Get("chains/:chainId/settlement")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async getChainSettlement(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("chainId") chainId: string,
	) {
		return { data: this.customers.getChainSettlement(orgId, chainId) }
	}

	@Get("chains/:chainId/transfers")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async listChainTransfers(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("chainId") chainId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.customers.listChainTransfers(orgId, chainId, {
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

	/** Soft delete: archives the customer; history stays for audit. */
	@Delete(":customerId")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async remove(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
	) {
		return { data: this.customers.deleteCustomer(orgId, customerId) }
	}

	// CRM-UP26: replace outreach consent for one customer.
	@Patch(":customerId/consent")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async updateConsent(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Body()
		body: {
			channels: ConsentChannel[]
			optedInAt?: number
			source?: string
			actorId?: string
		},
	) {
		return {
			data: this.customers.updateCustomerConsent(orgId, customerId, body, {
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

	// ── GAP-17: per-customer chain points & voucher wallet ──────────

	@Get(":customerId/chain-points")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async getChainPoints(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Query("chainId") chainId?: string,
	) {
		return {
			data: this.customers.getChainPointsView(
				orgId,
				chainId ?? "",
				customerId,
			),
		}
	}

	@Post(":customerId/chain-points/transfer")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async transferChainPoints(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Body()
		body: {
			chainId: string
			toTenantId: string
			points: number
			reference: string
			actorId?: string
		},
	) {
		return {
			data: this.customers.transferChainPoints(
				orgId,
				{
					chainId: body.chainId,
					customerId,
					toTenantId: body.toTenantId,
					points: body.points,
					reference: body.reference,
				},
				{ actorId: body.actorId },
			),
		}
	}

	@Post(":customerId/chain-points/spend")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async spendChainPoints(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Body()
		body: {
			chainId: string
			points: number
			reference: string
			actorId?: string
		},
	) {
		return {
			data: this.customers.spendChainPoints(
				orgId,
				{
					chainId: body.chainId,
					customerId,
					points: body.points,
					reference: body.reference,
				},
				{ actorId: body.actorId },
			),
		}
	}

	@Post(":customerId/chain-vouchers")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async issueChainVoucher(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Body()
		body: { chainId: string; valueVnd: number; actorId?: string },
	) {
		return {
			data: this.customers.issueChainVoucher(
				orgId,
				{ chainId: body.chainId, customerId, valueVnd: body.valueVnd },
				{ actorId: body.actorId },
			),
		}
	}

	@Get(":customerId/voucher-wallet")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.read")
	async getVoucherWallet(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Query("chainId") chainId?: string,
	) {
		return {
			data: this.customers.getChainVoucherWallet(
				orgId,
				chainId ?? "",
				customerId,
			),
		}
	}

	@Post(":customerId/voucher-wallet/:voucherId/redeem")
	@SetMetadata(CUSTOMER_CRM_PERMISSION, "customer-crm.manage")
	async redeemChainVoucher(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("customerId", new ParseUUIDPipe()) customerId: string,
		@Param("voucherId", new ParseUUIDPipe()) voucherId: string,
		@Body() body: { chainId: string; actorId?: string },
	) {
		return {
			data: this.customers.redeemChainVoucher(
				orgId,
				{ chainId: body.chainId, customerId, voucherId },
				{ actorId: body?.actorId },
			),
		}
	}
}
