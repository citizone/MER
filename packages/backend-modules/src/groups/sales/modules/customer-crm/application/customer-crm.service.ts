import { randomUUID } from "node:crypto"
import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
	assertOptionalEmail,
	assertOptionalPhoneVN,
	createCorrelationId,
	paginate,
	parsePageQuery,
	matchesSearch,
	getNumberSetting,
	getSetting,
} from "@mer/backend-platform"
import type { AuditStore, PaginatedResult } from "@mer/backend-platform"
import { OutboxStore } from "@mer/backend-platform/src/events/outbox"
import type {
	B2bOrderConfirmedPayload,
	DomainEventEnvelope,
	OmniOrderImportedPayload,
	PosOrderCompletedPayload,
} from "@mer/backend-platform/src/events/event-registry"
import {
	CRM_LEAD_PILLARS,
	CRM_LEAD_STATUSES,
	CRM_LEAD_TRANSITIONS,
	DEFAULT_TIER_CATEGORY_DISCOUNTS,
	POINTS_PER_VND,
	WINBACK_RECENT_PURCHASE_EXCLUSION_DAYS,
	higherTier,
	tierForPoints,
	tierForSpend,
} from "../domain/customer"
import type {
	BenefitClaim,
	ChainConfig,
	ChainTransfer,
	ChainVoucher,
	ConsentChannel,
	Customer,
	CustomerAtRisk,
	CustomerConsent,
	CustomerAudience,
	CustomerBenefits,
	CustomerClv,
	CrmLead,
	CrmLeadPillar,
	CrmLeadStatus,
	LeadBreakdown,
	LeadBreakdownGroup,
	LeadGranularity,
	LeadTimeSeries,
	CustomerSegment,
	CustomerType,
	LoyaltyConfig,
	MembershipTier,
	PointLot,
	PointTransaction,
	PurchaseRecord,
	WinbackCampaign,
	WinbackChannel,
	WinbackOutreach,
} from "../domain/customer"
import type { CustomerStore } from "./customer-store"
import type { WinbackNotifier } from "./winback-notifier"

export interface CustomerServiceDeps {
	audit?: AuditStore
	outbox?: OutboxStore
	/** GAP-05/GAP-06 tenant-tunable loyalty parameters. */
	loyalty?: LoyaltyConfig
	/** CRM-WINBACK-01 delivery seam (mock until a provider is wired). */
	winbackNotifier?: WinbackNotifier
}

export interface CreateWinbackCampaignInput {
	name: string
	inactiveDays: number
	channel?: WinbackChannel
	messageTemplate: string
}

export interface RunWinbackResult {
	campaignId: string
	/** Customers matching the inactivity segment at run time. */
	targeted: number
	/** Messages actually sent by this run. */
	sent: number
	/** Targets skipped because this campaign already contacted them. */
	skippedAlreadyContacted: number
	/** CRM-UP26: targets skipped for missing consent on the channel. */
	skippedNoConsent: number
}

const CONSENT_CHANNELS: readonly ConsentChannel[] = [
	"sms",
	"email",
	"zalo",
	"in-app",
]

/** CRM-UP26: validates + normalises a consent payload. */
function normalizeConsent(
	input: { channels: ConsentChannel[]; optedInAt?: number; source?: string } | undefined,
): CustomerConsent | undefined {
	if (input === undefined) return undefined
	if (!input || typeof input !== "object" || !Array.isArray(input.channels)) {
		throw new ApiError(
			"INVALID_CONSENT",
			"consent.channels must be an array of sms, email, zalo, in-app",
			400,
		)
	}
	const channels: ConsentChannel[] = []
	for (const channel of input.channels) {
		if (!CONSENT_CHANNELS.includes(channel)) {
			throw new ApiError(
				"INVALID_CONSENT_CHANNEL",
				`Unknown consent channel: ${channel}`,
				400,
				{ channel },
			)
		}
		if (!channels.includes(channel)) channels.push(channel)
	}
	if (
		input.optedInAt !== undefined &&
		(typeof input.optedInAt !== "number" ||
			!Number.isFinite(input.optedInAt) ||
			input.optedInAt < 0)
	) {
		throw new ApiError(
			"INVALID_CONSENT",
			"consent.optedInAt must be a non-negative epoch-ms number",
			400,
		)
	}
	return {
		channels,
		optedInAt:
			channels.length === 0 ? undefined : (input.optedInAt ?? Date.now()),
		source: assertOptionalText(input.source, "consent.source"),
	}
}

function assertOptionalText(value: unknown, field: string): string | undefined {
	if (value === undefined || value === null || value === "") return undefined
	return assertNonEmptyString(value as string, field)
}

function assertAudience(
	value: CustomerAudience | undefined,
): CustomerAudience | undefined {
	if (value === undefined) return undefined
	if (
		!value ||
		typeof value !== "object" ||
		(value.kind !== "student" && value.kind !== "teacher") ||
		typeof value.verified !== "boolean"
	) {
		throw new ApiError(
			"INVALID_AUDIENCE",
			"audience must be { kind: student|teacher, verified: boolean }",
			400,
		)
	}
	return { kind: value.kind, verified: value.verified }
}

export interface CallOptions {
	actorId?: string
	correlationId?: string
	/**
	 * When false, the caller (e.g. the POS checkout orchestrator) owns
	 * audit + event emission and the service stays silent, so a
	 * cross-module flow never double-records.
	 */
	emitSideEffects?: boolean
}

export interface CaptureLeadInput {
	submissionId: string
	kind: string
	pillar: CrmLeadPillar
	sourcePath?: string
	channel?: string
	name: string
	phone: string
	email?: string
	subject?: string
	message?: string
}

export interface ListLeadsQuery {
	status?: string
	pillar?: string
	kind?: string
	search?: string
	page?: unknown
	pageSize?: unknown
}

const WALK_IN_NAME = "Walk-in customer"

const DAY_MS = 86_400_000

const registeredWinbackOutboxes = new WeakSet<OutboxStore>()

/**
 * Customer application service (CRM). Owns the customer master record,
 * segments, loyalty points/tiers and the purchase history that sales
 * channels write into through recordPurchase / recordReturn.
 */
export class CustomerCrmService {
	constructor(
		private readonly store: CustomerStore,
		private readonly deps: CustomerServiceDeps = {},
	) {}

	/** Safe customer snapshot: loyalty/spend state, never name/phone/email. */
	private customerSnapshot(customer: Customer): Record<string, unknown> {
		return {
			status: customer.status,
			tier: customer.tier,
			loyaltyPoints: customer.loyaltyPoints,
			spendCurrentYear: customer.spendCurrentYear,
			spendPreviousYear: customer.spendPreviousYear,
		}
	}

	// ── Customers ───────────────────────────────────────────────────────

	createCustomer(
		tenantId: string,
		input: {
			type: CustomerType
			name: string
			phone?: string
			email?: string
			taxCode?: string
			address?: string
			birthDate?: string
			audience?: CustomerAudience
			/** CRM-UP26: outreach consent captured at creation. */
			consent?: CustomerConsent
		},
		options: CallOptions = {},
	): Customer & { duplicated?: boolean } {
		const winbackExclusionDays = getNumberSetting(
			tenantId,
			"crm.winbackExclusionDays",
			WINBACK_RECENT_PURCHASE_EXCLUSION_DAYS,
		)
		const name = assertNonEmptyString(input.name, "name")
		if (input.type !== "individual" && input.type !== "business") {
			throw new ApiError(
				"INVALID_CUSTOMER_TYPE",
				"type must be individual or business",
				400,
			)
		}
		const validator = new FieldValidator()
		let phone: string | undefined
		let email: string | undefined
		validator.check(() => {
			phone = assertOptionalPhoneVN(input.phone)
		})
		validator.check(() => {
			email = assertOptionalEmail(input.email)
		})
		validator.throwIfInvalid()
		const consent = normalizeConsent(input.consent)
		// CRM-UP26: one profile per normalised phone per tenant. A
		// second create with the same number (any formatting) returns
		// the existing customer flagged duplicated, never a new record.
		if (phone !== undefined) {
			const existing = this.store
				.listCustomers(tenantId)
				.find(
					(entry) =>
						entry.status === "active" &&
						!entry.isWalkIn &&
						entry.phone === phone,
				)
			if (existing) return { ...existing, duplicated: true }
		}
		const now = Date.now()
		const customer: Customer = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			type: input.type,
			name,
			phone,
			email,
			taxCode: assertOptionalText(input.taxCode, "taxCode"),
			address: assertOptionalText(input.address, "address"),
			segmentIds: [],
			loyaltyPoints: 0,
			tier: "standard",
			spendCurrentYear: 0,
			spendPreviousYear: 0,
			spendTier: "standard",
			birthDate: assertOptionalText(input.birthDate, "birthDate"),
			audience: assertAudience(input.audience),
			consent,
			status: "active",
			isWalkIn: false,
			createdAt: now,
			updatedAt: now,
		}
		this.store.insertCustomer(customer)
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: customer.tenantId,
				actorId: options.actorId ?? "system",
				action: "crm.customer-created",
				module: "customer-crm",
				result: "allowed",
				objectType: "customer",
				objectId: customer.id,
				correlationId: options.correlationId,
				after: { type: customer.type, name: customer.name },
			})
			if (this.deps.outbox && options.correlationId) {
				this.deps.outbox.append({
					type: "crm.customer-created",
					tenantId: customer.tenantId,
					correlationId: options.correlationId,
					actorId: options.actorId,
					payload: {
						customerId: customer.id,
						customerType: customer.type,
						name: customer.name,
					},
				})
			}
		}
		return customer
	}


	// ── P0-3MANG: CRM leads from public submissions ─────────────────

	/**
	 * Capture one public submission as a CRM lead. Idempotent by
	 * submissionId (a retried capture returns the existing lead,
	 * flagged duplicated); the customer master record is deduplicated
	 * by normalised phone through createCustomer, so the same person
	 * enquiring about Tech and Market stays one customer with two
	 * leads. Validation errors propagate — the caller (public intake)
	 * decides whether a CRM failure may fail the submission.
	 */
	captureLead(
		tenantId: string,
		input: CaptureLeadInput,
		options: CallOptions = {},
	): CrmLead & { duplicated?: boolean } {
		const tenant = tenantId.trim().toLowerCase()
		const submissionId = assertNonEmptyString(
			input.submissionId,
			"submissionId",
		)
		const existing = this.store
			.listLeads(tenant)
			.find((lead) => lead.submissionId === submissionId)
		if (existing) return { ...existing, duplicated: true }
		if (!CRM_LEAD_PILLARS.includes(input.pillar)) {
			throw new ApiError(
				"INVALID_LEAD_PILLAR",
				`pillar must be one of: ${CRM_LEAD_PILLARS.join(", ")}`,
				400,
			)
		}
		const customer = this.createCustomer(
			tenant,
			{
				type: "individual",
				name: input.name,
				phone: input.phone,
				email: input.email || undefined,
			},
			options,
		)
		const now = Date.now()
		const lead: CrmLead = {
			id: randomUUID(),
			tenantId: tenant,
			customerId: customer.id,
			submissionId,
			kind: assertNonEmptyString(input.kind, "kind").slice(0, 40),
			pillar: input.pillar,
			sourcePath: (input.sourcePath ?? "").slice(0, 500),
			channel: (input.channel ?? "web").slice(0, 40),
			name: customer.name,
			phone: customer.phone ?? input.phone,
			email: customer.email ?? "",
			subject: (input.subject ?? "").slice(0, 200),
			message: (input.message ?? "").slice(0, 5_000),
			status: "new",
			note: "",
			history: [{ at: now, action: "created", to: "new" }],
			createdAt: now,
			updatedAt: now,
		}
		this.store.insertLead(lead)
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: tenant,
				actorId: options.actorId ?? "system",
				action: "crm.lead-created",
				module: "customer-crm",
				result: "allowed",
				objectType: "crm-lead",
				objectId: lead.id,
				correlationId: options.correlationId,
				after: {
					kind: lead.kind,
					pillar: lead.pillar,
					customerId: lead.customerId,
					submissionId,
				},
			})
		}
		return lead
	}

	listLeads(
		tenantId: string,
		query: ListLeadsQuery = {},
	): PaginatedResult<CrmLead> {
		const tenant = tenantId.trim().toLowerCase()
		const validator = new FieldValidator()
		if (
			query.status &&
			!CRM_LEAD_STATUSES.includes(query.status as CrmLeadStatus)
		) {
			validator.add(
				"status",
				"INVALID_ENUM",
				`status must be one of: ${CRM_LEAD_STATUSES.join(", ")}`,
			)
		}
		if (
			query.pillar &&
			!CRM_LEAD_PILLARS.includes(query.pillar as CrmLeadPillar)
		) {
			validator.add(
				"pillar",
				"INVALID_ENUM",
				`pillar must be one of: ${CRM_LEAD_PILLARS.join(", ")}`,
			)
		}
		validator.throwIfInvalid()
		const rows = this.store
			.listLeads(tenant)
			.filter((lead) => !query.status || lead.status === query.status)
			.filter((lead) => !query.pillar || lead.pillar === query.pillar)
			.filter((lead) => !query.kind || lead.kind === query.kind)
			.filter((lead) =>
				matchesSearch(
					query.search,
					lead.name,
					lead.phone,
					lead.email,
					lead.subject,
					lead.message,
					lead.kind,
					lead.pillar,
					lead.sourcePath,
				),
			)
			.sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id))
		const page = parsePageQuery({ page: query.page, pageSize: query.pageSize })
		return paginate(
			rows.slice((page.page - 1) * page.pageSize, page.page * page.pageSize),
			rows.length,
			page,
		)
	}

	/**
	 * Leads-created chart series by day/week/month/quarter/year,
	 * split by MER pillar (platform/tech/market) with a total line.
	 * Totals carry closed/cancelled counts of leads created in the
	 * range, so the dashboard conversion rate is real, never mocked.
	 */
	getLeadTimeSeries(
		tenantId: string,
		input: {
			granularity?: string
			from?: string
			to?: string
			pillar?: string
			status?: string
			kind?: string
		} = {},
	): LeadTimeSeries {
		const tenant = tenantId.trim().toLowerCase()
		const granularity = assertLeadGranularity(input.granularity)
		const range = resolveLeadRange(input, granularity)
		const buckets = buildLeadBuckets(range, granularity)
		const indexByKey = new Map(buckets.map((b, i) => [b.key, i]))
		const pillar = assertLeadPillar(input.pillar)
		const status = assertLeadStatus(input.status)
		const keys = ["leads", ...CRM_LEAD_PILLARS]
		const data = new Map(keys.map((k) => [k, buckets.map(() => 0)]))
		let closed = 0
		let cancelled = 0
		let total = 0
		for (const lead of this.store.listLeads(tenant)) {
			if (lead.createdAt < range.from || lead.createdAt >= range.to) continue
			if (pillar && lead.pillar !== pillar) continue
			if (status && lead.status !== status) continue
			if (input.kind && lead.kind !== input.kind) continue
			const index = indexByKey.get(leadBucketKey(lead.createdAt, granularity))
			if (index === undefined) continue
			for (const key of ["leads", lead.pillar]) {
				const series = data.get(key)
				if (series) series[index] = (series[index] ?? 0) + 1
			}
			total += 1
			if (lead.status === "closed") closed += 1
			if (lead.status === "cancelled") cancelled += 1
		}
		return {
			granularity,
			timezone: "UTC",
			range,
			categories: buckets,
			series: keys.map((key) => ({
				key,
				unit: "count" as const,
				data: data.get(key) ?? [],
			})),
			totals: {
				leads: total,
				closed,
				cancelled,
				conversionPercent:
					total === 0 ? 0 : Math.round((closed / total) * 1000) / 10,
			},
		}
	}

	/** Lead breakdown by status/pillar/kind/channel for donut/funnel. */
	getLeadBreakdown(
		tenantId: string,
		input: {
			groupBy?: string
			from?: string
			to?: string
			pillar?: string
		} = {},
	): LeadBreakdown {
		const tenant = tenantId.trim().toLowerCase()
		const groupBy = assertLeadBreakdownGroup(input.groupBy)
		const range = resolveLeadRange(input, "day")
		const pillar = assertLeadPillar(input.pillar)
		const counts = new Map<string, number>()
		let total = 0
		for (const lead of this.store.listLeads(tenant)) {
			if (lead.createdAt < range.from || lead.createdAt >= range.to) continue
			if (pillar && lead.pillar !== pillar) continue
			const key =
				groupBy === "status"
					? lead.status
					: groupBy === "pillar"
						? lead.pillar
						: groupBy === "kind"
							? lead.kind || "unknown"
							: lead.channel || "unknown"
			counts.set(key, (counts.get(key) ?? 0) + 1)
			total += 1
		}
		// Known enum groups keep their canonical order (funnel stages),
		// free-form groups sort by volume.
		const order: readonly string[] =
			groupBy === "status"
				? CRM_LEAD_STATUSES
				: groupBy === "pillar"
					? CRM_LEAD_PILLARS
					: [...counts.keys()].sort(
							(a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0),
						)
		const items = order
			.filter((key) => (counts.get(key) ?? 0) > 0)
			.map((key) => {
				const value = counts.get(key) ?? 0
				return {
					key,
					value,
					percent: total === 0 ? 0 : Math.round((value / total) * 1000) / 10,
				}
			})
		return {
			groupBy,
			range,
			labels: items.map((item) => item.key),
			series: items.map((item) => item.value),
			items,
			total,
		}
	}

	getLead(tenantId: string, leadId: string): CrmLead {
		const tenant = tenantId.trim().toLowerCase()
		const lead = this.store.findLead(
			tenant,
			assertNonEmptyString(leadId, "leadId"),
		)
		if (!lead) {
			throw new ApiError(
				"CRM_LEAD_NOT_FOUND",
				"Lead does not exist in this organisation",
				404,
				{ leadId },
			)
		}
		return lead
	}

	/** Work a lead: guarded status transition and/or internal note. */
	updateLead(
		tenantId: string,
		leadId: string,
		input: { status?: unknown; note?: unknown },
		options: CallOptions = {},
	): CrmLead {
		const tenant = tenantId.trim().toLowerCase()
		const existing = this.getLead(tenant, leadId)
		const validator = new FieldValidator()
		let status = existing.status
		if (input?.status !== undefined) {
			if (!CRM_LEAD_STATUSES.includes(input.status as CrmLeadStatus)) {
				validator.add(
					"status",
					"INVALID_ENUM",
					`status must be one of: ${CRM_LEAD_STATUSES.join(", ")}`,
				)
			} else {
				status = input.status as CrmLeadStatus
			}
		}
		let note = existing.note
		if (input?.note !== undefined) {
			if (typeof input.note !== "string" || input.note.length > 2_000) {
				validator.add(
					"note",
					"INVALID_TYPE",
					"note must be text of at most 2000 characters",
				)
			} else {
				note = input.note.trim()
			}
		}
		if (input?.status === undefined && input?.note === undefined) {
			validator.add("status", "REQUIRED", "status or note is required")
		}
		validator.throwIfInvalid()
		if (
			status !== existing.status &&
			!CRM_LEAD_TRANSITIONS[existing.status].includes(status)
		) {
			throw new ApiError(
				"INVALID_TRANSITION",
				`Cannot move a ${existing.status} lead to ${status}`,
				409,
				{ from: existing.status, to: status },
			)
		}
		const now = Date.now()
		const history = [...existing.history]
		if (status !== existing.status) {
			history.push({
				at: now,
				action: "status",
				from: existing.status,
				to: status,
				actorId: options.actorId,
			})
		}
		if (note !== existing.note) {
			history.push({
				at: now,
				action: "note",
				note,
				actorId: options.actorId,
			})
		}
		const next: CrmLead = {
			...existing,
			status,
			note,
			history: history.slice(-100),
			updatedAt: now,
		}
		this.store.updateLead(next)
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: tenant,
				actorId: options.actorId ?? "system",
				action: "crm.lead-updated",
				module: "customer-crm",
				result: "allowed",
				objectType: "crm-lead",
				objectId: next.id,
				correlationId: options.correlationId,
				before: {
					status: existing.status,
					pillar: existing.pillar,
					noteLength: existing.note?.length ?? 0,
				},
				after: {
					status: next.status,
					pillar: next.pillar,
					noteLength: next.note?.length ?? 0,
				},
			})
		}
		return next
	}

	/**
	 * The shared walk-in pseudo customer for anonymous sales. One per
	 * tenant, created lazily; it accumulates history but never earns
	 * loyalty points.
	 */
	getOrCreateWalkIn(tenantId: string): Customer {
		const existing = this.store
			.listCustomers(tenantId)
			.find((customer) => customer.isWalkIn)
		if (existing) return existing
		const now = Date.now()
		const customer: Customer = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			type: "individual",
			name: WALK_IN_NAME,
			segmentIds: [],
			loyaltyPoints: 0,
			tier: "standard",
			spendCurrentYear: 0,
			spendPreviousYear: 0,
			spendTier: "standard",
			status: "active",
			isWalkIn: true,
			createdAt: now,
			updatedAt: now,
		}
		this.store.insertCustomer(customer)
		return customer
	}

	getCustomer(tenantId: string, customerId: string): Customer {
		const customer = this.store.findCustomer(tenantId, customerId)
		if (!customer)
			throw new ApiError("CUSTOMER_NOT_FOUND", "Customer not found", 404)
		return customer
	}

	/** Follows merge links to the surviving primary record. */
	resolveCustomer(tenantId: string, customerId: string): Customer {
		let customer = this.getCustomer(tenantId, customerId)
		const seen = new Set<string>()
		while (customer.status === "merged" && customer.mergedIntoId) {
			if (seen.has(customer.id))
				throw new ApiError(
					"CUSTOMER_MERGE_LOOP",
					"Customer merge chain is cyclic",
					500,
				)
			seen.add(customer.id)
			customer = this.getCustomer(tenantId, customer.mergedIntoId)
		}
		return customer
	}

	listCustomers(
		tenantId: string,
		filter: {
			segmentId?: string
			tier?: MembershipTier
			search?: string
			includeMerged?: boolean
			includeArchived?: boolean
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<Customer> {
		const query = parsePageQuery(pageInput ?? {})
		const matched = this.store
			.listCustomers(tenantId)
			.map((customer, index) => ({ customer, index }))
			.filter(({ customer }) => {
				if (
					filter.includeMerged !== true &&
					customer.status === "merged"
				)
					return false
				if (
					filter.includeArchived !== true &&
					customer.status === "archived"
				)
					return false
				if (
					filter.segmentId !== undefined &&
					!customer.segmentIds.includes(filter.segmentId)
				)
					return false
				if (filter.tier !== undefined && customer.tier !== filter.tier)
					return false
				if (
					!matchesSearch(
						filter.search,
						customer.name,
						customer.phone,
						customer.email,
					)
				)
					return false
				return true
			})
			.sort(
				(a, b) =>
					b.customer.createdAt - a.customer.createdAt ||
					b.index - a.index,
			)
			.map(({ customer }) => customer)
		const start = (query.page - 1) * query.pageSize
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		)
	}

	updateCustomer(
		tenantId: string,
		customerId: string,
		patch: {
			name?: string
			phone?: string
			email?: string
			taxCode?: string
			address?: string
			birthDate?: string
			audience?: CustomerAudience
		},
		options: CallOptions = {},
	): Customer {
		const customer = this.getCustomer(tenantId, customerId)
		if (customer.status === "merged") {
			throw new ApiError(
				"CUSTOMER_MERGED",
				"A merged customer can no longer be edited",
				409,
			)
		}
		if (customer.status === "archived") {
			throw new ApiError(
				"CUSTOMER_ARCHIVED",
				"An archived customer can no longer be edited",
				409,
			)
		}
		const validator = new FieldValidator()
		let phone = customer.phone
		let email = customer.email
		if (patch.phone !== undefined)
			validator.check(() => {
				phone = assertOptionalPhoneVN(patch.phone)
			})
		if (patch.email !== undefined)
			validator.check(() => {
				email = assertOptionalEmail(patch.email)
			})
		validator.throwIfInvalid()
		const before = { ...customer }
		const updated: Customer = {
			...customer,
			name:
				patch.name !== undefined
					? assertNonEmptyString(patch.name, "name")
					: customer.name,
			phone,
			email,
			taxCode:
				patch.taxCode !== undefined
					? assertOptionalText(patch.taxCode, "taxCode")
					: customer.taxCode,
			address:
				patch.address !== undefined
					? assertOptionalText(patch.address, "address")
					: customer.address,
			birthDate:
				patch.birthDate !== undefined
					? assertOptionalText(patch.birthDate, "birthDate")
					: customer.birthDate,
			audience:
				patch.audience !== undefined
					? assertAudience(patch.audience)
					: customer.audience,
			updatedAt: Date.now(),
		}
		this.store.updateCustomer(updated)
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: updated.tenantId,
				actorId: options.actorId ?? "system",
				action: "crm.customer-updated",
				module: "customer-crm",
				result: "allowed",
				objectType: "customer",
				objectId: updated.id,
				correlationId: options.correlationId,
				before: {
					name: before.name,
					phone: before.phone,
					email: before.email,
				},
				after: {
					name: updated.name,
					phone: updated.phone,
					email: updated.email,
				},
			})
		}
		return updated
	}

	/**
	 * WS-D soft delete: archives the customer. The record, purchase
	 * history and point lots stay for audit; the customer disappears
	 * from default lists and can no longer be edited or merged.
	 * Idempotent for an already-archived customer.
	 */
	deleteCustomer(
		tenantId: string,
		customerId: string,
		options: CallOptions = {},
	): Customer {
		const customer = this.getCustomer(tenantId, customerId)
		if (customer.status === "archived") return customer
		if (customer.status === "merged") {
			throw new ApiError(
				"CUSTOMER_MERGED",
				"A merged customer cannot be deleted separately",
				409,
			)
		}
		if (customer.isWalkIn) {
			throw new ApiError(
				"CUSTOMER_WALK_IN",
				"The walk-in customer record cannot be deleted",
				409,
			)
		}
		const archived: Customer = {
			...customer,
			status: "archived",
			updatedAt: Date.now(),
		}
		this.store.updateCustomer(archived)
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: archived.tenantId,
				actorId: options.actorId ?? "system",
				action: "crm.customer-archived",
				module: "customer-crm",
				result: "allowed",
				objectType: "customer",
				objectId: archived.id,
				correlationId: options.correlationId,
				before: { status: customer.status },
				after: { status: archived.status },
			})
		}
		return archived
	}

	/** CRM-UP26: replaces a customer's outreach consent. */
	updateCustomerConsent(
		tenantId: string,
		customerId: string,
		input: { channels: ConsentChannel[]; optedInAt?: number; source?: string },
		options: CallOptions = {},
	): Customer {
		const customer = this.resolveCustomer(tenantId, customerId)
		const consent = normalizeConsent(input)
		const updated: Customer = {
			...customer,
			consent,
			updatedAt: Date.now(),
		}
		this.store.updateCustomer(updated)
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: updated.tenantId,
				actorId: options.actorId ?? "system",
				action: "crm.customer-consent-updated",
				module: "customer-crm",
				result: "allowed",
				objectType: "customer",
				objectId: updated.id,
				correlationId: options.correlationId,
				before: {
					channels: customer.consent?.channels ?? [],
					source: customer.consent?.source,
				},
				after: { channels: consent?.channels ?? [], source: consent?.source },
			})
		}
		return updated
	}

	/**
	 * CRM-UP26: churn risk scored against each customer's own purchase
	 * cycle (median gap between positive purchases; a single purchase
	 * falls back to a 30-day cycle). Score rises once the customer is
	 * overdue relative to that cycle, so a weekly buyer silent for a
	 * month outranks a quarterly buyer silent for the same month.
	 */
	listAtRiskCustomers(
		tenantId: string,
		options: { now?: number; minRiskScore?: number; limit?: number } = {},
	): CustomerAtRisk[] {
		const now = options.now ?? Date.now()
		if (
			options.minRiskScore !== undefined &&
			(typeof options.minRiskScore !== "number" ||
				!Number.isFinite(options.minRiskScore) ||
				options.minRiskScore < 0 ||
				options.minRiskScore > 100)
		) {
			throw new ApiError(
				"INVALID_RISK_SCORE",
				"minRiskScore must be a number between 0 and 100",
				400,
			)
		}
		if (
			options.limit !== undefined &&
			(!Number.isInteger(options.limit) || options.limit < 0)
		) {
			throw new ApiError(
				"INVALID_LIMIT",
				"limit must be a non-negative integer",
				400,
			)
		}
		const minRiskScore =
			options.minRiskScore ??
			getNumberSetting(tenantId, "crm.atRiskMinScore", 50)
		const purchases = this.store.listPurchases(tenantId)
		const rows: CustomerAtRisk[] = []
		for (const customer of this.store.listCustomers(tenantId)) {
			if (customer.status !== "active" || customer.isWalkIn) continue
			const ids = this.collectCustomerIds(tenantId, customer.id)
			const positives = purchases
				.filter((r) => ids.has(r.customerId) && r.total > 0)
				.sort((a, b) => a.occurredAt - b.occurredAt)
			if (positives.length === 0) continue
			const gaps: number[] = []
			for (let i = 1; i < positives.length; i++) {
				gaps.push(
					(positives[i]!.occurredAt - positives[i - 1]!.occurredAt) / DAY_MS,
				)
			}
			gaps.sort((a, b) => a - b)
			const typicalCycleDays =
				gaps.length === 0
					? 30
					: Math.max(1, gaps[Math.floor(gaps.length / 2)]!)
			const lastPurchaseAt = positives[positives.length - 1]!.occurredAt
			const daysSinceLastPurchase = Math.max(
				0,
				Math.floor((now - lastPurchaseAt) / DAY_MS),
			)
			const overdueRatio = daysSinceLastPurchase / typicalCycleDays
			const riskScore = Math.min(
				100,
				overdueRatio <= 1
					? Math.round(overdueRatio * 30)
					: Math.round(30 + (overdueRatio - 1) * 35),
			)
			if (riskScore < minRiskScore) continue
			rows.push({
				customerId: customer.id,
				name: customer.name,
				phone: customer.phone,
				lastPurchaseAt,
				daysSinceLastPurchase,
				typicalCycleDays: Math.round(typicalCycleDays * 10) / 10,
				overdueRatio: Math.round(overdueRatio * 100) / 100,
				riskScore,
				riskLevel: riskScore >= 75 ? "high" : riskScore >= 50 ? "medium" : "low",
				orderCount: positives.length,
				totalSpend: positives.reduce((sum, r) => sum + r.total, 0),
				consentChannels: customer.consent?.channels ?? [],
			})
		}
		rows.sort((a, b) => b.riskScore - a.riskScore)
		return options.limit !== undefined
			? rows.slice(0, Math.max(0, options.limit))
			: rows
	}

	// ── Segments ────────────────────────────────────────────────────────

	createSegment(
		tenantId: string,
		input: { name: string; description?: string },
	): CustomerSegment {
		const segment: CustomerSegment = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			name: assertNonEmptyString(input.name, "name"),
			description: assertOptionalText(input.description, "description"),
			createdAt: Date.now(),
		}
		this.store.insertSegment(segment)
		return segment
	}

	listSegments(tenantId: string): CustomerSegment[] {
		return this.store
			.listSegments(tenantId)
			.map((segment, index) => ({ segment, index }))
			.sort(
				(a, b) =>
					b.segment.createdAt - a.segment.createdAt ||
					b.index - a.index,
			)
			.map(({ segment }) => segment)
	}

	assignSegment(
		tenantId: string,
		customerId: string,
		segmentId: string,
	): Customer {
		const customer = this.getCustomer(tenantId, customerId)
		if (!this.store.findSegment(tenantId, segmentId)) {
			throw new ApiError("SEGMENT_NOT_FOUND", "Segment not found", 404)
		}
		if (customer.segmentIds.includes(segmentId)) return customer
		const updated: Customer = {
			...customer,
			segmentIds: [...customer.segmentIds, segmentId],
			updatedAt: Date.now(),
		}
		this.store.updateCustomer(updated)
		return updated
	}

	// ── Purchases, points, returns ──────────────────────────────────────

	/**
	 * Records a completed sale against a customer: appends to the
	 * purchase history and grants loyalty points. Idempotent by orderId —
	 * processing the same order-completed event twice never double-counts.
	 */
	recordPurchase(
		tenantId: string,
		input: {
			customerId: string
			orderId: string
			total: number
			occurredAt?: number
		},
		options: CallOptions = {},
	): { purchase: PurchaseRecord; customer: Customer } {
		if (!Number.isInteger(input.total) || input.total < 0) {
			throw new ApiError(
				"INVALID_TOTAL",
				"total must be a non-negative integer amount (VND)",
				400,
			)
		}
		const customer = this.resolveCustomer(tenantId, input.customerId)
		const existing = this.store
			.listPurchases(tenantId)
			.find(
				(record) =>
					record.customerId === customer.id &&
					record.orderId === input.orderId &&
					record.total >= 0,
			)
		if (existing) return { purchase: existing, customer }
		const pointsEarned = customer.isWalkIn
			? 0
			: Math.floor(input.total / getNumberSetting(tenantId, "loyalty.vndPerPoint", POINTS_PER_VND))
		const purchase: PurchaseRecord = {
			id: randomUUID(),
			tenantId: customer.tenantId,
			customerId: customer.id,
			orderId: input.orderId,
			total: input.total,
			pointsEarned,
			occurredAt: input.occurredAt ?? Date.now(),
			correlationId: options.correlationId,
		}
		this.store.appendPurchase(purchase)
		// GAP-05: the same event feeds the cumulative-spend window.
		// GAP-06: earned points land in an expiring lot, not a bare total.
		const withSpend = customer.isWalkIn
			? customer
			: this.addSpend(customer, input.total, purchase.occurredAt)
		if (pointsEarned > 0) {
			const lot = this.createLot(
				withSpend,
				pointsEarned,
				input.orderId,
				purchase.occurredAt,
			)
			this.store.appendPointTransaction({
				id: randomUUID(),
				tenantId: withSpend.tenantId,
				customerId: withSpend.id,
				type: "earn",
				points: pointsEarned,
				reference: input.orderId,
				lotAllocations: [{ lotId: lot.id, points: pointsEarned }],
				createdAt: purchase.occurredAt,
				correlationId: options.correlationId,
			})
		}
		const updated = this.refreshLoyalty(withSpend)
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: customer.tenantId,
				actorId: options.actorId ?? "system",
				action: "crm.purchase-recorded",
				module: "customer-crm",
				result: "allowed",
				objectType: "customer",
				objectId: customer.id,
				correlationId: options.correlationId,
				before: this.customerSnapshot(customer),
				after: {
					...this.customerSnapshot(updated),
					orderId: input.orderId,
					total: input.total,
					pointsEarned,
				},
				metadata: {
					orderId: input.orderId,
					total: input.total,
					pointsEarned,
				},
			})
		}
		return { purchase, customer: updated }
	}

	/**
	 * Records a return against the original customer: appends a negative
	 * history record and claws back the points the refund represents
	 * (points never drop below zero). Idempotent by returnId.
	 */
	recordReturn(
		tenantId: string,
		input: {
			customerId: string
			returnId: string
			orderId: string
			refundTotal: number
			occurredAt?: number
		},
		options: CallOptions = {},
	): { purchase: PurchaseRecord; customer: Customer } {
		if (!Number.isInteger(input.refundTotal) || input.refundTotal < 0) {
			throw new ApiError(
				"INVALID_TOTAL",
				"refundTotal must be a non-negative integer amount (VND)",
				400,
			)
		}
		const customer = this.resolveCustomer(tenantId, input.customerId)
		const existing = this.store
			.listPurchases(tenantId)
			.find(
				(record) =>
					record.customerId === customer.id &&
					record.orderId === input.returnId,
			)
		if (existing) return { purchase: existing, customer }
		const clawback = customer.isWalkIn
			? 0
			: Math.floor(input.refundTotal / getNumberSetting(tenantId, "loyalty.vndPerPoint", POINTS_PER_VND))
		// GAP-06: clawback consumes lots FIFO like a spend, capped at the
		// spendable balance so points never drop below zero.
		const occurredAt = input.occurredAt ?? Date.now()
		const spendable = this.spendablePoints(customer, occurredAt)
		const consumed =
			clawback > 0 && spendable > 0
				? this.consumeLots(
						customer,
						Math.min(clawback, spendable),
						input.returnId,
						"adjust",
						occurredAt,
						options.correlationId,
					)
				: undefined
		const effectiveDelta = consumed ? consumed.points : 0
		const purchase: PurchaseRecord = {
			id: randomUUID(),
			tenantId: customer.tenantId,
			customerId: customer.id,
			orderId: input.returnId,
			total: -input.refundTotal,
			pointsEarned: effectiveDelta,
			occurredAt,
			correlationId: options.correlationId,
		}
		this.store.appendPurchase(purchase)
		const withSpend = customer.isWalkIn
			? customer
			: this.addSpend(customer, -input.refundTotal, occurredAt)
		const updated = this.refreshLoyalty(withSpend)
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: customer.tenantId,
				actorId: options.actorId ?? "system",
				action: "crm.purchase-returned",
				module: "customer-crm",
				result: "allowed",
				objectType: "customer",
				objectId: customer.id,
				correlationId: options.correlationId,
				before: this.customerSnapshot(customer),
				after: {
					...this.customerSnapshot(updated),
					orderId: input.orderId,
					returnId: input.returnId,
					refundTotal: input.refundTotal,
				},
				metadata: {
					orderId: input.orderId,
					returnId: input.returnId,
					refundTotal: input.refundTotal,
				},
			})
		}
		return { purchase, customer: updated }
	}

	getPurchaseHistory(
		tenantId: string,
		customerId: string,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PurchaseRecord> {
		const customer = this.getCustomer(tenantId, customerId)
		const query = parsePageQuery(pageInput ?? {})
		const ids = this.collectCustomerIds(tenantId, customer.id)
		const matched = this.store
			.listPurchases(tenantId)
			.filter((record) => ids.has(record.customerId))
			.sort((a, b) => b.occurredAt - a.occurredAt)
		const start = (query.page - 1) * query.pageSize
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		)
	}

	// ── GAP-05: spend tiers & benefits ──────────────────────────────────

	/**
	 * The benefit view for a customer: points tier, spend tier and the
	 * effective tier (the higher of the two) that POS and marketing
	 * price benefits off. The stored `customer.tier` intentionally stays
	 * the points tier for backward compatibility — see
	 * docs/modules/customer-crm.md.
	 */
	getCustomerBenefits(
		tenantId: string,
		customerId: string,
		categoryId?: string,
	): CustomerBenefits {
		const customer = this.resolveCustomer(tenantId, customerId)
		const effectiveTier = higherTier(customer.tier, customer.spendTier)
		const table = getSetting(
			tenantId,
			"loyalty.categoryDiscounts",
			this.deps.loyalty?.categoryDiscounts ??
				DEFAULT_TIER_CATEGORY_DISCOUNTS,
		)
		const discountPercentByCategory: Record<string, number> = {}
		for (const [category, byTier] of Object.entries(table)) {
			discountPercentByCategory[category] = byTier[effectiveTier]
		}
		const year = new Date().getFullYear()
		return {
			customerId: customer.id,
			pointsTier: customer.tier,
			spendTier: customer.spendTier,
			effectiveTier,
			spendCurrentYear: customer.spendCurrentYear,
			spendPreviousYear: customer.spendPreviousYear,
			spendTotal: customer.spendCurrentYear + customer.spendPreviousYear,
			discountPercentByCategory,
			discountPercent:
				categoryId === undefined
					? undefined
					: (discountPercentByCategory[categoryId] ??
						discountPercentByCategory["default"] ??
						0),
			birthdayVoucherEligible: customer.birthDate !== undefined,
			birthdayVoucherClaimedThisYear: this.store
				.listBenefitClaims(tenantId)
				.some(
					(claim) =>
						claim.customerId === customer.id &&
						claim.kind === "birthday-voucher" &&
						claim.year === year,
				),
			audience: customer.audience,
		}
	}

	/**
	 * Issues the birthday-voucher benefit claim for a calendar year.
	 * One claim per customer per year — replays return the original.
	 */
	claimBirthdayVoucher(
		tenantId: string,
		customerId: string,
		year: number = new Date().getFullYear(),
		options: CallOptions = {},
	): BenefitClaim {
		if (!Number.isInteger(year) || year < 1900 || year > 9999) {
			throw new ApiError(
				"INVALID_YEAR",
				"year must be a four-digit calendar year",
				400,
			)
		}
		const customer = this.resolveCustomer(tenantId, customerId)
		if (customer.birthDate === undefined) {
			throw new ApiError(
				"BIRTHDATE_REQUIRED",
				"A birth date is required to claim the birthday voucher",
				400,
			)
		}
		const existing = this.store
			.listBenefitClaims(tenantId)
			.find(
				(claim) =>
					claim.customerId === customer.id &&
					claim.kind === "birthday-voucher" &&
					claim.year === year,
			)
		if (existing) return existing
		const claim: BenefitClaim = {
			id: randomUUID(),
			tenantId: customer.tenantId,
			customerId: customer.id,
			kind: "birthday-voucher",
			year,
			status: "issued",
			createdAt: Date.now(),
		}
		this.store.insertBenefitClaim(claim)
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: customer.tenantId,
				actorId: options.actorId ?? "system",
				action: "crm.benefit-claimed",
				module: "customer-crm",
				result: "allowed",
				objectType: "customer",
				objectId: customer.id,
				correlationId: options.correlationId,
				after: { kind: claim.kind, year, status: claim.status },
				metadata: { kind: claim.kind, year },
			})
		}
		return claim
	}

	// ── GAP-06: points ledger ───────────────────────────────────────────

	getPointsBalance(
		tenantId: string,
		customerId: string,
		now: number = Date.now(),
	): {
		customerId: string
		balance: number
		spendable: number
		expiredPending: number
		pointsToVnd: number
	} {
		const customer = this.resolveCustomer(tenantId, customerId)
		const spendable = this.spendablePoints(customer, now)
		return {
			customerId: customer.id,
			balance: customer.loyaltyPoints,
			spendable,
			expiredPending: customer.loyaltyPoints - spendable,
			pointsToVnd: this.pointsToVnd(tenantId),
		}
	}

	/** Lots of a customer, earliest expiry first (the FIFO spend order). */
	listPointLots(tenantId: string, customerId: string): PointLot[] {
		const customer = this.resolveCustomer(tenantId, customerId)
		return this.store
			.listPointLots(tenantId)
			.filter((lot) => lot.customerId === customer.id)
			.sort(
				(a, b) => a.expiresAt - b.expiresAt || a.earnedAt - b.earnedAt,
			)
	}

	getPointTransactions(
		tenantId: string,
		customerId: string,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PointTransaction> {
		const customer = this.getCustomer(tenantId, customerId)
		const query = parsePageQuery(pageInput ?? {})
		const ids = this.collectCustomerIds(tenantId, customer.id)
		const matched = this.store
			.listPointTransactions(tenantId)
			.filter((entry) => ids.has(entry.customerId))
			.sort((a, b) => b.createdAt - a.createdAt)
		const start = (query.page - 1) * query.pageSize
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		)
	}

	/**
	 * Spends points against a sale. This is the POS touchpoint: POS
	 * calls it with the order id as reference, so a replayed checkout
	 * never spends twice. Returns the VND value of the spend at the
	 * configured rate (default 1 point = 1 VND).
	 */
	spendPoints(
		tenantId: string,
		input: { customerId: string; points: number; reference: string },
		options: CallOptions = {},
	): { transaction: PointTransaction; customer: Customer; vndValue: number } {
		return this.recordPointsSpend(tenantId, input, options)
	}

	/** POS-facing alias of spendPoints (reference = the sale order id). */
	recordPointsSpend(
		tenantId: string,
		input: { customerId: string; points: number; reference: string },
		options: CallOptions = {},
	): { transaction: PointTransaction; customer: Customer; vndValue: number } {
		const points = assertPositivePoints(input.points)
		const reference = assertNonEmptyString(input.reference, "reference")
		const customer = this.resolveCustomer(tenantId, input.customerId)
		const existing = this.findPointTransaction(
			tenantId,
			customer.id,
			"spend",
			reference,
		)
		if (existing) {
			return {
				transaction: existing,
				customer,
				vndValue: existing.vndValue ?? 0,
			}
		}
		if (customer.isWalkIn) {
			throw new ApiError(
				"INSUFFICIENT_POINTS",
				"The walk-in customer has no points to spend",
				409,
			)
		}
		const pointsBefore = customer.loyaltyPoints
		const transaction = this.consumeLots(
			customer,
			points,
			reference,
			"spend",
			Date.now(),
			options.correlationId,
		)
		const updated = this.refreshLoyalty(customer)
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: customer.tenantId,
				actorId: options.actorId ?? "system",
				action: "crm.points-spent",
				module: "customer-crm",
				result: "allowed",
				objectType: "customer",
				objectId: customer.id,
				correlationId: options.correlationId,
				before: { loyaltyPoints: pointsBefore },
				after: { loyaltyPoints: updated.loyaltyPoints },
				metadata: { points, reference, vndValue: transaction.vndValue },
			})
		}
		return {
			transaction,
			customer: updated,
			vndValue: transaction.vndValue ?? 0,
		}
	}

	/**
	 * Manual two-way adjustment (support corrections, goodwill grants).
	 * Positive points open a new earn lot; negative points consume lots
	 * FIFO. Idempotent by (type=adjust, reference).
	 */
	adjustPoints(
		tenantId: string,
		input: {
			customerId: string
			points: number
			reference: string
			reason?: string
		},
		options: CallOptions = {},
	): { transaction: PointTransaction; customer: Customer } {
		if (!Number.isInteger(input.points) || input.points === 0) {
			throw new ApiError(
				"INVALID_POINTS",
				"points must be a non-zero integer",
				400,
			)
		}
		const reference = assertNonEmptyString(input.reference, "reference")
		const customer = this.resolveCustomer(tenantId, input.customerId)
		const existing = this.findPointTransaction(
			tenantId,
			customer.id,
			"adjust",
			reference,
		)
		if (existing) return { transaction: existing, customer }
		const pointsBefore = customer.loyaltyPoints
		let transaction: PointTransaction
		if (input.points > 0) {
			const now = Date.now()
			const lot = this.createLot(customer, input.points, reference, now)
			transaction = {
				id: randomUUID(),
				tenantId: customer.tenantId,
				customerId: customer.id,
				type: "adjust",
				points: input.points,
				reference,
				lotAllocations: [{ lotId: lot.id, points: input.points }],
				reason: input.reason,
				createdAt: now,
				correlationId: options.correlationId,
			}
			this.store.appendPointTransaction(transaction)
		} else {
			transaction = this.consumeLots(
				customer,
				-input.points,
				reference,
				"adjust",
				Date.now(),
				options.correlationId,
				input.reason,
			)
		}
		const updated = this.refreshLoyalty(customer)
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: customer.tenantId,
				actorId: options.actorId ?? "system",
				action: "crm.points-adjusted",
				module: "customer-crm",
				result: "allowed",
				objectType: "customer",
				objectId: customer.id,
				correlationId: options.correlationId,
				before: { loyaltyPoints: pointsBefore },
				after: { loyaltyPoints: updated.loyaltyPoints },
				metadata: {
					points: input.points,
					reference,
					reason: input.reason,
				},
			})
		}
		return { transaction, customer: updated }
	}

	/**
	 * Sweeps lots whose expiry has passed: their remaining points leave
	 * the balance through one expire transaction per lot (idempotent by
	 * the lot-derived reference).
	 */
	expirePoints(
		tenantId: string,
		customerId: string,
		now: number = Date.now(),
		options: CallOptions = {},
	): { expiredPoints: number; transactions: PointTransaction[] } {
		const customer = this.resolveCustomer(tenantId, customerId)
		const pointsBefore = customer.loyaltyPoints
		const transactions: PointTransaction[] = []
		let expiredPoints = 0
		for (const lot of this.listPointLots(tenantId, customer.id)) {
			if (lot.pointsRemaining <= 0 || lot.expiresAt > now) continue
			const reference = `expire:${lot.id}`
			const existing = this.findPointTransaction(
				tenantId,
				customer.id,
				"expire",
				reference,
			)
			if (existing) {
				transactions.push(existing)
				continue
			}
			const amount = lot.pointsRemaining
			this.store.updatePointLot({ ...lot, pointsRemaining: 0 })
			const transaction: PointTransaction = {
				id: randomUUID(),
				tenantId: customer.tenantId,
				customerId: customer.id,
				type: "expire",
				points: -amount,
				reference,
				lotAllocations: [{ lotId: lot.id, points: amount }],
				createdAt: now,
				correlationId: options.correlationId,
			}
			this.store.appendPointTransaction(transaction)
			transactions.push(transaction)
			expiredPoints += amount
		}
		if (expiredPoints > 0) {
			const updated = this.refreshLoyalty(customer)
			if (options.emitSideEffects !== false) {
				this.deps.audit?.append({
					tenantId: customer.tenantId,
					actorId: options.actorId ?? "system",
					action: "crm.points-expired",
					module: "customer-crm",
					result: "allowed",
					objectType: "customer",
					objectId: customer.id,
					correlationId: options.correlationId,
					before: { loyaltyPoints: pointsBefore },
					after: { loyaltyPoints: updated.loyaltyPoints },
					metadata: { expiredPoints },
				})
			}
		}
		return { expiredPoints, transactions }
	}

	// ── GAP-17: cross-chain points & vouchers ───────────────────────

	/**
	 * Creates or replaces a chain configuration. The calling tenant
	 * owns the configuration and must itself be a member; at least
	 * two member stores are required (a chain of one is meaningless).
	 */
	configureChain(
		tenantId: string,
		input: {
			chainId: string
			memberTenantIds: string[]
			pointsToVnd?: number
			enabled?: boolean
		},
		options: CallOptions = {},
	): ChainConfig {
		const chainId = assertNonEmptyString(input.chainId, "chainId").trim()
		const caller = tenantId.trim().toLowerCase()
		if (
			!Array.isArray(input.memberTenantIds) ||
			input.memberTenantIds.some((id) => typeof id !== "string")
		) {
			throw new ApiError(
				"INVALID_CHAIN_MEMBERS",
				"memberTenantIds must be an array of tenant id strings",
				400,
			)
		}
		const members = [
			...new Set(
				input.memberTenantIds
					.map((id) => id.trim().toLowerCase())
					.filter((id) => id.length > 0),
			),
		]
		if (!members.includes(caller)) {
			throw new ApiError(
				"CHAIN_CALLER_NOT_MEMBER",
				"The configuring tenant must be a member of its own chain",
				400,
			)
		}
		if (members.length < 2) {
			throw new ApiError(
				"CHAIN_NEEDS_TWO_MEMBERS",
				"A chain needs at least two member stores",
				400,
			)
		}
		const pointsToVnd = input.pointsToVnd ?? this.pointsToVnd(tenantId)
		if (!Number.isInteger(pointsToVnd) || pointsToVnd <= 0) {
			throw new ApiError(
				"INVALID_POINTS_RATE",
				"pointsToVnd must be a positive integer",
				400,
			)
		}
		const existing = this.store.findChainConfig(chainId)
		if (existing && existing.ownerTenantId !== caller) {
			// A listed member calling configureChain consents to join;
			// it cannot change the owner's configuration.
			if (existing.memberTenantIds.includes(caller)) {
				const approved = new Set(
					existing.approvedMemberTenantIds ?? [existing.ownerTenantId],
				)
				approved.add(caller)
				const consented: ChainConfig = {
					...existing,
					approvedMemberTenantIds: [...approved],
					updatedAt: Date.now(),
				}
				this.store.saveChainConfig(consented)
				return consented
			}
			throw new ApiError(
				"CHAIN_OWNED_BY_OTHER",
				"This chain is configured by another member store",
				409,
			)
		}
		const now = Date.now()
		const config: ChainConfig = {
			chainId,
			ownerTenantId: existing?.ownerTenantId ?? caller,
			memberTenantIds: members,
			approvedMemberTenantIds: [
				...new Set([
					caller,
					...(existing?.approvedMemberTenantIds ?? []).filter((id) =>
						members.includes(id),
					),
				]),
			],
			pointsToVnd,
			enabled:
				input.enabled === undefined
					? (existing?.enabled ?? true)
					: typeof input.enabled === "boolean"
						? input.enabled
						: (() => {
								throw new ApiError(
									"INVALID_CHAIN_ENABLED",
									"enabled must be a boolean",
									400,
								)
							})(),
			createdAt: existing?.createdAt ?? now,
			updatedAt: now,
		}
		this.store.saveChainConfig(config)
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: caller,
				actorId: options.actorId ?? "system",
				action: "crm.chain-configured",
				module: "customer-crm",
				result: "allowed",
				objectType: "chain",
				objectId: chainId,
				correlationId: options.correlationId,
				before: existing
					? {
							memberTenantIds: existing.memberTenantIds,
							pointsToVnd: existing.pointsToVnd,
							enabled: existing.enabled,
						}
					: undefined,
				after: {
					memberTenantIds: members,
					pointsToVnd,
					enabled: config.enabled,
				},
			})
		}
		return config
	}

	getChainConfig(tenantId: string, chainId: string): ChainConfig {
		return this.requireChainMember(tenantId, chainId)
	}

	/**
	 * The chain-wide points view for one customer: the balance of
	 * every member store's record of this customer (matched by the
	 * phone identity key) plus the chain total that can actually be
	 * spent.
	 */
	getChainPointsView(
		tenantId: string,
		chainId: string,
		customerId: string,
		now: number = Date.now(),
	): {
		chainId: string
		chainCustomerKey: string
		pointsToVnd: number
		stores: {
			tenantId: string
			customerId?: string
			balance: number
			spendable: number
		}[]
		totalSpendable: number
	} {
		const chain = this.requireChainMember(tenantId, chainId)
		const customer = this.resolveCustomer(tenantId, customerId)
		const key = this.chainCustomerKey(customer)
		const stores = this.approvedChainMembers(chain).map((memberTenantId) => {
			const counterpart = this.findCustomerByChainKey(memberTenantId, key)
			if (!counterpart) {
				return { tenantId: memberTenantId, balance: 0, spendable: 0 }
			}
			return {
				tenantId: memberTenantId,
				customerId: counterpart.id,
				balance: counterpart.loyaltyPoints,
				spendable: this.spendablePoints(counterpart, now),
			}
		})
		return {
			chainId: chain.chainId,
			chainCustomerKey: key,
			pointsToVnd: chain.pointsToVnd,
			stores,
			totalSpendable: stores.reduce(
				(sum, store) => sum + store.spendable,
				0,
			),
		}
	}

	/**
	 * Moves points between two member stores' records of the same
	 * customer. The source lots are consumed FIFO and recreated in
	 * the target store preserving each lot's expiry, so a transfer
	 * never extends or shortens a point's life. Idempotent by
	 * (chainId, reference).
	 */
	transferChainPoints(
		tenantId: string,
		input: {
			chainId: string
			customerId: string
			toTenantId: string
			points: number
			reference: string
		},
		options: CallOptions = {},
	): {
		transfer: ChainTransfer
		fromCustomer: Customer
		toCustomer: Customer
	} {
		const chain = this.requireChainEnabled(tenantId, input.chainId)
		const points = assertPositivePoints(input.points)
		const reference = assertNonEmptyString(input.reference, "reference")
		const from = this.resolveCustomer(tenantId, input.customerId)
		const key = this.chainCustomerKey(from)
		if (typeof input.toTenantId !== "string" || !input.toTenantId.trim()) {
			throw new ApiError(
				"INVALID_CHAIN_TARGET",
				"toTenantId is required",
				400,
			)
		}
		const toTenantId = input.toTenantId.trim().toLowerCase()
		if (!this.approvedChainMembers(chain).includes(toTenantId)) {
			throw new ApiError(
				"CHAIN_NOT_MEMBER",
				"The target store is not a member of this chain",
				400,
			)
		}
		if (toTenantId === from.tenantId) {
			throw new ApiError(
				"CHAIN_TRANSFER_SAME_STORE",
				"A chain transfer needs two different stores",
				400,
			)
		}
		const existing = this.store
			.listChainTransfers(chain.chainId)
			.find((entry) => entry.reference === reference)
		if (existing) {
			const toCustomer = this.resolveCustomer(
				existing.toTenantId,
				existing.toCustomerId,
			)
			return { transfer: existing, fromCustomer: from, toCustomer }
		}
		const to = this.findCustomerByChainKey(toTenantId, key)
		if (!to) {
			throw new ApiError(
				"CHAIN_CUSTOMER_NOT_FOUND",
				"The customer has no record in the target store",
				404,
			)
		}
		const now = Date.now()
		const transferId = randomUUID()
		const correlationId = options.correlationId ?? createCorrelationId()
		const beforeByTenant = new Map([
			[from.tenantId, this.customerSnapshot(from)],
			[to.tenantId, this.customerSnapshot(to)],
		])
		const outTransaction = this.consumeLots(
			from,
			points,
			`chain-transfer:${transferId}:out`,
			"adjust",
			now,
			correlationId,
			"chain transfer out",
		)
		const sourceLots = new Map(
			this.listPointLots(from.tenantId, from.id).map((lot) => [
				lot.id,
				lot,
			]),
		)
		const inAllocations: { lotId: string; points: number }[] = []
		for (const allocation of outTransaction.lotAllocations ?? []) {
			const sourceLot = sourceLots.get(allocation.lotId)
			const lot: PointLot = {
				id: randomUUID(),
				tenantId: to.tenantId,
				customerId: to.id,
				reference: `chain-transfer:${transferId}:in`,
				pointsGranted: allocation.points,
				pointsRemaining: allocation.points,
				earnedAt: now,
				expiresAt: sourceLot?.expiresAt ?? now,
			}
			this.store.insertPointLot(lot)
			inAllocations.push({ lotId: lot.id, points: allocation.points })
		}
		const inTransaction: PointTransaction = {
			id: randomUUID(),
			tenantId: to.tenantId,
			customerId: to.id,
			type: "adjust",
			points,
			reference: `chain-transfer:${transferId}:in`,
			lotAllocations: inAllocations,
			reason: "chain transfer in",
			createdAt: now,
			correlationId,
		}
		this.store.appendPointTransaction(inTransaction)
		const transfer: ChainTransfer = {
			id: transferId,
			chainId: chain.chainId,
			fromTenantId: from.tenantId,
			toTenantId: to.tenantId,
			fromCustomerId: from.id,
			toCustomerId: to.id,
			chainCustomerKey: key,
			points,
			reference,
			createdAt: now,
			correlationId,
		}
		this.store.insertChainTransfer(transfer)
		const fromCustomer = this.refreshLoyalty(from)
		const toCustomer = this.refreshLoyalty(to)
		if (options.emitSideEffects !== false) {
			for (const side of [fromCustomer, toCustomer]) {
				this.deps.audit?.append({
					tenantId: side.tenantId,
					actorId: options.actorId ?? "system",
					action: "crm.chain-points-transferred",
					module: "customer-crm",
					result: "allowed",
					objectType: "chain-transfer",
					objectId: transferId,
					correlationId,
					before: beforeByTenant.get(side.tenantId),
					after: {
						...this.customerSnapshot(side),
						chainId: chain.chainId,
						points,
						reference,
						fromTenantId: from.tenantId,
						toTenantId: to.tenantId,
					},
					metadata: {
						chainId: chain.chainId,
						points,
						reference,
						fromTenantId: from.tenantId,
						toTenantId: to.tenantId,
					},
				})
			}
			this.deps.outbox?.append({
				type: "crm.chain-points-transferred",
				tenantId: from.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					transferId,
					chainId: chain.chainId,
					fromTenantId: from.tenantId,
					toTenantId: to.tenantId,
					fromCustomerId: from.id,
					toCustomerId: to.id,
					points,
					reference,
				},
			})
		}
		return { transfer, fromCustomer, toCustomer }
	}

	/**
	 * Spends points at one store against the whole chain pool: the
	 * local balance is used first; any shortfall is pulled from the
	 * customer's records at other member stores (earliest-expiring
	 * store first) through regular chain transfers, then the spend
	 * itself is recorded locally. Idempotent by (spend, reference) —
	 * a replay returns the original spend and pulls nothing twice.
	 * If the chain total still cannot cover the spend, the local
	 * recordPointsSpend throws INSUFFICIENT_POINTS; points already
	 * pulled stay in the spending store (they are the customer's own
	 * points, moved and fully audited).
	 */
	spendChainPoints(
		tenantId: string,
		input: {
			chainId: string
			customerId: string
			points: number
			reference: string
		},
		options: CallOptions = {},
	): {
		transaction: PointTransaction
		customer: Customer
		vndValue: number
		transfers: ChainTransfer[]
	} {
		const chain = this.requireChainEnabled(tenantId, input.chainId)
		const points = assertPositivePoints(input.points)
		const reference = assertNonEmptyString(input.reference, "reference")
		const customer = this.resolveCustomer(tenantId, input.customerId)
		const existing = this.findPointTransaction(
			tenantId,
			customer.id,
			"spend",
			reference,
		)
		if (existing) {
			return {
				transaction: existing,
				customer,
				vndValue: existing.vndValue ?? 0,
				transfers: [],
			}
		}
		const now = Date.now()
		let shortfall = points - this.spendablePoints(customer, now)
		const transfers: ChainTransfer[] = []
		if (shortfall > 0) {
			const key = this.chainCustomerKey(customer)
			const sources: {
				customer: Customer
				spendable: number
				earliestExpiry: number
			}[] = []
			for (const memberTenantId of this.approvedChainMembers(chain)) {
				if (memberTenantId === customer.tenantId) continue
				const counterpart = this.findCustomerByChainKey(
					memberTenantId,
					key,
				)
				if (!counterpart) continue
				const spendable = this.spendablePoints(counterpart, now)
				if (spendable <= 0) continue
				const lots = this.listPointLots(memberTenantId, counterpart.id)
				sources.push({
					customer: counterpart,
					spendable,
					earliestExpiry:
						lots[0]?.expiresAt ?? Number.MAX_SAFE_INTEGER,
				})
			}
			sources.sort((a, b) => a.earliestExpiry - b.earliestExpiry)
			for (const source of sources) {
				if (shortfall <= 0) break
				const pull = Math.min(shortfall, source.spendable)
				const result = this.transferChainPoints(
					source.customer.tenantId,
					{
						chainId: chain.chainId,
						customerId: source.customer.id,
						toTenantId: customer.tenantId,
						points: pull,
						reference: `${reference}:pull:${source.customer.tenantId}`,
					},
					options,
				)
				transfers.push(result.transfer)
				shortfall -= pull
			}
		}
		const spend = this.recordPointsSpend(
			tenantId,
			{ customerId: customer.id, points, reference },
			options,
		)
		return { ...spend, transfers }
	}

	listChainTransfers(
		tenantId: string,
		chainId: string,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<ChainTransfer> {
		const chain = this.requireChainMember(tenantId, chainId)
		const query = parsePageQuery(pageInput ?? {})
		const matched = this.store
			.listChainTransfers(chain.chainId)
			.sort((a, b) => b.createdAt - a.createdAt)
		const start = (query.page - 1) * query.pageSize
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		)
	}

	/**
	 * Per-store settlement summary over the chain ledger: points
	 * flowed in/out per store (net valued at the chain rate — a
	 * positive net means the chain owes that store) and the voucher
	 * position (value redeemed at the store minus value it issued).
	 * Multi-company books the actual intercompany entries from
	 * these figures.
	 */
	getChainSettlement(
		tenantId: string,
		chainId: string,
	): {
		chainId: string
		pointsToVnd: number
		stores: {
			tenantId: string
			pointsIn: number
			pointsOut: number
			netPoints: number
			pointsSettlementVnd: number
			vouchersIssuedValue: number
			vouchersRedeemedValue: number
			netSettlementVnd: number
		}[]
	} {
		const chain = this.requireChainMember(tenantId, chainId)
		const transfers = this.store.listChainTransfers(chain.chainId)
		const vouchers = this.store.listChainVouchers(chain.chainId)
		const stores = chain.memberTenantIds.map((memberTenantId) => {
			const pointsIn = transfers
				.filter((entry) => entry.toTenantId === memberTenantId)
				.reduce((sum, entry) => sum + entry.points, 0)
			const pointsOut = transfers
				.filter((entry) => entry.fromTenantId === memberTenantId)
				.reduce((sum, entry) => sum + entry.points, 0)
			const netPoints = pointsIn - pointsOut
			const pointsSettlementVnd = netPoints * chain.pointsToVnd
			const vouchersIssuedValue = vouchers
				.filter((entry) => entry.issuedTenantId === memberTenantId)
				.reduce((sum, entry) => sum + entry.valueVnd, 0)
			const vouchersRedeemedValue = vouchers
				.filter(
					(entry) =>
						entry.status === "redeemed" &&
						entry.redeemedTenantId === memberTenantId,
				)
				.reduce((sum, entry) => sum + entry.valueVnd, 0)
			return {
				tenantId: memberTenantId,
				pointsIn,
				pointsOut,
				netPoints,
				pointsSettlementVnd,
				vouchersIssuedValue,
				vouchersRedeemedValue,
				netSettlementVnd:
					pointsSettlementVnd +
					(vouchersRedeemedValue - vouchersIssuedValue),
			}
		})
		return {
			chainId: chain.chainId,
			pointsToVnd: chain.pointsToVnd,
			stores,
		}
	}

	/** Issues a chain voucher to a customer (wallet keyed by phone). */
	issueChainVoucher(
		tenantId: string,
		input: { chainId: string; customerId: string; valueVnd: number },
		options: CallOptions = {},
	): ChainVoucher {
		const chain = this.requireChainEnabled(tenantId, input.chainId)
		if (!Number.isInteger(input.valueVnd) || input.valueVnd <= 0) {
			throw new ApiError(
				"INVALID_VOUCHER_VALUE",
				"valueVnd must be a positive integer",
				400,
			)
		}
		const customer = this.resolveCustomer(tenantId, input.customerId)
		const voucher: ChainVoucher = {
			id: randomUUID(),
			chainId: chain.chainId,
			chainCustomerKey: this.chainCustomerKey(customer),
			issuedTenantId: customer.tenantId,
			issuedCustomerId: customer.id,
			valueVnd: input.valueVnd,
			status: "active",
			createdAt: Date.now(),
		}
		this.store.insertChainVoucher(voucher)
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: customer.tenantId,
				actorId: options.actorId ?? "system",
				action: "crm.chain-voucher-issued",
				module: "customer-crm",
				result: "allowed",
				objectType: "chain-voucher",
				objectId: voucher.id,
				correlationId: options.correlationId,
				after: {
					chainId: chain.chainId,
					valueVnd: voucher.valueVnd,
					status: voucher.status,
					issuedTenantId: voucher.issuedTenantId,
				},
				metadata: { chainId: chain.chainId, valueVnd: input.valueVnd },
			})
		}
		return voucher
	}

	/**
	 * The customer's chain wallet: every voucher issued to their
	 * identity key at ANY member store — the wallet belongs to the
	 * customer, not to the issuing store (GAP-17).
	 */
	getChainVoucherWallet(
		tenantId: string,
		chainId: string,
		customerId: string,
	): {
		chainCustomerKey: string
		vouchers: ChainVoucher[]
		totalActiveValue: number
	} {
		const chain = this.requireChainMember(tenantId, chainId)
		const customer = this.resolveCustomer(tenantId, customerId)
		const key = this.chainCustomerKey(customer)
		const vouchers = this.store
			.listChainVouchers(chain.chainId)
			.filter((voucher) => voucher.chainCustomerKey === key)
			.sort((a, b) => b.createdAt - a.createdAt)
		return {
			chainCustomerKey: key,
			vouchers,
			totalActiveValue: vouchers
				.filter((voucher) => voucher.status === "active")
				.reduce((sum, voucher) => sum + voucher.valueVnd, 0),
		}
	}

	/**
	 * Redeems one of the customer's chain vouchers at the calling
	 * store, whoever issued it. The redeeming store is stamped on
	 * the voucher so settlement can charge the issuer.
	 */
	redeemChainVoucher(
		tenantId: string,
		input: { chainId: string; customerId: string; voucherId: string },
		options: CallOptions = {},
	): ChainVoucher {
		const chain = this.requireChainEnabled(tenantId, input.chainId)
		const customer = this.resolveCustomer(tenantId, input.customerId)
		const key = this.chainCustomerKey(customer)
		const voucher = this.store.findChainVoucher(
			chain.chainId,
			input.voucherId,
		)
		if (!voucher || voucher.chainCustomerKey !== key) {
			throw new ApiError(
				"VOUCHER_NOT_FOUND",
				"Voucher not found in this customer's chain wallet",
				404,
			)
		}
		if (voucher.status === "redeemed") {
			throw new ApiError(
				"VOUCHER_ALREADY_REDEEMED",
				"This voucher was already redeemed",
				409,
			)
		}
		const correlationId = options.correlationId ?? createCorrelationId()
		const updated: ChainVoucher = {
			...voucher,
			status: "redeemed",
			redeemedTenantId: customer.tenantId,
			redeemedAt: Date.now(),
		}
		this.store.updateChainVoucher(updated)
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: customer.tenantId,
				actorId: options.actorId ?? "system",
				action: "crm.chain-voucher-redeemed",
				module: "customer-crm",
				result: "allowed",
				objectType: "chain-voucher",
				objectId: voucher.id,
				correlationId,
				before: {
					chainId: chain.chainId,
					issuedTenantId: voucher.issuedTenantId,
					valueVnd: voucher.valueVnd,
					status: voucher.status,
				},
				after: {
					chainId: chain.chainId,
					issuedTenantId: voucher.issuedTenantId,
					valueVnd: updated.valueVnd,
					status: updated.status,
					redeemedTenantId: updated.redeemedTenantId,
				},
				metadata: {
					chainId: chain.chainId,
					issuedTenantId: voucher.issuedTenantId,
					valueVnd: voucher.valueVnd,
				},
			})
			this.deps.outbox?.append({
				type: "crm.chain-voucher-redeemed",
				tenantId: customer.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					voucherId: voucher.id,
					chainId: chain.chainId,
					issuedTenantId: voucher.issuedTenantId,
					redeemedTenantId: customer.tenantId,
					customerId: customer.id,
					valueVnd: voucher.valueVnd,
				},
			})
		}
		return updated
	}

	/** Loads a chain and proves the caller's tenant belongs to it. */
	private requireChainMember(tenantId: string, chainId: string): ChainConfig {
		if (typeof chainId !== "string" || !chainId.trim()) {
			throw new ApiError(
				"INVALID_CHAIN_ID",
				"chainId is required",
				400,
			)
		}
		const config = this.store.findChainConfig(chainId.trim())
		if (!config) {
			throw new ApiError("CHAIN_NOT_FOUND", "Chain not found", 404)
		}
		if (!config.memberTenantIds.includes(tenantId.trim().toLowerCase())) {
			throw new ApiError(
				"CHAIN_NOT_MEMBER",
				"The calling store is not a member of this chain",
				403,
			)
		}
		return config
	}

	/** Members that consented to pool points (owner always counts). */
	private approvedChainMembers(chain: ChainConfig): string[] {
		const approved = new Set(
			chain.approvedMemberTenantIds ?? [chain.ownerTenantId],
		)
		approved.add(chain.ownerTenantId)
		return chain.memberTenantIds.filter((id) => approved.has(id))
	}

	private requireChainEnabled(
		tenantId: string,
		chainId: string,
	): ChainConfig {
		const config = this.requireChainMember(tenantId, chainId)
		if (
			!this.approvedChainMembers(config).includes(
				tenantId.trim().toLowerCase(),
			)
		) {
			throw new ApiError(
				"CHAIN_MEMBERSHIP_NOT_APPROVED",
				"This store has not approved chain membership yet",
				403,
			)
		}
		if (!config.enabled) {
			throw new ApiError(
				"CHAIN_DISABLED",
				"This chain configuration is disabled",
				409,
			)
		}
		return config
	}

	/**
	 * The chain identity key: the customer's phone digits. Customers
	 * without a phone cannot be matched across stores and are
	 * rejected from chain operations rather than silently mismatched.
	 */
	private chainCustomerKey(customer: Customer): string {
		const digits = (customer.phone ?? "").replace(/\D/g, "")
		if (!digits) {
			throw new ApiError(
				"CHAIN_PHONE_REQUIRED",
				"Chain operations need a customer with a phone number",
				400,
			)
		}
		return digits
	}

	private findCustomerByChainKey(
		tenantId: string,
		key: string,
	): Customer | undefined {
		return this.store
			.listCustomers(tenantId)
			.find(
				(customer) =>
					!customer.isWalkIn &&
					customer.status === "active" &&
					(customer.phone ?? "").replace(/\D/g, "") === key,
			)
	}

	// ── Merge ───────────────────────────────────────────────────────────

	/**
	 * Merges a duplicate customer into a primary: purchase history,
	 * points and segments move to the primary; the duplicate is kept as a
	 * 'merged' tombstone that resolveCustomer follows, so historical
	 * references never break.
	 */
	mergeCustomers(
		tenantId: string,
		input: { primaryId: string; duplicateId: string },
		options: CallOptions = {},
	): {
		primary: Customer
		duplicate: Customer
		movedPurchases: number
		movedPoints: number
	} {
		if (input.primaryId === input.duplicateId) {
			throw new ApiError(
				"INVALID_MERGE",
				"A customer cannot be merged into itself",
				400,
			)
		}
		const primary = this.getCustomer(tenantId, input.primaryId)
		const duplicate = this.getCustomer(tenantId, input.duplicateId)
		if (
			primary.status !== "active" ||
			duplicate.status !== "active"
		) {
			throw new ApiError(
				"CUSTOMER_MERGED",
				"One of the customers has already been merged",
				409,
			)
		}
		// History rows stay immutable and keep pointing at the duplicate;
		// reads through the primary collect them via the merge link.
		const movedPurchases = this.store
			.listPurchases(tenantId)
			.filter((record) => record.customerId === duplicate.id).length
		const movedPoints = duplicate.loyaltyPoints
		// GAP-06: the duplicate's point lots move to the primary, so the
		// balance stays backed by lots after the merge. GAP-05: the
		// spend window moves too — the survivor keeps the full history.
		for (const lot of this.store.listPointLots(tenantId)) {
			if (lot.customerId === duplicate.id) {
				this.store.updatePointLot({ ...lot, customerId: primary.id })
			}
		}
		const primaryWithSpend: Customer = {
			...primary,
			spendCurrentYear:
				primary.spendCurrentYear + duplicate.spendCurrentYear,
			spendPreviousYear:
				primary.spendPreviousYear + duplicate.spendPreviousYear,
			segmentIds: [
				...new Set([...primary.segmentIds, ...duplicate.segmentIds]),
			],
		}
		const updatedPrimary = this.refreshLoyalty(primaryWithSpend)
		const updatedDuplicate: Customer = {
			...duplicate,
			status: "merged",
			mergedIntoId: primary.id,
			loyaltyPoints: 0,
			tier: "standard",
			spendCurrentYear: 0,
			spendPreviousYear: 0,
			spendTier: "standard",
			updatedAt: Date.now(),
		}
		this.store.updateCustomer(updatedDuplicate)
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: primary.tenantId,
				actorId: options.actorId ?? "system",
				action: "crm.customer-merged",
				module: "customer-crm",
				result: "allowed",
				objectType: "customer",
				objectId: primary.id,
				correlationId: options.correlationId,
				before: {
					primary: this.customerSnapshot(primary),
					duplicate: this.customerSnapshot(duplicate),
				},
				after: {
					primary: this.customerSnapshot(updatedPrimary),
					duplicate: this.customerSnapshot(updatedDuplicate),
					duplicateId: duplicate.id,
					movedPurchases,
					movedPoints,
				},
				metadata: {
					duplicateId: duplicate.id,
					movedPurchases,
					movedPoints,
				},
			})
			if (this.deps.outbox && options.correlationId) {
				this.deps.outbox.append({
					type: "crm.customer-merged",
					tenantId: primary.tenantId,
					correlationId: options.correlationId,
					actorId: options.actorId,
					payload: {
						primaryCustomerId: primary.id,
						duplicateCustomerId: duplicate.id,
						movedPurchases,
						movedPoints,
					},
				})
			}
		}
		return {
			primary: updatedPrimary,
			duplicate: updatedDuplicate,
			movedPurchases,
			movedPoints,
		}
	}

	// ── CRM-CLV-01: lifetime value ──────────────────────────────────────

	/**
	 * CRM-CLV-01: lifetime value of one customer, computed from the
	 * purchase history with the deterministic formula documented on
	 * the CustomerClv type (net historical value + a recency-weighted
	 * 12-month projection). Merged duplicate records count towards the
	 * surviving customer, like the purchase history read does.
	 */
	getCustomerClv(
		tenantId: string,
		customerId: string,
		now: number = Date.now(),
	): CustomerClv {
		const customer = this.getCustomer(tenantId, customerId)
		const ids = this.collectCustomerIds(tenantId, customer.id)
		const records = this.store
			.listPurchases(tenantId)
			.filter((record) => ids.has(record.customerId))
			.sort((a, b) => a.occurredAt - b.occurredAt)
		const positives = records.filter((record) => record.total > 0)
		const grossValue = positives.reduce(
			(sum, record) => sum + record.total,
			0,
		)
		const historicalValue = records.reduce(
			(sum, record) => sum + record.total,
			0,
		)
		const orderCount = positives.length
		const firstPurchaseAt = positives[0]?.occurredAt ?? null
		const lastPurchaseAt =
			positives[orderCount - 1]?.occurredAt ?? null
		const averageOrderValue =
			orderCount > 0 ? Math.round(grossValue / orderCount) : 0
		let monthsObserved = 1
		let ordersPerMonth = 0
		let retentionFactor = 0.25
		let projectedNext12MonthsValue = 0
		if (firstPurchaseAt !== null && lastPurchaseAt !== null) {
			const spanDays = (lastPurchaseAt - firstPurchaseAt) / DAY_MS
			monthsObserved = Math.max(1, Math.ceil((spanDays + 1) / 30))
			ordersPerMonth = orderCount / monthsObserved
			const daysSinceLast = Math.max(0, (now - lastPurchaseAt) / DAY_MS)
			retentionFactor =
				daysSinceLast <= 90
					? 1
					: daysSinceLast <= 180
						? 0.75
						: daysSinceLast <= 365
							? 0.5
							: 0.25
			projectedNext12MonthsValue = Math.round(
				averageOrderValue * ordersPerMonth * 12 * retentionFactor,
			)
		}
		return {
			customerId: customer.id,
			historicalValue,
			grossValue,
			orderCount,
			returnCount: records.length - orderCount,
			averageOrderValue,
			firstPurchaseAt,
			lastPurchaseAt,
			monthsObserved,
			ordersPerMonth,
			retentionFactor,
			projectedNext12MonthsValue,
			clv: historicalValue + projectedNext12MonthsValue,
			computedAt: now,
		}
	}

	// ── CRM-WINBACK-01: winback campaigns ───────────────────────────────

	/**
	 * Reactivation hook (CRM-WINBACK-01): when an order event for a
	 * customer arrives on the backbone (POS completion, omnichannel
	 * import, B2B confirmation), every open winback outreach of that
	 * customer flips to `reactivated` — the campaigns stop contacting
	 * them. Registration is idempotent per outbox instance.
	 */
	registerOutboxHandlers(outbox: OutboxStore): void {
		if (registeredWinbackOutboxes.has(outbox)) return
		registeredWinbackOutboxes.add(outbox)
		const reactivate = (tenantId: string, customerId: string) => {
			for (const outreach of this.store.listWinbackOutreaches(tenantId)) {
				if (
					outreach.customerId === customerId &&
					outreach.status === "sent"
				) {
					this.store.updateWinbackOutreach({
						...outreach,
						status: "reactivated",
						reactivatedAt: Date.now(),
					})
				}
			}
		}
		outbox.subscribe("pos.order-completed", (envelope) => {
			const payload = (
				envelope as DomainEventEnvelope<"pos.order-completed">
			).payload as PosOrderCompletedPayload
			reactivate(envelope.tenantId, payload.customerId)
		})
		outbox.subscribe("omni.order-imported", (envelope) => {
			const payload = (
				envelope as DomainEventEnvelope<"omni.order-imported">
			).payload as OmniOrderImportedPayload
			reactivate(envelope.tenantId, payload.customerId)
		})
		outbox.subscribe("b2b.order-confirmed", (envelope) => {
			const payload = (
				envelope as DomainEventEnvelope<"b2b.order-confirmed">
			).payload as B2bOrderConfirmedPayload
			reactivate(envelope.tenantId, payload.customerId)
		})
	}

	createWinbackCampaign(
		tenantId: string,
		input: CreateWinbackCampaignInput,
		options: CallOptions = {},
	): WinbackCampaign {
		const winbackExclusionDays = getNumberSetting(
			tenantId,
			"crm.winbackExclusionDays",
			WINBACK_RECENT_PURCHASE_EXCLUSION_DAYS,
		)
		const name = assertNonEmptyString(input.name, "name")
		const messageTemplate = assertNonEmptyString(
			input.messageTemplate,
			"messageTemplate",
		)
		if (
			!Number.isInteger(input.inactiveDays) ||
			input.inactiveDays < winbackExclusionDays
		) {
			throw new ApiError(
				"INVALID_INACTIVE_DAYS",
				`inactiveDays must be an integer of at least ${winbackExclusionDays} (the recent-purchase exclusion floor)`,
				400,
			)
		}
		if (
			input.channel !== undefined &&
			!CONSENT_CHANNELS.includes(input.channel)
		) {
			throw new ApiError(
				"INVALID_WINBACK_CHANNEL",
				"channel must be one of sms, email, zalo, in-app",
				400,
			)
		}
		const now = Date.now()
		const campaign: WinbackCampaign = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			name,
			inactiveDays: input.inactiveDays,
			channel: input.channel ?? "in-app",
			messageTemplate,
			active: true,
			createdAt: now,
			updatedAt: now,
		}
		this.store.insertWinbackCampaign(campaign)
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: campaign.tenantId,
				actorId: options.actorId ?? "system",
				action: "crm.winback-campaign-created",
				module: "customer-crm",
				result: "allowed",
				objectType: "winback-campaign",
				objectId: campaign.id,
				correlationId: options.correlationId,
				after: { name, inactiveDays: input.inactiveDays },
			})
		}
		return campaign
	}

	listWinbackCampaigns(tenantId: string): WinbackCampaign[] {
		return this.store
			.listWinbackCampaigns(tenantId)
			.map((campaign, index) => ({ campaign, index }))
			.sort(
				(a, b) =>
					b.campaign.createdAt - a.campaign.createdAt ||
					b.index - a.index,
			)
			.map(({ campaign }) => campaign)
	}

	getWinbackCampaign(tenantId: string, campaignId: string): WinbackCampaign {
		const campaign = this.store.findWinbackCampaign(tenantId, campaignId)
		if (!campaign)
			throw new ApiError(
				"WINBACK_CAMPAIGN_NOT_FOUND",
				"Winback campaign not found",
				404,
			)
		return campaign
	}

	/**
	 * CRM-WINBACK-01 run: segments the customers whose last purchase
	 * is at least the campaign's `inactiveDays` old (and never a
	 * customer who bought within the exclusion floor), renders the
	 * campaign template per customer, sends through the notifier seam
	 * and logs every send as a WinbackOutreach. A customer already
	 * contacted by this campaign is not contacted again; a customer
	 * who bought again has been flipped to `reactivated` by the
	 * order-event hook and drops out of the segment on its own,
	 * because their last purchase is recent again.
	 */
	runWinbackCampaign(
		tenantId: string,
		campaignId: string,
		options: CallOptions & { now?: number } = {},
	): RunWinbackResult {
		const campaign = this.getWinbackCampaign(tenantId, campaignId)
		if (!campaign.active) {
			throw new ApiError(
				"WINBACK_CAMPAIGN_INACTIVE",
				"An inactive winback campaign cannot run",
				409,
			)
		}
		const now = options.now ?? Date.now()
		const correlationId = options.correlationId ?? createCorrelationId()
		const purchases = this.store.listPurchases(tenantId)
		let targeted = 0
		let sent = 0
		let skippedAlreadyContacted = 0
		let skippedNoConsent = 0
		for (const customer of this.store.listCustomers(tenantId)) {
			if (
				customer.status !== "active" ||
				customer.isWalkIn ||
				customer.mergedIntoId
			) {
				continue
			}
			const ids = this.collectCustomerIds(tenantId, customer.id)
			const positives = purchases.filter(
				(record) => ids.has(record.customerId) && record.total > 0,
			)
			if (positives.length === 0) continue
			const lastPurchaseAt = Math.max(
				...positives.map((record) => record.occurredAt),
			)
			const daysSinceLast = Math.floor((now - lastPurchaseAt) / DAY_MS)
			if (daysSinceLast < campaign.inactiveDays) continue
			if (
				daysSinceLast <
				getNumberSetting(
					tenantId,
					"crm.winbackExclusionDays",
					WINBACK_RECENT_PURCHASE_EXCLUSION_DAYS,
				)
			)
				continue
			targeted += 1
			// CRM-UP26: outreach only on a consented channel.
			if (!customer.consent?.channels.includes(campaign.channel)) {
				skippedNoConsent += 1
				continue
			}
			const already = this.store
				.listWinbackOutreaches(tenantId)
				.some(
					(outreach) =>
						outreach.campaignId === campaign.id &&
						outreach.customerId === customer.id,
				)
			if (already) {
				skippedAlreadyContacted += 1
				continue
			}
			const message = campaign.messageTemplate
				.replaceAll("{name}", customer.name)
				.replaceAll("{days}", String(daysSinceLast))
			const result = this.deps.winbackNotifier?.send({
				channel: campaign.channel,
				customerId: customer.id,
				message,
			})
			if (result && !result.delivered) continue
			const outreach: WinbackOutreach = {
				id: randomUUID(),
				tenantId: campaign.tenantId,
				campaignId: campaign.id,
				customerId: customer.id,
				channel: campaign.channel,
				message,
				daysSinceLastPurchase: daysSinceLast,
				status: "sent",
				sentAt: now,
				correlationId,
			}
			this.store.insertWinbackOutreach(outreach)
			sent += 1
			if (options.emitSideEffects !== false) {
				this.deps.outbox?.append({
					eventId: `crm.winback-sent:${outreach.id}`,
					type: "crm.winback-sent",
					tenantId: campaign.tenantId,
					correlationId,
					actorId: options.actorId ?? "system",
					payload: {
						campaignId: campaign.id,
						outreachId: outreach.id,
						customerId: customer.id,
						channel: campaign.channel,
						daysSinceLastPurchase: daysSinceLast,
					},
				})
			}
		}
		if (options.emitSideEffects !== false) {
			this.deps.audit?.append({
				tenantId: campaign.tenantId,
				actorId: options.actorId ?? "system",
				action: "crm.winback-campaign-run",
				module: "customer-crm",
				result: "allowed",
				objectType: "winback-campaign",
				objectId: campaign.id,
				correlationId,
				after: { targeted, sent, skippedAlreadyContacted, skippedNoConsent },
			})
		}
		return {
			campaignId: campaign.id,
			targeted,
			sent,
			skippedAlreadyContacted,
			skippedNoConsent,
		}
	}

	listWinbackOutreaches(
		tenantId: string,
		campaignId: string,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<WinbackOutreach> {
		this.getWinbackCampaign(tenantId, campaignId)
		const query = parsePageQuery(pageInput ?? {})
		const matched = this.store
			.listWinbackOutreaches(tenantId)
			.filter((outreach) => outreach.campaignId === campaignId)
			.sort((a, b) => b.sentAt - a.sentAt)
		const start = (query.page - 1) * query.pageSize
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		)
	}

	// ── Internals ───────────────────────────────────────────────────────

	/** The customer plus every record merged into it, transitively. */
	private collectCustomerIds(tenantId: string, rootId: string): Set<string> {
		const ids = new Set<string>([rootId])
		let grew = true
		while (grew) {
			grew = false
			for (const customer of this.store.listCustomers(tenantId)) {
				if (
					customer.mergedIntoId &&
					ids.has(customer.mergedIntoId) &&
					!ids.has(customer.id)
				) {
					ids.add(customer.id)
					grew = true
				}
			}
		}
		return ids
	}

	// ── GAP-05/GAP-06 internals ─────────────────────────────────────────

	private pointsToVnd(tenantId: string): number {
		return getNumberSetting(
			tenantId,
			"loyalty.pointsToVnd",
			this.deps.loyalty?.pointsToVnd ?? 1,
		)
	}

	private pointExpiryMonths(tenantId: string): number {
		return getNumberSetting(
			tenantId,
			"loyalty.pointExpiryMonths",
			this.deps.loyalty?.pointExpiryMonths ?? 12,
		)
	}

	/**
	 * Adds a purchase total to the rolling spend window: the bucket is
	 * chosen by the calendar year of the purchase relative to today
	 * (older purchases fall outside the GAP-05 window and do not count).
	 * Negative totals (returns) shrink the matching bucket, floored at 0.
	 */
	private addSpend(
		customer: Customer,
		total: number,
		occurredAt: number,
	): Customer {
		const year = new Date(occurredAt).getFullYear()
		const currentYear = new Date().getFullYear()
		if (year === currentYear) {
			return {
				...customer,
				spendCurrentYear: Math.max(
					0,
					customer.spendCurrentYear + total,
				),
			}
		}
		if (year === currentYear - 1) {
			return {
				...customer,
				spendPreviousYear: Math.max(
					0,
					customer.spendPreviousYear + total,
				),
			}
		}
		return customer
	}

	/** Creates an earn lot expiring after the configured lifetime. */
	private createLot(
		customer: Customer,
		points: number,
		reference: string,
		earnedAt: number,
	): PointLot {
		const expires = new Date(earnedAt)
		expires.setMonth(expires.getMonth() + this.pointExpiryMonths(customer.tenantId))
		const lot: PointLot = {
			id: randomUUID(),
			tenantId: customer.tenantId,
			customerId: customer.id,
			reference,
			pointsGranted: points,
			pointsRemaining: points,
			earnedAt,
			expiresAt: expires.getTime(),
		}
		this.store.insertPointLot(lot)
		return lot
	}

	/** Points that can actually be spent right now (unexpired lots). */
	private spendablePoints(customer: Customer, now: number): number {
		return this.store
			.listPointLots(customer.tenantId)
			.filter(
				(lot) =>
					lot.customerId === customer.id &&
					lot.pointsRemaining > 0 &&
					lot.expiresAt > now,
			)
			.reduce((sum, lot) => sum + lot.pointsRemaining, 0)
	}

	/**
	 * Consumes points FIFO by earliest expiry and records the ledger
	 * entry. Throws INSUFFICIENT_POINTS (409) when the spendable balance
	 * cannot cover the amount — balances never go negative.
	 */
	private consumeLots(
		customer: Customer,
		points: number,
		reference: string,
		type: "spend" | "adjust",
		now: number,
		correlationId?: string,
		reason?: string,
	): PointTransaction {
		const lots = this.store
			.listPointLots(customer.tenantId)
			.filter(
				(lot) =>
					lot.customerId === customer.id &&
					lot.pointsRemaining > 0 &&
					lot.expiresAt > now,
			)
			.sort(
				(a, b) => a.expiresAt - b.expiresAt || a.earnedAt - b.earnedAt,
			)
		const available = lots.reduce(
			(sum, lot) => sum + lot.pointsRemaining,
			0,
		)
		if (points > available) {
			throw new ApiError(
				"INSUFFICIENT_POINTS",
				`Cannot consume ${points} points: only ${available} spendable`,
				409,
			)
		}
		const allocations: { lotId: string; points: number }[] = []
		let remaining = points
		for (const lot of lots) {
			if (remaining <= 0) break
			const take = Math.min(lot.pointsRemaining, remaining)
			this.store.updatePointLot({
				...lot,
				pointsRemaining: lot.pointsRemaining - take,
			})
			allocations.push({ lotId: lot.id, points: take })
			remaining -= take
		}
		const transaction: PointTransaction = {
			id: randomUUID(),
			tenantId: customer.tenantId,
			customerId: customer.id,
			type,
			points: -points,
			reference,
			lotAllocations: allocations,
			vndValue:
				type === "spend" ? points * this.pointsToVnd(customer.tenantId) : undefined,
			reason,
			createdAt: now,
			correlationId,
		}
		this.store.appendPointTransaction(transaction)
		return transaction
	}

	private findPointTransaction(
		tenantId: string,
		customerId: string,
		type: PointTransaction["type"],
		reference: string,
	): PointTransaction | undefined {
		return this.store
			.listPointTransactions(tenantId)
			.find(
				(entry) =>
					entry.customerId === customerId &&
					entry.type === type &&
					entry.reference === reference,
			)
	}

	/**
	 * Recomputes the derived loyalty fields from their sources of truth:
	 * the balance is the sum of lot remainings, the points tier follows
	 * the balance, and the spend tier follows the GAP-05 window. The
	 * stored `tier` stays the points tier (backward compatibility).
	 */
	private refreshLoyalty(customer: Customer): Customer {
		const loyaltyPoints = this.store
			.listPointLots(customer.tenantId)
			.filter((lot) => lot.customerId === customer.id)
			.reduce((sum, lot) => sum + lot.pointsRemaining, 0)
		const updated: Customer = {
			...customer,
			loyaltyPoints,
			tier: tierForPoints(
				loyaltyPoints,
				getSetting(customer.tenantId, "loyalty.tierThresholds", {
					standard: 0,
					silver: 1_000,
					gold: 5_000,
					platinum: 20_000,
				}),
			),
			spendTier: tierForSpend(
				customer.spendCurrentYear + customer.spendPreviousYear,
				getSetting(
					customer.tenantId,
					"loyalty.spendTierThresholds",
					this.deps.loyalty?.spendThresholds ?? {
						standard: 0,
						silver: 3_000_000,
						gold: 15_000_000,
						platinum: 50_000_000,
					},
				),
			),
			updatedAt: Date.now(),
		}
		this.store.updateCustomer(updated)
		return updated
	}
}

function assertPositivePoints(value: unknown): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
		throw new ApiError(
			"INVALID_POINTS",
			"points must be a positive integer",
			400,
		)
	}
	return value
}

// ── Lead chart bucketing (UTC calendar buckets) ─────────────────────

const LEAD_GRANULARITIES: readonly LeadGranularity[] = [
	"day",
	"week",
	"month",
	"quarter",
	"year",
]
const LEAD_MAX_BUCKETS: Record<LeadGranularity, number> = {
	day: 366,
	week: 260,
	month: 120,
	quarter: 80,
	year: 50,
}
const LEAD_DEFAULT_BUCKETS: Record<LeadGranularity, number> = {
	day: 30,
	week: 12,
	month: 12,
	quarter: 8,
	year: 5,
}
const LEAD_DAY_MS = 86_400_000

function assertLeadGranularity(value: string | undefined): LeadGranularity {
	if (value === undefined || value === "") return "day"
	if ((LEAD_GRANULARITIES as readonly string[]).includes(value)) {
		return value as LeadGranularity
	}
	throw new ApiError(
		"INVALID_GRANULARITY",
		`granularity must be one of ${LEAD_GRANULARITIES.join("|")}`,
		400,
	)
}

function assertLeadPillar(
	value: string | undefined,
): CrmLeadPillar | undefined {
	if (value === undefined || value === "") return undefined
	if (!CRM_LEAD_PILLARS.includes(value as CrmLeadPillar)) {
		throw new ApiError(
			"INVALID_LEAD_PILLAR",
			`pillar must be one of: ${CRM_LEAD_PILLARS.join(", ")}`,
			400,
		)
	}
	return value as CrmLeadPillar
}

function assertLeadStatus(
	value: string | undefined,
): CrmLeadStatus | undefined {
	if (value === undefined || value === "") return undefined
	if (!CRM_LEAD_STATUSES.includes(value as CrmLeadStatus)) {
		throw new ApiError(
			"INVALID_LEAD_STATUS",
			`status must be one of: ${CRM_LEAD_STATUSES.join(", ")}`,
			400,
		)
	}
	return value as CrmLeadStatus
}

function assertLeadBreakdownGroup(
	value: string | undefined,
): LeadBreakdownGroup {
	if (value === undefined || value === "") return "status"
	const groups: readonly LeadBreakdownGroup[] = [
		"status",
		"pillar",
		"kind",
		"channel",
	]
	if (!groups.includes(value as LeadBreakdownGroup)) {
		throw new ApiError(
			"INVALID_GROUP_BY",
			`groupBy must be one of ${groups.join("|")}`,
			400,
		)
	}
	return value as LeadBreakdownGroup
}

function parseLeadBound(
	value: string | undefined,
	field: "from" | "to",
): number | undefined {
	if (value === undefined || value.trim() === "") return undefined
	const text = value.trim()
	if (/^\d+$/.test(text)) return Number(text)
	if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
		const ms = Date.parse(`${text}T00:00:00.000Z`)
		if (
			!Number.isFinite(ms) ||
			new Date(ms).toISOString().slice(0, 10) !== text
		) {
			throw new ApiError("INVALID_DATE", `${field} is not a real date`, 400)
		}
		return field === "to" ? ms + LEAD_DAY_MS : ms
	}
	const ms = Date.parse(text)
	if (!Number.isFinite(ms)) {
		throw new ApiError(
			"INVALID_DATE",
			`${field} must be YYYY-MM-DD, ISO datetime, or epoch ms`,
			400,
		)
	}
	return ms
}

function leadBucketStart(ms: number, g: LeadGranularity): number {
	const d = new Date(ms)
	const y = d.getUTCFullYear()
	const m = d.getUTCMonth()
	switch (g) {
		case "day":
			return Date.UTC(y, m, d.getUTCDate())
		case "week": {
			const day = Date.UTC(y, m, d.getUTCDate())
			return day - ((new Date(day).getUTCDay() + 6) % 7) * LEAD_DAY_MS
		}
		case "month":
			return Date.UTC(y, m, 1)
		case "quarter":
			return Date.UTC(y, Math.floor(m / 3) * 3, 1)
		case "year":
			return Date.UTC(y, 0, 1)
	}
}

function nextLeadBucket(start: number, g: LeadGranularity): number {
	const d = new Date(start)
	const y = d.getUTCFullYear()
	const m = d.getUTCMonth()
	switch (g) {
		case "day":
			return start + LEAD_DAY_MS
		case "week":
			return start + 7 * LEAD_DAY_MS
		case "month":
			return Date.UTC(y, m + 1, 1)
		case "quarter":
			return Date.UTC(y, m + 3, 1)
		case "year":
			return Date.UTC(y + 1, 0, 1)
	}
}

function previousLeadBucket(start: number, g: LeadGranularity): number {
	const d = new Date(start)
	const y = d.getUTCFullYear()
	const m = d.getUTCMonth()
	switch (g) {
		case "day":
			return start - LEAD_DAY_MS
		case "week":
			return start - 7 * LEAD_DAY_MS
		case "month":
			return Date.UTC(y, m - 1, 1)
		case "quarter":
			return Date.UTC(y, m - 3, 1)
		case "year":
			return Date.UTC(y - 1, 0, 1)
	}
}

function leadBucketKey(ms: number, g: LeadGranularity): string {
	const start = leadBucketStart(ms, g)
	const iso = new Date(start).toISOString()
	if (g === "day" || g === "week") return iso.slice(0, 10)
	if (g === "month") return iso.slice(0, 7)
	if (g === "year") return iso.slice(0, 4)
	return `${iso.slice(0, 4)}-Q${Math.floor(new Date(start).getUTCMonth() / 3) + 1}`
}

function resolveLeadRange(
	input: { from?: string; to?: string },
	g: LeadGranularity,
): { from: number; to: number } {
	let to = parseLeadBound(input.to, "to")
	let from = parseLeadBound(input.from, "from")
	if (to === undefined) {
		to = nextLeadBucket(leadBucketStart(Date.now(), g), g)
	}
	if (from === undefined) {
		from = to
		for (let i = 0; i < LEAD_DEFAULT_BUCKETS[g]; i++) {
			from = previousLeadBucket(from, g)
		}
	}
	if (from >= to) {
		throw new ApiError("INVALID_RANGE", "from must be before to", 400)
	}
	return {
		from: leadBucketStart(from, g),
		to: nextLeadBucket(leadBucketStart(to - 1, g), g),
	}
}

function buildLeadBuckets(
	range: { from: number; to: number },
	g: LeadGranularity,
): { key: string; label: string; bucketStart: number }[] {
	const buckets: { key: string; label: string; bucketStart: number }[] = []
	let start = leadBucketStart(range.from, g)
	while (start < range.to) {
		if (buckets.length >= LEAD_MAX_BUCKETS[g]) {
			throw new ApiError(
				"INVALID_RANGE",
				`range exceeds ${LEAD_MAX_BUCKETS[g]} ${g} buckets`,
				400,
			)
		}
		const d = new Date(start)
		const dd = String(d.getUTCDate()).padStart(2, "0")
		const mm = String(d.getUTCMonth() + 1).padStart(2, "0")
		const label =
			g === "day" || g === "week"
				? `${dd}/${mm}`
				: g === "month"
					? `${mm}/${d.getUTCFullYear()}`
					: g === "quarter"
						? `Q${Math.floor(d.getUTCMonth() / 3) + 1}/${d.getUTCFullYear()}`
						: `${d.getUTCFullYear()}`
		buckets.push({ key: leadBucketKey(start, g), label, bucketStart: start })
		start = nextLeadBucket(start, g)
	}
	return buckets
}
