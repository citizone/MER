import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
	createRateLimitMiddleware,
	rateLimitScope,
	resolveHttpHardeningConfig,
} from "../../apps/api/src/http-hardening";
import { SessionGuard } from "../../apps/api/src/session.guard";
import { deterministicDemoOrgId } from "../../apps/api/src/bootstrap/demo-admin-bootstrap.service";
import { PUBLIC_ROUTE } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { ApiSessionBridge } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/api-session-bridge";
import {
	DEMO_TICKET_TTL_MS,
	UserAccountsService,
} from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { DEMO_READONLY_PERMISSION } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/domain/account";

/**
 * One-touch public demo auto-login + anti-trap navigation (luong Q):
 * a single-use 90-second ticket is exchanged for a read-only demo
 * session; no demo password exists in any frontend; the demo routes
 * are rate-limited per IP under their own tight scope; every error /
 * 404 surface offers home/demo/Zalo exits instead of a lone reload.
 */

const DEMO_TENANT = deterministicDemoOrgId("mer-demo");
const REAL_TENANT = "11111111-1111-4111-8111-111111111111";
const DEMO_EMAIL = "demo@mercms.shop";
// Only ever handed to ensurePublicDemoAccount in this test; the
// production bootstrap generates a random unknown password per start.
const TEST_PASSWORD = "Test-ViewOnly-Pass-2026!";

function hasCode(code: string, status: number) {
	return (error: unknown) =>
		typeof error === "object" &&
		error !== null &&
		(error as { code?: string }).code === code &&
		(error as { status?: number }).status === status;
}

class FakeApiSessionDatabase {
	readonly rows = new Map<
		string,
		{
			tenant_id: string;
			account_id: string;
			permissions: string[];
			expires_at: Date;
		}
	>();

	async query(sql: string, params: unknown[] = []): Promise<unknown> {
		if (sql.startsWith("INSERT INTO api_sessions")) {
			const [tokenHash, tenantId, accountId, permissions, expiresAt] =
				params as [string, string, string, string[], Date];
			this.rows.set(tokenHash, {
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

function makeDemo(now: () => number = () => Date.now()) {
	const db = new FakeApiSessionDatabase();
	const accounts = new UserAccountsService(
		new InMemoryAccountStore(),
		new AuditStore(),
		now,
		new ApiSessionBridge(db),
	);
	const created = accounts.ensurePublicDemoAccount(DEMO_TENANT, {
		email: DEMO_EMAIL,
		displayName: "Khách xem demo (chỉ xem)",
		password: TEST_PASSWORD,
	});
	return { db, accounts, demoAccountId: created.account.id };
}

test("demo ticket: issue + exchange opens a read-only session, ticket is single-use", async () => {
	const { db, accounts, demoAccountId } = makeDemo();
	const issued = accounts.issueDemoTicket(DEMO_TENANT);
	assert.match(issued.ticket, /^[0-9a-f]{64}$/);
	assert.ok(issued.expiresAt - Date.now() <= DEMO_TICKET_TTL_MS);
	assert.ok(issued.expiresAt - Date.now() > DEMO_TICKET_TTL_MS - 5_000);

	const result = await accounts.exchangeDemoTicket(
		DEMO_TENANT,
		issued.ticket,
		{ deviceLabel: "test" },
	);
	assert.equal(result.account.id, demoAccountId);
	assert.equal(result.account.email, DEMO_EMAIL);
	assert.ok(result.session.apiToken.length >= 32);
	assert.ok(
		result.effectivePermissions.includes(DEMO_READONLY_PERMISSION),
	);
	assert.ok(
		result.effectivePermissions.every(
			(permission) =>
				permission.endsWith(".read") ||
				permission === DEMO_READONLY_PERMISSION,
		),
		"auto-login session must be read-only",
	);
	// The bridged api_sessions row carries the same read-only set.
	const rows = [...db.rows.values()];
	assert.equal(rows.length, 1);
	assert.equal(rows[0]?.tenant_id, DEMO_TENANT);
	assert.ok(rows[0]?.permissions.includes(DEMO_READONLY_PERMISSION));

	// Replay: the same ticket can never open a second session.
	await assert.rejects(
		accounts.exchangeDemoTicket(DEMO_TENANT, issued.ticket),
		hasCode("DEMO_TICKET_INVALID", 401),
	);
	// Garbage / malformed tickets fail the same uniform way.
	await assert.rejects(
		accounts.exchangeDemoTicket(DEMO_TENANT, "not-a-ticket"),
		hasCode("DEMO_TICKET_INVALID", 401),
	);
	await assert.rejects(
		accounts.exchangeDemoTicket(DEMO_TENANT, "0".repeat(64)),
		hasCode("DEMO_TICKET_INVALID", 401),
	);
});

test("demo ticket: expiry and cross-tenant presentation burn the ticket", async () => {
	let now = 1_700_000_000_000;
	const { accounts } = makeDemo(() => now);

	const expired = accounts.issueDemoTicket(DEMO_TENANT);
	now += DEMO_TICKET_TTL_MS + 1;
	await assert.rejects(
		accounts.exchangeDemoTicket(DEMO_TENANT, expired.ticket),
		hasCode("DEMO_TICKET_INVALID", 401),
	);

	// A ticket minted for the demo tenant presented against a real
	// tenant is refused AND consumed (no retry against the right one).
	const fresh = accounts.issueDemoTicket(DEMO_TENANT);
	await assert.rejects(
		accounts.exchangeDemoTicket(REAL_TENANT, fresh.ticket),
		hasCode("DEMO_TICKET_INVALID", 401),
	);
	await assert.rejects(
		accounts.exchangeDemoTicket(DEMO_TENANT, fresh.ticket),
		hasCode("DEMO_TICKET_INVALID", 401),
	);
});

test("demo ticket: real tenants and tampered demo accounts fail closed", async () => {
	const { accounts } = makeDemo();
	// No public demo account in a real tenant: no ticket, ever.
	assert.throws(
		() => accounts.issueDemoTicket(REAL_TENANT),
		hasCode("DEMO_NOT_AVAILABLE", 404),
	);

	// Suspend the demo account after minting: exchange re-checks the
	// account state and refuses (and burns the ticket).
	const issued = accounts.issueDemoTicket(DEMO_TENANT);
	const demo = accounts
		.listAccountsPage(DEMO_TENANT, {}, {})
		.items.find((account) => account.email === DEMO_EMAIL);
	assert.ok(demo);
	accounts.suspend(DEMO_TENANT, demo.id);
	await assert.rejects(
		accounts.exchangeDemoTicket(DEMO_TENANT, issued.ticket),
		hasCode("DEMO_TICKET_INVALID", 401),
	);
	assert.throws(
		() => accounts.issueDemoTicket(DEMO_TENANT),
		hasCode("DEMO_NOT_AVAILABLE", 404),
	);
});

test("demo auto-login session: guard allows reads, refuses every write", async () => {
	const { db, accounts } = makeDemo();
	const { ticket } = accounts.issueDemoTicket(DEMO_TENANT);
	const { session } = await accounts.exchangeDemoTicket(
		DEMO_TENANT,
		ticket,
	);
	const authorization = `Bearer ${session.apiToken}`;

	const readHandler = () => undefined;
	const writeHandler = () => undefined;
	const meta = new Map<object, string>([
		[readHandler, "pos-sales.read"],
		[writeHandler, "pos-sales.manage"],
	]);
	const guard = new SessionGuard(
		db as never,
		{
			get: (key: string, target: object) =>
				key === PUBLIC_ROUTE ? undefined : meta.get(target),
		} as never,
	);
	const context = (handler: object, method: string, url: string) =>
		({
			getClass: () => class AnonymousController {},
			getHandler: () => handler,
			switchToHttp: () => ({
				getRequest: () => ({
					headers: { authorization },
					params: { orgId: DEMO_TENANT },
					method,
					url,
					originalUrl: url,
				}),
			}),
		}) as never;

	const base = `/api/v1/orgs/${DEMO_TENANT}`;
	assert.equal(
		await guard.canActivate(
			context(readHandler, "GET", `${base}/pos-sales/orders`),
		),
		true,
	);
	for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
		await assert.rejects(
			guard.canActivate(
				context(writeHandler, method, `${base}/pos-sales/orders`),
			),
			(error: unknown) =>
				typeof error === "object" &&
				error !== null &&
				(error as { getStatus?: () => number }).getStatus?.() === 403,
			`${method} must be refused for the auto-login demo session`,
		);
	}
});

test("demo auto-login routes are rate-limited per IP under a tight scope", () => {
	assert.equal(
		rateLimitScope(
			`/api/v1/orgs/${DEMO_TENANT}/user-accounts/auth/demo-ticket`,
		),
		"demo-auth",
	);
	assert.equal(
		rateLimitScope(
			`/api/v1/orgs/${DEMO_TENANT}/user-accounts/auth/demo-session`,
		),
		"demo-auth",
	);
	// Default cap is far below the general auth cap.
	const config = resolveHttpHardeningConfig({});
	assert.equal(config.demoRateLimitMax, 20);
	assert.ok(config.demoRateLimitMax < config.rateLimitMax);
	assert.equal(
		resolveHttpHardeningConfig({ API_DEMO_RATE_LIMIT_MAX: "0" })
			.demoRateLimitMax,
		0,
	);

	// Behaviour: the (cap+1)-th demo request from one IP gets 429,
	// another IP is unaffected, and the demo scope stays enforced
	// even when the general auth limit is switched off.
	const tight = resolveHttpHardeningConfig({
		API_RATE_LIMIT_MAX: "0",
		API_DEMO_RATE_LIMIT_MAX: "3",
	});
	const middleware = createRateLimitMiddleware(tight);
	const hit = (ip: string): number => {
		let status = 200;
		middleware(
			{
				method: "POST",
				url: `/api/v1/orgs/${DEMO_TENANT}/user-accounts/auth/demo-ticket`,
				headers: {},
				ip,
			},
			{
				setHeader: () => undefined,
				status: (code: number) => {
					status = code;
					return { json: () => undefined };
				},
			},
			() => undefined,
		);
		return status;
	};
	assert.equal(hit("203.0.113.7"), 200);
	assert.equal(hit("203.0.113.7"), 200);
	assert.equal(hit("203.0.113.7"), 200);
	assert.equal(hit("203.0.113.7"), 429);
	assert.equal(hit("203.0.113.8"), 200);
});

function readTree(dir: string): string {
	let out = "";
	for (const entry of readdirSync(dir)) {
		if (entry === "node_modules" || entry === ".next") continue;
		const path = join(dir, entry);
		if (statSync(path).isDirectory()) out += readTree(path);
		else if (/\.(ts|tsx)$/.test(entry)) out += readFileSync(path, "utf8");
	}
	return out;
}

test("no demo credential in any frontend; entry points are one-touch", () => {
	const web = readTree("apps/web/components") + readTree("apps/web/app");
	const admin = readTree("frontend/src");
	for (const [name, source] of [
		["web", web],
		["admin", admin],
	] as const) {
		assert.ok(!source.includes("XemThuMER"), `${name}: demo password leaked`);
		assert.ok(
			!source.includes("DEMO_CREDENTIALS"),
			`${name}: published demo credentials remain`,
		);
		assert.ok(
			!source.includes("NEXT_PUBLIC_MER_DEMO_PASSWORD"),
			`${name}: demo password env remains`,
		);
	}
	assert.ok(!admin.includes("DEMO_LOGIN"), "admin pre-fills demo credential");

	// Ticket handover rides the URL fragment, never the query string.
	const demoEnter = readFileSync(
		"apps/web/components/site/demo-enter.tsx",
		"utf8",
	);
	assert.ok(demoEnter.includes("/login?demo=1#ticket="));
	assert.ok(demoEnter.includes("auth/demo-ticket"));

	// Mount points: hero, header/mobile CTA, admin showcase, pricing,
	// value sections, article journey, demo page, 404.
	for (const file of [
		"apps/web/components/landing/LandingPage.tsx",
		"apps/web/components/site/SiteShell.tsx",
		"apps/web/components/site/admin-showcase.tsx",
		"apps/web/components/site/pricing-view.tsx",
		"apps/web/components/site/value-sections.tsx",
		"apps/web/components/site/RelatedArticles.tsx",
		"apps/web/components/site/demo-admin-view.tsx",
		"apps/web/components/site/views.tsx",
	]) {
		assert.ok(
			readFileSync(file, "utf8").includes("DemoEnterButton"),
			`${file} must offer the one-touch demo entry`,
		);
	}

	// Admin login: auto-entry on ?demo=1, expired re-entry armed,
	// ticket scrubbed from the address bar.
	const login = readFileSync("frontend/src/components/auth/Login.tsx", "utf8");
	assert.ok(login.includes("enterDemo"));
	assert.ok(login.includes('"expired"'));
	assert.ok(login.includes("replaceState"));
});

test("data views query the session org, pre-auth flows the deployment org", () => {
	const auth = readFileSync("frontend/src/lib/mer/auth.ts", "utf8");
	// Demo guests must see demo-tenant data: getDefaultOrgId (used by
	// every module *OrgId getter) prefers the stored session org.
	assert.match(auth, /getDefaultOrgId[\s\S]*sessionStorage\.getItem\("authUser"\)/);
	// Register/forgot/reset/login must never target a stored demo
	// session org.
	assert.ok((auth.match(/getDeploymentOrgId\(\)/g) ?? []).length >= 4);
	// Theme customizer (gear + RightSidebar panel) was removed entirely
	// by the admin-branding lane, so it can never cover the mobile
	// dashboard on entry or leak source text (import Image) again.
	assert.ok(!existsSync("frontend/src/components/Common/RightSidebar.tsx"));
	assert.ok(!existsSync("frontend/src/components/Common/LightDark.tsx"));
});

test("anti-trap navigation: error/404 surfaces always offer exits", () => {
	const surfaces: Array<[string, string[]]> = [
		[
			"frontend/src/app/error.tsx",
			["EscapeActions", "mer.escape.relogin"],
		],
		["frontend/src/app/not-found.tsx", ["EscapeActions"]],
		[
			"frontend/src/app/global-error.tsx",
			["https://mercms.shop", "/login?demo=1", "zalo.me/0938788091"],
		],
		[
			"frontend/src/components/mer/EscapeActions.tsx",
			["https://mercms.shop", "/login?demo=1", "zalo.me/0938788091"],
		],
		[
			"apps/web/app/error.tsx",
			["DemoEnterButton", "/bang-gia", "ZALO_URL"],
		],
		[
			"apps/web/app/global-error.tsx",
			["/demo-admin", "/bang-gia", "zalo.me/0938788091"],
		],
	];
	for (const [file, needles] of surfaces) {
		const source = readFileSync(file, "utf8");
		for (const needle of needles) {
			assert.ok(source.includes(needle), `${file} missing ${needle}`);
		}
	}

	// Frontend 404: real status via notFound() on dynamic routes,
	// noindex + no canonical of its own, friendly exits in the view.
	const webNotFound = readFileSync("apps/web/app/not-found.tsx", "utf8");
	assert.ok(webNotFound.includes("index: false"));
	const views = readFileSync(
		"apps/web/components/site/not-found-view.tsx",
		"utf8",
	);
	const notFoundView = views.slice(views.indexOf("export function NotFoundView"));
	assert.ok(notFoundView.includes("DemoEnterButton"));
	assert.ok(notFoundView.includes("/bang-gia"));
	assert.ok(notFoundView.includes("ZALO_URL"));

	// Admin root no longer redirects guests to the nonexistent
	// /auth/login; middleware validates the session cookie shape,
	// honours explicit demo intent and guards /modules/*.
	const rootPage = readFileSync("frontend/src/app/page.tsx", "utf8");
	assert.ok(!rootPage.includes("/auth/login"));
	const middleware = readFileSync("frontend/middleware.ts", "utf8");
	assert.ok(middleware.includes("hasUsableSession"));
	assert.ok(middleware.includes('"/modules/:path*"'));
	assert.ok(middleware.includes("demoIntent"));

	// Unknown admin section is a real 404, not a soft-404 placeholder.
	// No-popup refactor: the route delegates to MerSectionRenderer,
	// which owns the notFound() for unknown sections.
	const merSection = readFileSync(
		"frontend/src/app/(with-layout)/mer/[section]/page.tsx",
		"utf8",
	);
	assert.ok(merSection.includes("MerSectionRenderer"));
	const merRenderer = readFileSync(
		"frontend/src/components/mer/MerSectionRenderer.tsx",
		"utf8",
	);
	assert.ok(merRenderer.includes("notFound()"));
});
