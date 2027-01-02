import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	assertNonEmptyString,
	assertNumber as assertValidNumber,
	assertPhoneVN,
	createCorrelationId,
	paginate,
	parsePageQuery,
	normalizeSearchText,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type { DomainEventEnvelope } from "@mer/backend-platform/src/events/event-registry";
import { CustomerCrmService } from "../../../../sales/modules/customer-crm/public";
import type {
	ClaimStatus,
	ExtendedWarrantyPack,
	IssueType,
	SerialRecord,
	SatisfactionSurvey,
	SerialSourceType,
	SupportTicket,
	TicketPriority,
	TicketStatus,
	WarrantyCenter,
	WarrantyClaim,
	WarrantyLookup,
	WarrantyPolicy,
} from "../domain/support-warranty";
import type { SupportWarrantyStore } from "./support-warranty-store";

export interface SupportWarrantyServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	crm?: CustomerCrmService;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

/** First-response SLA per ticket priority, hours (SUP-TICKET-01). */
const TICKET_SLA_HOURS: Readonly<Record<TicketPriority, number>> = {
	urgent: 4,
	high: 8,
	normal: 24,
	low: 72,
};

const TICKET_PRIORITIES: readonly TicketPriority[] = [
	"low",
	"normal",
	"high",
	"urgent",
];

const registeredOutboxes = new WeakSet<OutboxStore>();

const DAY_MS = 86_400_000;
const DEFAULT_EXCHANGE_WINDOW_DAYS = 30;
const DEFAULT_WARRANTY_MONTHS = 12;

function assertMoney(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
		throw new ApiError(
			"INVALID_AMOUNT",
			`${field} must be a non-negative integer amount (VND)`,
			400,
		);
	}
	return value;
}

function assertPositiveInt(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
		throw new ApiError(
			"INVALID_QUANTITY",
			`${field} must be a positive integer`,
			400,
		);
	}
	return value;
}

function assertTimestamp(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
		throw new ApiError(
			"INVALID_TIMESTAMP",
			`${field} must be epoch milliseconds`,
			400,
		);
	}
	return value;
}

/** Adds whole calendar months to an epoch-ms instant (UTC). */
function addMonths(at: number, months: number): number {
	const date = new Date(at);
	date.setUTCMonth(date.getUTCMonth() + months);
	return date.getTime();
}

function normalizeSerial(value: string): string {
	return assertNonEmptyString(value, "serial").trim().toUpperCase();
}

/**
 * Support & warranty application service (SUP) — GAP-09.
 *
 * The serial registry is written at the moment of sale (in bulk from a
 * sale document, or one unit at a time) and read at the moment of
 * trouble: a lookup answers coverage from the serial alone. Claims run
 * reported -> diagnosed -> in-repair -> done/rejected; the cost split
 * is decided by the coverage snapshot taken when the claim was
 * reported, so a unit that expires mid-repair does not change its
 * terms. A manufacturer defect reported inside the tenant's exchange
 * window (per category when configured) can be settled by a 1-for-1
 * exchange instead of a repair.
 */
export class SupportWarrantyService {
	constructor(
		private readonly store: SupportWarrantyStore,
		private readonly deps: SupportWarrantyServiceDeps = {},
	) {}

	// ── Service centres ─────────────────────────────────────────────────

	createCenter(
		tenantId: string,
		input: { name: string; address?: string },
		options: CallOptions = {},
	): WarrantyCenter {
		const now = Date.now();
		const center: WarrantyCenter = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			name: assertNonEmptyString(input.name, "name"),
			address: input.address,
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertCenter(center);
		this.audit(
			tenantId,
			options,
			"support-warranty.center-created",
			center.id,
			{ name: center.name, active: center.active },
		);
		return center;
	}

	listCenters(
		tenantId: string,
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<WarrantyCenter> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listCenters(tenantId)
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getCenter(tenantId: string, centerId: string): WarrantyCenter {
		const center = this.store.findCenter(tenantId, centerId);
		if (!center) {
			throw new ApiError(
				"CENTER_NOT_FOUND",
				"Warranty centre not found",
				404,
			);
		}
		return center;
	}

	// ── Policy ──────────────────────────────────────────────────────────

	getPolicy(tenantId: string): WarrantyPolicy {
		const stored = this.store.getPolicy(tenantId);
		if (stored) return stored;
		return {
			tenantId: tenantId.trim().toLowerCase(),
			exchangeWindowDays: getNumberSetting(tenantId, "pos.exchangeWindowDays", DEFAULT_EXCHANGE_WINDOW_DAYS),
			categoryExchangeWindows: {},
			updatedAt: 0,
		};
	}

	updatePolicy(
		tenantId: string,
		input: {
			exchangeWindowDays?: number;
			categoryExchangeWindows?: Record<string, number>;
		},
		options: CallOptions = {},
	): WarrantyPolicy {
		const current = this.getPolicy(tenantId);
		const exchangeWindowDays =
			input.exchangeWindowDays !== undefined
				? assertPositiveInt(
						input.exchangeWindowDays,
						"exchangeWindowDays",
					)
				: current.exchangeWindowDays;
		const categoryExchangeWindows =
			input.categoryExchangeWindows ?? current.categoryExchangeWindows;
		for (const days of Object.values(categoryExchangeWindows)) {
			assertPositiveInt(days, "categoryExchangeWindows value");
		}
		const policy: WarrantyPolicy = {
			tenantId: current.tenantId,
			exchangeWindowDays,
			categoryExchangeWindows,
			updatedAt: Date.now(),
		};
		this.store.savePolicy(policy);
		this.audit(
			tenantId,
			options,
			"support-warranty.policy-updated",
			policy.tenantId,
			{ exchangeWindowDays, categoryExchangeWindows },
			{
				exchangeWindowDays: current.exchangeWindowDays,
				categoryExchangeWindows: current.categoryExchangeWindows,
			},
		);
		return policy;
	}

	// ── Serial registry ─────────────────────────────────────────────────

	/**
	 * Registers one sold unit. Idempotent by serial value: registering
	 * the same serial with the same SKU and sale returns the existing
	 * record; the same serial with different data is a conflict,
	 * because one physical unit cannot be two products.
	 */
	registerSerial(
		tenantId: string,
		input: {
			serial: string;
			sku: string;
			category?: string;
			customerId?: string;
			sourceType?: SerialSourceType;
			sourceId?: string;
			parentSerial?: string;
			soldAt?: number;
			warrantyMonths?: number;
		},
		options: CallOptions = {},
	): SerialRecord {
		const serial = normalizeSerial(input.serial);
		const sku = assertNonEmptyString(input.sku, "sku");
		const existing = this.store.findSerialByValue(tenantId, serial);
		if (existing) {
			if (
				existing.sku === sku &&
				existing.sourceId === input.sourceId &&
				existing.sourceType === (input.sourceType ?? "manual")
			) {
				return existing;
			}
			this.audit(
				tenantId,
				options,
				"support-warranty.serial-registered",
				existing.id,
				{
					serialLast4: serial.slice(-4),
					sku,
					sourceId: input.sourceId,
					reasonCode: "SERIAL_ALREADY_REGISTERED",
				},
				this.serialSnapshot(existing),
				"denied",
			);
			throw new ApiError(
				"SERIAL_ALREADY_REGISTERED",
				`Serial ${serial} is already registered to another product or sale`,
				409,
				{ serial },
			);
		}
		if (input.customerId && this.deps.crm) {
			this.deps.crm.resolveCustomer(tenantId, input.customerId);
		}
		let parentSerialId: string | undefined;
		if (input.parentSerial) {
			const parent = this.store.findSerialByValue(
				tenantId,
				input.parentSerial,
			);
			if (!parent) {
				throw new ApiError(
					"PARENT_SERIAL_NOT_FOUND",
					"Parent serial (the build this component belongs to) is not registered",
					404,
					{ parentSerial: input.parentSerial },
				);
			}
			parentSerialId = parent.id;
		}
		const soldAt =
			input.soldAt !== undefined
				? assertTimestamp(input.soldAt, "soldAt")
				: Date.now();
		const warrantyMonths =
			input.warrantyMonths !== undefined
				? assertPositiveInt(input.warrantyMonths, "warrantyMonths")
				: getNumberSetting(tenantId, "warranty.defaultMonths", DEFAULT_WARRANTY_MONTHS);
		const now = Date.now();
		const record: SerialRecord = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			serial,
			sku,
			category: input.category,
			customerId: input.customerId,
			sourceType: input.sourceType ?? "manual",
			sourceId: input.sourceId,
			parentSerialId,
			soldAt,
			warrantyMonths,
			warrantyExpiresAt: addMonths(soldAt, warrantyMonths),
			status: "active",
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertSerial(record);
		this.audit(
			tenantId,
			options,
			"support-warranty.serial-registered",
			record.id,
			this.serialSnapshot(record),
		);
		return record;
	}

	/** Bulk registration from one sale document; safe to replay. */
	registerSerialsFromSale(
		tenantId: string,
		input: {
			sourceType: SerialSourceType;
			sourceId: string;
			customerId?: string;
			soldAt?: number;
			lines: {
				serial: string;
				sku: string;
				category?: string;
				warrantyMonths?: number;
				parentSerial?: string;
			}[];
		},
		options: CallOptions = {},
	): SerialRecord[] {
		if (!Array.isArray(input.lines) || input.lines.length === 0) {
			throw new ApiError(
				"SALE_LINES_REQUIRED",
				"A sale registration needs at least one serial line",
				400,
			);
		}
		return input.lines.map((line) =>
			this.registerSerial(
				tenantId,
				{
					...line,
					customerId: input.customerId,
					sourceType: input.sourceType,
					sourceId: input.sourceId,
					soldAt: input.soldAt,
				},
				options,
			),
		);
	}

	listSerials(
		tenantId: string,
		filter: {
			customerId?: string;
			sku?: string;
			status?: SerialRecord["status"];
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<SerialRecord> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listSerials(tenantId)
			.filter((record) => {
				if (
					filter.customerId !== undefined &&
					record.customerId !== filter.customerId
				)
					return false;
				if (filter.sku !== undefined && record.sku !== filter.sku)
					return false;
				if (
					filter.status !== undefined &&
					record.status !== filter.status
				)
					return false;
				return true;
			})
			.sort((a, b) => b.soldAt - a.soldAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getSerial(tenantId: string, serialId: string): SerialRecord {
		const record = this.store.findSerial(tenantId, serialId);
		if (!record) {
			throw new ApiError("SERIAL_NOT_FOUND", "Serial not found", 404);
		}
		return record;
	}

	/** The counter question: type a serial, learn its coverage. */
	lookupSerial(
		tenantId: string,
		serialValue: string,
		input: { at?: number } = {},
	): WarrantyLookup {
		const record = this.store.findSerialByValue(tenantId, serialValue);
		if (!record) {
			throw new ApiError(
				"SERIAL_NOT_FOUND",
				"Serial is not registered for this tenant",
				404,
				{ serial: serialValue },
			);
		}
		const at = input.at ?? Date.now();
		const coverage: WarrantyLookup["coverage"] =
			record.status === "exchanged"
				? "exchanged"
				: record.status === "retired"
					? "retired"
					: at <= record.warrantyExpiresAt
						? "in-warranty"
						: "expired";
		const components = this.store
			.listSerials(tenantId)
			.filter((entry) => entry.parentSerialId === record.id);
		const claims = this.store
			.listClaims(tenantId)
			.filter((claim) => claim.serialId === record.id)
			.sort((a, b) => a.reportedAt - b.reportedAt);
		return { serial: record, coverage, components, claims };
	}

	/**
	 * Sells an extended-warranty pack against a registered serial: the
	 * coverage end moves out by the pack's months and the sale is kept
	 * as its own record (fee, date) for reporting.
	 */
	sellExtendedWarranty(
		tenantId: string,
		serialId: string,
		input: { extraMonths: number; fee: number },
		options: CallOptions = {},
	): ExtendedWarrantyPack {
		const record = this.getSerial(tenantId, serialId);
		if (record.status !== "active") {
			this.audit(
				tenantId,
				options,
				"support-warranty.extended-pack-sold",
				record.id,
				{
					...this.serialSnapshot(record),
					extraMonths: input.extraMonths,
					fee: input.fee,
					reasonCode: "SERIAL_NOT_ACTIVE",
				},
				this.serialSnapshot(record),
				"denied",
			);
			throw new ApiError(
				"SERIAL_NOT_ACTIVE",
				`Serial in status ${record.status} cannot take an extended pack`,
				409,
				{ serialId, status: record.status },
			);
		}
		const extraMonths = assertPositiveInt(input.extraMonths, "extraMonths");
		const fee = assertMoney(input.fee, "fee");
		const pack: ExtendedWarrantyPack = {
			id: randomUUID(),
			tenantId: record.tenantId,
			serialId: record.id,
			extraMonths,
			fee,
			soldAt: Date.now(),
			createdAt: Date.now(),
		};
		this.store.insertPack(pack);
		const updatedRecord: SerialRecord = {
			...record,
			warrantyExpiresAt: addMonths(record.warrantyExpiresAt, extraMonths),
			updatedAt: Date.now(),
		};
		this.store.updateSerial(updatedRecord);
		this.audit(
			tenantId,
			options,
			"support-warranty.extended-pack-sold",
			record.id,
			{
				...this.serialSnapshot(updatedRecord),
				packId: pack.id,
				extraMonths,
				fee,
			},
			this.serialSnapshot(record),
		);
		return pack;
	}

	listPacks(
		tenantId: string,
		filter: { serialId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<ExtendedWarrantyPack> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listPacks(tenantId)
			.filter(
				(pack) =>
					filter.serialId === undefined ||
					pack.serialId === filter.serialId,
			)
			.sort((a, b) => b.soldAt - a.soldAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	// ── Claims ──────────────────────────────────────────────────────────

	createClaim(
		tenantId: string,
		input: {
			serial: string;
			issue: string;
			issueType?: IssueType;
			centerId?: string;
			reportedAt?: number;
		},
		options: CallOptions = {},
	): WarrantyClaim {
		const serial = normalizeSerial(input?.serial);
		const issue = assertNonEmptyString(input?.issue, "issue");
		const issueTypes: IssueType[] = [
			"manufacturer-defect",
			"accidental",
			"wear",
			"other",
		];
		if (
			input.issueType !== undefined &&
			!issueTypes.includes(input.issueType)
		) {
			throw new ApiError(
				"VALIDATION_FAILED",
				`issueType must be one of: ${issueTypes.join(", ")}`,
				400,
			);
		}
		const record = this.store.findSerialByValue(tenantId, serial);
		if (!record) {
			throw new ApiError(
				"SERIAL_NOT_FOUND",
				"Serial is not registered for this tenant",
				404,
				{ serial },
			);
		}
		if (record.status !== "active") {
			this.audit(
				tenantId,
				options,
				"support-warranty.claim-created",
				record.id,
				{
					...this.serialSnapshot(record),
					issueType: input.issueType ?? "other",
					reasonCode: "SERIAL_NOT_ACTIVE",
				},
				this.serialSnapshot(record),
				"denied",
			);
			throw new ApiError(
				"SERIAL_NOT_ACTIVE",
				`Serial in status ${record.status} cannot open a claim`,
				409,
				{ serialId: record.id, status: record.status },
			);
		}
		if (input.centerId) this.getCenter(tenantId, input.centerId);
		const reportedAt =
			input.reportedAt !== undefined
				? assertTimestamp(input.reportedAt, "reportedAt")
				: Date.now();
		const now = Date.now();
		const sequence = this.store.nextClaimSequence(tenantId);
		const claim: WarrantyClaim = {
			id: randomUUID(),
			tenantId: record.tenantId,
			number: `WC-${String(sequence).padStart(4, "0")}`,
			serialId: record.id,
			customerId: record.customerId,
			centerId: input.centerId,
			issue,
			issueType: input.issueType ?? "other",
			status: "reported",
			inWarranty: reportedAt <= record.warrantyExpiresAt,
			estimatedCost: 0,
			coveredAmount: 0,
			customerCharge: 0,
			reportedAt,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertClaim(claim);
		const correlationId = options.correlationId ?? createCorrelationId();
		this.audit(
			tenantId,
			options,
			"support-warranty.claim-created",
			claim.id,
			this.claimSnapshot(claim),
			this.serialSnapshot(record),
		);
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `sup.claim-created:${claim.id}`,
				type: "sup.claim-created",
				tenantId: claim.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					claimId: claim.id,
					serialId: record.id,
					sku: record.sku,
					customerId: record.customerId,
					inWarranty: claim.inWarranty,
				},
			});
		}
		return claim;
	}

	listClaims(
		tenantId: string,
		filter: {
			status?: ClaimStatus;
			serialId?: string;
			centerId?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<WarrantyClaim> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listClaims(tenantId)
			.filter((claim) => {
				if (
					filter.status !== undefined &&
					claim.status !== filter.status
				)
					return false;
				if (
					filter.serialId !== undefined &&
					claim.serialId !== filter.serialId
				)
					return false;
				if (
					filter.centerId !== undefined &&
					claim.centerId !== filter.centerId
				)
					return false;
				return true;
			})
			.sort((a, b) => b.reportedAt - a.reportedAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getClaim(tenantId: string, claimId: string): WarrantyClaim {
		const claim = this.store.findClaim(tenantId, claimId);
		if (!claim) {
			throw new ApiError(
				"CLAIM_NOT_FOUND",
				"Warranty claim not found",
				404,
			);
		}
		return claim;
	}

	diagnoseClaim(
		tenantId: string,
		claimId: string,
		input: { diagnosis: string; estimatedCost?: number },
		options: CallOptions = {},
	): WarrantyClaim {
		const claim = this.getClaim(tenantId, claimId);
		if (claim.status !== "reported") {
			this.auditDeniedClaim(
				tenantId,
				options,
				"support-warranty.claim-diagnosed",
				claim,
				"CLAIM_NOT_DIAGNOSABLE",
			);
			throw new ApiError(
				"CLAIM_NOT_DIAGNOSABLE",
				`Claim in status ${claim.status} cannot be diagnosed`,
				409,
				{ claimId, status: claim.status },
			);
		}
		const updated: WarrantyClaim = {
			...claim,
			status: "diagnosed",
			diagnosis: assertNonEmptyString(input.diagnosis, "diagnosis"),
			estimatedCost:
				input.estimatedCost !== undefined
					? assertMoney(input.estimatedCost, "estimatedCost")
					: claim.estimatedCost,
			updatedAt: Date.now(),
		};
		this.store.updateClaim(updated);
		this.audit(
			tenantId,
			options,
			"support-warranty.claim-diagnosed",
			updated.id,
			this.claimSnapshot(updated),
			this.claimSnapshot(claim),
		);
		return updated;
	}

	startRepair(
		tenantId: string,
		claimId: string,
		options: CallOptions = {},
	): WarrantyClaim {
		const claim = this.getClaim(tenantId, claimId);
		if (claim.status !== "diagnosed") {
			this.auditDeniedClaim(
				tenantId,
				options,
				"support-warranty.claim-repair-started",
				claim,
				"CLAIM_NOT_REPAIRABLE",
			);
			throw new ApiError(
				"CLAIM_NOT_REPAIRABLE",
				`Claim in status ${claim.status} cannot start repair`,
				409,
				{ claimId, status: claim.status },
			);
		}
		const updated: WarrantyClaim = {
			...claim,
			status: "in-repair",
			updatedAt: Date.now(),
		};
		this.store.updateClaim(updated);
		this.audit(
			tenantId,
			options,
			"support-warranty.claim-repair-started",
			updated.id,
			this.claimSnapshot(updated),
			this.claimSnapshot(claim),
		);
		return updated;
	}

	/**
	 * Completes a claim with its actual cost. The split follows the
	 * coverage snapshot from report time: in-warranty claims are fully
	 * covered, out-of-warranty claims are billed to the customer.
	 * Completing twice is a no-op that returns the finished claim.
	 */
	completeClaim(
		tenantId: string,
		claimId: string,
		input: { actualCost: number },
		options: CallOptions = {},
	): WarrantyClaim {
		const claim = this.getClaim(tenantId, claimId);
		if (claim.status === "done") return claim;
		if (claim.status !== "diagnosed" && claim.status !== "in-repair") {
			this.auditDeniedClaim(
				tenantId,
				options,
				"support-warranty.claim-completed",
				claim,
				"CLAIM_NOT_COMPLETABLE",
			);
			throw new ApiError(
				"CLAIM_NOT_COMPLETABLE",
				`Claim in status ${claim.status} cannot be completed`,
				409,
				{ claimId, status: claim.status },
			);
		}
		const actualCost = assertMoney(input.actualCost, "actualCost");
		const coveredAmount = claim.inWarranty ? actualCost : 0;
		const updated: WarrantyClaim = {
			...claim,
			status: "done",
			outcome: "repaired",
			actualCost,
			coveredAmount,
			customerCharge: actualCost - coveredAmount,
			completedAt: Date.now(),
			updatedAt: Date.now(),
		};
		this.store.updateClaim(updated);
		this.emitClaimCompleted(tenantId, options, updated, undefined, claim);
		return updated;
	}

	rejectClaim(
		tenantId: string,
		claimId: string,
		input: { reason: string },
		options: CallOptions = {},
	): WarrantyClaim {
		const claim = this.getClaim(tenantId, claimId);
		if (claim.status === "rejected") return claim;
		if (claim.status === "done") {
			this.auditDeniedClaim(
				tenantId,
				options,
				"support-warranty.claim-completed",
				claim,
				"CLAIM_ALREADY_DONE",
			);
			throw new ApiError(
				"CLAIM_ALREADY_DONE",
				"A completed claim cannot be rejected",
				409,
				{ claimId },
			);
		}
		const updated: WarrantyClaim = {
			...claim,
			status: "rejected",
			outcome: "rejected",
			rejectionReason: assertNonEmptyString(input.reason, "reason"),
			completedAt: Date.now(),
			updatedAt: Date.now(),
		};
		this.store.updateClaim(updated);
		this.emitClaimCompleted(tenantId, options, updated, undefined, claim);
		return updated;
	}

	/**
	 * Settles a claim by 1-for-1 exchange: only for a manufacturer
	 * defect reported inside the exchange window of the tenant policy
	 * (per-category override wins over the default). The old unit is
	 * marked exchanged; when the replacement unit's serial is given it
	 * is registered with the remaining warranty of the original.
	 */
	approveExchange(
		tenantId: string,
		claimId: string,
		input: { replacementSerial?: string } = {},
		options: CallOptions = {},
	): WarrantyClaim {
		const claim = this.getClaim(tenantId, claimId);
		if (claim.status === "done" && claim.outcome === "replaced") {
			return claim;
		}
		if (claim.status === "done" || claim.status === "rejected") {
			this.auditDeniedClaim(
				tenantId,
				options,
				"support-warranty.exchange-approved",
				claim,
				"CLAIM_ALREADY_CLOSED",
			);
			throw new ApiError(
				"CLAIM_ALREADY_CLOSED",
				`Claim in status ${claim.status} cannot be exchanged`,
				409,
				{ claimId, status: claim.status },
			);
		}
		const record = this.getSerial(tenantId, claim.serialId);
		if (claim.issueType !== "manufacturer-defect") {
			this.auditDeniedClaim(
				tenantId,
				options,
				"support-warranty.exchange-approved",
				claim,
				"EXCHANGE_NOT_ELIGIBLE",
			);
			throw new ApiError(
				"EXCHANGE_NOT_ELIGIBLE",
				"Only manufacturer defects qualify for a 1-for-1 exchange",
				409,
				{ claimId, issueType: claim.issueType },
			);
		}
		const policy = this.getPolicy(tenantId);
		const windowDays =
			record.category !== undefined &&
			policy.categoryExchangeWindows[record.category] !== undefined
				? policy.categoryExchangeWindows[record.category]!
				: policy.exchangeWindowDays;
		if (claim.reportedAt - record.soldAt > windowDays * DAY_MS) {
			this.auditDeniedClaim(
				tenantId,
				options,
				"support-warranty.exchange-approved",
				claim,
				"EXCHANGE_WINDOW_EXPIRED",
			);
			throw new ApiError(
				"EXCHANGE_WINDOW_EXPIRED",
				`The ${windowDays}-day exchange window for this unit has passed`,
				409,
				{ claimId, windowDays },
			);
		}
		let replacementSerialId: string | undefined;
		if (input.replacementSerial) {
			const remainingMonths = Math.max(
				0,
				Math.round(
					(record.warrantyExpiresAt - Date.now()) / (DAY_MS * 30),
				),
			);
			const replacement = this.registerSerial(
				tenantId,
				{
					serial: input.replacementSerial,
					sku: record.sku,
					category: record.category,
					customerId: record.customerId,
					sourceType: record.sourceType,
					sourceId: claim.id,
					soldAt: Date.now(),
					warrantyMonths: Math.max(remainingMonths, 1),
				},
				{ ...options, emitSideEffects: false },
			);
			replacementSerialId = replacement.id;
		}
		this.store.updateSerial({
			...record,
			status: "exchanged",
			updatedAt: Date.now(),
		});
		const updated: WarrantyClaim = {
			...claim,
			status: "done",
			outcome: "replaced",
			coveredAmount: claim.actualCost ?? 0,
			customerCharge: 0,
			replacementSerialId,
			completedAt: Date.now(),
			updatedAt: Date.now(),
		};
		this.store.updateClaim(updated);
		const correlationId = options.correlationId ?? createCorrelationId();
		this.audit(
			tenantId,
			options,
			"support-warranty.exchange-approved",
			updated.id,
			{
				...this.claimSnapshot(updated),
				serialStatus: "exchanged",
			},
			{
				...this.claimSnapshot(claim),
				serialStatus: record.status,
			},
		);
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `sup.exchange-approved:${updated.id}`,
				type: "sup.exchange-approved",
				tenantId: updated.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					claimId: updated.id,
					serialId: record.id,
					replacementSerialId,
				},
			});
		}
		this.emitClaimCompleted(
			tenantId,
			options,
			updated,
			correlationId,
			claim,
		);
		return updated;
	}

	// ── Internals ───────────────────────────────────────────────────────

	private emitClaimCompleted(
		tenantId: string,
		options: CallOptions,
		claim: WarrantyClaim,
		correlationId?: string,
		beforeClaim?: WarrantyClaim,
	): void {
		this.audit(
			tenantId,
			options,
			"support-warranty.claim-completed",
			claim.id,
			this.claimSnapshot(claim),
			beforeClaim ? this.claimSnapshot(beforeClaim) : undefined,
		);
		if (options.emitSideEffects === false) return;
		this.deps.outbox?.append({
			eventId: `sup.claim-completed:${claim.id}`,
			type: "sup.claim-completed",
			tenantId: claim.tenantId,
			correlationId:
				correlationId ?? options.correlationId ?? createCorrelationId(),
			actorId: options.actorId,
			payload: {
				claimId: claim.id,
				serialId: claim.serialId,
				outcome: claim.outcome ?? "repaired",
				totalCost: claim.actualCost ?? 0,
				coveredAmount: claim.coveredAmount,
				customerCharge: claim.customerCharge,
			},
		});
	}

	// ── Support tickets from conversations (SUP-TICKET-01) ─────────────

	/**
	 * Subscribes the conversation-escalation handler: when
	 * social-live-commerce emits `social.ticket-requested`, the ticket
	 * is opened here — support owns tickets, social owns the
	 * conversation, and the two meet only through the event. Handler
	 * registration is idempotent per outbox instance, and ticket
	 * creation is idempotent per conversation (see below), so a
	 * redelivered event never opens a second ticket.
	 */
	registerOutboxHandlers(outbox: OutboxStore): void {
		if (registeredOutboxes.has(outbox)) return;
		registeredOutboxes.add(outbox);
		outbox.subscribe("social.ticket-requested", (envelope) => {
			const payload = (
				envelope as DomainEventEnvelope<"social.ticket-requested">
			).payload;
			this.createTicketFromConversation(
				envelope.tenantId,
				{
					conversationId: payload.conversationId,
					orderId: payload.orderId,
					customerId: payload.customerId,
					subject: payload.subject,
					priority: payload.priority as TicketPriority,
				},
				{ correlationId: envelope.correlationId },
			);
		});
	}

	/**
	 * Opens a support ticket from a conversation. The ticket keeps the
	 * conversation id and (when known) the order id the customer is
	 * asking about, and its SLA deadline is stamped from the priority.
	 * Idempotent: a conversation that already has an open ticket gets
	 * that ticket back instead of a duplicate.
	 */
	createTicketFromConversation(
		tenantId: string,
		input: {
			conversationId: string;
			orderId?: string;
			customerId?: string;
			subject: string;
			priority?: TicketPriority;
		},
		options: CallOptions = {},
	): SupportTicket {
		const conversationId = assertNonEmptyString(
			input.conversationId,
			"conversationId",
		);
		const existing = this.store.findOpenTicketByConversation(
			tenantId,
			conversationId,
		);
		if (existing) return existing;
		const priority = input.priority ?? "normal";
		if (!TICKET_PRIORITIES.includes(priority)) {
			throw new ApiError(
				"INVALID_TICKET_PRIORITY",
				`priority must be one of ${TICKET_PRIORITIES.join(", ")}`,
				400,
			);
		}
		const now = Date.now();
		const sequence = this.store.nextTicketSequence(tenantId);
		const ticket: SupportTicket = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			number: `ST-${String(sequence).padStart(4, "0")}`,
			conversationId,
			orderId: input.orderId,
			customerId: input.customerId,
			subject: assertNonEmptyString(input.subject, "subject"),
			priority,
			status: "open",
			slaDueAt: now + TICKET_SLA_HOURS[priority] * 3_600_000,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertTicket(ticket);
		this.audit(
			tenantId,
			options,
			"support-warranty.ticket-created",
			ticket.id,
			{
				number: ticket.number,
				conversationId,
				orderId: ticket.orderId,
				customerId: ticket.customerId,
				subject: ticket.subject,
				priority,
				status: ticket.status,
				slaDueAt: ticket.slaDueAt,
			},
		);
		return ticket;
	}

	listTickets(
		tenantId: string,
		filter: {
			status?: TicketStatus;
			conversationId?: string;
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<SupportTicket> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listTickets(tenantId)
			.filter((ticket) => {
				if (
					filter.status !== undefined &&
					ticket.status !== filter.status
				)
					return false;
				if (
					filter.conversationId !== undefined &&
					ticket.conversationId !== filter.conversationId
				)
					return false;
				return true;
			})
			.sort((a, b) => a.slaDueAt - b.slaDueAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	// ── SUP-UP26-P1 ────────────────────────────────────────────────────

	/** Warranty lookup by phone / serial / QR content (URL, JSON or raw code). */
	lookupWarranty(
		tenantId: string,
		input: {
			phone?: string;
			serial?: string;
			qrPayload?: string;
			at?: number;
		},
	) {
		let serial = input.serial?.trim();
		if (!serial && input.qrPayload?.trim()) {
			const raw = input.qrPayload.trim();
			try {
				serial = (JSON.parse(raw) as { serial?: string }).serial;
			} catch {
				/* not JSON */
			}
			if (!serial) {
				const match =
					raw.match(/[?&]serial=([^&#]+)/i) ??
					raw.match(/serial[:=]\s*([A-Za-z0-9-]+)/i);
				serial = match ? decodeURIComponent(match[1] ?? raw) : raw;
			}
		}
		if (serial)
			return {
				matchedBy: "serial" as const,
				results: [
					this.lookupSerial(tenantId, serial, { at: input.at }),
				],
			};
		if (input.phone) {
			const phone = assertPhoneVN(input.phone, "phone");
			if (!this.deps.crm)
				throw new ApiError(
					"CRM_NOT_WIRED",
					"CRM is not connected for phone lookup",
					500,
				);
			const customers = this.deps.crm
				.listCustomers(
					tenantId,
					{ search: phone },
					{ page: 1, pageSize: 100 },
				)
				.items.filter((c) => c.phone === phone);
			const ids = new Set(customers.map((c) => c.id));
			const serials = this.store
				.listSerials(tenantId)
				.filter((r) => r.customerId && ids.has(r.customerId));
			return {
				matchedBy: "phone" as const,
				phone,
				results: serials.map((r) =>
					this.lookupSerial(tenantId, r.serial, { at: input.at }),
				),
			};
		}
		throw new ApiError(
			"VALIDATION_FAILED",
			"Required: phone, serial or qrPayload",
			400,
		);
	}

	/** Reply suggestions from similar handling history (accent-insensitive keyword match). */
	suggestReply(tenantId: string, input: { issue: string; limit?: number }) {
		const norm = (t: string) => normalizeSearchText(t);
		const tokens = new Set(
			norm(assertNonEmptyString(input.issue, "issue"))
				.split(/[^a-z0-9]+/)
				.filter((w) => w.length > 2),
		);
		const scored = this.store
			.listClaims(tenantId)
			.filter((c) => c.status === "done" && c.diagnosis)
			.map((c) => {
				const words = new Set(
					norm(`${c.issue} ${c.diagnosis}`).split(/[^a-z0-9]+/),
				);
				const hits = [...tokens].filter((w) => words.has(w)).length;
				return {
					claim: c,
					score: tokens.size ? hits / tokens.size : 0,
				};
			})
			.filter((x) => x.score > 0)
			.sort((a, b) => b.score - a.score)
			.slice(0, Math.min(input.limit ?? 3, 10));
		return {
			suggestions: scored.map(({ claim, score }) => ({
				claimId: claim.id,
				number: claim.number,
				score: Math.round(score * 10000) / 10000,
				issue: claim.issue,
				diagnosis: claim.diagnosis,
				outcome: claim.outcome,
				suggestedReply: `Trường hợp tương tự (${claim.number}) đã xử lý: ${claim.diagnosis}. Chúng tôi sẽ kiểm tra và phản hồi kết quả cho anh/chị sớm nhất.`,
			})),
		};
	}

	/** Alerts for tickets near/past their SLA commitment. */
	slaAlerts(
		tenantId: string,
		input: { withinHours?: number; at?: number } = {},
	) {
		const at = input.at ?? Date.now();
		const withinMs =
			(input.withinHours === undefined
				? 4
				: assertValidNumber(input.withinHours, "withinHours", {
						min: 0,
					})) * 3_600_000;
		const alerts = this.store
			.listTickets(tenantId)
			.filter(
				(t) =>
					(t.status === "open" || t.status === "in-progress") &&
					t.slaDueAt <= at + withinMs,
			)
			.sort((a, b) => a.slaDueAt - b.slaDueAt)
			.map((t) => ({
				ticketId: t.id,
				number: t.number,
				subject: t.subject,
				priority: t.priority,
				status: t.status,
				slaDueAt: t.slaDueAt,
				overdue: t.slaDueAt < at,
				minutesRemaining: Math.round((t.slaDueAt - at) / 60000),
			}));
		return {
			generatedAt: at,
			overdue: alerts.filter((a) => a.overdue).length,
			alerts,
		};
	}

	createSatisfactionSurvey(
		tenantId: string,
		claimId: string,
		options: CallOptions = {},
	): SatisfactionSurvey {
		const claim = this.getClaim(tenantId, claimId);
		if (claim.status !== "done") {
			this.auditDeniedClaim(
				tenantId,
				options,
				"support-warranty.satisfaction-survey-created",
				claim,
				"CLAIM_NOT_DONE",
			);
			throw new ApiError(
				"CLAIM_NOT_DONE",
				"Surveys are only allowed after processing is complete",
				409,
			);
		}
		const existing = this.store
			.listSurveys(tenantId)
			.find((x) => x.claimId === claimId);
		if (existing) return existing;
		const survey: SatisfactionSurvey = {
			id: randomUUID(),
			tenantId,
			claimId,
			customerId: claim.customerId,
			status: "pending",
			createdAt: Date.now(),
		};
		this.store.insertSurvey(survey);
		this.audit(
			tenantId,
			options,
			"support-warranty.satisfaction-survey-created",
			survey.id,
			{
				claimId: survey.claimId,
				customerId: survey.customerId,
				status: survey.status,
			},
			this.claimSnapshot(claim),
		);
		return survey;
	}

	submitSatisfactionSurvey(
		tenantId: string,
		surveyId: string,
		input: { score: number; comment?: string },
		options: CallOptions = {},
	): SatisfactionSurvey {
		const survey = this.store.findSurvey(tenantId, surveyId);
		if (!survey)
			throw new ApiError("SURVEY_NOT_FOUND", "Survey not found", 404);
		// A submitted survey is immutable; re-submitting is idempotent.
		if (survey.status === "submitted") return survey;
		const score = assertValidNumber(input.score, "score", {
			min: 1,
			max: 5,
			integer: true,
		});
		const updated: SatisfactionSurvey = {
			...survey,
			status: "submitted",
			score,
			comment: input.comment?.trim() || undefined,
			submittedAt: Date.now(),
		};
		this.store.updateSurvey(updated);
		this.audit(
			tenantId,
			options,
			"support-warranty.satisfaction-survey-submitted",
			updated.id,
			{
				claimId: updated.claimId,
				customerId: updated.customerId,
				status: updated.status,
				score: updated.score,
			},
			{
				claimId: survey.claimId,
				customerId: survey.customerId,
				status: survey.status,
				score: survey.score,
			},
		);
		return updated;
	}

	surveySummary(tenantId: string) {
		const surveys = this.store.listSurveys(tenantId);
		const submitted = surveys.filter(
			(x) => x.status === "submitted" && x.score !== undefined,
		);
		return {
			total: surveys.length,
			submitted: submitted.length,
			pending: surveys.length - submitted.length,
			averageScore: submitted.length
				? Math.round(
						(submitted.reduce((a, x) => a + (x.score ?? 0), 0) /
							submitted.length) *
							100,
					) / 100
				: null,
			surveys,
		};
	}

	/** Allowlist snapshot: serial only as last 4. */
	private serialSnapshot(record: SerialRecord) {
		return {
			serialLast4: record.serial.slice(-4),
			sku: record.sku,
			category: record.category,
			customerId: record.customerId,
			sourceType: record.sourceType,
			sourceId: record.sourceId,
			parentSerialId: record.parentSerialId,
			soldAt: record.soldAt,
			warrantyMonths: record.warrantyMonths,
			warrantyExpiresAt: record.warrantyExpiresAt,
			status: record.status,
		};
	}

	private claimSnapshot(claim: WarrantyClaim) {
		return {
			number: claim.number,
			serialId: claim.serialId,
			customerId: claim.customerId,
			centerId: claim.centerId,
			issueType: claim.issueType,
			status: claim.status,
			inWarranty: claim.inWarranty,
			diagnosis: claim.diagnosis,
			estimatedCost: claim.estimatedCost,
			actualCost: claim.actualCost,
			coveredAmount: claim.coveredAmount,
			customerCharge: claim.customerCharge,
			outcome: claim.outcome,
			rejectionReason: claim.rejectionReason,
			replacementSerialId: claim.replacementSerialId,
			reportedAt: claim.reportedAt,
		};
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: options.actorId ?? "system",
			action,
			objectType: "support-warranty",
			objectId,
			module: "support-warranty",
			result,
			correlationId: options.correlationId,
			before,
			after,
		});
	}

	private auditDeniedClaim(
		tenantId: string,
		options: CallOptions,
		action: string,
		claim: WarrantyClaim,
		reasonCode: string,
	): void {
		this.audit(
			tenantId,
			options,
			action,
			claim.id,
			{ ...this.claimSnapshot(claim), reasonCode },
			this.claimSnapshot(claim),
			"denied",
		);
	}
}
