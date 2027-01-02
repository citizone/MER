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
	/** DEPLOY-FIX-2212: failed records retry with backoff, not hot-loop. */
	nextRetryAt?: number;
}

export type DomainEventHandler = (
	envelope: DomainEventEnvelope,
) => void | Promise<void>;

/**
 * Realtime sink (011-009): the api process registers one sink that
 * republishes newly appended envelopes to the realtime service over
 * Postgres NOTIFY. Module-level so every OutboxStore instance in the
 * process is covered; fire-and-forget, a sink failure never fails or
 * delays the append. Idempotent replays do not re-notify.
 */
let realtimeSink: DomainEventHandler | undefined;

export function setOutboxRealtimeSink(
	sink: DomainEventHandler | undefined,
): void {
	realtimeSink = sink;
}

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
	private dispatchChain: Promise<unknown> = Promise.resolve();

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
		if (existing) {
			// Idempotent replay is tenant+type scoped: the same eventId
			// under another tenant (or type) is a collision, never a
			// replay of the other tenant's envelope (BUGFIX-2112).
			if (
				existing.envelope.tenantId !==
					input.tenantId.trim().toLowerCase() ||
				existing.envelope.type !== input.type
			) {
				throw new RangeError(
					"eventId was already used for a different tenant or event type",
				);
			}
			return existing.envelope as DomainEventEnvelope<TType>;
		}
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
		// BUGFIX-2112: dispatch is the outbox's job, not each
		// publisher's memory. Only 7 of ~260 append sites called
		// dispatchPending(), so most cross-module events (omnichannel
		// imports, HRM, projects, automation inputs…) sat pending
		// until an unrelated module happened to dispatch the shared
		// outbox. Schedule a serialized pass on a microtask so
		// same-tick related appends land first.
		this.scheduleDispatch();
		if (realtimeSink) {
			try {
				void Promise.resolve(
					realtimeSink(envelope as DomainEventEnvelope),
				).catch(() => undefined);
			} catch {
				// Realtime is a signal path; never break the append.
			}
		}
		return envelope;
	}

	private dispatchScheduled = false;
	private dispatchTimer: NodeJS.Timeout | null = null;
	private dispatchDueAt = 0;

	/**
	 * Queue a dispatch pass (also used after snapshot restore).
	 * DEPLOY-FIX-2212: a positive delay defers the pass (snapshot
	 * restore passes one so a legacy backlog never competes with API
	 * listen/health); a sooner request pre-empts a later timer.
	 */
	scheduleDispatch(delayMs = 0): void {
		const dueAt = Date.now() + Math.max(0, delayMs);
		if (this.dispatchScheduled && this.dispatchDueAt <= dueAt) return;
		if (this.dispatchTimer) clearTimeout(this.dispatchTimer);
		this.dispatchScheduled = true;
		this.dispatchDueAt = dueAt;
		this.dispatchTimer = setTimeout(
			() => {
				this.dispatchTimer = null;
				if (!this.dispatchScheduled) return;
				this.dispatchScheduled = false;
				void this.dispatchPending({ respectBackoff: true }).catch(() => undefined);
			},
			Math.max(0, delayMs),
		);
		this.dispatchTimer.unref?.();
	}

	/**
	 * Delivers every pending (or previously failed) record to its
	 * subscribers in append order. One failing handler marks only its own
	 * record failed; later records are still attempted.
	 */
	async dispatchPending(
		options: { respectBackoff?: boolean } = {},
	): Promise<{ dispatched: number; failed: number }> {
		// An explicit pass includes every record appended so far, so a
		// still-queued scheduled pass would only retry failures early.
		this.dispatchScheduled = false;
		if (this.dispatchTimer) {
			clearTimeout(this.dispatchTimer);
			this.dispatchTimer = null;
		}
		// Serialize dispatchers: services fire dispatch after append
		// while callers may also await it — each call queues a fresh
		// pass behind the previous one (deferred to a microtask, so
		// same-tick related writes land first), hence a record is never
		// delivered twice in parallel and records appended after a pass
		// started are still picked up by the queued pass.
		const run = this.dispatchChain.then(() =>
			this.dispatchPendingOnce(options.respectBackoff === true),
		);
		this.dispatchChain = run.catch(() => undefined);
		return run;
	}

	private async dispatchPendingOnce(
		respectBackoff = false,
	): Promise<{
		dispatched: number;
		failed: number;
	}> {
		// DEPLOY-FIX-2212: the first start after the shared-outbox merge
		// inherits every legacy private-outbox backlog at once. An
		// unbounded pass over the live records array — retrying failed
		// records on every append-scheduled pass, awaiting handlers
		// with no timeout, never yielding — can starve the event loop
		// and the health endpoint for minutes (22/12 unhealthy API).
		// Bound each pass, snapshot the queue, yield regularly, time
		// out hung handlers, and back failed records off.
		const MAX_PER_PASS = 200;
		const HANDLER_TIMEOUT_MS = Number(
			process.env.MER_OUTBOX_HANDLER_TIMEOUT_MS ?? 15_000,
		);
		let dispatched = 0;
		let failed = 0;
		let attempted = 0;
		let earliestRetryAt = Number.POSITIVE_INFINITY;
		for (const record of [...this.records]) {
			if (record.status === "dispatched") continue;
			if (
				respectBackoff &&
				record.status === "failed" &&
				record.nextRetryAt !== undefined &&
				record.nextRetryAt > Date.now()
			) {
				earliestRetryAt = Math.min(earliestRetryAt, record.nextRetryAt);
				continue;
			}
			if (attempted >= MAX_PER_PASS) break;
			attempted += 1;
			const handlers = [
				...(this.handlers.get(record.envelope.type) ?? []),
				...(this.handlers.get("*") ?? []),
			];
			record.attempts += 1;
			try {
				for (const handler of handlers) {
					let timer: NodeJS.Timeout | undefined;
					try {
						await Promise.race([
							Promise.resolve().then(() => handler(record.envelope)),
							new Promise<never>((_resolve, reject) => {
								timer = setTimeout(
									() =>
										reject(
											new Error(
												`outbox handler timed out after ${HANDLER_TIMEOUT_MS}ms (${record.envelope.type})`,
											),
										),
									HANDLER_TIMEOUT_MS,
								);
								timer.unref?.();
							}),
						]);
					} finally {
						if (timer) clearTimeout(timer);
					}
				}
				record.status = "dispatched";
				record.dispatchedAt = Date.now();
				record.lastError = undefined;
				record.nextRetryAt = undefined;
				dispatched += 1;
			} catch (error) {
				record.status = "failed";
				record.lastError =
					error instanceof Error ? error.message : String(error);
				const backoffMs = Math.min(
					300_000,
					5_000 * 2 ** Math.min(record.attempts - 1, 6),
				);
				record.nextRetryAt = Date.now() + backoffMs;
				earliestRetryAt = Math.min(earliestRetryAt, record.nextRetryAt);
				failed += 1;
			}
			if (attempted % 25 === 0) {
				await new Promise((resolve) => setImmediate(resolve));
			}
		}
		const remaining = this.records.some(
			(record) =>
				record.status === "pending" ||
				(record.status === "failed" &&
					(record.nextRetryAt === undefined ||
						record.nextRetryAt <= Date.now())),
		);
		if (remaining && attempted >= MAX_PER_PASS) {
			this.scheduleDispatch(250);
		} else if (earliestRetryAt !== Number.POSITIVE_INFINITY) {
			this.scheduleDispatch(
				Math.max(250, earliestRetryAt - Date.now()),
			);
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
