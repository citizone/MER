import { createHash, createHmac, randomBytes } from "node:crypto";

/**
 * TOTP MFA primitives (USR-05, RFC 6238 / RFC 4226, HMAC-SHA1, 30s step,
 * 6 digits — compatible with standard authenticator apps). The account
 * record only ever stores the SHA-256 hash of the secret; the secret
 * itself is held by the service's vault (a stand-in for KMS-encrypted
 * storage) and shown to the user exactly once at enrolment.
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
        .update(code.toUpperCase().replace(/[-\s]/g, ""))
        .digest("hex");
}
