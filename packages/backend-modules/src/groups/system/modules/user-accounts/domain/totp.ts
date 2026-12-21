import {
	createCipheriv,
	createDecipheriv,
	createHash,
	createHmac,
	randomBytes,
} from "node:crypto";

/**
 * TOTP MFA primitives (USR-05, RFC 6238 / RFC 4226, HMAC-SHA1, 30s step,
 * 6 digits — compatible with standard authenticator apps). Verification
 * needs the raw secret, so the account record persists it AES-256-GCM
 * encrypted (see encryptTotpSecret) alongside its SHA-256 hash; the raw
 * secret is shown to the user exactly once at enrolment. An earlier
 * design kept the secret only in a process-memory vault, which locked
 * every enrolled user out after the first API restart — never again.
 */
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(bytes: Buffer): string {
	let bits = 0;
	let value = 0;
	let output = "";
	for (const byte of bytes) {
		value = (value << 8) | byte;
		bits += 8;
		while (bits >= 5) {
			output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
			bits -= 5;
		}
	}
	if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
	return output;
}

export function base32Decode(text: string): Buffer {
	const clean = text.toUpperCase().replace(/=+$/, "").replace(/\s/g, "");
	let bits = 0;
	let value = 0;
	const bytes: number[] = [];
	for (const char of clean) {
		const index = BASE32_ALPHABET.indexOf(char);
		if (index < 0)
			throw new RangeError(`Invalid base32 character: ${char}`);
		value = (value << 5) | index;
		bits += 5;
		if (bits >= 8) {
			bytes.push((value >>> (bits - 8)) & 0xff);
			bits -= 8;
		}
	}
	return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
	return base32Encode(randomBytes(20));
}

export function hashTotpSecret(secret: string): string {
	return createHash("sha256").update(secret).digest("hex");
}

export function generateTotp(
	secret: string,
	timestamp: number = Date.now(),
	periodSeconds = 30,
	digits = 6,
): string {
	const counter = Math.floor(timestamp / 1000 / periodSeconds);
	const counterBuffer = Buffer.alloc(8);
	counterBuffer.writeBigUInt64BE(BigInt(counter));
	const hmac = createHmac("sha1", base32Decode(secret))
		.update(counterBuffer)
		.digest();
	const offset = hmac[hmac.length - 1]! & 0x0f;
	const binary =
		((hmac[offset]! & 0x7f) << 24) |
		((hmac[offset + 1]! & 0xff) << 16) |
		((hmac[offset + 2]! & 0xff) << 8) |
		(hmac[offset + 3]! & 0xff);
	return String(binary % 10 ** digits).padStart(digits, "0");
}

/** Accepts the current step plus one step either side for clock drift. */
export function verifyTotp(
	secret: string,
	code: string,
	timestamp: number = Date.now(),
): boolean {
	if (typeof code !== "string") return false;
	const normalized = code.replace(/\s/g, "");
	if (!/^\d{6}$/.test(normalized)) return false;
	for (const drift of [-1, 0, 1]) {
		if (generateTotp(secret, timestamp + drift * 30_000) === normalized)
			return true;
	}
	return false;
}

export function generateRecoveryCodes(count = 8): string[] {
	const codes: string[] = [];
	for (let i = 0; i < count; i += 1) {
		const raw = randomBytes(4).toString("hex").toUpperCase();
		codes.push(`${raw.slice(0, 4)}-${raw.slice(4)}`);
	}
	return codes;
}

export function hashRecoveryCode(code: string): string {
	return createHash("sha256")
		.update(
			(typeof code === "string" ? code : "")
				.toUpperCase()
				.replace(/[-\s]/g, ""),
		)
		.digest("hex");
}

/**
 * At-rest encryption for the TOTP secret (AES-256-GCM).
 *
 * Key: MER_MFA_SECRET_KEY, 32 bytes as base64 (`openssl rand -base64 32`)
 * or hex. The ciphertext is bound to the account id via GCM AAD, so a
 * ciphertext copied onto another account record will not decrypt.
 *
 * Production (NODE_ENV=production) without a valid key refuses to
 * enrol: silently storing an unrecoverable or plaintext secret is how
 * lockouts happen. Outside production a fixed, publicly-known dev key
 * is derived so local/test enrolment works with zero setup — it
 * protects nothing and must never be relied on with real data.
 */
export class MfaSecretKeyError extends Error {}

function mfaSecretKey(): Buffer {
	const configured = process.env.MER_MFA_SECRET_KEY?.trim();
	if (configured) {
		const key = /^[0-9a-fA-F]{64}$/.test(configured)
			? Buffer.from(configured, "hex")
			: Buffer.from(configured, "base64");
		if (key.length !== 32) {
			throw new MfaSecretKeyError(
				"MER_MFA_SECRET_KEY must decode to 32 bytes (base64 or hex); generate one with: openssl rand -base64 32",
			);
		}
		return key;
	}
	if (process.env.NODE_ENV === "production") {
		throw new MfaSecretKeyError(
			"MER_MFA_SECRET_KEY is not set: refusing MFA enrolment in production without an encryption key (generate one with: openssl rand -base64 32)",
		);
	}
	return createHash("sha256")
		.update("mer-dev-mfa-secret-key-do-not-use-in-production")
		.digest();
}

/** Encrypt for storage on the account record: v1.<iv>.<tag>.<ciphertext> (base64url). */
export function encryptTotpSecret(secret: string, accountId: string): string {
	const iv = randomBytes(12);
	const cipher = createCipheriv("aes-256-gcm", mfaSecretKey(), iv);
	cipher.setAAD(Buffer.from(accountId, "utf8"));
	const ciphertext = Buffer.concat([
		cipher.update(secret, "utf8"),
		cipher.final(),
	]);
	return [
		"v1",
		iv.toString("base64url"),
		cipher.getAuthTag().toString("base64url"),
		ciphertext.toString("base64url"),
	].join(".");
}

/**
 * Decrypt a stored secret. Returns undefined for missing/malformed
 * ciphertext, wrong key, or missing production key — callers treat
 * that as "TOTP unavailable" (recovery code / operator reset remain),
 * never as a successful verification.
 */
export function decryptTotpSecret(
	ciphertext: string | undefined,
	accountId: string,
): string | undefined {
	if (!ciphertext) return undefined;
	try {
		const [version, iv, tag, data] = ciphertext.split(".");
		if (version !== "v1" || !iv || !tag || !data) return undefined;
		const decipher = createDecipheriv(
			"aes-256-gcm",
			mfaSecretKey(),
			Buffer.from(iv, "base64url"),
		);
		decipher.setAAD(Buffer.from(accountId, "utf8"));
		decipher.setAuthTag(Buffer.from(tag, "base64url"));
		return Buffer.concat([
			decipher.update(Buffer.from(data, "base64url")),
			decipher.final(),
		]).toString("utf8");
	} catch {
		return undefined;
	}
}
