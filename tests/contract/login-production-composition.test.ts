import assert from "node:assert/strict";
import { request as httpRequest } from "node:http";
import { createRequire } from "node:module";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { DATABASE } from "../../packages/backend-platform/src/index";
import { PlatformAdminModule } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/platform-admin.module";
import { InMemoryPlatformTenantStore } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-tenant-store";
import { UserAccountsModule } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/user-accounts.module";
import { ApiErrorFilter } from "../../apps/api/src/api-error.filter";
import { FirstRunBootstrapService } from "../../apps/api/src/bootstrap/first-run-bootstrap.service";
import { buildCorsOptions } from "../../apps/api/src/cors-options";
import { HealthController } from "../../apps/api/src/health.controller";
import { SessionGuard } from "../../apps/api/src/session.guard";

/**
 * Regression test for the two production-only login failures of
 * 2026-12-09, reproduced at the deepest composition level the
 * harness supports:
 *
 *   1. The CORS origin callback answered a denied Origin with an
 *      Error, which the cors middleware turns into an HTTP 500 —
 *      and the production allowlist never contained the admin
 *      origin because DOMAIN/CORS_* were not wired into the api
 *      container's environment (compose anchors). Every browser
 *      login request and preflight died before reaching Nest.
 *   2. Domain services throw ApiError (ARCH-03: code + status),
 *      but the real apps/api composition registered no filter to
 *      translate it, so Nest's default handler served the USR-09
 *      401 INVALID_CREDENTIALS from verify-credentials as a 500.
 *
 * The composition below mirrors apps/api/src/app.module.ts for
 * the auth path (same feature modules, same APP_GUARD and
 * APP_FILTER registrations, the bootstrap service) and applies
 * the exact bootstrap wiring of
 * apps/api/src/main.ts (global prefix, URI versioning,
 * ValidationPipe, enableCors with the production env shape the
 * fixed compose delivers: DOMAIN set, NODE_ENV=production). The
 * one substitution is the DATABASE provider: the real
 * DatabaseModule needs a live PostgreSQL (TypeORM initialize()),
 * which the harness has not got, so a global stub provides the
 * same token backed by the in-memory api_sessions fake from
 * auth-session-bridge.test.ts. Booting the literal AppModule
 * (all 43 modules) against a real database remains verified
 * only by the production deployment itself — health and routing
 * are healthy there; the failures lived in this pipeline, which
 * is what this test drives over real HTTP.
 *
 * Framework loading: pnpm isolates each package's dependencies,
 * so from tests/contract the bare "@nestjs/*" specifiers do not
 * resolve (the root package does not depend on them). They are
 * loaded through the api package's own resolution root, where
 * the real composition's dependencies live.
 */
const apiRequire = createRequire(
	join(__dirname, "../../apps/api/package.json"),
);

interface NestAppLike {
	setGlobalPrefix(prefix: string): void;
	enableCors(options: unknown): void;
	enableVersioning(options: unknown): void;
	useGlobalPipes(...pipes: unknown[]): void;
	listen(port: number): Promise<unknown>;
	getHttpServer(): {
		address(): { port: number } | string | null;
	};
	get<T>(token: new (...args: never[]) => T): T;
	close(): Promise<void>;
}

type ModuleDecorator = (metadata: {
	global?: boolean;
	imports?: unknown[];
	controllers?: unknown[];
	providers?: unknown[];
	exports?: unknown[];
}) => (target: new () => object) => void;

const { NestFactory, APP_FILTER, APP_GUARD } = apiRequire("@nestjs/core") as {
	NestFactory: {
		create(
			module: unknown,
			options?: { logger: boolean },
		): Promise<NestAppLike>;
	};
	APP_FILTER: symbol;
	APP_GUARD: symbol;
};
const nestCommon = apiRequire("@nestjs/common") as {
	Global: () => (target: new () => object) => void;
	Module: ModuleDecorator;
	ValidationPipe: new (options: {
		whitelist: boolean;
		forbidNonWhitelisted: boolean;
		transform: boolean;
	}) => unknown;
	VersioningType: { URI: unknown };
};

interface ApiSessionRow {
	token_hash: string;
	tenant_id: string;
	account_id: string;
	permissions: string[];
	expires_at: Date;
}

/** In-memory api_sessions stand-in (bridge INSERT/DELETE, guard SELECT). */
class FakeApiSessionDatabase {
	readonly rows = new Map<string, ApiSessionRow>();

	async query(sql: string, params: unknown[] = []): Promise<unknown> {
		if (sql.startsWith("INSERT INTO api_sessions")) {
			const [tokenHash, tenantId, accountId, permissions, expiresAt] =
				params as [string, string, string, string[], Date];
			this.rows.set(tokenHash, {
				token_hash: tokenHash,
				tenant_id: tenantId,
				account_id: accountId,
				permissions: [...permissions],
				expires_at: expiresAt,
			});
			return [];
		}
		if (sql.startsWith("DELETE FROM api_sessions")) {
			this.rows.delete(params[0] as string);
			return [];
		}
		if (
			sql.startsWith(
				"SELECT tenant_id, account_id, permissions FROM api_sessions",
			)
		) {
			const row = this.rows.get(params[0] as string);
			if (!row || row.expires_at.getTime() <= Date.now()) return [];
			return [
				{
					tenant_id: row.tenant_id,
					account_id: row.account_id,
					permissions: [...row.permissions],
				},
			];
		}
		throw new Error(`Unexpected SQL: ${sql}`);
	}
}

const fakeDb = new FakeApiSessionDatabase();

class StubDatabaseModule {}
nestCommon.Global()(StubDatabaseModule);
nestCommon.Module({
	providers: [{ provide: DATABASE, useValue: fakeDb }],
	exports: [DATABASE],
})(StubDatabaseModule);

class ProductionCompositionModule {}
nestCommon.Module({
	imports: [StubDatabaseModule, UserAccountsModule, PlatformAdminModule],
	controllers: [HealthController],
	providers: [
		{ provide: APP_GUARD, useClass: SessionGuard },
		{ provide: APP_FILTER, useClass: ApiErrorFilter },
		FirstRunBootstrapService,
	],
})(ProductionCompositionModule);

const ADMIN_ORIGIN = "https://admin.mercms.shop";
const EVIL_ORIGIN = "https://phishing.example";
const ADMIN_EMAIL = "owner@mer.example";
const ADMIN_PASSWORD = "Bootstrap#2026";

const BOOTSTRAP_ENV: Record<string, string> = {
	BOOTSTRAP_ORG_NAME: "Cửa hàng MER",
	BOOTSTRAP_ADMIN_EMAIL: ADMIN_EMAIL,
	BOOTSTRAP_ADMIN_PASSWORD: ADMIN_PASSWORD,
};

interface HttpResult {
	status: number;
	headers: Record<string, string | string[] | undefined>;
	body: string;
	json: unknown;
}

function callHttp(
	port: number,
	options: {
		method: string;
		path: string;
		headers?: Record<string, string>;
		body?: unknown;
	},
): Promise<HttpResult> {
	return new Promise((resolve, reject) => {
		const payload =
			options.body === undefined
				? undefined
				: JSON.stringify(options.body);
		const req = httpRequest(
			{
				host: "127.0.0.1",
				port,
				path: options.path,
				method: options.method,
				headers: {
					...(payload !== undefined
						? {
								"content-type": "application/json",
								"content-length":
									Buffer.byteLength(payload).toString(),
							}
						: {}),
					...options.headers,
				},
			},
			(res) => {
				const chunks: Buffer[] = [];
				res.on("data", (chunk) => chunks.push(chunk as Buffer));
				res.on("end", () => {
					const body = Buffer.concat(chunks).toString("utf8");
					let json: unknown;
					try {
						json = JSON.parse(body);
					} catch {
						json = undefined;
					}
					resolve({
						status: res.statusCode ?? 0,
						headers: res.headers,
						body,
						json,
					});
				});
			},
		);
		req.on("error", reject);
		if (payload !== undefined) req.write(payload);
		req.end();
	});
}

let app: NestAppLike;
let port = 0;
let orgId = "";
const savedEnv: Record<string, string | undefined> = {};

function loginPath(): string {
	return `/api/v1/orgs/${orgId}/user-accounts/auth/verify-credentials`;
}

before(async () => {
	for (const [key, value] of Object.entries(BOOTSTRAP_ENV)) {
		savedEnv[key] = process.env[key];
		process.env[key] = value;
	}
	app = await NestFactory.create(ProductionCompositionModule, {
		logger: false,
	});
	// main.ts bootstrap wiring, verbatim (apps/api/src/main.ts).
	app.setGlobalPrefix("api");
	app.enableCors(
		buildCorsOptions({
			CORS_ALLOWED_ORIGINS: undefined,
			CORS_ALLOWED_ORIGIN_SUFFIXES: undefined,
			DOMAIN: "mercms.shop",
			NODE_ENV: "production",
		}),
	);
	app.enableVersioning({
		type: nestCommon.VersioningType.URI,
		defaultVersion: "1",
	});
	app.useGlobalPipes(
		new nestCommon.ValidationPipe({
			whitelist: true,
			forbidNonWhitelisted: true,
			transform: true,
		}),
	);
	await app.listen(0);
	const address = app.getHttpServer().address();
	assert.ok(address !== null && typeof address === "object");
	port = address.port;
	// The bootstrap service provisioned the first org during boot;
	// read its deterministic id back from the tenant store.
	const tenants = app.get(InMemoryPlatformTenantStore).listTenants();
	assert.equal(tenants.length, 1);
	orgId = tenants[0]?.id ?? "";
	assert.notEqual(orgId, "");
});

after(async () => {
	await app.close();
	for (const key of Object.keys(BOOTSTRAP_ENV)) {
		if (savedEnv[key] === undefined) delete process.env[key];
		else process.env[key] = savedEnv[key];
	}
});

test("composition: health is public and the guard still guards", async () => {
	const health = await callHttp(port, {
		method: "GET",
		path: "/api/v1/health",
	});
	assert.equal(health.status, 200);
	assert.deepEqual(health.json, { status: "ok" });

	const guarded = await callHttp(port, {
		method: "GET",
		path: `/api/v1/orgs/${orgId}/user-accounts`,
	});
	assert.equal(guarded.status, 401);
});

test("cors: admin-origin preflight is answered, not a 500", async () => {
	const preflight = await callHttp(port, {
		method: "OPTIONS",
		path: loginPath(),
		headers: {
			origin: ADMIN_ORIGIN,
			"access-control-request-method": "POST",
			"access-control-request-headers": "content-type",
		},
	});
	assert.notEqual(preflight.status, 500);
	assert.equal(
		preflight.headers["access-control-allow-origin"],
		ADMIN_ORIGIN,
	);
});

test("cors: a disallowed origin is denied gracefully, never a 500", async () => {
	const preflight = await callHttp(port, {
		method: "OPTIONS",
		path: loginPath(),
		headers: {
			origin: EVIL_ORIGIN,
			"access-control-request-method": "POST",
			"access-control-request-headers": "content-type",
		},
	});
	assert.notEqual(preflight.status, 500);
	assert.equal(preflight.headers["access-control-allow-origin"], undefined);

	// The request itself is still processed (CORS is a browser
	// control, not server authentication): the wrong password gets
	// its ordinary 401, just without any CORS allowance headers.
	const denied = await callHttp(port, {
		method: "POST",
		path: loginPath(),
		headers: { origin: EVIL_ORIGIN },
		body: { email: ADMIN_EMAIL, password: "WrongPass-999!" },
	});
	assert.equal(denied.status, 401);
	assert.equal(denied.headers["access-control-allow-origin"], undefined);
});

test("login: wrong password is 401 INVALID_CREDENTIALS, not a 500", async () => {
	const res = await callHttp(port, {
		method: "POST",
		path: loginPath(),
		headers: { origin: ADMIN_ORIGIN },
		body: { email: ADMIN_EMAIL, password: "WrongPass-999!" },
	});
	assert.equal(res.status, 401);
	assert.equal(res.headers["access-control-allow-origin"], ADMIN_ORIGIN);
	const body = res.json as {
		error?: { code?: string; message?: string; requestId?: string };
	};
	assert.equal(body.error?.code, "INVALID_CREDENTIALS");
	assert.equal(body.error?.message, "Invalid email or password");
	assert.equal(typeof body.error?.requestId, "string");
	assert.equal(res.headers["x-request-id"], body.error?.requestId);
});

test("login: the bootstrap owner skips MFA enrolment by default", async () => {
	const res = await callHttp(port, {
		method: "POST",
		path: loginPath(),
		headers: { origin: ADMIN_ORIGIN },
		body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
	});
	// Nest's POST default is 201; the credentials verified and the
	// service returned the verification result for the MFA branch.
	assert.equal(res.status, 201);
	const body = res.json as {
		data?: {
			credentialsVerified?: boolean;
			mfaRequired?: boolean;
			mfaEnabled?: boolean;
			account?: { email?: string };
		};
	};
	assert.equal(body.data?.credentialsVerified, true);
	// Enrolment is optional by default: the unenrolled owner goes
	// straight to opening a session, no TOTP step in between.
	assert.equal(body.data?.mfaRequired, false);
	assert.equal(body.data?.mfaEnabled, false);
	assert.equal(body.data?.account?.email, ADMIN_EMAIL);
});
