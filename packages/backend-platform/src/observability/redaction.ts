const SENSITIVE_KEY_PATTERN =
    /(token|secret|password|passwd|authorization|cookie|api[-_]?key|card|pan|cvv|cvc|payment|bank[-_]?account|otp)/i;
const CARD_NUMBER_PATTERN = /\b(?:\d[ -]?){13,19}\b/g;
const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9._-]+/gi;

export const REDACTED = "[REDACTED]";

export function isSensitiveKey(key: string): boolean {
    return SENSITIVE_KEY_PATTERN.test(key);
}

/** Masks card-like digit sequences and bearer tokens inside free text. */
export function redactText(value: string): string {
    return value
        .replace(BEARER_PATTERN, "Bearer [REDACTED]")
        .replace(CARD_NUMBER_PATTERN, REDACTED);
}

/**
 * Deep-redacts a log/trace field bag. Any value under a sensitive key is
 * replaced wholesale; strings elsewhere are scanned for card numbers and
 * bearer tokens. Never log raw tokens, payment data or customer PII.
 */
export function redactValue(value: unknown, key?: string): unknown {
    if (key !== undefined && isSensitiveKey(key)) return REDACTED;
    if (typeof value === "string") return redactText(value);
    if (Array.isArray(value)) return value.map((item) => redactValue(item));
    if (value !== null && typeof value === "object") {
        const out: Record<string, unknown> = {};
        for (const [childKey, childValue] of Object.entries(
            value as Record<string, unknown>,
        )) {
            out[childKey] = redactValue(childValue, childKey);
        }
        return out;
    }
    return value;
}

export function redactRecord(
    fields: Record<string, unknown>,
): Record<string, unknown> {
    return redactValue(fields) as Record<string, unknown>;
}
