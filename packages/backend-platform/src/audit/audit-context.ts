import { AsyncLocalStorage } from "node:async_hooks";
import type { AuditSource } from "./audit-event";

/**
 * Ambient audit context for one request / job run. The API layer
 * (AuditLogInterceptor, SessionGuard) establishes it once per request;
 * AuditStore.append merges any field the caller did not set explicitly,
 * so the ~57 modules that already append audit events gain actor
 * IP / user-agent / source / permissions / branch / request id without
 * every call site threading them through.
 */
export interface AuditContext {
	tenantId?: string;
	actorId?: string;
	actorName?: string;
	actorRoles?: string[];
	actorPermissions?: string[];
	branchId?: string;
	source?: AuditSource;
	ip?: string;
	userAgent?: string;
	requestId?: string;
	correlationId?: string;
	/**
	 * Mutable bookkeeping: how many events were appended while this
	 * context was active. The interceptor reads it to decide whether
	 * the service already logged the mutation (no generic duplicate).
	 * Not part of any stored event.
	 */
	appendedCount: number;
}

export type AuditContextInput = Omit<AuditContext, "appendedCount"> & {
	appendedCount?: number;
};

const storage = new AsyncLocalStorage<AuditContext>();

/**
 * Runs `fn` with `context` as the ambient audit context. Nested calls
 * merge over the parent context (inner defined fields win) and share
 * the parent's appendedCount counter object semantics by copying the
 * final count back, so an outer interceptor still sees appends made
 * inside a nested run.
 */
export function runWithAuditContext<T>(
	context: AuditContextInput,
	fn: () => T,
): T {
	const parent = storage.getStore();
	// Outermost run: use the caller's object itself as the store, so a
	// caller holding the reference (the interceptor) observes
	// appendedCount updates from async appends after fn returns.
	const merged: AuditContext = parent
		? {
				...parent,
				...Object.fromEntries(
					Object.entries(context).filter(
						([, value]) => value !== undefined,
					),
				),
				appendedCount:
					context.appendedCount ?? parent.appendedCount ?? 0,
			}
		: Object.assign(context, {
				appendedCount: context.appendedCount ?? 0,
			});
	const syncBack = () => {
		context.appendedCount = Math.max(
			context.appendedCount ?? 0,
			merged.appendedCount,
		);
		if (parent) {
			parent.appendedCount = Math.max(
				parent.appendedCount,
				merged.appendedCount,
			);
		}
	};
	const result = storage.run(merged, fn);
	if (result instanceof Promise) {
		return result.finally(syncBack) as T;
	}
	syncBack();
	return result;
}

export function getAuditContext(): AuditContext | undefined {
	return storage.getStore();
}

/** Records one append against the ambient context, if any. */
export function noteAuditAppend(): void {
	const context = storage.getStore();
	if (context) context.appendedCount += 1;
}
