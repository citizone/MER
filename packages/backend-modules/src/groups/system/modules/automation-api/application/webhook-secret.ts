import {
	createCipheriv,
	createDecipheriv,
	createHash,
	randomBytes,
} from "node:crypto";
import { ApiError } from "@mer/backend-platform";

/**
 * Webhook signing-secret encryption at rest: AES-256-GCM with
 * MER_WEBHOOK_SECRET_KEY (32 bytes, base64 or hex — same format as
 * MER_PAYMENTS_SECRET_KEY). The secret must be recoverable to sign
 * deliveries with HMAC, so a hash alone (the old storage) cannot
 * work; production without a valid key refuses to store secrets
 * (503 WEBHOOK_SECRET_KEY_REQUIRED) instead of persisting plaintext.
 * Outside production a fixed dev key is derived (protects nothing).
 * AAD binds each ciphertext to tenant + subscription.
 */
function webhookSecretKey(): Buffer {
	const configured = process.env.MER_WEBHOOK_SECRET_KEY?.trim();
	if (configured) {
		const key = /^[0-9a-fA-F]{64}$/.test(configured)
			? Buffer.from(configured, "hex")
			: Buffer.from(configured, "base64");
		if (key.length !== 32) {
			throw new ApiError(
				"WEBHOOK_SECRET_KEY_REQUIRED",
				"MER_WEBHOOK_SECRET_KEY must decode to 32 bytes (base64 or hex)",
				503,
			);
		}
		return key;
	}
	if (process.env.NODE_ENV === "production") {
		throw new ApiError(
			"WEBHOOK_SECRET_KEY_REQUIRED",
			"MER_WEBHOOK_SECRET_KEY is not set: refusing to store webhook secrets in production without an encryption key",
			503,
		);
	}
	return createHash("sha256")
		.update("mer-dev-webhook-secret-key-do-not-use-in-production")
		.digest();
}

function aad(tenantId: string, subscriptionId: string): Buffer {
	return Buffer.from(`${tenantId}:${subscriptionId}:webhook`, "utf8");
}

/** Encrypt one signing secret: v1.<iv>.<tag>.<ciphertext> (base64url). */
export function encryptWebhookSecret(
	plaintext: string,
	tenantId: string,
	subscriptionId: string,
): string {
	const iv = randomBytes(12);
	const cipher = createCipheriv("aes-256-gcm", webhookSecretKey(), iv);
	cipher.setAAD(aad(tenantId, subscriptionId));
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
export function decryptWebhookSecret(
	stored: string | undefined,
	tenantId: string,
	subscriptionId: string,
): string | undefined {
	if (!stored) return undefined;
	const parts = stored.split(".");
	if (parts.length !== 4 || parts[0] !== "v1") return undefined;
	try {
		const decipher = createDecipheriv(
			"aes-256-gcm",
			webhookSecretKey(),
			Buffer.from(parts[1]!, "base64url"),
		);
		decipher.setAAD(aad(tenantId, subscriptionId));
		decipher.setAuthTag(Buffer.from(parts[2]!, "base64url"));
		return Buffer.concat([
			decipher.update(Buffer.from(parts[3]!, "base64url")),
			decipher.final(),
		]).toString("utf8");
	} catch {
		return undefined;
	}
}
