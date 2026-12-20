import type {
	BenefitClaim,
	ChainConfig,
	ChainTransfer,
	ChainVoucher,
	CrmLead,
	Customer,
	CustomerSegment,
	PointLot,
	PointTransaction,
	PurchaseRecord,
	WinbackCampaign,
	WinbackOutreach,
} from "../domain/customer"

/**
 * Storage contract for the CRM module. The same interface is what a
 * persistent (PostgreSQL) implementation must honour — rows are only
 * ever visible to their own tenant.
 */
export interface CustomerStore {
	insertCustomer(customer: Customer): void
	updateCustomer(customer: Customer): void
	listCustomers(tenantId: string): Customer[]
	findCustomer(tenantId: string, customerId: string): Customer | undefined
	/** P0-3MANG: CRM leads captured from public submissions. */
	insertLead(lead: CrmLead): void
	updateLead(lead: CrmLead): void
	listLeads(tenantId: string): CrmLead[]
	findLead(tenantId: string, leadId: string): CrmLead | undefined
	insertSegment(segment: CustomerSegment): void
	listSegments(tenantId: string): CustomerSegment[]
	findSegment(
		tenantId: string,
		segmentId: string,
	): CustomerSegment | undefined
	appendPurchase(record: PurchaseRecord): void
	listPurchases(tenantId: string): PurchaseRecord[]
	/** GAP-06 points ledger storage. */
	insertPointLot(lot: PointLot): void
	updatePointLot(lot: PointLot): void
	listPointLots(tenantId: string): PointLot[]
	appendPointTransaction(transaction: PointTransaction): void
	listPointTransactions(tenantId: string): PointTransaction[]
	/** GAP-05 benefit claims. */
	insertBenefitClaim(claim: BenefitClaim): void
	listBenefitClaims(tenantId: string): BenefitClaim[]
	/** CRM-WINBACK-01 campaigns and their outreach log. */
	insertWinbackCampaign(campaign: WinbackCampaign): void
	updateWinbackCampaign(campaign: WinbackCampaign): void
	listWinbackCampaigns(tenantId: string): WinbackCampaign[]
	findWinbackCampaign(
		tenantId: string,
		campaignId: string,
	): WinbackCampaign | undefined
	insertWinbackOutreach(outreach: WinbackOutreach): void
	updateWinbackOutreach(outreach: WinbackOutreach): void
	listWinbackOutreaches(tenantId: string): WinbackOutreach[]
	/**
	 * GAP-17 chain storage. Chain records are keyed by chainId, NOT
	 * by tenant: membership is a property of the record itself and
	 * the service enforces it on every call.
	 */
	saveChainConfig(config: ChainConfig): void
	findChainConfig(chainId: string): ChainConfig | undefined
	insertChainTransfer(transfer: ChainTransfer): void
	listChainTransfers(chainId: string): ChainTransfer[]
	insertChainVoucher(voucher: ChainVoucher): void
	updateChainVoucher(voucher: ChainVoucher): void
	listChainVouchers(chainId: string): ChainVoucher[]
	findChainVoucher(
		chainId: string,
		voucherId: string,
	): ChainVoucher | undefined
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase()
}

/** In-memory CustomerStore keyed by tenant. */
export class InMemoryCustomerStore implements CustomerStore {
	private readonly customers = new Map<string, Customer[]>()
	private readonly leads = new Map<string, CrmLead[]>()
	private readonly segments = new Map<string, CustomerSegment[]>()
	private readonly purchases = new Map<string, PurchaseRecord[]>()
	private readonly pointLots = new Map<string, PointLot[]>()
	private readonly pointTransactions = new Map<string, PointTransaction[]>()
	private readonly benefitClaims = new Map<string, BenefitClaim[]>()
	private readonly winbackCampaigns = new Map<string, WinbackCampaign[]>()
	private readonly winbackOutreaches = new Map<string, WinbackOutreach[]>()
	private readonly chainConfigs = new Map<string, ChainConfig>()
	private readonly chainTransfers = new Map<string, ChainTransfer[]>()
	private readonly chainVouchers = new Map<string, ChainVoucher[]>()

	insertCustomer(customer: Customer): void {
		const key = tenantKey(customer.tenantId)
		const list = this.customers.get(key) ?? []
		list.push(customer)
		this.customers.set(key, list)
	}

	updateCustomer(customer: Customer): void {
		const list = this.customers.get(tenantKey(customer.tenantId)) ?? []
		const index = list.findIndex((entry) => entry.id === customer.id)
		if (index >= 0) list[index] = customer
	}

	listCustomers(tenantId: string): Customer[] {
		return [...(this.customers.get(tenantKey(tenantId)) ?? [])]
	}

	findCustomer(tenantId: string, customerId: string): Customer | undefined {
		return this.listCustomers(tenantId).find(
			(customer) => customer.id === customerId,
		)
	}

	insertLead(lead: CrmLead): void {
		const key = tenantKey(lead.tenantId)
		const list = this.leads.get(key) ?? []
		list.push(lead)
		this.leads.set(key, list)
	}

	updateLead(lead: CrmLead): void {
		const list = this.leads.get(tenantKey(lead.tenantId)) ?? []
		const index = list.findIndex((entry) => entry.id === lead.id)
		if (index >= 0) list[index] = lead
	}

	listLeads(tenantId: string): CrmLead[] {
		return [...(this.leads.get(tenantKey(tenantId)) ?? [])]
	}

	findLead(tenantId: string, leadId: string): CrmLead | undefined {
		return this.listLeads(tenantId).find((lead) => lead.id === leadId)
	}

	insertSegment(segment: CustomerSegment): void {
		const key = tenantKey(segment.tenantId)
		const list = this.segments.get(key) ?? []
		list.push(segment)
		this.segments.set(key, list)
	}

	listSegments(tenantId: string): CustomerSegment[] {
		return [...(this.segments.get(tenantKey(tenantId)) ?? [])]
	}

	findSegment(
		tenantId: string,
		segmentId: string,
	): CustomerSegment | undefined {
		return this.listSegments(tenantId).find(
			(segment) => segment.id === segmentId,
		)
	}

	appendPurchase(record: PurchaseRecord): void {
		const key = tenantKey(record.tenantId)
		const list = this.purchases.get(key) ?? []
		list.push(record)
		this.purchases.set(key, list)
	}

	listPurchases(tenantId: string): PurchaseRecord[] {
		return [...(this.purchases.get(tenantKey(tenantId)) ?? [])]
	}

	insertPointLot(lot: PointLot): void {
		const key = tenantKey(lot.tenantId)
		const list = this.pointLots.get(key) ?? []
		list.push(lot)
		this.pointLots.set(key, list)
	}

	updatePointLot(lot: PointLot): void {
		const list = this.pointLots.get(tenantKey(lot.tenantId)) ?? []
		const index = list.findIndex((entry) => entry.id === lot.id)
		if (index >= 0) list[index] = lot
	}

	listPointLots(tenantId: string): PointLot[] {
		return [...(this.pointLots.get(tenantKey(tenantId)) ?? [])]
	}

	appendPointTransaction(transaction: PointTransaction): void {
		const key = tenantKey(transaction.tenantId)
		const list = this.pointTransactions.get(key) ?? []
		list.push(transaction)
		this.pointTransactions.set(key, list)
	}

	listPointTransactions(tenantId: string): PointTransaction[] {
		return [...(this.pointTransactions.get(tenantKey(tenantId)) ?? [])]
	}

	insertBenefitClaim(claim: BenefitClaim): void {
		const key = tenantKey(claim.tenantId)
		const list = this.benefitClaims.get(key) ?? []
		list.push(claim)
		this.benefitClaims.set(key, list)
	}

	listBenefitClaims(tenantId: string): BenefitClaim[] {
		return [...(this.benefitClaims.get(tenantKey(tenantId)) ?? [])]
	}

	insertWinbackCampaign(campaign: WinbackCampaign): void {
		const key = tenantKey(campaign.tenantId)
		const list = this.winbackCampaigns.get(key) ?? []
		list.push(campaign)
		this.winbackCampaigns.set(key, list)
	}

	updateWinbackCampaign(campaign: WinbackCampaign): void {
		const list =
			this.winbackCampaigns.get(tenantKey(campaign.tenantId)) ?? []
		const index = list.findIndex((entry) => entry.id === campaign.id)
		if (index >= 0) list[index] = campaign
	}

	listWinbackCampaigns(tenantId: string): WinbackCampaign[] {
		return [...(this.winbackCampaigns.get(tenantKey(tenantId)) ?? [])]
	}

	findWinbackCampaign(
		tenantId: string,
		campaignId: string,
	): WinbackCampaign | undefined {
		return this.listWinbackCampaigns(tenantId).find(
			(campaign) => campaign.id === campaignId,
		)
	}

	insertWinbackOutreach(outreach: WinbackOutreach): void {
		const key = tenantKey(outreach.tenantId)
		const list = this.winbackOutreaches.get(key) ?? []
		list.push(outreach)
		this.winbackOutreaches.set(key, list)
	}

	updateWinbackOutreach(outreach: WinbackOutreach): void {
		const list =
			this.winbackOutreaches.get(tenantKey(outreach.tenantId)) ?? []
		const index = list.findIndex((entry) => entry.id === outreach.id)
		if (index >= 0) list[index] = outreach
	}

	listWinbackOutreaches(tenantId: string): WinbackOutreach[] {
		return [...(this.winbackOutreaches.get(tenantKey(tenantId)) ?? [])]
	}

	saveChainConfig(config: ChainConfig): void {
		this.chainConfigs.set(config.chainId, config)
	}

	findChainConfig(chainId: string): ChainConfig | undefined {
		return this.chainConfigs.get(chainId)
	}

	insertChainTransfer(transfer: ChainTransfer): void {
		const list = this.chainTransfers.get(transfer.chainId) ?? []
		list.push(transfer)
		this.chainTransfers.set(transfer.chainId, list)
	}

	listChainTransfers(chainId: string): ChainTransfer[] {
		return [...(this.chainTransfers.get(chainId) ?? [])]
	}

	insertChainVoucher(voucher: ChainVoucher): void {
		const list = this.chainVouchers.get(voucher.chainId) ?? []
		list.push(voucher)
		this.chainVouchers.set(voucher.chainId, list)
	}

	updateChainVoucher(voucher: ChainVoucher): void {
		const list = this.chainVouchers.get(voucher.chainId) ?? []
		const index = list.findIndex((entry) => entry.id === voucher.id)
		if (index >= 0) list[index] = voucher
	}

	listChainVouchers(chainId: string): ChainVoucher[] {
		return [...(this.chainVouchers.get(chainId) ?? [])]
	}

	findChainVoucher(
		chainId: string,
		voucherId: string,
	): ChainVoucher | undefined {
		return this.listChainVouchers(chainId).find(
			(voucher) => voucher.id === voucherId,
		)
	}
}
