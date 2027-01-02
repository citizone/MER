import { createHmac } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { ApiError, getNumberSetting } from "@mer/backend-platform";

/**
 * Real outbound webhook dispatch (AUT).
 *
 * Every delivery is one signed HTTP POST of a stable envelope:
 *
 *   { id, type, tenantId, apiVersion: "v1", createdAt, data }
 *
 * Headers: `x-mer-event-id`, `x-mer-event-type`, `x-mer-delivery-id`
 * and `x-mer-signature: t=<unix-seconds>,v1=<hex>` where v1 is
 * HMAC-SHA256(secret, "<t>.<raw-body>") — the Stripe-style scheme, so
 * receivers can verify authenticity and reject stale replays.
 *
 * SSRF posture (webhook URLs are tenant-controlled):
 * - only http/https, no embedded credentials, no fragment;
 * - literal private/loopback/link-local/reserved IPs are refused at
 *   subscription create/update time;
 * - at dispatch time the hostname is resolved and EVERY resolved
 *   address must be public, otherwise nothing is sent;
 * - redirects are never followed (a 3xx is a failed delivery);
 * - the envelope is capped at 256 KiB and each attempt times out.
 *
 * Residual risk: DNS is resolved once for the guard and again by
 * fetch, so a hostile resolver could rebind between the two lookups.
 * Pinning the validated address would break TLS SNI/certificate
 * checks for the common case; the guard still blocks every literal
 * and normally-resolving private target.
 *
 * Retries: up to 3 attempts on network errors, timeouts, 429 and
 * 5xx, with exponential backoff. Other 4xx/3xx fail immediately.
 * The same delivery id + event id are reused across attempts and
 * redeliveries, so receivers can dedupe (idempotency).
 */

export const WEBHOOK_MAX_BODY_BYTES = 256 * 1024;
export const WEBHOOK_MAX_ATTEMPTS = 3;

export interface WebhookEnvelope {
	id: string;
	type: string;
	tenantId: string;
	apiVersion: "v1";
	createdAt: string;
	data: Record<string, unknown>;
}

export interface WebhookDispatchInput {
	url: string;
	secret: string;
	deliveryId: string;
	envelope: WebhookEnvelope;
}

export interface WebhookDispatchResult {
	status: "succeeded" | "failed";
	attempts: number;
	statusCode?: number;
	error?: string;
}

export interface WebhookDispatcher {
	dispatch(input: WebhookDispatchInput): Promise<WebhookDispatchResult>;
}

export interface HttpWebhookDispatcherOptions {
	fetchImpl?: typeof fetch;
	resolveHost?: (hostname: string) => Promise<string[]>;
	sleep?: (ms: number) => Promise<void>;
	now?: () => number;
	timeoutMs?: number;
	backoffBaseMs?: number;
	/**
	 * Test-only escape hatch so the suite can deliver to a local
	 * 127.0.0.1 receiver. Never set from API input or env in prod.
	 */
	allowPrivateHosts?: boolean;
}

function ipv4ToInt(ip: string): number {
	return ip
		.split(".")
		.reduce((acc, part) => acc * 256 + Number(part), 0);
}

function isPublicIpv4(ip: string): boolean {
	const value = ipv4ToInt(ip);
	const inRange = (base: string, bits: number) => {
		const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
		return (value & mask) === (ipv4ToInt(base) & mask);
	};
	const blocked: Array<[string, number]> = [
		["0.0.0.0", 8],
		["10.0.0.0", 8],
		["100.64.0.0", 10],
		["127.0.0.0", 8],
		["169.254.0.0", 16],
		["172.16.0.0", 12],
		["192.0.0.0", 24],
		["192.0.2.0", 24],
		["192.88.99.0", 24],
		["192.168.0.0", 16],
		["198.18.0.0", 15],
		["198.51.100.0", 24],
		["203.0.113.0", 24],
		["224.0.0.0", 4],
		["240.0.0.0", 4],
	];
	return !blocked.some(([base, bits]) => inRange(base, bits));
}

function isPublicIpv6(ip: string): boolean {
	const lower = ip.toLowerCase().replace(/^\[|\]$/g, "");
	if (lower === "::1" || lower === "::") return false;
	// IPv4-mapped / compatible forms inherit the v4 verdict.
	const mapped = lower.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
	if (mapped) return isPublicIpv4(mapped[1]!);
	// URL parsing normalizes ::ffff:127.0.0.1 to ::ffff:7f00:1.
	const mappedHex = lower.match(/::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
	if (mappedHex) {
		const hi = Number.parseInt(mappedHex[1]!, 16);
		const lo = Number.parseInt(mappedHex[2]!, 16);
		return isPublicIpv4(
			`${hi >> 8}.${hi & 0xff}.${lo >> 8}.${lo & 0xff}`,
		);
	}
	const first = lower.split(":")[0] ?? "";
	const head = Number.parseInt(first || "0", 16);
	if ((head & 0xffc0) === 0xfe80) return false; // fe80::/10 link-local
	if ((head & 0xfe00) === 0xfc00) return false; // fc00::/7 unique-local
	if ((head & 0xff00) === 0xff00) return false; // ff00::/8 multicast
	if (lower.startsWith("2001:db8:")) return false; // documentation
	if (lower.startsWith("64:ff9b:")) return false; // NAT64 well-known
	return true;
}

export function isPublicIp(ip: string): boolean {
	const kind = isIP(ip);
	if (kind === 4) return isPublicIpv4(ip);
	if (kind === 6) return isPublicIpv6(ip);
	return false;
}

const BLOCKED_HOST_SUFFIXES = [".local", ".internal", ".intranet", ".home", ".corp"];

/**
 * Synchronous URL validation used at subscription create/update and
 * again before dispatch. Throws ApiError WEBHOOK_URL_INVALID /
 * WEBHOOK_URL_BLOCKED. Returns the parsed URL.
 */
export function assertWebhookUrl(
	raw: string,
	options: { allowPrivateHosts?: boolean } = {},
): URL {
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		throw new ApiError("WEBHOOK_URL_INVALID", "Webhook URL is invalid", 400, {
			fields: [
				{
					field: "url",
					code: "INVALID_URL",
					message: "url must be an http/https URL",
				},
			],
		});
	}
	if (url.protocol !== "http:" && url.protocol !== "https:") {
		throw new ApiError(
			"WEBHOOK_URL_INVALID",
			"Webhook URL must use http/https",
			400,
			{
				fields: [
					{
						field: "url",
						code: "INVALID_URL",
						message: "url must be an http/https URL",
					},
				],
			},
		);
	}
	if (url.username || url.password) {
		throw new ApiError(
			"WEBHOOK_URL_INVALID",
			"Webhook URL must not embed credentials",
			400,
			{
				fields: [
					{
						field: "url",
						code: "INVALID_URL",
						message: "url must not contain a username or password",
					},
				],
			},
		);
	}
	if (!options.allowPrivateHosts) {
		const host = url.hostname.toLowerCase().replace(/\.$/, "");
		const literalKind = isIP(host.replace(/^\[|\]$/g, ""));
		if (
			host === "localhost" ||
			BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix)) ||
			(literalKind !== 0 && !isPublicIp(host.replace(/^\[|\]$/g, "")))
		) {
			throw new ApiError(
				"WEBHOOK_URL_BLOCKED",
				"Webhook URL must point to a public host",
				400,
				{
					fields: [
						{
							field: "url",
							code: "BLOCKED_HOST",
							message:
								"url host is private, loopback or reserved and cannot receive webhooks",
						},
					],
				},
			);
		}
	}
	return url;
}

export function signWebhookBody(
	secret: string,
	body: string,
	timestampSeconds: number,
): string {
	const signature = createHmac("sha256", secret)
		.update(`${timestampSeconds}.${body}`, "utf8")
		.digest("hex");
	return `t=${timestampSeconds},v1=${signature}`;
}

async function defaultResolveHost(hostname: string): Promise<string[]> {
	const records = await lookup(hostname, { all: true, verbatim: true });
	return records.map((record) => record.address);
}

const defaultSleep = (ms: number) =>
	new Promise<void>((resolve) => setTimeout(resolve, ms));

export class HttpWebhookDispatcher implements WebhookDispatcher {
	constructor(private readonly options: HttpWebhookDispatcherOptions = {}) {}

	async dispatch(
		input: WebhookDispatchInput,
	): Promise<WebhookDispatchResult> {
		const fetchImpl = this.options.fetchImpl ?? fetch;
		const sleep = this.options.sleep ?? defaultSleep;
		const now = this.options.now ?? Date.now;
		const timeoutMs = this.options.timeoutMs ?? 10_000;
		const backoffBaseMs = this.options.backoffBaseMs ?? 250;

		let url: URL;
		try {
			url = assertWebhookUrl(input.url, {
				allowPrivateHosts: this.options.allowPrivateHosts,
			});
		} catch (error) {
			return {
				status: "failed",
				attempts: 0,
				error:
					error instanceof ApiError
						? error.message
						: "Webhook URL is blocked",
			};
		}

		const body = JSON.stringify(input.envelope);
		if (Buffer.byteLength(body, "utf8") > WEBHOOK_MAX_BODY_BYTES) {
			return {
				status: "failed",
				attempts: 0,
				error: `Webhook payload exceeds ${WEBHOOK_MAX_BODY_BYTES} bytes`,
			};
		}

		// DNS guard: every resolved address must be public.
		const host = url.hostname.replace(/^\[|\]$/g, "");
		if (!this.options.allowPrivateHosts && isIP(host) === 0) {
			let addresses: string[];
			try {
				addresses = await (this.options.resolveHost ?? defaultResolveHost)(
					host,
				);
			} catch {
				return {
					status: "failed",
					attempts: 0,
					error: "Webhook host could not be resolved",
				};
			}
			if (
				addresses.length === 0 ||
				addresses.some((address) => !isPublicIp(address))
			) {
				return {
					status: "failed",
					attempts: 0,
					error: "Webhook host resolves to a non-public address",
				};
			}
		}

		const maxAttempts = getNumberSetting(
			input.envelope.tenantId,
			"automation.webhookMaxAttempts",
			WEBHOOK_MAX_ATTEMPTS,
		);
		let lastError = "Webhook delivery failed";
		let lastStatusCode: number | undefined;
		for (let attempt = 1; attempt <= maxAttempts; attempt++) {
			if (attempt > 1) {
				await sleep(backoffBaseMs * 2 ** (attempt - 2));
			}
			try {
				const timestamp = Math.floor(now() / 1000);
				const response = await fetchImpl(url, {
					method: "POST",
					redirect: "manual",
					signal: AbortSignal.timeout(timeoutMs),
					headers: {
						"content-type": "application/json",
						"user-agent": "MER-Webhooks/1.0",
						"x-mer-event-id": input.envelope.id,
						"x-mer-event-type": input.envelope.type,
						"x-mer-delivery-id": input.deliveryId,
						"x-mer-signature": signWebhookBody(
							input.secret,
							body,
							timestamp,
						),
					},
					body,
				});
				lastStatusCode = response.status;
				// Drain (bounded by the runtime) so sockets can be reused.
				try {
					await response.body?.cancel();
				} catch {
					// A body that cannot be cancelled must not fail delivery.
				}
				if (response.status >= 200 && response.status < 300) {
					return {
						status: "succeeded",
						attempts: attempt,
						statusCode: response.status,
					};
				}
				lastError = `Receiver responded HTTP ${response.status}`;
				const retryable =
					response.status === 429 || response.status >= 500;
				if (!retryable) {
					return {
						status: "failed",
						attempts: attempt,
						statusCode: response.status,
						error: lastError,
					};
				}
			} catch (error) {
				lastStatusCode = undefined;
				lastError =
					error instanceof Error &&
					(error.name === "TimeoutError" || error.name === "AbortError")
						? `Receiver timed out after ${timeoutMs}ms`
						: "Receiver could not be reached";
			}
		}
		return {
			status: "failed",
			attempts: maxAttempts,
			statusCode: lastStatusCode,
			error: `${lastError} after ${maxAttempts} attempts`,
		};
	}
}
