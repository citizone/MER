import {
	REQUEST_ID_HEADER,
	createErrorEnvelope,
	resolveRequestId,
} from "@mer/backend-platform";

/**
 * HTTP hardening layer for the API composition root.
 *
 * Everything here is framework-light Express-style middleware so it
 * can be unit-tested without booting Nest, and registered once in
 * main.ts ahead of routing:
 *
 *   1. requestContextMiddleware — request id on every response
 *      (success or error) + security headers + method allowlist.
 *   2. rateLimitMiddleware — fixed-window per-IP limit for the
 *      public / auth-sensitive surface (brute-force and scraping
 *      brake); authenticated business routes are not throttled here
 *      (headless delivery keeps its own per-key limit).
 *   3. jsonBodyMiddleware — bounded JSON body parsing. Malformed
 *      JSON, oversized payloads and wrong content types answer the
 *      standard error envelope (400/413/415) instead of leaking a
 *      body-parser stack as HTTP 500.
 *
 * Configuration is env-driven and fails safe:
 *   API_BODY_LIMIT_BYTES      JSON body cap (default 1 MiB,
 *                             clamped 1 KiB..10 MiB)
 *   API_RATE_LIMIT_MAX        requests per window per IP+scope
 *                             (default 300; 0 disables)
 *   API_RATE_LIMIT_WINDOW_MS  window length (default 60000,
 *                             clamped 1s..1h)
 *   API_TRUST_PROXY           "true" to trust X-Forwarded-For/Proto
 *                             (only behind our own reverse proxy)
 *   API_HSTS                  "true"/"false" force HSTS on/off;
 *                             default: production + https only
 */

export interface HttpHardeningConfig {
	bodyLimitBytes: number;
	rateLimitMax: number;
	rateLimitWindowMs: number;
	trustProxy: boolean;
	/** undefined = auto (production + https request). */
	hsts: boolean | undefined;
	production: boolean;
}

export interface HardeningEnv {
	API_BODY_LIMIT_BYTES?: string;
	API_RATE_LIMIT_MAX?: string;
	API_RATE_LIMIT_WINDOW_MS?: string;
	API_TRUST_PROXY?: string;
	API_HSTS?: string;
	NODE_ENV?: string;
}

const DEFAULT_BODY_LIMIT = 1024 * 1024;
const DEFAULT_RATE_LIMIT_MAX = 300;
const DEFAULT_RATE_LIMIT_WINDOW_MS = 60_000;

function parseBoundedInt(
	value: string | undefined,
	fallback: number,
	min: number,
	max: number,
): number {
	if (value === undefined || value.trim() === "") return fallback;
	const parsed = Number.parseInt(value, 10);
	if (!Number.isFinite(parsed)) return fallback;
	return Math.min(max, Math.max(min, parsed));
}

function parseBoolean(value: string | undefined): boolean | undefined {
	if (value === undefined) return undefined;
	const normalized = value.trim().toLowerCase();
	if (["true", "1", "yes"].includes(normalized)) return true;
	if (["false", "0", "no"].includes(normalized)) return false;
	return undefined;
}

export function resolveHttpHardeningConfig(
	env: HardeningEnv = process.env as HardeningEnv,
): HttpHardeningConfig {
	const rateLimitRaw = env.API_RATE_LIMIT_MAX?.trim();
	return {
		bodyLimitBytes: parseBoundedInt(
			env.API_BODY_LIMIT_BYTES,
			DEFAULT_BODY_LIMIT,
			1024,
			10 * 1024 * 1024,
		),
		// 0 is the explicit "off" switch (tests / trusted internal
		// deployments); anything unparsable falls back to the default.
		rateLimitMax:
			rateLimitRaw === "0"
				? 0
				: parseBoundedInt(
						env.API_RATE_LIMIT_MAX,
						DEFAULT_RATE_LIMIT_MAX,
						1,
						100_000,
					),
		rateLimitWindowMs: parseBoundedInt(
			env.API_RATE_LIMIT_WINDOW_MS,
			DEFAULT_RATE_LIMIT_WINDOW_MS,
			1_000,
			3_600_000,
		),
		trustProxy: parseBoolean(env.API_TRUST_PROXY) ?? false,
		hsts: parseBoolean(env.API_HSTS),
		production: env.NODE_ENV === "production",
	};
}

/** Minimal structural shapes so middleware stays testable. */
export interface HardeningRequest {
	method?: string;
	url?: string;
	originalUrl?: string;
	headers: Record<string, string | string[] | undefined>;
	ip?: string;
	secure?: boolean;
	requestId?: string;
	body?: unknown;
	socket?: { remoteAddress?: string };
	on?(event: string, listener: (...args: never[]) => void): unknown;
	destroy?(error?: Error): void;
}

export interface HardeningResponse {
	headersSent?: boolean;
	setHeader(name: string, value: string): void;
	removeHeader?(name: string): void;
	status(code: number): { json(body: unknown): void };
}

type Next = () => void;

export function requestIdOf(req: HardeningRequest): string {
	if (!req.requestId) {
		req.requestId = resolveRequestId(req.headers[REQUEST_ID_HEADER]);
	}
	return req.requestId;
}

function isHttpsRequest(
	req: HardeningRequest,
	config: HttpHardeningConfig,
): boolean {
	if (req.secure) return true;
	if (!config.trustProxy) return false;
	const proto = req.headers["x-forwarded-proto"];
	const first = Array.isArray(proto) ? proto[0] : proto;
	return first?.split(",")[0]?.trim().toLowerCase() === "https";
}

/**
 * Security headers for every API response. The API serves JSON only,
 * so framing/sniffing/referrer surface is closed down entirely and
 * responses are never cacheable (they carry tenant data).
 */
export function applySecurityHeaders(
	req: HardeningRequest,
	res: HardeningResponse,
	config: HttpHardeningConfig = resolveHttpHardeningConfig(),
): void {
	res.setHeader("x-content-type-options", "nosniff");
	res.setHeader("x-frame-options", "DENY");
	res.setHeader("referrer-policy", "no-referrer");
	res.setHeader(
		"permissions-policy",
		"camera=(), microphone=(), geolocation=(), payment=()",
	);
	res.setHeader("cache-control", "no-store");
	res.setHeader("cross-origin-resource-policy", "same-site");
	res.removeHeader?.("x-powered-by");
	const hsts =
		config.hsts ?? (config.production && isHttpsRequest(req, config));
	if (hsts) {
		res.setHeader(
			"strict-transport-security",
			"max-age=31536000; includeSubDomains",
		);
	}
}

export function sendErrorEnvelope(
	req: HardeningRequest,
	res: HardeningResponse,
	status: number,
	code: string,
	message: string,
	details?: unknown,
	config: HttpHardeningConfig = resolveHttpHardeningConfig(),
): void {
	const requestId = requestIdOf(req);
	applySecurityHeaders(req, res, config);
	res.setHeader(REQUEST_ID_HEADER, requestId);
	res.status(status).json(
		createErrorEnvelope(code, message, requestId, details),
	);
}

const ALLOWED_METHODS = new Set([
	"GET",
	"HEAD",
	"POST",
	"PUT",
	"PATCH",
	"DELETE",
	"OPTIONS",
]);

/**
 * First middleware in the chain: assigns/echoes the request id,
 * stamps security headers before any handler or guard runs (so even
 * guard rejections carry them), and refuses exotic HTTP methods
 * (TRACE/CONNECT/…) with a clean 405 instead of a router 404.
 */
export function createRequestContextMiddleware(
	config: HttpHardeningConfig = resolveHttpHardeningConfig(),
) {
	return (
		req: HardeningRequest,
		res: HardeningResponse,
		next: Next,
	): void => {
		const requestId = requestIdOf(req);
		applySecurityHeaders(req, res, config);
		res.setHeader(REQUEST_ID_HEADER, requestId);
		const method = (req.method ?? "GET").toUpperCase();
		if (!ALLOWED_METHODS.has(method)) {
			res.setHeader("allow", [...ALLOWED_METHODS].join(", "));
			sendErrorEnvelope(
				req,
				res,
				405,
				"METHOD_NOT_ALLOWED",
				"Phương thức HTTP không được hỗ trợ",
				undefined,
				config,
			);
			return;
		}
		next();
	};
}

/**
 * Fixed-window rate limiter. Buckets are keyed by scope + client IP;
 * expired buckets are pruned opportunistically and the map is capped
 * so an attacker rotating IPs cannot grow memory without bound.
 */
export class FixedWindowRateLimiter {
	private readonly buckets = new Map<
		string,
		{ count: number; resetAt: number }
	>();

	constructor(
		private readonly max: number,
		private readonly windowMs: number,
		private readonly now: () => number = Date.now,
		private readonly maxBuckets = 100_000,
	) {}

	/** Returns retry-after seconds when limited, otherwise null. */
	hit(key: string): number | null {
		if (this.max <= 0) return null;
		const now = this.now();
		let bucket = this.buckets.get(key);
		if (!bucket || bucket.resetAt <= now) {
			if (this.buckets.size >= this.maxBuckets) this.prune(now);
			bucket = { count: 0, resetAt: now + this.windowMs };
			this.buckets.set(key, bucket);
		}
		bucket.count += 1;
		if (bucket.count <= this.max) return null;
		return Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
	}

	private prune(now: number): void {
		for (const [key, bucket] of this.buckets) {
			if (bucket.resetAt <= now) this.buckets.delete(key);
		}
		// Still full of live buckets: drop the oldest-inserted ones.
		while (this.buckets.size >= this.maxBuckets) {
			const oldest = this.buckets.keys().next().value;
			if (oldest === undefined) break;
			this.buckets.delete(oldest);
		}
	}
}

const AUTH_SENSITIVE_SEGMENT =
	/\/(auth|mfa|otp|register|accept-invite|verify-email|forgot-password|reset-password|change-password|device-change)(\/|$|\?)/;

/** Scope a request falls under for rate limiting, or null. */
export function rateLimitScope(url: string | undefined): string | null {
	const path = (url ?? "").split("?")[0] ?? "";
	if (path.includes("/public/")) return "public";
	if (AUTH_SENSITIVE_SEGMENT.test(path)) return "auth";
	return null;
}

export function clientIp(
	req: HardeningRequest,
	config: HttpHardeningConfig,
): string {
	if (config.trustProxy) {
		const forwarded = req.headers["x-forwarded-for"];
		const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
		const candidate = first?.split(",")[0]?.trim();
		if (candidate) return candidate;
	}
	return req.ip ?? req.socket?.remoteAddress ?? "unknown";
}

export function createRateLimitMiddleware(
	config: HttpHardeningConfig = resolveHttpHardeningConfig(),
	limiter: FixedWindowRateLimiter = new FixedWindowRateLimiter(
		config.rateLimitMax,
		config.rateLimitWindowMs,
	),
) {
	return (
		req: HardeningRequest,
		res: HardeningResponse,
		next: Next,
	): void => {
		const scope =
			config.rateLimitMax > 0
				? rateLimitScope(req.originalUrl ?? req.url)
				: null;
		if (!scope) {
			next();
			return;
		}
		const retryAfter = limiter.hit(`${scope}:${clientIp(req, config)}`);
		if (retryAfter === null) {
			next();
			return;
		}
		res.setHeader("retry-after", String(retryAfter));
		sendErrorEnvelope(
			req,
			res,
			429,
			"RATE_LIMITED",
			"Quá nhiều yêu cầu, vui lòng thử lại sau",
			{ retryAfterSeconds: retryAfter },
			config,
		);
	};
}

const BODY_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function headerValue(req: HardeningRequest, name: string): string | undefined {
	const value = req.headers[name];
	return Array.isArray(value) ? value[0] : value;
}

function hasBody(req: HardeningRequest): boolean {
	const length = headerValue(req, "content-length");
	if (length !== undefined) {
		const parsed = Number.parseInt(length, 10);
		return Number.isFinite(parsed) && parsed > 0;
	}
	return headerValue(req, "transfer-encoding") !== undefined;
}

/**
 * Bounded JSON body parser replacing Express' default. The API is
 * JSON-only (no multipart/urlencoded endpoints), so a non-JSON body
 * is a clean 415, malformed JSON a 400 and an oversized payload a
 * 413 — all in the standard envelope, none as a 500 with a stack.
 */
export function createJsonBodyMiddleware(
	config: HttpHardeningConfig = resolveHttpHardeningConfig(),
) {
	return (
		req: HardeningRequest,
		res: HardeningResponse,
		next: Next,
	): void => {
		const method = (req.method ?? "GET").toUpperCase();
		if (!BODY_METHODS.has(method) || !hasBody(req)) {
			req.body = req.body ?? {};
			next();
			return;
		}
		const contentType = headerValue(req, "content-type") ?? "";
		const [mediaType, ...params] = contentType
			.split(";")
			.map((part) => part.trim().toLowerCase());
		const isJson =
			mediaType === "application/json" ||
			(mediaType ?? "").endsWith("+json");
		const charset = params
			.find((param) => param.startsWith("charset="))
			?.slice("charset=".length)
			.replace(/^"|"$/g, "");
		if (!isJson || (charset && charset !== "utf-8" && charset !== "utf8")) {
			sendErrorEnvelope(
				req,
				res,
				415,
				"UNSUPPORTED_MEDIA_TYPE",
				"Content-Type phải là application/json",
				undefined,
				config,
			);
			return;
		}
		const declaredLength = Number.parseInt(
			headerValue(req, "content-length") ?? "",
			10,
		);
		if (
			Number.isFinite(declaredLength) &&
			declaredLength > config.bodyLimitBytes
		) {
			sendErrorEnvelope(
				req,
				res,
				413,
				"PAYLOAD_TOO_LARGE",
				"Nội dung yêu cầu vượt quá giới hạn cho phép",
				{ limitBytes: config.bodyLimitBytes },
				config,
			);
			req.destroy?.();
			return;
		}
		if (!req.on) {
			req.body = req.body ?? {};
			next();
			return;
		}
		const chunks: Buffer[] = [];
		let received = 0;
		let settled = false;
		const fail = (status: number, code: string, message: string): void => {
			if (settled) return;
			settled = true;
			sendErrorEnvelope(
				req,
				res,
				status,
				code,
				message,
				undefined,
				config,
			);
			req.destroy?.();
		};
		req.on("data", (chunk: Buffer) => {
			if (settled) return;
			received += chunk.length;
			if (received > config.bodyLimitBytes) {
				fail(
					413,
					"PAYLOAD_TOO_LARGE",
					"Nội dung yêu cầu vượt quá giới hạn cho phép",
				);
				return;
			}
			chunks.push(chunk);
		});
		req.on("end", () => {
			if (settled) return;
			settled = true;
			const raw = Buffer.concat(chunks).toString("utf8").trim();
			if (raw === "") {
				req.body = {};
				next();
				return;
			}
			let parsed: unknown;
			try {
				parsed = JSON.parse(raw);
			} catch {
				sendErrorEnvelope(
					req,
					res,
					400,
					"INVALID_JSON",
					"Nội dung JSON không hợp lệ",
					undefined,
					config,
				);
				return;
			}
			if (parsed === null || typeof parsed !== "object") {
				sendErrorEnvelope(
					req,
					res,
					400,
					"VALIDATION_FAILED",
					"Nội dung JSON phải là object hoặc mảng",
					undefined,
					config,
				);
				return;
			}
			req.body = parsed;
			next();
		});
		req.on("error", () => {
			fail(400, "INVALID_JSON", "Không đọc được nội dung yêu cầu");
		});
	};
}
