import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import {
	assertEnvelope,
	runRouteMatrix,
} from "../../../support/route-matrix";

let api: TestApi;
let platform: TestActor;
let tenantOwner: TestActor;
let staff: TestActor;
let otherOwner: TestActor;
const state: { tenantId?: string; slug?: string } = {};

const PLATFORM_PERMISSIONS = [
	"platform.tenants.read",
	"platform.tenants.manage",
	"platform.support.manage",
	"platform-admin.branding.read",
	"platform-admin.support.consent",
];

/**
 * Mint a platform-scope session. There is no product route that issues
 * one yet (seam): the harness session row is promoted to the reserved
 * `platform` tenant scope with the platform permission set, which is
 * exactly what SessionGuard checks.
 */
async function createPlatformActor(): Promise<TestActor> {
	const actor = await api.createActor("platform", "owner");
	for (const row of api.db.sessions.values()) {
		if (row.account_id === actor.accountId)
			row.permissions = [...PLATFORM_PERMISSIONS];
	}
	return actor;
}

before(async () => {
	api = await bootTestApi();
	platform = await createPlatformActor();
	const tenant = api.newTenant();
	tenantOwner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	otherOwner = await api.createActor(api.newTenant(), "owner");
});

after(async () => {
	await api.close();
});

test("route matrix: every platform-admin route (platform actor as owner)", async () => {
	const routes = await runRouteMatrix(api, "platform-admin", {
		owner: platform,
		staff,
		otherTenantOwner: otherOwner,
	});
	assert.equal(routes.length, 25); // +5 Dev Console: status/modules/routes/requests/clear
});

test("platform.* scope is denied for tenant owner, even with forged headers", async () => {
	for (const [method, path] of [
		["GET", "/platform/tenants"],
		["POST", "/platform/tenants"],
		["GET", "/platform/tenants/health"],
		["GET", `/platform/tenants/${randomUUID()}`],
	] as const) {
		const res = await api.request(method, path, {
			token: tenantOwner.token,
			body: method === "POST" ? {} : undefined,
			headers: {
				"x-actor-id": "forged",
				"x-actor-permissions":
					"platform.tenants.read,platform.tenants.manage,platform.support.manage",
			},
		});
		assert.equal(res.status, 403, `${method} ${path} -> ${res.status}`);
	}
	// Owner catalog carries no platform.* permission.
	const me = await api.request(
		"GET",
		`/orgs/${tenantOwner.tenantId}/user-accounts/${tenantOwner.accountId}/effective-permissions`,
		{ token: tenantOwner.token },
	);
	assert.equal(me.status, 200);
	assert.ok(
		!me.body.data.permissions.some((p: string) => p.startsWith("platform.")),
		"tenant owner must not hold platform.* scope",
	);
	assert.ok(me.body.data.permissions.includes("platform-admin.branding.read"));
});

test("provision tenant: idempotency, slug conflict, validation", async () => {
	const slug = `shop-${randomUUID().slice(0, 8)}`;
	state.slug = slug;
	const body = {
		slug,
		name: "Shop One",
		ownerEmail: `owner-${randomUUID().slice(0, 6)}@mer.test`,
		ownerName: "Shop Owner",
		packageTier: "starter",
		requestKey: `req-${randomUUID()}`,
	};
	const created = await api.request("POST", "/platform/tenants", {
		token: platform.token,
		body,
	});
	assert.equal(created.status, 201, JSON.stringify(created.body));
	assert.equal(created.body.data.replayed, false);
	assert.equal(created.body.data.tenant.slug, slug);
	assert.equal(created.body.data.tenant.status, "active");
	assert.ok(created.body.data.initialCredentials.password.length >= 10);
	assert.equal(created.body.data.adminAccount.email, body.ownerEmail);
	state.tenantId = created.body.data.tenant.id;

	// Replay with same request key returns original, no password again.
	const replay = await api.request("POST", "/platform/tenants", {
		token: platform.token,
		body,
	});
	assert.equal(replay.body.data.replayed, true);
	assert.equal(replay.body.data.tenant.id, state.tenantId);
	assert.equal(replay.body.data.initialCredentials, undefined);

	const slugTaken = await api.request("POST", "/platform/tenants", {
		token: platform.token,
		body: { ...body, requestKey: `req-${randomUUID()}` },
	});
	assert.equal(slugTaken.status, 409);
	assert.equal(slugTaken.body.error.code, "TENANT_SLUG_TAKEN");

	for (const bad of [
		{},
		null,
		{ ...body, slug: "Bad Slug!", requestKey: `r-${randomUUID()}` },
		{ ...body, slug: `ok-${randomUUID().slice(0, 6)}`, ownerEmail: "nope", requestKey: `r-${randomUUID()}` },
		{ ...body, slug: `ok-${randomUUID().slice(0, 6)}`, packageTier: "gold", requestKey: `r-${randomUUID()}` },
		{ ...body, slug: `ok-${randomUUID().slice(0, 6)}`, timezone: "Mars/Olympus", requestKey: `r-${randomUUID()}` },
		{ ...body, slug: `ok-${randomUUID().slice(0, 6)}`, locale: "english!", requestKey: `r-${randomUUID()}` },
		{ slug: `ok-${randomUUID().slice(0, 6)}`, name: "x", ownerEmail: "a@b.co", ownerName: "x" },
	]) {
		const res = await api.request("POST", "/platform/tenants", {
			token: platform.token,
			body: bad,
		});
		assert.ok(
			res.status >= 400 && res.status < 500,
			`${JSON.stringify(bad)?.slice(0, 60)} -> ${res.status}`,
		);
		assertEnvelope(res.body, "provision validation");
	}
});

test("tenant list/get, branding platform + tenant sides, suspend blocks org traffic", async () => {
	const tenantId = state.tenantId!;
	const list = await api.request("GET", "/platform/tenants?status=active&page=1&pageSize=50", {
		token: platform.token,
	});
	assert.equal(list.status, 200);
	assert.ok(list.body.data.items.some((t: any) => t.id === tenantId));
	const got = await api.request("GET", `/platform/tenants/${tenantId}`, {
		token: platform.token,
	});
	assert.equal(got.body.data.slug, state.slug);
	const missing = await api.request("GET", `/platform/tenants/${randomUUID()}`, {
		token: platform.token,
	});
	assert.equal(missing.status, 404);
	assert.equal(missing.body.error.code, "TENANT_NOT_FOUND");

	const branding = await api.request("GET", `/platform/tenants/${tenantId}/branding`, {
		token: platform.token,
	});
	assert.equal(branding.body.data.appName, "Shop One");
	const updated = await api.request("PUT", `/platform/tenants/${tenantId}/branding`, {
		token: platform.token,
		body: { appName: "Shop One Deluxe", primaryColor: "#abc" },
	});
	assert.equal(updated.body.data.appName, "Shop One Deluxe");
	assert.equal(updated.body.data.primaryColor, "#AABBCC");
	assert.equal(updated.body.data.version, branding.body.data.version + 1);
	// No-op PUT does not bump version.
	const noop = await api.request("PUT", `/platform/tenants/${tenantId}/branding`, {
		token: platform.token,
		body: { appName: "Shop One Deluxe" },
	});
	assert.equal(noop.body.data.version, updated.body.data.version);
	for (const body of [
		{ primaryColor: "red" },
		{ logoUrl: "not-a-url" },
		{ timezone: "Nowhere" },
		{ locale: "!!" },
		{ appName: "" },
		{ appName: "x".repeat(81) },
		null,
	]) {
		const res = await api.request("PUT", `/platform/tenants/${tenantId}/branding`, {
			token: platform.token,
			body,
		});
		if (body === null) assert.ok(res.status < 500);
		else assert.ok(res.status >= 400 && res.status < 500, JSON.stringify(body));
	}

	// Tenant side: an owner session inside the provisioned tenant reads
	// its own branding; another tenant cannot.
	const insider = await api.createActor(tenantId, "owner");
	const own = await api.request("GET", `/orgs/${tenantId}/branding`, {
		token: insider.token,
	});
	assert.equal(own.status, 200, JSON.stringify(own.body));
	assert.equal(own.body.data.appName, "Shop One Deluxe");
	const cross = await api.request("GET", `/orgs/${tenantId}/branding`, {
		token: otherOwner.token,
	});
	assert.equal(cross.status, 403);

	// Suspend: org-scoped traffic for that tenant is refused; activate restores.
	const suspended = await api.request("POST", `/platform/tenants/${tenantId}/suspend`, {
		token: platform.token,
		body: {},
	});
	assert.equal(suspended.body.data.status, "suspended");
	const blocked = await api.request("GET", `/orgs/${tenantId}/branding`, {
		token: insider.token,
	});
	assert.equal(blocked.status, 403);
	const activated = await api.request("POST", `/platform/tenants/${tenantId}/activate`, {
		token: platform.token,
		body: {},
	});
	assert.equal(activated.body.data.status, "active");
	const restored = await api.request("GET", `/orgs/${tenantId}/branding`, {
		token: insider.token,
	});
	assert.equal(restored.status, 200);
	(state as any).insider = insider;
});

test("industry templates + provision from template", async () => {
	const templates = await api.request("GET", "/platform/tenants/industry-templates", {
		token: platform.token,
	});
	assert.equal(templates.status, 200);
	assert.ok(templates.body.data.length >= 1);
	const template = templates.body.data[0];
	const slug = `tpl-${randomUUID().slice(0, 8)}`;
	const body = {
		templateId: template.id,
		slug,
		name: "Template Shop",
		ownerEmail: `tpl-${randomUUID().slice(0, 6)}@mer.test`,
		ownerName: "Tpl Owner",
		requestKey: `req-${randomUUID()}`,
	};
	const created = await api.request("POST", "/platform/tenants/from-template", {
		token: platform.token,
		body,
	});
	assert.equal(created.status, 201, JSON.stringify(created.body));
	assert.equal(created.body.data.template.id, template.id);
	assert.ok(Array.isArray(created.body.data.checklist));
	assert.ok(created.body.data.checklist.some((c: any) => c.status === "pending"));
	const replay = await api.request("POST", "/platform/tenants/from-template", {
		token: platform.token,
		body,
	});
	assert.equal(replay.body.data.replayed, true);
	const unknown = await api.request("POST", "/platform/tenants/from-template", {
		token: platform.token,
		body: { ...body, templateId: "no-such", requestKey: `r-${randomUUID()}` },
	});
	assert.equal(unknown.status, 404);
});

test("usage snapshots + tenant health", async () => {
	const tenantId = state.tenantId!;
	const beforeHealth = await api.request("GET", `/platform/tenants/${tenantId}/health`, {
		token: platform.token,
	});
	assert.equal(beforeHealth.status, 200);
	assert.ok(["unknown", "healthy", "attention", "critical"].includes(beforeHealth.body.data.healthStatus));

	const snapshot = await api.request("POST", `/platform/tenants/${tenantId}/usage-snapshots`, {
		token: platform.token,
		body: { source: "collector", activeUsers: 3, orders30d: 10, storageMb: 12.5 },
	});
	assert.equal(snapshot.status, 201, JSON.stringify(snapshot.body));
	assert.equal(snapshot.body.data.activeUsers, 3);
	for (const body of [
		{},
		null,
		{ source: "x" },
		{ source: "x", activeUsers: -1 },
		{ source: "x", activeUsers: 1.5 },
		{ source: "x", activeUsers: 1, capturedAt: Date.now() + 3_600_000 },
	]) {
		const res = await api.request("POST", `/platform/tenants/${tenantId}/usage-snapshots`, {
			token: platform.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, JSON.stringify(body));
	}
	const snapshots = await api.request(
		"GET",
		`/platform/tenants/${tenantId}/usage-snapshots?limit=5`,
		{ token: platform.token },
	);
	assert.ok(snapshots.body.data.length >= 1);
	const health = await api.request("GET", `/platform/tenants/${tenantId}/health`, {
		token: platform.token,
	});
	assert.equal(typeof health.body.data.healthScore, "number");
	const allHealth = await api.request("GET", "/platform/tenants/health", {
		token: platform.token,
	});
	assert.ok(allHealth.body.data.some((h: any) => h.tenantId === tenantId));
});

test("support session consent lifecycle (provider seam stays honest)", async () => {
	const tenantId = state.tenantId!;
	const insider = (state as any).insider as TestActor;
	const requested = await api.request(
		"POST",
		`/platform/tenants/${tenantId}/support-sessions`,
		{ token: platform.token, body: { reason: "Help with checkout", expiresInMinutes: 30 } },
	);
	assert.equal(requested.status, 201, JSON.stringify(requested.body));
	const sessionId = requested.body.data.id;
	assert.equal(requested.body.data.status, "pending-consent");
	assert.equal(requested.body.data.screenView.joinUrl, null);

	// Cannot start before consent.
	const earlyStart = await api.request(
		"POST",
		`/platform/tenants/${tenantId}/support-sessions/${sessionId}/start`,
		{ token: platform.token, body: {} },
	);
	assert.equal(earlyStart.status, 409);
	assert.equal(earlyStart.body.error.code, "SUPPORT_CONSENT_REQUIRED");

	for (const body of [{}, null, { reason: "x" }, { reason: "valid reason", scope: "full-control" }, { reason: "valid reason", expiresInMinutes: 0 }]) {
		const res = await api.request("POST", `/platform/tenants/${tenantId}/support-sessions`, {
			token: platform.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, JSON.stringify(body));
	}

	// Tenant grants consent; attribution is the session actor, not body.
	const consented = await api.request(
		"POST",
		`/orgs/${tenantId}/support-sessions/${sessionId}/consent`,
		{ token: insider.token, body: { grantedBy: "spoofed", note: "ok" } },
	);
	assert.equal(consented.status, 201, JSON.stringify(consented.body));
	assert.equal(consented.body.data.status, "consented-awaiting-provider");
	assert.equal(consented.body.data.consentedBy, insider.accountId);
	assert.equal(consented.body.data.screenView.joinUrl, null);

	const started = await api.request(
		"POST",
		`/platform/tenants/${tenantId}/support-sessions/${sessionId}/start`,
		{ token: platform.token, body: {} },
	);
	assert.equal(started.status, 201);
	assert.equal(started.body.data.screenView.status, "provider-not-configured");

	const listed = await api.request(
		"GET",
		`/platform/tenants/${tenantId}/support-sessions`,
		{ token: platform.token },
	);
	assert.ok(listed.body.data.some((s: any) => s.id === sessionId));
	const got = await api.request(
		"GET",
		`/platform/tenants/${tenantId}/support-sessions/${sessionId}`,
		{ token: platform.token },
	);
	assert.equal(got.body.data.id, sessionId);

	// Tenant revokes; then ending conflicts.
	const revoked = await api.request(
		"POST",
		`/orgs/${tenantId}/support-sessions/${sessionId}/revoke`,
		{ token: insider.token, body: {} },
	);
	assert.equal(revoked.body.data.status, "revoked");
	const endRevoked = await api.request(
		"POST",
		`/platform/tenants/${tenantId}/support-sessions/${sessionId}/end`,
		{ token: platform.token, body: {} },
	);
	assert.equal(endRevoked.status, 409);

	// Decline path.
	const second = await api.request(
		"POST",
		`/platform/tenants/${tenantId}/support-sessions`,
		{ token: platform.token, body: { reason: "Second request" } },
	);
	const declined = await api.request(
		"POST",
		`/orgs/${tenantId}/support-sessions/${second.body.data.id}/decline`,
		{ token: insider.token, body: {} },
	);
	assert.equal(declined.body.data.status, "declined");

	// End path.
	const third = await api.request(
		"POST",
		`/platform/tenants/${tenantId}/support-sessions`,
		{ token: platform.token, body: { reason: "Third request" } },
	);
	const ended = await api.request(
		"POST",
		`/platform/tenants/${tenantId}/support-sessions/${third.body.data.id}/end`,
		{ token: platform.token, body: { note: "done" } },
	);
	assert.equal(ended.body.data.status, "ended");
});
