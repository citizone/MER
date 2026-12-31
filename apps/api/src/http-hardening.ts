import { createHash } from "node:crypto";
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
 *   API_DEMO_RATE_LIMIT_MAX   demo auto-login requests per window
 *                             per IP (default 20; 0 disables only
 *                             the demo scope) — much tighter than
 *                             the auth scope because minting demo
 *                             sessions needs no credential
 *   API_TRUST_PROXY           "true" to trust X-Forwarded-For/Proto
 *                             (only behind our own reverse proxy)
 *   API_RATE_LIMIT_SHARED_STORE
 *                             "true"/"false" shared Postgres counter
 *                             across instances (default: on when
 *                             DATABASE_URL is set; migration 010)
 *   API_HSTS                  "true"/"false" force HSTS on/off;
 *                             default: production + https only
 */

export interface HttpHardeningConfig {
	bodyLimitBytes: number;
	rateLimitMax: number;
	/** Per-IP cap for the credential-free demo auto-login routes. */
	demoRateLimitMax: number;
	rateLimitWindowMs: number;
	trustProxy: boolean;
	/** undefined = auto (production + https request). */
	hsts: boolean | undefined;
	production: boolean;
	/** Count rate-limit windows in Postgres, shared by all instances. */
	rateLimitSharedStore: boolean;
}

export interface HardeningEnv {
	API_BODY_LIMIT_BYTES?: string;
	API_RATE_LIMIT_MAX?: string;
	API_DEMO_RATE_LIMIT_MAX?: string;
	API_RATE_LIMIT_WINDOW_MS?: string;
	API_TRUST_PROXY?: string;
	API_HSTS?: string;
	API_RATE_LIMIT_SHARED_STORE?: string;
	DATABASE_URL?: string;
	NODE_ENV?: string;
}

const DEFAULT_BODY_LIMIT = 1024 * 1024;
const DEFAULT_RATE_LIMIT_MAX = 300;
const DEFAULT_DEMO_RATE_LIMIT_MAX = 20;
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
		demoRateLimitMax:
			env.API_DEMO_RATE_LIMIT_MAX?.trim() === "0"
				? 0
				: parseBoundedInt(
						env.API_DEMO_RATE_LIMIT_MAX,
						DEFAULT_DEMO_RATE_LIMIT_MAX,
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
		// Shared counting is the default whenever a database is
		// configured (the API cannot boot without one anyway); an
		// explicit false pins counting to this process.
		rateLimitSharedStore:
			parseBoolean(env.API_RATE_LIMIT_SHARED_STORE) ??
			Boolean(env.DATABASE_URL?.trim()),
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
	// JSON-only API, plus inline media (incl. SVG) served from this
	// origin: a sandboxed CSP stops a stored SVG's script from
	// executing when the media URL is opened directly, and closes
	// framing/sniffing surface for every other response.
	res.setHeader(
		"content-security-policy",
		"default-src 'none'; sandbox; frame-ancestors 'none'",
	);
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
				"The HTTP method is not supported",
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

/** Anything that can answer a rate-limit hit (sync or async). */
export interface RateLimiterLike {
	hit(key: string): number | null | Promise<number | null>;
}

/** Minimal query surface of the TypeORM DataSource (DATABASE). */
export interface RateLimitDatabase {
	query(sql: string, parameters?: unknown[]): Promise<unknown>;
}

export interface PostgresRateLimiterOptions {
	now?: () => number;
	/** In-process counter used while Postgres is unreachable. */
	fallback?: FixedWindowRateLimiter;
	logger?: Pick<Console, "warn">;
}

/**
 * Shared fixed-window rate limiter backed by Postgres
 * (migration 010, table mer_rate_limit_buckets), so every API
 * instance counts against the same window instead of each process
 * granting its own allowance. Windows are aligned to the epoch so
 * all instances agree on window boundaries; the increment is one
 * atomic upsert. Bucket keys are SHA-256 hashes — client IPs are
 * never stored in plaintext and key length is bounded.
 *
 * Failure policy: if Postgres is unreachable the request is NOT
 * blocked by counting infrastructure — counting falls back to the
 * in-process limiter and a warning is logged (throttled to one per
 * minute so an outage cannot flood the log). The limit therefore
 * degrades to per-instance during a database outage instead of
 * failing open entirely or taking the public surface down.
 */
export class PostgresRateLimiter implements RateLimiterLike {
	private readonly now: () => number;
	private readonly fallback: FixedWindowRateLimiter;
	private readonly logger: Pick<Console, "warn">;
	private lastCleanupAt = 0;
	private lastWarnAt = 0;

	constructor(
		private readonly db: RateLimitDatabase,
		private readonly max: number,
		private readonly windowMs: number,
		options: PostgresRateLimiterOptions = {},
	) {
		this.now = options.now ?? Date.now;
		this.fallback =
			options.fallback ??
			new FixedWindowRateLimiter(max, windowMs, this.now);
		this.logger = options.logger ?? console;
	}

	async hit(key: string): Promise<number | null> {
		if (this.max <= 0) return null;
		const now = this.now();
		const windowStart = Math.floor(now / this.windowMs) * this.windowMs;
		const resetAt = windowStart + this.windowMs;
		const bucketKey = createHash("sha256").update(key).digest("hex");
		let count: number;
		try {
			const rows = (await this.db.query(
				`INSERT INTO mer_rate_limit_buckets
					(bucket_key, window_start, hit_count, reset_at)
				 VALUES ($1, to_timestamp($2 / 1000.0), 1, to_timestamp($3 / 1000.0))
				 ON CONFLICT (bucket_key, window_start)
				 DO UPDATE SET hit_count = mer_rate_limit_buckets.hit_count + 1
				 RETURNING hit_count`,
				[bucketKey, windowStart, resetAt],
			)) as Array<{ hit_count: number | string }>;
			count = Number(rows?.[0]?.hit_count);
			if (!Number.isFinite(count)) {
				throw new Error("rate-limit upsert returned no count");
			}
		} catch (error) {
			this.warnFallback(error, now);
			return this.fallback.hit(key);
		}
		this.cleanupExpired(now);
		if (count <= this.max) return null;
		return Math.max(1, Math.ceil((resetAt - now) / 1000));
	}

	/**
	 * Opportunistic pruning of expired windows (at most once per
	 * window per instance; concurrent deletes are harmless). Runs
	 * off the request path and never affects the current decision.
	 */
	private cleanupExpired(now: number): void {
		if (now - this.lastCleanupAt < this.windowMs) return;
		this.lastCleanupAt = now;
		void this.db
			.query(
				"DELETE FROM mer_rate_limit_buckets WHERE reset_at < to_timestamp($1 / 1000.0)",
				[now - this.windowMs],
			)
			.catch((error: unknown) => this.warnFallback(error, now));
	}

	private warnFallback(error: unknown, now: number): void {
		if (now - this.lastWarnAt < 60_000) return;
		this.lastWarnAt = now;
		this.logger.warn(
			"rate limit: shared Postgres store unavailable, counting in-process until it recovers:",
			error instanceof Error ? error.message : error,
		);
	}
}

const AUTH_SENSITIVE_SEGMENT =
	/\/(auth|mfa|otp|register|accept-invite|verify-email|forgot-password|reset-password|change-password|device-change)(\/|$|\?)/;

/**
 * Guest (PUBLIC_ROUTE) commerce surfaces that live under orgs/…
 * instead of public/…: cart/checkout writes and order tracking.
 * Without a scope they were the only unauthenticated write surface
 * with no per-IP brake (cart/order spam, tracking-code probing).
 * The admin/… siblings stay unthrottled.
 */
const GUEST_COMMERCE_SEGMENT =
	/\/(commerce-cart\/carts|commerce-checkout\/sessions|commerce-orders\/track|multivendor\/public\/shops)(\/|$)/;

/** Scope a request falls under for rate limiting, or null. */
export function rateLimitScope(url: string | undefined): string | null {
	const path = (url ?? "").split("?")[0] ?? "";
	// Credential-free demo auto-login gets its own, much tighter
	// per-IP scope (see demoRateLimitMax) instead of the auth scope.
	if (/\/auth\/demo-(ticket|session)(\/|$)/.test(path))
		return "demo-auth";
	if (path.includes("/public/")) return "public";
	if (GUEST_COMMERCE_SEGMENT.test(path)) return "public";
	if (AUTH_SENSITIVE_SEGMENT.test(path)) return "auth";
	// Session issuance (login-proof exchange) is the last step of
	// the pre-auth chain and carries no /auth/ segment.
	if (/\/user-accounts\/[0-9a-f-]{36}\/sessions$/i.test(path))
		return "auth";
	return null;
}

export function clientIp(
	req: HardeningRequest,
	config: HttpHardeningConfig,
): string {
	if (config.trustProxy) {
		const forwarded = req.headers["x-forwarded-for"];
		const joined = Array.isArray(forwarded)
			? forwarded.join(",")
			: forwarded;
		// Our nginx appends the real client LAST
		// ($proxy_add_x_forwarded_for, after real_ip_recursive has
		// resolved it); every earlier entry is client-claimed, so
		// keying on the first entry let an attacker rotate fake
		// prefixes to escape the auth/demo buckets entirely.
		const candidate = joined?.split(",").pop()?.trim();
		if (candidate && /^[0-9a-fA-F:.]{2,45}$/.test(candidate))
			return candidate;
	}
	return req.ip ?? req.socket?.remoteAddress ?? "unknown";
}

export function createRateLimitMiddleware(
	config: HttpHardeningConfig = resolveHttpHardeningConfig(),
	limiter: RateLimiterLike = new FixedWindowRateLimiter(
		config.rateLimitMax,
		config.rateLimitWindowMs,
	),
	demoLimiter: RateLimiterLike = new FixedWindowRateLimiter(
		config.demoRateLimitMax,
		config.rateLimitWindowMs,
	),
) {
	return (
		req: HardeningRequest,
		res: HardeningResponse,
		next: Next,
	): void => {
		const scope = rateLimitScope(req.originalUrl ?? req.url);
		// Each scope has its own cap: the demo scope stays enforced
		// even when the general auth limit is switched off, and vice
		// versa (API_DEMO_RATE_LIMIT_MAX=0 disables only the demo).
		const scopeLimiter =
			scope === "demo-auth"
				? config.demoRateLimitMax > 0
					? demoLimiter
					: null
				: scope && config.rateLimitMax > 0
					? limiter
					: null;
		if (!scope || !scopeLimiter) {
			next();
			return;
		}
		// The shared Postgres limiter answers asynchronously; the
		// in-process one synchronously. Either way the decision is
		// made before routing, and an unexpected limiter failure
		// never blocks traffic — it logs and lets the request pass
		// (the Postgres limiter already falls back internally, so
		// reaching here means something unforeseen).
		const decide = (retryAfter: number | null): void => {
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
				"Too many requests; please try again later",
				{ retryAfterSeconds: retryAfter },
				config,
			);
		};
		let result: number | null | Promise<number | null>;
		try {
			result = scopeLimiter.hit(`${scope}:${clientIp(req, config)}`);
		} catch (error) {
			console.warn(
				"rate limit: limiter failed, allowing request:",
				error instanceof Error ? error.message : error,
			);
			next();
			return;
		}
		if (result instanceof Promise) {
			void result.then(decide).catch((error: unknown) => {
				console.warn(
					"rate limit: limiter failed, allowing request:",
					error instanceof Error ? error.message : error,
				);
				next();
			});
			return;
		}
		decide(result);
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

const DANGEROUS_JSON_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_JSON_DEPTH = 64;
const MAX_JSON_NODES = 200_000;

/**
 * Structural guard for every parsed JSON body, before any module
 * sees it: prototype-pollution keys (`__proto__`/`constructor`/
 * `prototype`) at any depth, nesting deeper than 64 levels (a
 * stack-exhaustion vector for recursive service walkers/merges)
 * and absurd node counts are refused with a clean 400. Field-level
 * validation stays with each module (assertSafeObject etc.); this
 * is the floor that holds even for modules that forget it.
 * Iterative walk: the guard itself must not recurse on hostile
 * input.
 */
export function isStructurallySafeJson(root: unknown): boolean {
	let nodes = 0;
	const stack: { value: unknown; depth: number }[] = [
		{ value: root, depth: 1 },
	];
	while (stack.length > 0) {
		const { value, depth } = stack.pop() as {
			value: unknown;
			depth: number;
		};
		nodes += 1;
		if (nodes > MAX_JSON_NODES) return false;
		if (value === null || typeof value !== "object") continue;
		if (depth > MAX_JSON_DEPTH) return false;
		if (Array.isArray(value)) {
			for (const item of value) stack.push({ value: item, depth: depth + 1 });
		} else {
			for (const [key, child] of Object.entries(
				value as Record<string, unknown>,
			)) {
				if (DANGEROUS_JSON_KEYS.has(key)) return false;
				stack.push({ value: child, depth: depth + 1 });
			}
		}
	}
	return true;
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
			/^application\/[a-z0-9!#$&^_.+-]+\+json$/.test(mediaType ?? "");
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
				"Content-Type must be application/json",
				undefined,
				config,
			);
			return;
		}
		// MER Platform media upload carries a base64 image (<=2 MiB
		// decoded, ~2.8 MB JSON); only that authenticated route gets
		// the larger cap, everything else keeps the configured limit.
		const path = (req.originalUrl ?? req.url ?? "").split("?")[0] ?? "";
		const bodyLimitBytes =
			method === "POST" && /\/mer-platform\/media$/.test(path)
				? Math.max(config.bodyLimitBytes, 3 * 1024 * 1024)
				: config.bodyLimitBytes;
		const declaredLength = Number.parseInt(
			headerValue(req, "content-length") ?? "",
			10,
		);
		if (
			Number.isFinite(declaredLength) &&
			declaredLength > bodyLimitBytes
		) {
			sendErrorEnvelope(
				req,
				res,
				413,
				"PAYLOAD_TOO_LARGE",
				"The request body exceeds the allowed limit",
				{ limitBytes: bodyLimitBytes },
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
			if (received > bodyLimitBytes) {
				fail(
					413,
					"PAYLOAD_TOO_LARGE",
					"The request body exceeds the allowed limit",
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
					"The JSON body is invalid",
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
					"The JSON body must be an object or array",
					undefined,
					config,
				);
				return;
			}
			if (!isStructurallySafeJson(parsed)) {
				sendErrorEnvelope(
					req,
					res,
					400,
					"VALIDATION_FAILED",
					"The JSON body contains disallowed keys or excessive nesting",
					undefined,
					config,
				);
				return;
			}
			req.body = parsed;
			next();
		});
		req.on("error", () => {
			fail(400, "INVALID_JSON", "The request body could not be read");
		});
	};
}
