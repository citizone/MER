import { REDACTED } from "../observability/redaction";

export { REDACTED };

/** Storage tier for retention: hot = fast query path, cold = archived. */
export type AuditTier = "hot" | "cold";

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
