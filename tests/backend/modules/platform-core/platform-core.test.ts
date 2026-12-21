import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let base: string;
const suffix = randomUUID().slice(0, 8);

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	base = `/orgs/${tenant}/platform-core`;
});
after(async () => {
	await api.close();
});

function req(
	method: string,
	path: string,
	body?: unknown,
	token: string | undefined = owner.token,
): Promise<ApiResponse> {
	return api.request(method, path, { token, body });
}
function expectError(res: ApiResponse, status: number, code: string) {
	assert.equal(res.status, status, JSON.stringify(res.body));
	assertEnvelope(res.body, code);
	assert.equal(res.body.error.code, code);
}

test("route matrix: every platform-core route", async () => {
	const routes = await runRouteMatrix(api, "platform-core", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 29); // +10 Platform P0: entitlements/composer/openapi
});

test("modules: list is slug-sorted, get one, unknown and injection slugs 404", async () => {
	const list = await req("GET", `${base}/modules`);
	assert.equal(list.status, 200);
	assertEnvelope(list.body, "modules");
	const slugs = list.body.data.map((m: any) => m.slug);
	assert.deepEqual(slugs, [...slugs].sort());
	assert.ok(slugs.includes("platform-core"));
	const core = list.body.data.find((m: any) => m.slug === "platform-core");
	assert.equal(core.core, true);
	assert.ok(core.permissions.includes("platform-core.read"));

	const one = await req("GET", `${base}/modules/site-builder`);
	assert.equal(one.status, 200);
	assert.equal(one.body.data.slug, "site-builder");

	expectError(
		await req("GET", `${base}/modules/no-such-module`),
		404,
		"MODULE_NOT_FOUND",
	);
	expectError(
		await req(
			"GET",
			`${base}/modules/${encodeURIComponent("' OR 1=1 --")}`,
		),
		404,
		"MODULE_NOT_FOUND",
	);
	expectError(
		await req("GET", `${base}/modules/${"x".repeat(5000)}`),
		404,
		"MODULE_NOT_FOUND",
	);
});

test("resolve: dependency closure, problems reported together, validation boundaries", async () => {
	const plan = await req("POST", `${base}/resolve`, {
		modules: ["pos-sales"],
	});
	assert.equal(plan.status, 201);
	assert.deepEqual(plan.body.data.problems, []);
	assert.equal(plan.body.data.order.at(-1), "pos-sales");
	assert.ok(
		plan.body.data.order.indexOf("catalog") <
			plan.body.data.order.indexOf("catalog-inventory"),
	);

	const bad = await req("POST", `${base}/resolve`, {
		modules: ["no-such-module", "ai-copilot"],
		packageTier: "starter",
	});
	assert.equal(bad.status, 201);
	const codes = bad.body.data.problems.map((p: any) => p.code);
	assert.ok(codes.includes("UNKNOWN_MODULE"), codes.join(","));
	assert.ok(codes.includes("PACKAGE_TIER_EXCLUDED"), codes.join(","));

	for (const body of [
		{},
		{ modules: [] },
		{ modules: null },
		{ modules: "pos-sales" },
		{ modules: [42, ""] },
		{ modules: ["pos-sales"], packageTier: "vip" },
		{ modules: ["pos-sales"], packageTier: 7 },
	]) {
		expectError(
			await req("POST", `${base}/resolve`, body),
			400,
			"VALIDATION_FAILED",
		);
	}
	const fields = (
		await req("POST", `${base}/resolve`, { modules: [42, null] })
	).body.error.details.fields.map((f: any) => f.field);
	assert.deepEqual(fields, ["modules[0]", "modules[1]"]);
});

test("enable/disable: dependencies, idempotency, CORE lock, dependents, actor spoofing, isolation", async () => {
	const enabled = await req("POST", `${base}/enable`, {
		modules: ["omnichannel"],
		actorId: other.accountId,
	});
	assert.equal(enabled.status, 201);
	assert.ok(enabled.body.data.changed.includes("omnichannel"));
	assert.ok(enabled.body.data.changed.includes("catalog-inventory"));

	const again = await req("POST", `${base}/enable`, {
		modules: ["omnichannel"],
	});
	assert.deepEqual(again.body.data.changed, []);
	assert.deepEqual(again.body.data.alreadyEnabled, ["omnichannel"]);

	// History attributes the session actor, never the spoofed body actorId.
	const history = await req("GET", `${base}/history`);
	assert.ok(history.body.data.length >= 3);
	assert.ok(
		history.body.data.every((h: any) => h.actorId === owner.accountId),
		JSON.stringify(history.body.data),
	);

	expectError(
		await req("POST", `${base}/modules/catalog-inventory/disable`, {}),
		409,
		"MODULE_HAS_DEPENDENTS",
	);
	expectError(
		await req("POST", `${base}/modules/platform-core/disable`, {}),
		409,
		"CORE_MODULE_LOCKED",
	);
	const disabled = await req(
		"POST",
		`${base}/modules/omnichannel/disable`,
		{},
	);
	assert.deepEqual(disabled.body.data.changed, ["omnichannel"]);
	const disabledAgain = await req(
		"POST",
		`${base}/modules/omnichannel/disable`,
		{},
	);
	assert.deepEqual(disabledAgain.body.data.changed, []);
	expectError(
		await req("POST", `${base}/enable`, { modules: ["no-such-module"] }),
		422,
		"MODULE_RESOLUTION_FAILED",
	);

	// Tenant isolation: the other tenant never saw the enablement.
	const otherModules = await req(
		"GET",
		`/orgs/${other.tenantId}/platform-core/site-modules`,
		undefined,
		other.token,
	);
	assert.equal(
		otherModules.body.data.find((m: any) => m.slug === "omnichannel")
			.enabled,
		false,
	);
	const otherHistory = await req(
		"GET",
		`/orgs/${other.tenantId}/platform-core/history`,
		undefined,
		other.token,
	);
	assert.deepEqual(otherHistory.body.data, []);
	// Cross-tenant path with owner's token is forbidden by the guard.
	expectError(
		await req("GET", `/orgs/${other.tenantId}/platform-core/site-modules`),
		403,
		"FORBIDDEN",
	);
});

test("lifecycle: install/upgrade/rollback/uninstall state machine and validation", async () => {
	const slug = "pos-sales";
	const installed = await req("POST", `${base}/lifecycle/install`, { slug });
	assert.equal(installed.status, 201, JSON.stringify(installed.body));
	assert.equal(installed.body.data.status, "installed");
	assert.equal(installed.body.data.version, "1.0.0");
	expectError(
		await req("POST", `${base}/lifecycle/install`, { slug }),
		409,
		"MODULE_ALREADY_INSTALLED",
	);

	const upgraded = await req("POST", `${base}/lifecycle/upgrade`, {
		slug,
		version: "1.1.0",
		migrations: ["003-add-column"],
	});
	assert.equal(upgraded.body.data.version, "1.1.0");
	assert.equal(upgraded.body.data.status, "upgraded");
	expectError(
		await req("POST", `${base}/lifecycle/upgrade`, {
			slug,
			version: "1.1.0",
		}),
		409,
		"VERSION_NOT_NEWER",
	);
	expectError(
		await req("POST", `${base}/lifecycle/upgrade`, {
			slug,
			version: "1.0.0",
		}),
		409,
		"VERSION_NOT_NEWER",
	);
	expectError(
		await req("POST", `${base}/lifecycle/upgrade`, {
			slug,
			version: "1.2",
		}),
		400,
		"VALIDATION_FAILED",
	);
	expectError(
		await req("POST", `${base}/lifecycle/upgrade`, {
			slug,
			version: "1.2.0",
			migrations: "003",
		}),
		400,
		"VALIDATION_FAILED",
	);
	expectError(
		await req("POST", `${base}/lifecycle/upgrade`, {
			slug,
			version: "1.2.0",
			seeders: [42],
		}),
		400,
		"VALIDATION_FAILED",
	);

	const rolled = await req("POST", `${base}/lifecycle/rollback`, { slug });
	assert.equal(rolled.body.data.version, "1.0.0");

	const removed = await req("POST", `${base}/lifecycle/uninstall`, { slug });
	assert.equal(removed.body.data.status, "uninstalled");
	assert.equal(removed.body.data.version, "1.0.0");
	expectError(
		await req("POST", `${base}/lifecycle/uninstall`, { slug }),
		409,
		"MODULE_NOT_INSTALLED",
	);

	// CORE can be installed but never uninstalled per tenant.
	await req("POST", `${base}/lifecycle/install`, { slug: "platform-core" });
	expectError(
		await req("POST", `${base}/lifecycle/uninstall`, {
			slug: "platform-core",
		}),
		409,
		"CORE_MODULE_LOCKED",
	);
	expectError(
		await req("POST", `${base}/lifecycle/install`, {
			slug: "no-such-module",
		}),
		404,
		"MODULE_NOT_FOUND",
	);
	for (const body of [{}, { slug: null }, { slug: 42 }, { slug: "" }]) {
		const res = await req("POST", `${base}/lifecycle/install`, body);
		assert.ok(
			res.status === 400 || res.status === 404,
			JSON.stringify(res.body),
		);
		assertEnvelope(res.body, "lifecycle validation");
	}

	const list = await req("GET", `${base}/lifecycle`);
	const slugs = list.body.data.map((r: any) => r.slug);
	assert.deepEqual(slugs, [...slugs].sort());
	const otherList = await req(
		"GET",
		`/orgs/${other.tenantId}/platform-core/lifecycle`,
		undefined,
		other.token,
	);
	assert.deepEqual(otherList.body.data, []);
});

test("config: unknown module vs module without schema, bad package tier", async () => {
	expectError(
		await req("GET", `${base}/config/no-such-module`),
		404,
		"MODULE_NOT_FOUND",
	);
	expectError(
		await req("GET", `${base}/config/platform-core`),
		404,
		"CONFIG_SCHEMA_NOT_FOUND",
	);
	expectError(
		await req("PUT", `${base}/config/platform-core`, { values: { x: 1 } }),
		404,
		"CONFIG_SCHEMA_NOT_FOUND",
	);
	expectError(
		await req("GET", `${base}/config/platform-core?packageTier=vip`),
		400,
		"VALIDATION_FAILED",
	);
});

test("flags: platform creates, tenant overrides only its own, global changes forbidden", async () => {
	const key = `beta-${suffix}`;
	// Tenant route for creating a global flag no longer exists.
	expectError(
		await req("POST", `${base}/flags`, { key, description: "Beta" }),
		404,
		"NOT_FOUND",
	);
	// Platform route: unauthenticated 401, tenant owner 403.
	expectError(
		await api.request("POST", "/platform/feature-flags", {
			body: { key, description: "Beta" },
		}),
		401,
		"UNAUTHORIZED",
	);
	expectError(
		await req("POST", "/platform/feature-flags", {
			key,
			description: "Beta",
		}),
		403,
		"FORBIDDEN",
	);

	// Platform operator session (minted outside tenant roles; the harness
	// session row is granted the platform permission directly).
	const platform = await api.createActor("platform", "owner");
	for (const row of api.db.sessions.values()) {
		if (row.account_id === platform.accountId) {
			row.permissions.push("platform.feature-flags.manage");
		}
	}
	const created = await req(
		"POST",
		"/platform/feature-flags",
		{ key, description: "Beta", defaultEnabled: false, rolloutPercent: 0 },
		platform.token,
	);
	assert.equal(created.status, 201, JSON.stringify(created.body));
	assert.equal(created.body.data.key, key);
	expectError(
		await req(
			"POST",
			"/platform/feature-flags",
			{ key, description: "Again" },
			platform.token,
		),
		409,
		"FEATURE_FLAG_EXISTS",
	);
	const invalid = await req(
		"POST",
		"/platform/feature-flags",
		{
			key: "Bad Key!",
			description: "",
			rolloutPercent: 150,
			defaultEnabled: "yes",
		},
		platform.token,
	);
	expectError(invalid, 400, "VALIDATION_FAILED");
	assert.equal(invalid.body.error.details.fields.length, 4);

	// Tenant evaluation starts at the default, then its own override wins.
	let evaluated = await req("GET", `${base}/flags/${key}/evaluate`);
	assert.equal(evaluated.body.data.enabled, false);
	assert.equal(evaluated.body.data.source, "default");
	const override = await req("PUT", `${base}/flags/${key}`, {
		enabledForTenant: true,
	});
	assert.equal(override.status, 200, JSON.stringify(override.body));
	evaluated = await req("GET", `${base}/flags/${key}/evaluate`);
	assert.equal(evaluated.body.data.enabled, true);
	assert.equal(evaluated.body.data.source, "override");

	// The other tenant is unaffected and cannot see the override.
	const otherEval = await req(
		"GET",
		`/orgs/${other.tenantId}/platform-core/flags/${key}/evaluate`,
		undefined,
		other.token,
	);
	assert.equal(otherEval.body.data.enabled, false);
	const otherList = await req(
		"GET",
		`/orgs/${other.tenantId}/platform-core/flags`,
		undefined,
		other.token,
	);
	assert.deepEqual(
		otherList.body.data.find((f: any) => f.key === key).tenantOverrides,
		{},
	);

	// Tenant cannot change global rollout or another tenant's override.
	expectError(
		await req("PUT", `${base}/flags/${key}`, { rolloutPercent: 100 }),
		403,
		"FEATURE_FLAG_PLATFORM_ONLY",
	);
	expectError(
		await req("PUT", `${base}/flags/${key}`, {
			tenantOverrides: { [other.tenantId]: true },
		}),
		403,
		"FEATURE_FLAG_OVERRIDE_FORBIDDEN",
	);
	expectError(
		await req("PUT", `${base}/flags/${key}`, { enabledForTenant: "yes" }),
		400,
		"VALIDATION_FAILED",
	);
	expectError(
		await req("GET", `${base}/flags/ghost-${suffix}/evaluate`),
		404,
		"FEATURE_FLAG_NOT_FOUND",
	);

	// Removing the override returns to the platform default; platform can
	// then raise rollout to 100 for everyone.
	await req("PUT", `${base}/flags/${key}`, { enabledForTenant: null });
	evaluated = await req("GET", `${base}/flags/${key}/evaluate`);
	assert.equal(evaluated.body.data.enabled, false);
	const raised = await req(
		"PUT",
		`/platform/feature-flags/${key}`,
		{ rolloutPercent: 100 },
		platform.token,
	);
	assert.equal(raised.body.data.rolloutPercent, 100);
	evaluated = await req("GET", `${base}/flags/${key}/evaluate`);
	assert.equal(evaluated.body.data.enabled, true);
});

test("error envelope: malformed JSON and unknown route", async () => {
	const malformed = await api.request("POST", `${base}/resolve`, {
		token: owner.token,
		rawBody: "{not-json",
	});
	assert.ok(malformed.status >= 400 && malformed.status < 500);
	assertEnvelope(malformed.body, "malformed");
	expectError(await req("GET", `${base}/no-such-route`), 404, "NOT_FOUND");
});
