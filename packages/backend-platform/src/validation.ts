import { ApiError } from "./api-standard";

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

export class ValidationError extends ApiError {
	readonly fields: FieldError[];

	constructor(fields: FieldError[]) {
		super(
			"VALIDATION_FAILED",
			fields.map((f) => f.message).join("; "),
			400,
			{ fields },
		);
		this.name = "ValidationError";
		this.fields = fields;
	}
}

/** Collects field errors and throws them together. */
export class FieldValidator {
	private readonly errors: FieldError[] = [];

	add(field: string, code: string, message: string): this {
		this.errors.push({ field, code, message });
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
	return (
		typeof value === "string" &&
		value.trim().length <= 254 &&
		EMAIL_PATTERN.test(value.trim())
	);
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
	options: { minLength?: number; maxLength?: number } = {},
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
	if (options.maxLength !== undefined && trimmed.length > options.maxLength) {
		throw new ValidationError([
			{
				field,
				code: "TOO_LONG",
				message: `${field} tối đa ${options.maxLength} ký tự, đang có ${trimmed.length}`,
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
				message: `${field} phải là một trong: ${allowed.join(", ")}`,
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
	for (const field of fields) {
		const value = input?.[field];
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
