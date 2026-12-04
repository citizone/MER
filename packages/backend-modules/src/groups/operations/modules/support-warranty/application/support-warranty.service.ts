import { randomUUID } from "node:crypto";
import {
    ApiError,
    assertNonEmptyString,
    createCorrelationId,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { CustomerCrmService } from "../../../sales/modules/customer-crm/public";
import type {
    ClaimStatus,
    ExtendedWarrantyPack,
    IssueType,
    SerialRecord,
    SerialSourceType,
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
            { name: center.name },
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
            .sort((a, b) => a.createdAt - b.createdAt);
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
            exchangeWindowDays: DEFAULT_EXCHANGE_WINDOW_DAYS,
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
            { exchangeWindowDays },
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
                : DEFAULT_WARRANTY_MONTHS;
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
            { serial, sku, sourceId: input.sourceId },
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
            .sort((a, b) => a.soldAt - b.soldAt);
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
        this.store.updateSerial({
            ...record,
            warrantyExpiresAt: addMonths(record.warrantyExpiresAt, extraMonths),
            updatedAt: Date.now(),
        });
        this.audit(
            tenantId,
            options,
            "support-warranty.extended-pack-sold",
            record.id,
            { extraMonths, fee },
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
            .sort((a, b) => a.soldAt - b.soldAt);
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
        const record = this.store.findSerialByValue(tenantId, input.serial);
        if (!record) {
            throw new ApiError(
                "SERIAL_NOT_FOUND",
                "Serial is not registered for this tenant",
                404,
                { serial: input.serial },
            );
        }
        if (record.status !== "active") {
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
            issue: assertNonEmptyString(input.issue, "issue"),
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
            {
                number: claim.number,
                serialId: record.id,
                inWarranty: claim.inWarranty,
            },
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
            .sort((a, b) => a.reportedAt - b.reportedAt);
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
            { estimatedCost: updated.estimatedCost },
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
            {},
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
        this.emitClaimCompleted(tenantId, options, updated);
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
        this.emitClaimCompleted(tenantId, options, updated);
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
            throw new ApiError(
                "CLAIM_ALREADY_CLOSED",
                `Claim in status ${claim.status} cannot be exchanged`,
                409,
                { claimId, status: claim.status },
            );
        }
        const record = this.getSerial(tenantId, claim.serialId);
        if (claim.issueType !== "manufacturer-defect") {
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
            { serialId: record.id, replacementSerialId },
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
        this.emitClaimCompleted(tenantId, options, updated, correlationId);
        return updated;
    }

    // ── Internals ───────────────────────────────────────────────────────

    private emitClaimCompleted(
        tenantId: string,
        options: CallOptions,
        claim: WarrantyClaim,
        correlationId?: string,
    ): void {
        this.audit(
            tenantId,
            options,
            "support-warranty.claim-completed",
            claim.id,
            {
                outcome: claim.outcome,
                actualCost: claim.actualCost,
                coveredAmount: claim.coveredAmount,
                customerCharge: claim.customerCharge,
            },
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

    private audit(
        tenantId: string,
        options: CallOptions,
        action: string,
        objectId: string,
        after: Record<string, unknown>,
    ): void {
        if (options.emitSideEffects === false) return;
        this.deps.audit?.append({
            tenantId: tenantId.trim().toLowerCase(),
            actorId: options.actorId ?? "system",
            action,
            objectType: "support-warranty",
            objectId,
            correlationId: options.correlationId,
            after,
        });
    }
}
