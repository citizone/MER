import { randomUUID } from "node:crypto";
import type { DomainEventEnvelope, DomainEventType } from "./event-registry";

export type OutboxEventStatus = "pending" | "dispatched" | "failed";

export interface OutboxRecord {
    envelope: DomainEventEnvelope;
    status: OutboxEventStatus;
    attempts: number;
    /** Epoch milliseconds of the successful dispatch. */
    dispatchedAt?: number;
    lastError?: string;
}

export type DomainEventHandler = (
    envelope: DomainEventEnvelope,
) => void | Promise<void>;

export interface AppendEventInput<
    TType extends DomainEventType = DomainEventType,
> {
    /** Supplying a stable eventId makes append idempotent (safe retries). */
    eventId?: string;
    type: TType;
    tenantId: string;
    correlationId: string;
    actorId?: string;
    occurredAt?: number;
    payload: DomainEventEnvelope<TType>["payload"];
}

/**
 * In-memory outbox (batch-1). Publishers append events; a dispatcher
 * delivers them to subscribers strictly in append order. Appending is
 * idempotent by eventId, so a retried publisher never duplicates an
 * event. Delivery is at-least-once: a failed record keeps status
 * 'failed' and is retried by the next dispatchPending() call, so
 * subscribers must be idempotent (the batch-1 consumers are, keyed by
 * the business reference id inside the payload).
 *
 * The same interface is what a persistent (PostgreSQL) outbox must
 * honour — records are only ever visible to their own tenant.
 */
export class OutboxStore {
    private readonly records: OutboxRecord[] = [];
    private readonly byId = new Map<string, OutboxRecord>();
    private readonly handlers = new Map<string, DomainEventHandler[]>();

    /** Subscribe to one event type, or '*' for every type. */
    subscribe(type: DomainEventType | "*", handler: DomainEventHandler): void {
        const list = this.handlers.get(type) ?? [];
        list.push(handler);
        this.handlers.set(type, list);
    }

    append<TType extends DomainEventType>(
        input: AppendEventInput<TType>,
    ): DomainEventEnvelope<TType> {
        if (!input.correlationId || input.correlationId.trim().length === 0) {
            throw new RangeError(
                "correlationId is required on every domain event",
            );
        }
        if (!input.tenantId || input.tenantId.trim().length === 0) {
            throw new RangeError("tenantId is required on every domain event");
        }
        const eventId = input.eventId ?? randomUUID();
        const existing = this.byId.get(eventId);
        if (existing) return existing.envelope as DomainEventEnvelope<TType>;
        const envelope: DomainEventEnvelope<TType> = {
            eventId,
            type: input.type,
            tenantId: input.tenantId.trim().toLowerCase(),
            correlationId: input.correlationId,
            occurredAt: input.occurredAt ?? Date.now(),
            actorId: input.actorId,
            payload: input.payload,
        };
        const record: OutboxRecord = {
            envelope: envelope as DomainEventEnvelope,
            status: "pending",
            attempts: 0,
        };
        this.records.push(record);
        this.byId.set(eventId, record);
        return envelope;
    }

    /**
     * Delivers every pending (or previously failed) record to its
     * subscribers in append order. One failing handler marks only its own
     * record failed; later records are still attempted.
     */
    async dispatchPending(): Promise<{ dispatched: number; failed: number }> {
        let dispatched = 0;
        let failed = 0;
        for (const record of this.records) {
            if (record.status === "dispatched") continue;
            const handlers = [
                ...(this.handlers.get(record.envelope.type) ?? []),
                ...(this.handlers.get("*") ?? []),
            ];
            record.attempts += 1;
            try {
                for (const handler of handlers) {
                    await handler(record.envelope);
                }
                record.status = "dispatched";
                record.dispatchedAt = Date.now();
                record.lastError = undefined;
                dispatched += 1;
            } catch (error) {
                record.status = "failed";
                record.lastError =
                    error instanceof Error ? error.message : String(error);
                failed += 1;
            }
        }
        return { dispatched, failed };
    }

    /** Tenant-scoped view of the outbox, in append order. */
    list(
        tenantId: string,
        filter: { type?: DomainEventType; status?: OutboxEventStatus } = {},
    ): OutboxRecord[] {
        const normalized = tenantId.trim().toLowerCase();
        return this.records.filter((record) => {
            if (record.envelope.tenantId !== normalized) return false;
            if (
                filter.type !== undefined &&
                record.envelope.type !== filter.type
            )
                return false;
            if (filter.status !== undefined && record.status !== filter.status)
                return false;
            return true;
        });
    }

    getById(eventId: string): OutboxRecord | undefined {
        return this.byId.get(eventId);
    }

    count(tenantId: string): number {
        return this.list(tenantId).length;
    }
}
