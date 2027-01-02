/**
 * CORS policy for the REST API (ARCH-20).
 *
 * The API is served on its own host (api.mercms.shop) and is called
 * cross-origin by the storefront (apex) and the admin console
 * (admin subdomain). Only those origins — plus tenant custom domains
 * the operator explicitly allows — may read API responses from a
 * browser. Everything is env-driven (see .env.production.example):
 *
 *   CORS_ALLOWED_ORIGINS          comma-separated exact origins,
 *                                 e.g. "https://mercms.shop,https://admin.mercms.shop"
 *   CORS_ALLOWED_ORIGIN_SUFFIXES  comma-separated host suffixes for
 *                                 tenant custom domains, e.g.
 *                                 ".shop.example.com" (https only)
 *   DOMAIN                        when CORS_ALLOWED_ORIGINS is unset,
 *                                 the allowlist defaults to
 *                                 https://<DOMAIN> + https://admin.<DOMAIN>
 *
 * With neither variable set outside production, local development
 * origins (localhost) are allowed; in production the API fails
 * closed (no cross-origin browser access) rather than reflecting
 * arbitrary origins. Requests without an Origin header (curl,
 * server-to-server, health checks) are not CORS requests and pass.
 */

export interface CorsEnv {
	CORS_ALLOWED_ORIGINS?: string;
	CORS_ALLOWED_ORIGIN_SUFFIXES?: string;
	DOMAIN?: string;
	DOMAIN_ALIAS?: string;
	NODE_ENV?: string;
}

// Non-production fallback only (reached when neither an explicit
// list nor DOMAIN is configured): the template's default dev port
// plus the laptop local-dev ports (ARCH-29 — storefront 13000,
// admin console 13002). Production never reaches this list: with no
// configuration it fails closed instead (see allowedOriginsFromEnv).
const DEV_ORIGINS: readonly string[] = [
	"http://localhost:3000",
	"http://localhost:3001",
	"http://localhost:13000",
	"http://localhost:13002",
	"http://127.0.0.1:3000",
	"http://127.0.0.1:13000",
	"http://127.0.0.1:13002",
];

function splitList(value: string | undefined): string[] {
	if (!value) return [];
	return value
		.split(",")
		.map((item) => item.trim())
		.filter((item) => item.length > 0);
}

/** The exact origins allowed when they are configured explicitly. */
export function allowedOriginsFromEnv(env: CorsEnv): string[] {
	const explicit = splitList(env.CORS_ALLOWED_ORIGINS);
	if (explicit.length > 0) return explicit;
	const domain = env.DOMAIN?.trim().toLowerCase();
	if (domain) {
		const origins = [
			`https://${domain}`,
			`https://admin.${domain}`,
			// Dev Console UI runs on dev.<DOMAIN> and, identically, on
			// dev.<DOMAIN_ALIAS>; both call this API cross-origin.
			`https://dev.${domain}`,
		];
		const alias = env.DOMAIN_ALIAS?.trim().toLowerCase();
		if (alias && alias !== domain) {
			// The alias domain is the primary public face (mercms.com):
			// its apex + admin + dev origins call this API too — no
			// domain or subdomain is abandoned.
			origins.push(
				`https://${alias}`,
				`https://admin.${alias}`,
				`https://dev.${alias}`,
			);
		}
		return origins;
	}
	if (env.NODE_ENV !== "production") return [...DEV_ORIGINS];
	return [];
}

function originHost(origin: string): string | undefined {
	try {
		return new URL(origin).hostname.toLowerCase();
	} catch {
		return undefined;
	}
}

/**
 * Whether one Origin header value may access the API. Exact matches
 * win first; tenant suffixes match on the hostname only and never
 * for plain http (localhost development origins are exact-listed).
 */
export function isOriginAllowed(
	origin: string | undefined,
	env: CorsEnv,
): boolean {
	if (origin === undefined || origin === "") return true;
	if (allowedOriginsFromEnv(env).includes(origin)) return true;
	// Normalise to a leading dot: an operator writing
	// "shop.example.com" (no dot) must not silently allow the
	// look-alike host "evilshop.example.com" via a bare endsWith.
	const suffixes = splitList(env.CORS_ALLOWED_ORIGIN_SUFFIXES).map((s) => {
		const lower = s.toLowerCase();
		return lower.startsWith(".") ? lower : `.${lower}`;
	});
	if (suffixes.length === 0) return false;
	if (!origin.startsWith("https://")) return false;
	const host = originHost(origin);
	if (!host) return false;
	return suffixes.some(
		(suffix) => host === suffix.slice(1) || host.endsWith(suffix),
	);
}

export interface MerCorsOptions {
	origin: (
		origin: string | undefined,
		callback: (error: Error | null, allow?: boolean) => void,
	) => void;
	credentials: boolean;
	methods: string[];
	allowedHeaders: string[];
	exposedHeaders: string[];
	maxAge: number;
}

/** Builds the options object handed to Nest's enableCors(). */
export function buildCorsOptions(env: CorsEnv): MerCorsOptions {
	return {
		// A denied origin is refused gracefully (allow=false): the
		// cors middleware answers without any Access-Control-Allow-*
		// headers, so browsers block the response — while the
		// request itself is processed normally. Passing an Error to
		// the callback instead makes the middleware forward it to
		// the exception handler, which turned EVERY request from a
		// non-allowlisted Origin (preflights included) into an
		// HTTP 500 (production login outage, 2026-12-09).
		origin: (origin, callback) => {
			if (isOriginAllowed(origin, env)) callback(null, true);
			else callback(null, false);
		},
		credentials: true,
		methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
		allowedHeaders: [
			"authorization",
			"content-type",
			"idempotency-key",
			"x-request-id",
			"x-correlation-id",
			"x-tenant-id",
		],
		exposedHeaders: ["x-request-id", "x-correlation-id", "retry-after"],
		maxAge: 600,
	};
}
