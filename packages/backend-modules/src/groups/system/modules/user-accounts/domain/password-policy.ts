import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { matchesSearch } from "@mer/backend-platform/src/text-normalize";
import type { PasswordCredential, UserAccount } from "./account";

/**
 * Password policy (USR-04): minimum length and character-class strength,
 * a blocklist of common weak passwords, and reuse prevention across the
 * current password plus the last 5 previous passwords.
 */
export const MIN_PASSWORD_LENGTH = 10;
export const PASSWORD_HISTORY_LIMIT = 5;

/** USR-09 sign-in lockout: failed verifications before the lock, and its length. */
export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;

const COMMON_PASSWORDS: ReadonlySet<string> = new Set([
	"password",
	"password1",
	"password123",
	"1234567890",
	"123456789a",
	"qwerty1234",
	"qwertyuiop",
	"letmein123",
	"admin12345",
	"iloveyou12",
	"welcome123",
	"changeme12",
	"mer1234567",
	"vietnam123",
]);

export interface PasswordPolicyResult {
	valid: boolean;
	errors: string[];
}

export const MAX_PASSWORD_LENGTH = 256;

export function validatePassword(
	password: string,
	context?: { email?: string },
): PasswordPolicyResult {
	const text = typeof password === "string" ? password : "";
	const errors: string[] = [];
	if (text.length < MIN_PASSWORD_LENGTH) {
		errors.push(
			`Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
		);
	}
	if (text.length > MAX_PASSWORD_LENGTH) {
		errors.push(
			`Password must be at most ${MAX_PASSWORD_LENGTH} characters`,
		);
	}
	const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter(
		(pattern) => pattern.test(text),
	).length;
	if (classes < 3)
		errors.push(
			"Password must mix at least 3 of: lowercase, uppercase, digit, symbol",
		);
	if (COMMON_PASSWORDS.has(text.toLowerCase()))
		errors.push("Password is too common");
	const localPart = (typeof context?.email === "string" ? context.email : "")
		.split("@")[0]
		?.toLowerCase();
	if (
		localPart &&
		localPart.length >= 3 &&
		matchesSearch(localPart, text)
	) {
		errors.push("Password must not contain the email name");
	}
	return { valid: errors.length === 0, errors };
}

export function hashPassword(password: string): PasswordCredential {
	const salt = randomBytes(16).toString("hex");
	const hash = scryptSync(password, salt, 32).toString("hex");
	return { salt, hash };
}

export function verifyPassword(
	password: string,
	credential: PasswordCredential,
): boolean {
	const candidate = scryptSync(password, credential.salt, 32);
	const expected = Buffer.from(credential.hash, "hex");
	return (
		candidate.length === expected.length &&
		timingSafeEqual(candidate, expected)
	);
}

/** True when the password matches the current one or any of the last 5. */
export function isPasswordReused(
	account: UserAccount,
	password: string,
): boolean {
	const credentials = [account.password, ...account.passwordHistory].filter(
		(credential): credential is PasswordCredential =>
			credential !== undefined,
	);
	return credentials.some((credential) =>
		verifyPassword(password, credential),
	);
}
