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
	if (typeof value !== "string") return "";
	const bounded = value.length > 10_000 ? value.slice(0, 10_000) : value;
	return bounded
		.replace(BEARER_PATTERN, "Bearer [REDACTED]")
		.replace(CARD_NUMBER_PATTERN, REDACTED);
}

/**
 * Deep-redacts a log/trace field bag. Any value under a sensitive key is
 * replaced wholesale; strings elsewhere are scanned for card numbers and
 * bearer tokens. Never log raw tokens, payment data or customer PII.
 */
const MAX_REDACT_DEPTH = 10;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function redactValue(value: unknown, key?: string): unknown {
	return redactInner(value, key, 0, new WeakSet());
}

function redactInner(
	value: unknown,
	key: string | undefined,
	depth: number,
	seen: WeakSet<object>,
): unknown {
	if (key !== undefined && isSensitiveKey(key)) return REDACTED;
	if (typeof value === "string") return redactText(value);
	if (value === null || typeof value !== "object") return value;
	// Hostile/deep/circular structures must never crash logging.
	if (depth > MAX_REDACT_DEPTH) return REDACTED;
	if (seen.has(value)) return REDACTED;
	seen.add(value);
	try {
		if (Array.isArray(value)) {
			return value
				.slice(0, 1_000)
				.map((item) => redactInner(item, undefined, depth + 1, seen));
		}
		const out: Record<string, unknown> = {};
		for (const [childKey, childValue] of Object.entries(
			value as Record<string, unknown>,
		).slice(0, 500)) {
			const redacted = DANGEROUS_KEYS.has(childKey)
				? REDACTED
				: redactInner(childValue, childKey, depth + 1, seen);
			// defineProperty: plain assignment of "__proto__" would mutate
			// the prototype instead of creating an own property.
			Object.defineProperty(out, childKey, {
				value: redacted,
				enumerable: true,
				writable: true,
				configurable: true,
			});
		}
		return out;
	} finally {
		seen.delete(value);
	}
}

export function redactRecord(
	fields: Record<string, unknown>,
): Record<string, unknown> {
	return redactValue(fields) as Record<string, unknown>;
}
