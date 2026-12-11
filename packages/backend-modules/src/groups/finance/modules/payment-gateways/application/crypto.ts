import {
	createCipheriv,
	createDecipheriv,
	createHash,
	createHmac,
	randomBytes,
	timingSafeEqual,
} from "node:crypto";
import { ApiError } from "@mer/backend-platform";

/**
 * Credential encryption at rest: AES-256-GCM with MER_PAYMENTS_SECRET_KEY
 * (32 bytes, base64 or hex — `openssl rand -base64 32`). Production
 * without a valid key refuses to store secrets (503
 * PAYMENT_SECRET_KEY_REQUIRED) rather than persisting plaintext.
 * Outside production a fixed, publicly-known dev key is derived so
 * local/test flows work with zero setup; it protects nothing.
 * AAD binds each ciphertext to org + connection + provider.
 */
function paymentsSecretKey(): Buffer {
	const configured = process.env.MER_PAYMENTS_SECRET_KEY?.trim();
	if (configured) {
		const key = /^[0-9a-fA-F]{64}$/.test(configured)
			? Buffer.from(configured, "hex")
			: Buffer.from(configured, "base64");
		if (key.length !== 32) {
			throw new ApiError(
				"PAYMENT_SECRET_KEY_REQUIRED",
				"MER_PAYMENTS_SECRET_KEY must decode to 32 bytes (base64 or hex)",
				503,
			);
		}
		return key;
	}
	if (process.env.NODE_ENV === "production") {
		throw new ApiError(
			"PAYMENT_SECRET_KEY_REQUIRED",
			"MER_PAYMENTS_SECRET_KEY is not set: refusing to store payment credentials in production without an encryption key",
			503,
		);
	}
	return createHash("sha256")
		.update("mer-dev-payments-secret-key-do-not-use-in-production")
		.digest();
}

function aad(orgId: string, connectionId: string, provider: string): Buffer {
	return Buffer.from(`${orgId}:${connectionId}:${provider}`, "utf8");
}

/** Encrypt one credential: v1.<iv>.<tag>.<ciphertext> (base64url). */
export function encryptCredential(
	plaintext: string,
	orgId: string,
	connectionId: string,
	provider: string,
): string {
	const iv = randomBytes(12);
	const cipher = createCipheriv("aes-256-gcm", paymentsSecretKey(), iv);
	cipher.setAAD(aad(orgId, connectionId, provider));
	const ciphertext = Buffer.concat([
		cipher.update(plaintext, "utf8"),
		cipher.final(),
	]);
	return [
		"v1",
		iv.toString("base64url"),
		cipher.getAuthTag().toString("base64url"),
		ciphertext.toString("base64url"),
	].join(".");
}

/** Decrypt; undefined for missing/malformed/tampered ciphertext. */
export function decryptCredential(
	stored: string | undefined,
	orgId: string,
	connectionId: string,
	provider: string,
): string | undefined {
	if (!stored) return undefined;
	const parts = stored.split(".");
	if (parts.length !== 4 || parts[0] !== "v1") return undefined;
	try {
		const decipher = createDecipheriv(
			"aes-256-gcm",
			paymentsSecretKey(),
			Buffer.from(parts[1]!, "base64url"),
		);
		decipher.setAAD(aad(orgId, connectionId, provider));
		decipher.setAuthTag(Buffer.from(parts[2]!, "base64url"));
		return Buffer.concat([
			decipher.update(Buffer.from(parts[3]!, "base64url")),
			decipher.final(),
		]).toString("utf8");
	} catch {
		return undefined;
	}
}

export function hmacHex(
	algorithm: "sha256" | "sha512",
	key: string,
	data: string,
): string {
	return createHmac(algorithm, key).update(data, "utf8").digest("hex");
}

/** Constant-time string comparison (lengths hashed first). */
export function timingSafeStringEqual(a: string, b: string): boolean {
	const ha = createHash("sha256").update(a, "utf8").digest();
	const hb = createHash("sha256").update(b, "utf8").digest();
	return timingSafeEqual(ha, hb);
}

export function sha256Hex(data: string): string {
	return createHash("sha256").update(data, "utf8").digest("hex");
}
