import {
    REDACTED,
    isSensitiveKey,
    redactText,
} from "../observability/redaction";
import type { FieldChange } from "./audit-event";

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

function deepEqual(a: unknown, b: unknown): boolean {
    if (Object.is(a, b)) return true;
    if (typeof a !== typeof b) return false;
    if (a !== null && b !== null && typeof a === "object")
        return stableStringify(a) === stableStringify(b);
    return false;
}

function presentValue(field: string, value: unknown): unknown {
    if (value === undefined) return undefined;
    if (isSensitiveKey(field)) return REDACTED;
    if (typeof value === "string") return redactText(value);
    return value;
}

/**
 * Field-level diff between two snapshots (AUD-02). Returns one entry per
 * changed top-level field, sorted by field name. Values under sensitive
 * keys (password, token, card, ...) are replaced with [REDACTED] and free
 * text is scanned for card numbers / bearer tokens, so a diff can be shown
 * in the audit UI without leaking secrets.
 */
export function diffObjects(
    before: Record<string, unknown> | undefined,
    after: Record<string, unknown> | undefined,
): FieldChange[] {
    const from = before ?? {};
    const to = after ?? {};
    const fields = [
        ...new Set([...Object.keys(from), ...Object.keys(to)]),
    ].sort();
    const changes: FieldChange[] = [];
    for (const field of fields) {
        if (!deepEqual(from[field], to[field])) {
            changes.push({
                field,
                from: presentValue(field, from[field]),
                to: presentValue(field, to[field]),
            });
        }
    }
    return changes;
}
