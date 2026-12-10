import {
	ApiError,
	DEFAULT_MAX_STRING_LENGTH,
	hasControlChars,
	sanitizeText,
} from "./api-standard";

/**
 * Input validation standard (ARCH-03): every user-supplied value is
 * checked at the service boundary and ALL field errors are reported
 * together, so a form with 10 wrong fields gets 10 messages in one
 * 400 response instead of failing one field at a time (or worse,
 * reaching the store). Messages are Vietnamese, matching the admin UI.
 *
 * Error shape: ApiError code VALIDATION_FAILED, status 400,
 * details = { fields: [{ field, code, message }] }.
 */
export interface FieldError {
	field: string;
	code: string;
	message: string;
}

/** Shared input ceilings; every helper accepts per-call overrides. */
export const VALIDATION_LIMITS = {
	maxStringLength: DEFAULT_MAX_STRING_LENGTH,
	maxArrayLength: 1_000,
	maxObjectDepth: 10,
	maxObjectKeys: 500,
	maxFieldErrors: 200,
} as const;

/** Keys that must never be copied from client input into a plain object. */
export const DANGEROUS_KEYS: ReadonlySet<string> = new Set([
	"__proto__",
	"constructor",
	"prototype",
]);

export function isDangerousKey(key: unknown): boolean {
	return typeof key === "string" && DANGEROUS_KEYS.has(key);
}

function fieldError(field: string, code: string, message: string): FieldError {
	return {
		field: sanitizeText(field, 200) || "field",
		code: sanitizeText(code, 64) || "INVALID",
		message: sanitizeText(message, 500),
	};
}

export class ValidationError extends ApiError {
	readonly fields: FieldError[];

	constructor(fields: FieldError[]) {
		const safe = (Array.isArray(fields) ? fields : [])
			.slice(0, VALIDATION_LIMITS.maxFieldErrors)
			.map((f) => fieldError(f?.field, f?.code, f?.message));
		super(
			"VALIDATION_FAILED",
			safe.map((f) => f.message).join("; ") || "Dữ liệu không hợp lệ",
			400,
			{ fields: safe },
		);
		this.name = "ValidationError";
		this.fields = safe;
	}
}

/** Collects field errors and throws them together. */
export class FieldValidator {
	private readonly errors: FieldError[] = [];

	add(field: string, code: string, message: string): this {
		if (this.errors.length < VALIDATION_LIMITS.maxFieldErrors) {
			this.errors.push(fieldError(field, code, message));
		}
		return this;
	}

	/** Runs a check; a ValidationError from it is merged, not thrown. */
	check(run: () => void): this {
		try {
			run();
		} catch (error) {
			if (error instanceof ValidationError) {
				this.errors.push(...error.fields);
			} else {
				throw error;
			}
		}
		return this;
	}

	get hasErrors(): boolean {
		return this.errors.length > 0;
	}

	throwIfInvalid(): void {
		if (this.errors.length > 0) throw new ValidationError(this.errors);
	}
}

const EMAIL_PATTERN =
	/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export function isValidEmail(value: unknown): value is string {
	if (typeof value !== "string") return false;
	const email = value.trim();
	if (email.length === 0 || email.length > 254) return false;
	if (hasControlChars(email) || /\s/.test(email)) return false;
	const at = email.lastIndexOf("@");
	const local = email.slice(0, at);
	// RFC 5321 local-part ceiling + no leading/trailing/consecutive dots.
	if (local.length === 0 || local.length > 64) return false;
	if (local.startsWith(".") || local.endsWith(".") || local.includes(".."))
		return false;
	return EMAIL_PATTERN.test(email);
}

/** Returns the normalized (trimmed, lowercased) email or throws. */
export function assertEmail(value: unknown, field = "email"): string {
	if (typeof value !== "string" || value.trim().length === 0) {
		throw new ValidationError([
			{ field, code: "REQUIRED", message: `${field} là bắt buộc` },
		]);
	}
	if (!isValidEmail(value)) {
		throw new ValidationError([
			{
				field,
				code: "INVALID_EMAIL",
				message: `${field} không đúng định dạng email (ví dụ: ten@congty.vn)`,
			},
		]);
	}
	return value.trim().toLowerCase();
}

/**
 * Vietnamese mobile numbers: 0[35789] + 8 digits, or the +84 form.
 * Spaces, dots and dashes are tolerated as separators. Returns the
 * normalized national form (0xxxxxxxxx) or throws — a short, long,
 * landline-prefix or text value is rejected with a specific message.
 */
export function assertPhoneVN(value: unknown, field = "phone"): string {
	if (typeof value !== "string" || value.trim().length === 0) {
		throw new ValidationError([
			{ field, code: "REQUIRED", message: `${field} là bắt buộc` },
		]);
	}
	if (value.length > 32) {
		throw new ValidationError([
			{
				field,
				code: "INVALID_PHONE_LENGTH",
				message: `${field} phải có đúng 10 chữ số`,
			},
		]);
	}
	const compact = value.replace(/[\s.\-()]/g, "");
	const national = compact.startsWith("+84")
		? `0${compact.slice(3)}`
		: compact.startsWith("84") && compact.length === 11
			? `0${compact.slice(2)}`
			: compact;
	if (!/^\d+$/.test(national)) {
		throw new ValidationError([
			{
				field,
				code: "INVALID_PHONE",
				message: `${field} chỉ được chứa chữ số (ví dụ: 0901234567)`,
			},
		]);
	}
	if (national.length !== 10) {
		throw new ValidationError([
			{
				field,
				code: "INVALID_PHONE_LENGTH",
				message: `${field} phải có đúng 10 chữ số, đang có ${national.length}`,
			},
		]);
	}
	if (!/^0[35789]/.test(national)) {
		throw new ValidationError([
			{
				field,
				code: "INVALID_PHONE_PREFIX",
				message: `${field} không phải số di động Việt Nam hợp lệ (bắt đầu 03/05/07/08/09)`,
			},
		]);
	}
	return national;
}

/** Optional phone: undefined/empty passes, anything else must be valid. */
export function assertOptionalPhoneVN(
	value: unknown,
	field = "phone",
): string | undefined {
	if (value === undefined || value === null || value === "") return undefined;
	return assertPhoneVN(value, field);
}

/** Optional email: undefined/empty passes, anything else must be valid. */
export function assertOptionalEmail(
	value: unknown,
	field = "email",
): string | undefined {
	if (value === undefined || value === null || value === "") return undefined;
	return assertEmail(value, field);
}

export function assertString(
	value: unknown,
	field: string,
	options: {
		minLength?: number;
		maxLength?: number;
		allowControlChars?: boolean;
	} = {},
): string {
	if (typeof value !== "string" || value.trim().length === 0) {
		throw new ValidationError([
			{ field, code: "REQUIRED", message: `${field} là bắt buộc` },
		]);
	}
	const trimmed = value.trim();
	if (options.minLength !== undefined && trimmed.length < options.minLength) {
		throw new ValidationError([
			{
				field,
				code: "TOO_SHORT",
				message: `${field} phải có ít nhất ${options.minLength} ký tự`,
			},
		]);
	}
	const maxLength = options.maxLength ?? VALIDATION_LIMITS.maxStringLength;
	if (trimmed.length > maxLength) {
		throw new ValidationError([
			{
				field,
				code: "TOO_LONG",
				message: `${field} tối đa ${maxLength} ký tự, đang có ${trimmed.length}`,
			},
		]);
	}
	if (!options.allowControlChars && hasControlChars(trimmed)) {
		throw new ValidationError([
			{
				field,
				code: "INVALID_CHARS",
				message: `${field} chứa ký tự điều khiển không hợp lệ`,
			},
		]);
	}
	return trimmed;
}

export function assertNumber(
	value: unknown,
	field: string,
	options: { min?: number; max?: number; integer?: boolean } = {},
): number {
	if (typeof value !== "number" || !Number.isFinite(value)) {
		throw new ValidationError([
			{
				field,
				code: "INVALID_NUMBER",
				message: `${field} phải là số hợp lệ`,
			},
		]);
	}
	if (
		!Number.isSafeInteger(Math.trunc(value)) ||
		Math.abs(value) > Number.MAX_SAFE_INTEGER
	) {
		throw new ValidationError([
			{
				field,
				code: "OUT_OF_RANGE",
				message: `${field} vượt quá khoảng số an toàn`,
			},
		]);
	}
	if (options.integer && !Number.isInteger(value)) {
		throw new ValidationError([
			{
				field,
				code: "NOT_INTEGER",
				message: `${field} phải là số nguyên`,
			},
		]);
	}
	if (options.min !== undefined && value < options.min) {
		throw new ValidationError([
			{
				field,
				code: "TOO_SMALL",
				message: `${field} phải lớn hơn hoặc bằng ${options.min}`,
			},
		]);
	}
	if (options.max !== undefined && value > options.max) {
		throw new ValidationError([
			{
				field,
				code: "TOO_LARGE",
				message: `${field} phải nhỏ hơn hoặc bằng ${options.max}`,
			},
		]);
	}
	return value;
}

export function assertEnum<T extends string>(
	value: unknown,
	field: string,
	allowed: readonly T[],
): T {
	if (typeof value !== "string" || !allowed.includes(value as T)) {
		throw new ValidationError([
			{
				field,
				code: "INVALID_ENUM",
				message: `${field} phải là một trong: ${allowed.slice(0, 50).join(", ")}`,
			},
		]);
	}
	return value as T;
}

/**
 * Reports every missing required field at once (a 10-field form
 * missing 3 fields gets all 3 messages in one response).
 */
export function assertRequiredFields(
	input: Record<string, unknown> | null | undefined,
	fields: readonly string[],
): void {
	const validator = new FieldValidator();
	const source =
		input !== null && typeof input === "object" && !Array.isArray(input)
			? input
			: null;
	for (const field of (Array.isArray(fields) ? fields : []).slice(0, 500)) {
		const value = source?.[field];
		if (
			value === undefined ||
			value === null ||
			(typeof value === "string" && value.trim().length === 0)
		) {
			validator.add(field, "REQUIRED", `${field} là bắt buộc`);
		}
	}
	validator.throwIfInvalid();
}

const IDENTIFIER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Machine identifier (code/SKU/external id): ASCII letters, digits and
 * `._:-`, never control characters, quotes or whitespace — so it is safe
 * in URLs, headers, log lines and SQL parameters alike.
 */
export function assertIdentifier(
	value: unknown,
	field: string,
	options: { maxLength?: number } = {},
): string {
	const maxLength = options.maxLength ?? 128;
	if (
		typeof value !== "string" ||
		value.trim().length === 0 ||
		value.trim().length > maxLength ||
		!IDENTIFIER_PATTERN.test(value.trim())
	) {
		throw new ValidationError([
			{
				field,
				code: "INVALID_IDENTIFIER",
				message: `${field} chỉ được chứa chữ, số và . _ : - (tối đa ${maxLength} ký tự)`,
			},
		]);
	}
	return value.trim();
}

/** URL slug: lowercase ASCII words joined by single dashes. */
export function assertSlug(
	value: unknown,
	field: string,
	options: { maxLength?: number } = {},
): string {
	const maxLength = options.maxLength ?? 200;
	if (
		typeof value !== "string" ||
		value.length === 0 ||
		value.length > maxLength ||
		!SLUG_PATTERN.test(value)
	) {
		throw new ValidationError([
			{
				field,
				code: "INVALID_SLUG",
				message: `${field} phải là slug chữ thường, số và dấu gạch ngang (tối đa ${maxLength} ký tự)`,
			},
		]);
	}
	return value;
}

export function isValidSlug(value: unknown): value is string {
	return (
		typeof value === "string" &&
		value.length <= 200 &&
		SLUG_PATTERN.test(value)
	);
}

/**
 * Absolute URL, http/https only by default: `javascript:`, `data:`,
 * `file:` and friends are rejected unless explicitly allow-listed, and
 * embedded credentials (`https://user:pass@host`) are always refused so
 * secrets never ride along in stored/echoed URLs. Returns the
 * normalized href.
 */
export function assertUrl(
	value: unknown,
	field: string,
	options: { protocols?: readonly string[]; maxLength?: number } = {},
): string {
	const fail = (): never => {
		throw new ValidationError([
			{
				field,
				code: "INVALID_URL",
				message: `${field} phải là URL http/https hợp lệ`,
			},
		]);
	};
	if (typeof value !== "string" || value.trim().length === 0) fail();
	const raw = (value as string).trim();
	if (raw.length > (options.maxLength ?? 2_048)) fail();
	if (hasControlChars(raw) || /\s/.test(raw)) fail();
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return fail();
	}
	const protocols = options.protocols ?? ["http:", "https:"];
	if (!protocols.includes(url.protocol)) fail();
	if (url.username || url.password) fail();
	if (
		(url.protocol === "http:" || url.protocol === "https:") &&
		!url.hostname
	)
		fail();
	return url.href;
}

export function isValidHttpUrl(value: unknown): value is string {
	try {
		assertUrl(value, "url");
		return true;
	} catch {
		return false;
	}
}

export function assertBoolean(value: unknown, field: string): boolean {
	if (typeof value !== "boolean") {
		throw new ValidationError([
			{
				field,
				code: "INVALID_BOOLEAN",
				message: `${field} phải là boolean`,
			},
		]);
	}
	return value;
}

/** Array with a hard size ceiling so one request cannot allocate unboundedly. */
export function assertArray<T = unknown>(
	value: unknown,
	field: string,
	options: { minLength?: number; maxLength?: number } = {},
): T[] {
	if (!Array.isArray(value)) {
		throw new ValidationError([
			{ field, code: "INVALID_ARRAY", message: `${field} phải là mảng` },
		]);
	}
	const maxLength = options.maxLength ?? VALIDATION_LIMITS.maxArrayLength;
	if (value.length > maxLength) {
		throw new ValidationError([
			{
				field,
				code: "TOO_MANY_ITEMS",
				message: `${field} tối đa ${maxLength} phần tử, đang có ${value.length}`,
			},
		]);
	}
	if (options.minLength !== undefined && value.length < options.minLength) {
		throw new ValidationError([
			{
				field,
				code: "TOO_FEW_ITEMS",
				message: `${field} cần ít nhất ${options.minLength} phần tử`,
			},
		]);
	}
	return value as T[];
}

/**
 * Deep structural guard for client-supplied JSON: rejects dangerous
 * keys (`__proto__`/`constructor`/`prototype` at any depth — prototype
 * pollution), nesting deeper than maxDepth, oversized arrays/objects,
 * over-long strings and circular references. Every violation found is
 * reported together. Returns the value unchanged when clean; callers
 * still validate individual fields afterwards.
 */
export function assertSafeObject<T = Record<string, unknown>>(
	value: unknown,
	field: string,
	options: {
		maxDepth?: number;
		maxArrayLength?: number;
		maxKeys?: number;
		maxStringLength?: number;
	} = {},
): T {
	const maxDepth = options.maxDepth ?? VALIDATION_LIMITS.maxObjectDepth;
	const maxArrayLength =
		options.maxArrayLength ?? VALIDATION_LIMITS.maxArrayLength;
	const maxKeys = options.maxKeys ?? VALIDATION_LIMITS.maxObjectKeys;
	const maxStringLength =
		options.maxStringLength ?? VALIDATION_LIMITS.maxStringLength;
	const validator = new FieldValidator();
	if (value === null || typeof value !== "object" || Array.isArray(value)) {
		throw new ValidationError([
			{
				field,
				code: "INVALID_OBJECT",
				message: `${field} phải là object`,
			},
		]);
	}
	const seen = new Set<object>();
	const walk = (node: unknown, path: string, depth: number): void => {
		if (typeof node === "string") {
			if (node.length > maxStringLength) {
				validator.add(
					path,
					"TOO_LONG",
					`${path} tối đa ${maxStringLength} ký tự`,
				);
			}
			return;
		}
		if (node === null || typeof node !== "object") return;
		if (depth > maxDepth) {
			validator.add(
				path,
				"TOO_DEEP",
				`${path} lồng nhau quá ${maxDepth} cấp`,
			);
			return;
		}
		if (seen.has(node)) {
			validator.add(path, "CIRCULAR", `${path} chứa tham chiếu vòng`);
			return;
		}
		seen.add(node);
		if (Array.isArray(node)) {
			if (node.length > maxArrayLength) {
				validator.add(
					path,
					"TOO_MANY_ITEMS",
					`${path} tối đa ${maxArrayLength} phần tử`,
				);
			} else {
				node.forEach((item, index) =>
					walk(item, `${path}[${index}]`, depth + 1),
				);
			}
		} else {
			const entries = Object.entries(node as Record<string, unknown>);
			if (entries.length > maxKeys) {
				validator.add(
					path,
					"TOO_MANY_KEYS",
					`${path} tối đa ${maxKeys} khóa`,
				);
			}
			for (const [key, child] of entries) {
				if (isDangerousKey(key)) {
					validator.add(
						`${path}.${key}`,
						"DANGEROUS_KEY",
						`${path}.${key} là khóa không được phép`,
					);
					continue;
				}
				walk(child, `${path}.${key}`, depth + 1);
			}
		}
		seen.delete(node);
	};
	walk(value, field, 1);
	validator.throwIfInvalid();
	return value as T;
}
