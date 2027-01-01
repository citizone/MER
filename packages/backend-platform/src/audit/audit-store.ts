import { createHash, randomUUID } from "node:crypto";
import { paginate, parsePageQuery } from "../api-standard";
import type { PageQuery, PaginatedResult } from "../api-standard";
import { redactText, redactValue } from "../observability/redaction";
import { matchesSearch } from "../text-normalize";
import { getAuditContext, noteAuditAppend } from "./audit-context";
import { AUDIT_RESULTS, AUDIT_SOURCES, isSensitiveAction } from "./audit-event";
import type {
	AlertSink,
	AuditEvent,
	AuditEventInput,
	AuditResult,
	AuditSource,
} from "./audit-event";
import { diffObjects } from "./diff";

export const AUDIT_GENESIS_HASH = "0".repeat(64);

export interface AuditQueryFilter {
	actorId?: string;
	action?: string;
	objectType?: string;
	objectId?: string;
	module?: string;
	source?: AuditSource;
	result?: AuditResult;
	/** Free-text search, diacritics/case-insensitive (actor, action,
	 * module, object, changed field names, ...). */
	q?: string;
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

/**
 * Optional async sink invoked after every append (e.g. the
 * audit_events table writer, migration 019). Fire-and-forget: a sink
 * failure never fails or rolls back the append — the snapshot-backed
 * store remains the current read source.
 */
export type AuditAppendSink = (event: AuditEvent) => void | Promise<void>;

export interface AuditStoreOptions {
	onAppend?: AuditAppendSink;
}

export interface AuditFilterOptions {
	modules: string[];
	actions: string[];
	objectTypes: string[];
	actors: { id: string; name?: string }[];
	sources: AuditSource[];
	results: AuditResult[];
}

export interface AuditRetentionStats {
	tenantId: string;
	policy: AuditRetentionPolicy;
	total: number;
	hot: number;
	cold: number;
}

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
	| "actorName"
	| "actorRoles"
	| "actorPermissions"
	| "branchId"
	| "source"
	| "ip"
	| "userAgent"
	| "result"
	| "module"
	| "objectName"
	| "grantedById"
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

function hashCoreOf(event: AuditEvent): HashCore {
	return {
		tenantId: event.tenantId,
		actorId: event.actorId,
		actorName: event.actorName,
		actorRoles: event.actorRoles,
		actorPermissions: event.actorPermissions,
		branchId: event.branchId,
		source: event.source,
		ip: event.ip,
		userAgent: event.userAgent,
		result: event.result,
		module: event.module,
		objectName: event.objectName,
		grantedById: event.grantedById,
		action: event.action,
		objectType: event.objectType,
		objectId: event.objectId,
		requestId: event.requestId,
		correlationId: event.correlationId,
		timestamp: event.timestamp,
		before: event.before,
		after: event.after,
		changes: event.changes,
		metadata: event.metadata,
	};
}

function computeHash(core: HashCore, prevHash: string): string {
	return createHash("sha256")
		.update(`${prevHash}|${stableStringify(core)}`)
		.digest("hex");
}

/**
 * Verifies a tenant's hash chain (AUD-05): every event must point at the
 * previous event's hash and its own hash must recompute exactly. Any edit,
 * insertion or removal in the middle of the chain makes this return false.
 * Events written before the actor-context fields existed carry them as
 * undefined; stableStringify drops undefined entries, so their hashes
 * recompute identically under the widened core.
 */
export function verifyAuditChain(events: readonly AuditEvent[]): boolean {
	let prevHash = AUDIT_GENESIS_HASH;
	for (const event of events) {
		if (event.prevHash !== prevHash) return false;
		// Recompute over exactly the core fields append() hashed —
		// id, prevHash, hash and tier are not part of the core, and
		// tier legitimately changes when retention marks an event cold.
		if (computeHash(hashCoreOf(event), event.prevHash) !== event.hash)
			return false;
		prevHash = event.hash;
	}
	return true;
}

function cleanText(value: unknown, maxLength: number): string | undefined {
	if (typeof value !== "string") return undefined;
	const trimmed = redactText(value.trim()).slice(0, maxLength);
	return trimmed.length > 0 ? trimmed : undefined;
}

function cleanStringList(value: unknown): string[] | undefined {
	if (!Array.isArray(value)) return undefined;
	const cleaned = [
		...new Set(
			value
				.filter(
					(entry): entry is string =>
						typeof entry === "string" && entry.trim().length > 0,
				)
				.map((entry) => entry.trim().slice(0, 200)),
		),
	].slice(0, 200);
	return cleaned.length > 0 ? cleaned : undefined;
}

/**
 * Action-prefix aliases for module derivation. Many services log
 * domain-prefixed actions ("crm.lead-created", "inventory.stock-adjusted")
 * without setting `module`, which made the admin module filter miss
 * those events entirely. The prefix is the owning module slug for
 * most callers (delivery-crud, generic route logging); the aliases
 * below cover the prefixes that differ from their module slug.
 */
const AUDIT_MODULE_ALIASES: Readonly<Record<string, string>> = {
	audit: "audit-activity",
	auth: "user-accounts",
	authz: "user-accounts",
	"commerce-transaction": "commerce-transactions",
	crm: "customer-crm",
	inventory: "catalog-inventory",
	onboarding: "user-accounts",
	platform: "platform-admin",
	pos: "pos-sales",
	projects: "projects-tasks",
	"user-account": "user-accounts",
};

/**
 * Derives the owning module slug from an audit action when the caller
 * did not set `module` explicitly: alias table first, then the
 * sanitized action prefix itself. Returns undefined only when the
 * action has no usable prefix, so module filtering stays honest.
 */
export function deriveAuditModule(action: string): string | undefined {
	const prefix = action
		.trim()
		.toLowerCase()
		.split(".")[0]
		?.replace(/[^a-z0-9-]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 128);
	if (!prefix) return undefined;
	return AUDIT_MODULE_ALIASES[prefix] ?? prefix;
}

/**
 * In-memory, append-only audit store keyed by tenant (AUD-01, AUD-03).
 * There is deliberately no update or delete method: retention only moves
 * events between the hot and cold tiers, it never removes them. The same
 * interface is what a persistent (PostgreSQL) implementation must honour —
 * an event is only ever visible to its own tenant.
 *
 * Persistence today is the JSONB store snapshot (registerPersistentStore);
 * that snapshot remains the read source. An optional onAppend sink may
 * additionally mirror events into the audit_events table (migration 019)
 * for future query offload, without changing read behaviour.
 */
export class AuditStore {
	private readonly byTenant = new Map<string, AuditEvent[]>();
	private readonly lastHash = new Map<string, string>();
	private readonly retentionPolicies = new Map<
		string,
		AuditRetentionPolicy
	>();

	constructor(
		private readonly alertSink?: AlertSink,
		options?: AuditStoreOptions,
	) {
		if (options?.onAppend) this.setAppendSink(options.onAppend);
	}

	/**
	 * Registers (or clears) the async append sink. Stored as a
	 * non-enumerable property so snapshot serialization never sees it.
	 */
	setAppendSink(sink: AuditAppendSink | undefined): void {
		Object.defineProperty(this, "appendSink", {
			value: sink,
			enumerable: false,
			writable: true,
			configurable: true,
		});
	}

	private appendSinkValue(): AuditAppendSink | undefined {
		return (this as { appendSink?: AuditAppendSink }).appendSink;
	}

	append(input: AuditEventInput): AuditEvent {
		// Ambient request context fills only fields the caller left
		// unset — an explicit input value always wins.
		const context = getAuditContext();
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
		const source = input.source ?? context?.source;
		const result = input.result;
		const core: HashCore = {
			tenantId,
			actorId: input.actorId || context?.actorId || "unknown",
			actorName: cleanText(input.actorName ?? context?.actorName, 200),
			actorRoles: cleanStringList(
				input.actorRoles ?? context?.actorRoles,
			),
			actorPermissions: cleanStringList(
				input.actorPermissions ?? context?.actorPermissions,
			),
			branchId: cleanText(input.branchId ?? context?.branchId, 128),
			source:
				source !== undefined && AUDIT_SOURCES.includes(source)
					? source
					: undefined,
			ip: cleanText(input.ip ?? context?.ip, 64),
			userAgent: cleanText(input.userAgent ?? context?.userAgent, 512),
			result:
				result !== undefined && AUDIT_RESULTS.includes(result)
					? result
					: undefined,
			module:
				cleanText(input.module, 128) ?? deriveAuditModule(input.action),
			objectName: cleanText(input.objectName, 300),
			grantedById: cleanText(input.grantedById, 128),
			action: input.action,
			objectType: input.objectType,
			objectId: input.objectId,
			requestId: input.requestId ?? context?.requestId,
			correlationId: input.correlationId ?? context?.correlationId,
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
		noteAuditAppend();
		if (isSensitiveAction(event.action)) {
			try {
				this.alertSink?.notify({
					tenantId: event.tenantId,
					eventId: event.id,
					action: event.action,
					actorId: event.actorId,
					objectType: event.objectType,
					objectId: event.objectId,
					timestamp: event.timestamp,
				});
			} catch {
				// Alerting must never fail the audited action.
			}
		}
		const sink = this.appendSinkValue();
		if (sink) {
			try {
				const pending = sink(event);
				if (pending instanceof Promise) pending.catch(() => undefined);
			} catch {
				// Mirror-write failures never fail the append.
			}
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
			if (filter.module !== undefined && event.module !== filter.module)
				return false;
			if (filter.source !== undefined && event.source !== filter.source)
				return false;
			if (filter.result !== undefined && event.result !== filter.result)
				return false;
			if (filter.from !== undefined && event.timestamp < filter.from)
				return false;
			if (filter.to !== undefined && event.timestamp > filter.to)
				return false;
			if (filter.tier !== undefined && event.tier !== filter.tier)
				return false;
			if (
				filter.q !== undefined &&
				!matchesSearch(
					filter.q,
					event.actorId,
					event.actorName,
					event.action,
					event.module,
					event.objectType,
					event.objectId,
					event.objectName,
					event.source,
					event.result,
					event.branchId,
					event.changes.map((change) => change.field).join(" "),
				)
			)
				return false;
			return true;
		});
		// Newest first; insertion order breaks same-millisecond ties
		// so a later append always lists before an earlier one.
		const sorted = matched
			.map((event, index) => ({ event, index }))
			.sort(
				(a, b) =>
					b.event.timestamp - a.event.timestamp || b.index - a.index,
			)
			.map(({ event }) => event);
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

	/**
	 * Distinct filter values actually present in one tenant's trail,
	 * for the admin filter selects. Sources/results always list the
	 * full seeded enum so the UI select is never empty.
	 */
	options(tenantId: string): AuditFilterOptions {
		const modules = new Set<string>();
		const actions = new Set<string>();
		const objectTypes = new Set<string>();
		const actors = new Map<string, string | undefined>();
		for (const event of this.eventsFor(tenantId)) {
			if (event.module) modules.add(event.module);
			actions.add(event.action);
			objectTypes.add(event.objectType);
			if (!actors.has(event.actorId) || event.actorName) {
				actors.set(event.actorId, event.actorName);
			}
		}
		const sorted = (values: Set<string>) => [...values].sort();
		return {
			modules: sorted(modules),
			actions: sorted(actions),
			objectTypes: sorted(objectTypes),
			actors: [...actors.entries()]
				.map(([id, name]) => ({ id, name }))
				.sort((a, b) => a.id.localeCompare(b.id)),
			sources: [...AUDIT_SOURCES],
			results: [...AUDIT_RESULTS],
		};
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

	retentionStats(tenantId: string): AuditRetentionStats {
		const events = this.eventsFor(tenantId);
		const cold = events.filter((event) => event.tier === "cold").length;
		return {
			tenantId: tenantId.trim().toLowerCase(),
			policy: this.getRetentionPolicy(tenantId),
			total: events.length,
			hot: events.length - cold,
			cold,
		};
	}

	/**
	 * Retention sweep (AUD-06): events older than the tenant's hot window are
	 * marked tier 'cold' (archival storage). Events are never hard-deleted —
	 * the hash chain and full history stay verifiable. Returns how many
	 * events were newly marked cold. Pass tenantId to sweep one tenant only.
	 */
	applyRetention(now: number = Date.now(), tenantId?: string): number {
		let marked = 0;
		const tenants =
			tenantId !== undefined
				? [tenantId.trim().toLowerCase()]
				: [...this.byTenant.keys()];
		for (const key of tenants) {
			const policy = this.getRetentionPolicy(key);
			const cutoff = now - policy.hotRetentionDays * 24 * 60 * 60 * 1000;
			for (const event of this.eventsFor(key)) {
				if (event.tier === "hot" && event.timestamp < cutoff) {
					event.tier = "cold";
					marked += 1;
				}
			}
		}
		return marked;
	}
}
