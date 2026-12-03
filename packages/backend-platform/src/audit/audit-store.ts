import { createHash, randomUUID } from "node:crypto";
import { paginate, parsePageQuery } from "../api-standard";
import type { PageQuery, PaginatedResult } from "../api-standard";
import { redactValue } from "../observability/redaction";
import { isSensitiveAction } from "./audit-event";
import type { AlertSink, AuditEvent, AuditEventInput } from "./audit-event";
import { diffObjects } from "./diff";

export const AUDIT_GENESIS_HASH = "0".repeat(64);

export interface AuditQueryFilter {
    actorId?: string;
    action?: string;
    objectType?: string;
    objectId?: string;
    /** Epoch milliseconds, inclusive lower bound. */
    from?: number;
    /** Epoch milliseconds, inclusive upper bound. */
    to?: number;
    tier?: "hot" | "cold";
}

export interface AuditRetentionPolicy {
    /** Days an event stays on the hot tier before archival marking. */
    hotRetentionDays: number;
}

export const DEFAULT_AUDIT_RETENTION: AuditRetentionPolicy = {
    hotRetentionDays: 90,
};

function stableStringify(value: unknown): string {
    if (value === undefined) return "undefined";
    if (value === null || typeof value !== "object")
        return JSON.stringify(value) ?? "undefined";
    if (Array.isArray(value))
        return `[${value.map(stableStringify).join(",")}]`;
    const entries = Object.entries(value as Record<string, unknown>)
        .filter(([, child]) => child !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, child]) => `${JSON.stringify(key)}:${stableStringify(child)}`).join(",")}}`;
}

type HashCore = Pick<
    AuditEvent,
    | "tenantId"
    | "actorId"
    | "action"
    | "objectType"
    | "objectId"
    | "requestId"
    | "correlationId"
    | "timestamp"
    | "before"
    | "after"
    | "changes"
    | "metadata"
>;

function computeHash(core: HashCore, prevHash: string): string {
    return createHash("sha256")
        .update(`${prevHash}|${stableStringify(core)}`)
        .digest("hex");
}

/**
 * Verifies a tenant's hash chain (AUD-05): every event must point at the
 * previous event's hash and its own hash must recompute exactly. Any edit,
 * insertion or removal in the middle of the chain makes this return false.
 */
export function verifyAuditChain(events: readonly AuditEvent[]): boolean {
    let prevHash = AUDIT_GENESIS_HASH;
    for (const event of events) {
        if (event.prevHash !== prevHash) return false;
        if (computeHash(event, event.prevHash) !== event.hash) return false;
        prevHash = event.hash;
    }
    return true;
}

/**
 * In-memory, append-only audit store keyed by tenant (AUD-01, AUD-03).
 * There is deliberately no update or delete method: retention only moves
 * events between the hot and cold tiers, it never removes them. The same
 * interface is what a persistent (PostgreSQL) implementation must honour —
 * an event is only ever visible to its own tenant.
 */
export class AuditStore {
    private readonly byTenant = new Map<string, AuditEvent[]>();
    private readonly lastHash = new Map<string, string>();
    private readonly retentionPolicies = new Map<
        string,
        AuditRetentionPolicy
    >();

    constructor(private readonly alertSink?: AlertSink) {}

    append(input: AuditEventInput): AuditEvent {
        const tenantId = input.tenantId.trim().toLowerCase();
        const before = input.before
            ? (redactValue(input.before) as Record<string, unknown>)
            : undefined;
        const after = input.after
            ? (redactValue(input.after) as Record<string, unknown>)
            : undefined;
        const metadata = input.metadata
            ? (redactValue(input.metadata) as Record<string, unknown>)
            : undefined;
        const changes = diffObjects(input.before, input.after);
        const prevHash = this.lastHash.get(tenantId) ?? AUDIT_GENESIS_HASH;
        const core: HashCore = {
            tenantId,
            actorId: input.actorId,
            action: input.action,
            objectType: input.objectType,
            objectId: input.objectId,
            requestId: input.requestId,
            correlationId: input.correlationId,
            timestamp: input.timestamp ?? Date.now(),
            before,
            after,
            changes,
            metadata,
        };
        const event: AuditEvent = {
            id: input.id ?? randomUUID(),
            ...core,
            prevHash,
            hash: computeHash(core, prevHash),
            tier: "hot",
        };
        const list = this.byTenant.get(tenantId) ?? [];
        list.push(event);
        this.byTenant.set(tenantId, list);
        this.lastHash.set(tenantId, event.hash);
        if (isSensitiveAction(event.action)) {
            this.alertSink?.notify({
                tenantId: event.tenantId,
                eventId: event.id,
                action: event.action,
                actorId: event.actorId,
                objectType: event.objectType,
                objectId: event.objectId,
                timestamp: event.timestamp,
            });
        }
        return event;
    }

    private eventsFor(tenantId: string): AuditEvent[] {
        return this.byTenant.get(tenantId.trim().toLowerCase()) ?? [];
    }

    /** Filtered, paginated query for one tenant, newest first (AUD-03). */
    query(
        tenantId: string,
        filter: AuditQueryFilter = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<AuditEvent> {
        const query: PageQuery = parsePageQuery(pageInput ?? {});
        const matched = this.eventsFor(tenantId).filter((event) => {
            if (
                filter.actorId !== undefined &&
                event.actorId !== filter.actorId
            )
                return false;
            if (filter.action !== undefined && event.action !== filter.action)
                return false;
            if (
                filter.objectType !== undefined &&
                event.objectType !== filter.objectType
            )
                return false;
            if (
                filter.objectId !== undefined &&
                event.objectId !== filter.objectId
            )
                return false;
            if (filter.from !== undefined && event.timestamp < filter.from)
                return false;
            if (filter.to !== undefined && event.timestamp > filter.to)
                return false;
            if (filter.tier !== undefined && event.tier !== filter.tier)
                return false;
            return true;
        });
        const sorted = [...matched].sort((a, b) => b.timestamp - a.timestamp);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            sorted.slice(start, start + query.pageSize),
            sorted.length,
            query,
        );
    }

    /** Behaviour timeline for one user: their events, oldest first (AUD-04). */
    timeline(
        tenantId: string,
        userId: string,
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<AuditEvent> {
        const query: PageQuery = parsePageQuery(pageInput ?? {});
        const matched = this.eventsFor(tenantId)
            .filter((event) => event.actorId === userId)
            .sort((a, b) => a.timestamp - b.timestamp);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    /** Single event lookup inside one tenant (ARCH-18). */
    getById(tenantId: string, eventId: string): AuditEvent | undefined {
        return this.eventsFor(tenantId).find((event) => event.id === eventId);
    }

    verifyChain(tenantId: string): boolean {
        return verifyAuditChain(this.eventsFor(tenantId));
    }

    count(tenantId: string): number {
        return this.eventsFor(tenantId).length;
    }

    setRetentionPolicy(tenantId: string, policy: AuditRetentionPolicy): void {
        if (
            !Number.isFinite(policy.hotRetentionDays) ||
            policy.hotRetentionDays <= 0
        ) {
            throw new RangeError(
                "hotRetentionDays must be a positive number of days",
            );
        }
        this.retentionPolicies.set(tenantId.trim().toLowerCase(), {
            ...policy,
        });
    }

    getRetentionPolicy(tenantId: string): AuditRetentionPolicy {
        return (
            this.retentionPolicies.get(tenantId.trim().toLowerCase()) ??
            DEFAULT_AUDIT_RETENTION
        );
    }

    /**
     * Retention sweep (AUD-06): events older than the tenant's hot window are
     * marked tier 'cold' (archival storage). Events are never hard-deleted —
     * the hash chain and full history stay verifiable. Returns how many
     * events were newly marked cold.
     */
    applyRetention(now: number = Date.now()): number {
        let marked = 0;
        for (const [tenantId, events] of this.byTenant) {
            const policy = this.getRetentionPolicy(tenantId);
            const cutoff = now - policy.hotRetentionDays * 24 * 60 * 60 * 1000;
            for (const event of events) {
                if (event.tier === "hot" && event.timestamp < cutoff) {
                    event.tier = "cold";
                    marked += 1;
                }
            }
        }
        return marked;
    }
}
