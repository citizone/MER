import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { join } from "node:path";
import { REPO_ROOT } from "./inventory";

// pnpm isolates deps: load Nest through apps/api resolution root.
const apiRequire = createRequire(join(REPO_ROOT, "apps/api/package.json"));
apiRequire("reflect-metadata");
const { Global, Module, ValidationPipe, VersioningType } = apiRequire("@nestjs/common");
const { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, NestFactory } = apiRequire("@nestjs/core");
import { DATABASE, normalizeSearchText } from "../../packages/backend-platform/src/index";
import * as BackendModules from "../../packages/backend-modules/src/public";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { ApiErrorFilter } from "../../apps/api/src/api-error.filter";
import { ActorIdentityInterceptor } from "../../apps/api/src/actor-identity.interceptor";
import { HealthController } from "../../apps/api/src/health.controller";
import { SessionGuard } from "../../apps/api/src/session.guard";
import {
	createJsonBodyMiddleware,
	createRateLimitMiddleware,
	createRequestContextMiddleware,
	FixedWindowRateLimiter,
	resolveHttpHardeningConfig,
} from "../../apps/api/src/http-hardening";

interface ApiSessionRow {
	token_hash: string;
	tenant_id: string;
	account_id: string;
	permissions: string[];
	expires_at: Date;
}

/**
 * In-memory api_sessions plus a generic equality-where table emulation
 * for plain INSERT/UPDATE/SELECT/DELETE ... RETURNING shapes (the
 * DB-backed catalog tables), so modules depending on catalog rows can
 * seed real products through the API. Snapshot/rate-limit tables keep
 * the empty-result behaviour.
 */
export class FakeDatabase {
	readonly sessions = new Map<string, ApiSessionRow>();
	readonly queries: string[] = [];
	private readonly tables = new Map<string, Record<string, unknown>[]>();
	private lastTimestamp = 0;
	private nextTimestamp(): Date {
		this.lastTimestamp = Math.max(Date.now(), this.lastTimestamp + 1);
		return new Date(this.lastTimestamp);
	}

	private table(name: string): Record<string, unknown>[] {
		let rows = this.tables.get(name);
		if (!rows) {
			rows = [];
			this.tables.set(name, rows);
		}
		return rows;
	}

	private genericQuery(sql: string, params: unknown[]): unknown {
		const insert = sql.match(
			/^INSERT INTO (\w+) \(([^)]+)\) VALUES \(([^)]+)\)( RETURNING .+)?$/s,
		);
		if (insert && !insert[1]!.startsWith("mer_")) {
			const cols = insert[2]!.split(",").map((c) => c.trim());
			const placeholders = insert[3]!.split(",").map((c) => c.trim());
			const row: Record<string, unknown> = {};
			cols.forEach((col, i) => {
				const ph = placeholders[i]!.match(/^\$(\d+)$/);
				row[col] = ph ? params[Number(ph[1]) - 1] : null;
			});
			if (row.created_at === undefined) row.created_at = this.nextTimestamp();
			if (row.updated_at === undefined) row.updated_at = row.created_at;
			this.table(insert[1]!).push(row);
			return insert[4] ? [{ ...row }] : [];
		}
		const update = sql.match(
			/^UPDATE (\w+) SET (.+?) WHERE (.+?)( RETURNING .+)?$/s,
		);
		if (update && !update[1]!.startsWith("mer_")) {
			const rows = this.table(update[1]!).filter((row) =>
				this.matchesWhere(row, update[3]!, params),
			);
			for (const row of rows) {
				for (const assignment of update[2]!.split(",")) {
					const m = assignment.trim().match(/^(\w+) = \$(\d+)$/);
					if (m) row[m[1]!] = params[Number(m[2]) - 1];
				}
			}
			return update[4] ? rows.map((r) => ({ ...r })) : [];
		}
		const select = sql.match(/^SELECT (.+?) FROM (\w+)( WHERE .+?)?( ORDER BY (.+?))?( LIMIT \$(\d+))?( OFFSET \$(\d+))?$/s);
		if (select && !select[2]!.startsWith("mer_")) {
			let rows = this.table(select[2]!).filter((row) =>
				select[3] ? this.matchesWhere(row, select[3].slice(7), params) : true,
			);
			if (/^COUNT\(\*\)/.test(select[1]!)) {
				return [{ count: String(rows.length) }];
			}
			if (select[5]) {
				const terms = select[5].split(",").map((t) => {
					const m = t.trim().match(/^(\w+)(?:\s+(ASC|DESC))?$/i);
					return { key: m?.[1] ?? t.trim(), desc: /desc/i.test(m?.[2] ?? "") };
				});
				const val = (v: unknown) =>
					v instanceof Date ? v.getTime() : (v as any);
				rows = [...rows].sort((a, b) => {
					for (const { key, desc } of terms) {
						const av = val(a[key]);
						const bv = val(b[key]);
						const cmp =
							av === bv ? 0 : av === undefined || av === null ? -1 : bv === undefined || bv === null ? 1 : av < bv ? -1 : 1;
						if (cmp !== 0) return desc ? -cmp : cmp;
					}
					return 0;
				});
			}
			const offset = select[9] ? Number(params[Number(select[9]) - 1]) : 0;
			const limit = select[7] ? Number(params[Number(select[7]) - 1]) : undefined;
			rows = rows.slice(offset, limit === undefined ? undefined : offset + limit);
			return rows.map((r) => ({ ...r }));
		}
		const del = sql.match(/^DELETE FROM (\w+)( WHERE .+)?$/s);
		if (del && !del[1]!.startsWith("mer_")) {
			const rows = this.table(del[1]!);
			const kept = del[2]
				? rows.filter((row) => !this.matchesWhere(row, del[2]!.slice(7), params))
				: [];
			this.tables.set(del[1]!, kept);
			return [];
		}
		return undefined;
	}

	private matchesWhere(
		row: Record<string, unknown>,
		where: string,
		params: unknown[],
	): boolean {
		// Normalized search clause (searchTextSqlExpression): the LIKE
		// params already carry the normalized needle; mirror
		// matchesSearch semantics on sku/name.
		if (where.includes("regexp_replace(lower(translate")) {
			const like = where.match(/LIKE \$(\d+)/);
			const term = String(params[Number(like?.[1] ?? 0) - 1] ?? "").replace(
				/%/g,
				"",
			);
			const compact = term.replace(/ /g, "");
			const hit = [row.sku, row.name].some((field) => {
				const haystack = normalizeSearchText(field);
				return (
					haystack.includes(term) ||
					haystack.replace(/ /g, "").includes(compact)
				);
			});
			if (!hit) return false;
		}
		// ILIKE search clause: (sku ILIKE $n OR name ILIKE $n)
		const ilike = where.match(/\(sku ILIKE \$(\d+) OR name ILIKE \$\d+\)/);
		if (ilike) {
			const term = String(params[Number(ilike[1]) - 1] ?? "")
				.replace(/%/g, "")
				.toLowerCase();
			const hit =
				String(row.sku ?? "").toLowerCase().includes(term) ||
				String(row.name ?? "").toLowerCase().includes(term);
			if (!hit) return false;
		}
		// CATALOG-FIX-2012 structured catalog filters.
		const lowerEq = where.match(/lower\(tenant_id::text\) = (?:lower\()?\$(\d+)\)?/);
		if (
			lowerEq &&
			String(row.tenant_id ?? "").toLowerCase() !==
				String(params[Number(lowerEq[1]) - 1] ?? "").toLowerCase()
		) {
			return false;
		}
		const anyOf = (pattern: RegExp, values: unknown[]): boolean | null => {
			const m = where.match(pattern);
			if (!m) return null;
			const wanted = (params[Number(m[1]) - 1] as unknown[]).map((v) =>
				String(v).toLowerCase(),
			);
			return values.some((v) => wanted.includes(String(v ?? "").toLowerCase()));
		};
		const storefront =
			typeof row.storefront === "string"
				? (() => {
						try {
							return JSON.parse(row.storefront as string);
						} catch {
							return {};
						}
					})()
				: ((row.storefront as Record<string, unknown>) ?? {});
		const jsonbRefs = (field: string): boolean | null => {
			const pattern = new RegExp(
				`storefront->'${field}'[\\s\\S]*?jsonb_array_elements_text\\(\\$(\\d+)::jsonb\\)`,
			);
			const m = where.match(pattern);
			if (!m) return null;
			const wanted = (JSON.parse(String(params[Number(m[1]) - 1])) as string[]).map(
				(v) => v.toLowerCase(),
			);
			const refs = (storefront[field] as string[] | undefined) ?? [];
			return refs.some((ref) => wanted.includes(String(ref).toLowerCase()));
		};
		const categoryAny = anyOf(
			/lower\(COALESCE\(category_id, ''\)\) = ANY\(\$(\d+)::text\[\]\)/,
			[row.category_id],
		);
		if (categoryAny !== null) {
			const inProfile = jsonbRefs("categoryIds");
			if (!categoryAny && !inProfile) return false;
		}
		const brandAny = anyOf(
			/lower\(COALESCE\(brand_id, ''\)\) = ANY\(\$(\d+)::text\[\]\)/,
			[row.brand_id, row.brand_name],
		);
		if (brandAny === false) return false;
		for (const field of ["tagIds", "collectionIds", "labelIds"]) {
			if (jsonbRefs(field) === false) return false;
		}
		const publish = where.match(
			/COALESCE\(storefront->>'publishStatus', 'published'\) = \$(\d+)/,
		);
		if (
			publish &&
			String(storefront.publishStatus ?? "published") !==
				String(params[Number(publish[1]) - 1])
		) {
			return false;
		}
		// Public gate: explicit publishStatus only (absent = unpublished).
		const explicitPublish = where.match(
			/(?<!COALESCE\()storefront->>'publishStatus' = \$(\d+)/,
		);
		if (
			explicitPublish &&
			String(storefront.publishStatus ?? "") !==
				String(params[Number(explicitPublish[1]) - 1])
		) {
			return false;
		}
		const featured = where.match(/isFeatured'\)::boolean, false\) = \$(\d+)/);
		if (
			featured &&
			(storefront.isFeatured === true) !==
				Boolean(params[Number(featured[1]) - 1])
		) {
			return false;
		}
		const condition = where.match(/COALESCE\(condition, 'new'\) = \$(\d+)/);
		if (
			condition &&
			String(row.condition ?? "new") !== String(params[Number(condition[1]) - 1])
		) {
			return false;
		}
		const productAny = where.match(/product_id = ANY\(\$(\d+)::uuid\[\]\)/);
		if (productAny) {
			const wanted = params[Number(productAny[1]) - 1] as string[];
			if (!wanted.includes(String(row.product_id))) return false;
		}
		for (const clause of where.split(/ AND /)) {
			const m = clause.trim().match(/^(\w+) = \$(\d+)$/);
			if (m && row[m[1]!] !== params[Number(m[2]) - 1]) return false;
		}
		return true;
	}
	async query(sql: string, params: unknown[] = []): Promise<unknown> {
		this.queries.push(sql);
		if (sql.startsWith("INSERT INTO api_sessions")) {
			const [tokenHash, tenantId, accountId, permissions, expiresAt] =
				params as [string, string, string, string[], Date];
			this.sessions.set(tokenHash, {
				token_hash: tokenHash,
				tenant_id: tenantId,
				account_id: accountId,
				permissions: [...permissions],
				expires_at: expiresAt,
			});
			return [];
		}
		if (sql.startsWith("DELETE FROM api_sessions")) {
			this.sessions.delete(params[0] as string);
			return [];
		}
		if (sql.startsWith("SELECT tenant_id, account_id, permissions FROM api_sessions")) {
			const row = this.sessions.get(params[0] as string);
			if (!row || row.expires_at.getTime() <= Date.now()) return [];
			return [
				{
					tenant_id: row.tenant_id,
					account_id: row.account_id,
					permissions: [...row.permissions],
				},
			];
		}
		const generic = this.genericQuery(sql.trim(), params);
		if (generic !== undefined) return generic;
		// Rate-limit buckets / snapshots / misc: behave as empty result.
		return [];
	}
	async initialize(): Promise<this> {
		return this;
	}
}

export interface TestActor {
	tenantId: string;
	accountId: string;
	email: string;
	token: string;
}

export interface ApiResponse {
	status: number;
	body: any;
	headers: Headers;
}

export class TestApi {
	constructor(
		readonly baseUrl: string,
		readonly db: FakeDatabase,
		private readonly app: any,
	) {}

	get<T>(service: new (...args: any[]) => T): T {
		return this.app.get(service);
	}

	async close(): Promise<void> {
		await this.app.close();
	}

	async request(
		method: string,
		path: string,
		options: {
			token?: string;
			body?: unknown;
			headers?: Record<string, string>;
			rawBody?: string;
		} = {},
	): Promise<ApiResponse> {
		const headers: Record<string, string> = {
			"content-type": "application/json",
			...(options.headers ?? {}),
		};
		if (options.token) headers.authorization = `Bearer ${options.token}`;
		const res = await fetch(`${this.baseUrl}${path}`, {
			method,
			headers,
			body:
				options.rawBody ??
				(options.body === undefined ? undefined : JSON.stringify(options.body)),
		});
		const text = await res.text();
		let body: any = null;
		try {
			body = text ? JSON.parse(text) : null;
		} catch {
			body = text;
		}
		return { status: res.status, body, headers: res.headers };
	}

	/** Create a real account in a tenant and mint a real bridged session. */
	async createActor(
		tenantId: string,
		role: "owner" | "admin" | "staff" | "customer" = "owner",
	): Promise<TestActor> {
		const accounts = this.get(UserAccountsService);
		const email = `${role}-${randomUUID().slice(0, 8)}@mer.test`;
		const password = "Test-Password-123!";
		let accountId: string;
		if (role === "customer") {
			const view: any = (accounts as any).registerCustomer(tenantId, {
				email,
				displayName: "Test Customer",
				password,
			});
			// registerCustomer returns { account, verificationToken }.
			accountId = view.account.id;
		} else {
			const view: any = accounts.registerStaff(tenantId, {
				email,
				displayName: `Test ${role}`,
				password,
			});
			accountId = view.id;
			if (role !== "staff") accounts.assignRole(tenantId, accountId, role);
		}
		accounts.activate(tenantId, accountId);
		const session: any = await accounts.openSession(tenantId, accountId, {
			deviceLabel: "test-harness",
		});
		return { tenantId, accountId, email, token: session.apiToken };
	}

	newTenant(): string {
		return randomUUID();
	}
}

let bootPromise: Promise<TestApi> | null = null;

/** Boot the full API composition (all backend modules) once per process. */
export function bootTestApi(): Promise<TestApi> {
	if (!bootPromise) bootPromise = boot();
	return bootPromise;
}

async function boot(): Promise<TestApi> {
	const db = new FakeDatabase();
	class TestDatabaseModule {}
	Global()(TestDatabaseModule);
	Module({
		providers: [{ provide: DATABASE, useValue: db }],
		exports: [DATABASE],
	})(TestDatabaseModule);

	const moduleClasses = Object.entries(BackendModules)
		.filter(([name, value]) => name.endsWith("Module") && typeof value === "function")
		.map(([, value]) => value as any);

	class TestAppModule {}
	Module({
		imports: [TestDatabaseModule, ...moduleClasses],
		controllers: [HealthController],
		providers: [
			{ provide: APP_GUARD, useClass: SessionGuard },
			{ provide: APP_FILTER, useClass: ApiErrorFilter },
			{ provide: APP_INTERCEPTOR, useClass: ActorIdentityInterceptor },
		],
	})(TestAppModule);

	const app = await NestFactory.create(TestAppModule, {
		bodyParser: false,
		logger: false,
	});
	const hardening = resolveHttpHardeningConfig({
		...process.env,
		API_RATE_LIMIT_MAX: "100000",
	} as any);
	app.use(createRequestContextMiddleware(hardening));
	app.use(
		createRateLimitMiddleware(
			hardening,
			new FixedWindowRateLimiter(100000, 60_000),
		),
	);
	app.use(createJsonBodyMiddleware(hardening));
	app.enableCors({ origin: true });
	app.setGlobalPrefix("api");
	app.enableVersioning({ type: VersioningType.URI, defaultVersion: "1" });
	app.useGlobalPipes(
		new ValidationPipe({
			whitelist: true,
			forbidNonWhitelisted: true,
			transform: true,
		}),
	);
	await app.listen(0, "127.0.0.1");
	const address = app.getHttpServer().address();
	const baseUrl = `http://127.0.0.1:${address.port}/api/v1`;
	return new TestApi(baseUrl, db, app);
}
