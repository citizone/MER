import { REDACTED } from "../observability/redaction";

export { REDACTED };

/** Storage tier for retention: hot = fast query path, cold = archived. */
export type AuditTier = "hot" | "cold";

/** Surface the action came from (admin UI, raw API, POS, storefront, ...). */
export type AuditSource =
	"admin" | "api" | "pos" | "storefront" | "system" | "seed" | "job";

export const AUDIT_SOURCES: readonly AuditSource[] = [
	"admin",
	"api",
	"pos",
	"storefront",
	"system",
	"seed",
	"job",
];

export function isAuditSource(value: unknown): value is AuditSource {
	return (
		typeof value === "string" &&
		(AUDIT_SOURCES as readonly string[]).includes(value)
	);
}

/**
 * Sources an HTTP client may declare for itself (x-mer-source).
 * "system" / "seed" / "job" are reserved for in-process callers that
 * set the source directly in code; honouring them from a request
 * header would let any client forge internal-looking audit entries.
 */
export const CLIENT_AUDIT_SOURCES: readonly AuditSource[] = [
	"admin",
	"api",
	"pos",
	"storefront",
];

export function isClientAuditSource(value: unknown): value is AuditSource {
	return (
		typeof value === "string" &&
		(CLIENT_AUDIT_SOURCES as readonly string[]).includes(value)
	);
}

/** Whether the audited action was allowed through or refused. */
export type AuditResult = "allowed" | "denied";

export const AUDIT_RESULTS: readonly AuditResult[] = ["allowed", "denied"];

export function isAuditResult(value: unknown): value is AuditResult {
	return value === "allowed" || value === "denied";
}

export interface FieldChange {
	field: string;
	from: unknown;
	to: unknown;
}

/**
 * One immutable audit record (AUD-01). Events are append-only: the store
 * exposes no update or delete operation, and each event links to the
 * previous event of the same tenant through a hash chain (AUD-05).
 * `before`/`after` snapshots are stored redacted; `changes` is the
 * field-level diff between them.
 */
export interface AuditEvent {
	id: string;
	tenantId: string;
	actorId: string;
	/** Display name of the actor at action time, when known. */
	actorName?: string;
	actorRoles?: string[];
	/** Permission set the actor held at action time. */
	actorPermissions?: string[];
	/** Branch the action was scoped to, when known. */
	branchId?: string;
	source?: AuditSource;
	ip?: string;
	userAgent?: string;
	result?: AuditResult;
	/** Owning module slug (e.g. "catalog"), when known. */
	module?: string;
	/** Human-readable name of the audited record, when known. */
	objectName?: string;
	/** For permission grants: who granted (actorId is the grantee). */
	grantedById?: string;
	action: string;
	objectType: string;
	objectId: string;
	requestId?: string;
	correlationId?: string;
	/** Epoch milliseconds. */
	timestamp: number;
	before?: Record<string, unknown>;
	after?: Record<string, unknown>;
	changes: FieldChange[];
	metadata?: Record<string, unknown>;
	prevHash: string;
	hash: string;
	tier: AuditTier;
}

export interface AuditEventInput {
	id?: string;
	tenantId: string;
	actorId: string;
	actorName?: string;
	actorRoles?: string[];
	actorPermissions?: string[];
	branchId?: string;
	source?: AuditSource;
	ip?: string;
	userAgent?: string;
	result?: AuditResult;
	module?: string;
	objectName?: string;
	grantedById?: string;
	action: string;
	objectType: string;
	objectId: string;
	requestId?: string;
	correlationId?: string;
	timestamp?: number;
	before?: Record<string, unknown>;
	after?: Record<string, unknown>;
	metadata?: Record<string, unknown>;
}

export interface AuditAlert {
	tenantId: string;
	eventId: string;
	action: string;
	actorId: string;
	objectType: string;
	objectId: string;
	timestamp: number;
}

/** Destination for sensitive-action alerts (AUD-07); e.g. a webhook or queue. */
export interface AlertSink {
	notify(alert: AuditAlert): void;
}

/** Alert sink that keeps alerts in memory; used in tests and local dev. */
export class InMemoryAlertSink implements AlertSink {
	readonly alerts: AuditAlert[] = [];

	notify(alert: AuditAlert): void {
		this.alerts.push({ ...alert });
	}
}

/**
 * Actions that always raise an alert when recorded (AUD-07): data exports,
 * permission changes, destructive deletes and failed logins.
 */
export const SENSITIVE_ACTIONS: ReadonlySet<string> = new Set([
	"data.export",
	"permission.change",
	"permission.granted",
	"permission.revoked",
	"record.delete",
	"auth.login_failed",
]);

export function isSensitiveAction(action: string): boolean {
	const normalized = action.trim().toLowerCase();
	if (SENSITIVE_ACTIONS.has(normalized)) return true;
	return (
		normalized.endsWith(".export") ||
		normalized.includes("permission") ||
		normalized.endsWith(".delete") ||
		normalized.includes("login_failed") ||
		normalized.includes("login-failed")
	);
}
