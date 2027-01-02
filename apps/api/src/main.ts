import "reflect-metadata";
import { ValidationPipe, VersioningType } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
	DATABASE,
	initializePersistentStores,
	publishRealtimeEvent,
	setOutboxRealtimeSink,
	stopStorePersistence,
} from "@mer/backend-platform";
import { AppModule } from "./app.module";
import { MerPlatformBootstrapService } from "./bootstrap/mer-platform-bootstrap.service";
import { buildCorsOptions } from "./cors-options";
import { attachDevConsoleStream } from "./dev-console-stream";
import {
	FixedWindowRateLimiter,
	PostgresRateLimiter,
	createJsonBodyMiddleware,
	createRateLimitMiddleware,
	createRequestContextMiddleware,
	resolveHttpHardeningConfig,
} from "./http-hardening";
async function bootstrap() {
	// bodyParser off: the bounded JSON middleware below owns body
	// parsing so malformed/oversized payloads answer the standard
	// error envelope instead of Express' default HTML/stack.
	const app = await NestFactory.create(AppModule, { bodyParser: false });
	const hardening = resolveHttpHardeningConfig();
	const expressApp = app.getHttpAdapter().getInstance() as {
		disable(setting: string): void;
		set(setting: string, value: unknown): void;
	};
	expressApp.disable("x-powered-by");
	// Exactly one trusted hop (our nginx): req.ip then resolves to
	// the last X-Forwarded-For entry — the real client our proxy
	// appended — instead of the leftmost, client-claimed entry
	// that `trust proxy: true` would honour (rate-limit and
	// public-form IP buckets were spoofable by rotating a fake
	// XFF prefix).
	if (hardening.trustProxy) expressApp.set("trust proxy", 1);
	// Order matters: request id + security headers first (every
	// response carries them, errors included), then the public/auth
	// rate limit, then bounded JSON parsing ahead of routing.
	// The database handle is resolved before middleware registration
	// so the rate limiter can count in Postgres, shared across every
	// API instance (migration 010). API_RATE_LIMIT_SHARED_STORE=false
	// pins counting to this process; if Postgres is unreachable at
	// request time the limiter falls back to in-process counting and
	// logs a warning instead of blocking traffic.
	const db = await app.get(DATABASE);
	const rateLimiter = hardening.rateLimitSharedStore
		? new PostgresRateLimiter(
				db,
				hardening.rateLimitMax,
				hardening.rateLimitWindowMs,
			)
		: new FixedWindowRateLimiter(
				hardening.rateLimitMax,
				hardening.rateLimitWindowMs,
			);
	// The credential-free demo auto-login routes count against their
	// own much tighter per-IP cap, in the same shared store.
	const demoRateLimiter = hardening.rateLimitSharedStore
		? new PostgresRateLimiter(
				db,
				hardening.demoRateLimitMax,
				hardening.rateLimitWindowMs,
			)
		: new FixedWindowRateLimiter(
				hardening.demoRateLimitMax,
				hardening.rateLimitWindowMs,
			);
	console.log(
		`rate limit store: ${hardening.rateLimitSharedStore ? "postgres (shared)" : "in-process"}`,
	);
	app.use(createRequestContextMiddleware(hardening));
	app.use(createRateLimitMiddleware(hardening, rateLimiter, demoRateLimiter));
	app.use(createJsonBodyMiddleware(hardening));
	app.setGlobalPrefix("api");
	// CORS (ARCH-20): env-driven allowlist — apex + admin subdomain by
	// default, tenant custom domains only when the operator adds them.
	app.enableCors(
		buildCorsOptions({
			CORS_ALLOWED_ORIGINS: process.env.CORS_ALLOWED_ORIGINS,
			CORS_ALLOWED_ORIGIN_SUFFIXES:
				process.env.CORS_ALLOWED_ORIGIN_SUFFIXES,
			DOMAIN: process.env.DOMAIN,
			NODE_ENV: process.env.NODE_ENV,
		}),
	);
	app.enableVersioning({ type: VersioningType.URI, defaultVersion: "1" });
	app.useGlobalPipes(
		new ValidationPipe({
			whitelist: true,
			forbidNonWhitelisted: true,
			transform: true,
		}),
	);
	app.enableShutdownHooks();
	// Hydrate every registered module store from its Postgres snapshot
	// before accepting traffic, then write-through mutations on a
	// debounced hash-diff loop (see backend-platform store-snapshots).
	// This is what makes module data real and durable instead of
	// process-memory only.
	const { registered, hydrated } = await initializePersistentStores(db);
	console.log(
		`store snapshots: ${hydrated}/${registered} stores hydrated from database`,
	);
	// Verify/repair the public website claim against durable state:
	// site key "mercms" must belong to the super admin organisation
	// or form submissions land in an inbox nobody opens. Idempotent;
	// also runs from the Nest bootstrap hook. DEPLOY-FIX-2212: never
	// let bootstrap repair work hold the listen socket hostage — on
	// 22/12 the container stayed unhealthy for minutes after the
	// "verified" log. Bound the wait, log loudly, keep listening;
	// the repair continues in the background (catalog work is
	// already background-only inside the bootstrap service).
	const bootstrapStartedAt = Date.now();
	// Invalid/negative/huge values must not re-block listen: fall back
	// to 30s and clamp to [1s, 120s].
	const rawBootstrapTimeoutMs = Number(
		process.env.MER_BOOTSTRAP_TIMEOUT_MS ?? 30_000,
	);
	const bootstrapTimeoutMs =
		Number.isFinite(rawBootstrapTimeoutMs) && rawBootstrapTimeoutMs > 0
			? Math.min(Math.max(rawBootstrapTimeoutMs, 1_000), 120_000)
			: 30_000;
	let bootstrapTimer: NodeJS.Timeout | undefined;
	const bootstrapDone = app
		.get(MerPlatformBootstrapService)
		.ensurePublicSite()
		.catch((error) => {
			console.error("mer-platform bootstrap failed:", error);
		});
	const bootstrapTimedOut = await Promise.race([
		bootstrapDone.then(() => false),
		new Promise<boolean>((resolve) => {
			bootstrapTimer = setTimeout(() => resolve(true), bootstrapTimeoutMs);
			bootstrapTimer.unref?.();
		}),
	]);
	if (bootstrapTimer) clearTimeout(bootstrapTimer);
	if (bootstrapTimedOut) {
		console.error(
			`mer-platform bootstrap still running after ${bootstrapTimeoutMs}ms; continuing to listen, repair continues in background`,
		);
	} else {
		console.log(
			`mer-platform bootstrap done in ${Date.now() - bootstrapStartedAt}ms`,
		);
	}
	for (const signal of ["SIGTERM", "SIGINT"] as const) {
		process.once(signal, () => {
			void stopStorePersistence().catch((error) => {
				console.error("store snapshot shutdown flush failed:", error);
			});
		});
	}
	// Realtime (011-009): newly appended domain events are republished
	// to the dedicated realtime service over Postgres NOTIFY
	// (allowlist + size cap inside publishRealtimeEvent). Failure is
	// swallowed by the outbox sink wrapper — REST stays authoritative.
	setOutboxRealtimeSink(async (envelope) => {
		await publishRealtimeEvent(db, envelope);
	});
	const port = Number(process.env.PORT ?? 3001);
	await app.listen(port, "0.0.0.0");
	// Dev Console real-time stream (WebSocket, platform session only).
	attachDevConsoleStream(app.getHttpServer(), db);
	console.log(`api listening on 0.0.0.0:${port} (/api/v1/health)`);
}
void bootstrap().catch((error) => {
	console.error("api bootstrap failed:", error);
	process.exit(1);
});
