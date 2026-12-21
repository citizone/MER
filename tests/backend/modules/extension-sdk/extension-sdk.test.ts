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
const code = `loyalty-${suffix}`;

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	base = `/orgs/${tenant}/extension-sdk`;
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
function expectError(res: ApiResponse, status: number, code_: string) {
	assert.equal(res.status, status, JSON.stringify(res.body));
	assertEnvelope(res.body, code_);
	assert.equal(res.body.error.code, code_);
}
function pluginInput(overrides: Record<string, unknown> = {}) {
	return {
		code,
		name: "Loyalty Plus",
		version: "1.0.0",
		apiVersion: "1.2.0",
		description: "Điểm thưởng",
		hooks: ["orderCreated", "beforeDelete"],
		adminExtensions: [
			{
				type: "menu",
				key: code,
				label: "Điểm thưởng",
				path: `/admin/extensions/${code}`,
				order: 80,
			},
			{
				type: "widget",
				key: `${code}-summary`,
				label: "Tổng quan",
				component: "template_admin/widgets/stat-card",
			},
		],
		permissions: ["customer-crm.read"],
		...overrides,
	};
}

test("route matrix: every extension-sdk route", async () => {
	const routes = await runRouteMatrix(api, "extension-sdk", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 10);
});

test("policy + hooks catalog", async () => {
	const policy = await req("GET", `${base}/policy`);
	assert.equal(policy.status, 200);
	assert.ok(
		policy.body.data.supportedVersions.includes(
			policy.body.data.currentVersion,
		),
	);
	assert.ok(policy.body.data.deprecatedVersions[0].sunsetDate);
	const hooks = await req("GET", `${base}/hooks`);
	const names = hooks.body.data.map((h: any) => h.name);
	for (const name of [
		"beforeCreate",
		"afterCreate",
		"beforeDelete",
		"orderCreated",
		"entryPublished",
	]) {
		assert.ok(names.includes(name), name);
	}
	assert.equal(
		hooks.body.data.find((h: any) => h.name === "beforeDelete").blockable,
		true,
	);
});

test("plugin lifecycle: register/install/disable/enable/uninstall keeps registration", async () => {
	const registered = await req("POST", `${base}/plugins`, pluginInput());
	assert.equal(registered.status, 201, JSON.stringify(registered.body));
	assert.equal(registered.body.data.compatibility, "compatible");
	expectError(
		await req("POST", `${base}/plugins`, pluginInput()),
		409,
		"PLUGIN_EXISTS",
	);

	const list = await req("GET", `${base}/plugins`);
	assert.ok(list.body.data.some((p: any) => p.code === code));
	assert.deepEqual((await req("GET", `${base}/installed`)).body.data, []);
	assert.deepEqual(
		(await req("GET", `${base}/admin-extensions`)).body.data,
		[],
	);
	expectError(
		await req("POST", `${base}/plugins/${code}/disable`, {}),
		409,
		"PLUGIN_NOT_INSTALLED",
	);

	const installed = await req("POST", `${base}/plugins/${code}/install`, {
		actorId: other.accountId,
	});
	assert.equal(installed.body.data.install.status, "installed");
	const installedAgain = await req(
		"POST",
		`${base}/plugins/${code}/install`,
		{},
	);
	assert.equal(
		installedAgain.body.data.install.installedAt,
		installed.body.data.install.installedAt,
		"install idempotent",
	);
	assert.equal((await req("GET", `${base}/installed`)).body.data.length, 1);
	assert.equal(
		(await req("GET", `${base}/admin-extensions`)).body.data.length,
		2,
	);

	const disabled = await req("POST", `${base}/plugins/${code}/disable`, {});
	assert.equal(disabled.body.data.install.status, "disabled");
	assert.deepEqual(
		(await req("GET", `${base}/admin-extensions`)).body.data,
		[],
	);
	const enabled = await req("POST", `${base}/plugins/${code}/enable`, {});
	assert.equal(enabled.body.data.install.status, "installed");

	const uninstalled = await req(
		"POST",
		`${base}/plugins/${code}/uninstall`,
		{},
	);
	assert.equal(uninstalled.body.data.uninstalled, true);
	assert.deepEqual((await req("GET", `${base}/installed`)).body.data, []);
	assert.ok(
		(await req("GET", `${base}/plugins`)).body.data.some(
			(p: any) => p.code === code,
		),
		"registration survives uninstall",
	);
	const uninstalledAgain = await req(
		"POST",
		`${base}/plugins/${code}/uninstall`,
		{},
	);
	assert.equal(uninstalledAgain.body.data.uninstalled, false);
	expectError(
		await req("POST", `${base}/plugins/khong-co-${suffix}/install`, {}),
		404,
		"PLUGIN_NOT_FOUND",
	);
});

test("manifest validation: every field together, incompatible apiVersion, deprecated ok", async () => {
	const bad = await req("POST", `${base}/plugins`, {
		code: "Bad Code!",
		name: "",
		version: "1.0",
		apiVersion: "2.0.0",
		hooks: ["orderCreated", "hook-la", "orderCreated"],
		adminExtensions: [
			{ type: "menu", key: "menu-1", label: "Menu thiếu path" },
			{ type: "widget", key: "Bad Key", label: "" },
			{ type: "khong-co", key: "x", label: "X" },
		],
		permissions: ["customer-crm.read", "sai-dinh-dang"],
	});
	expectError(bad, 400, "VALIDATION_FAILED");
	const fields = bad.body.error.details.fields.map((f: any) => f.field);
	for (const expected of [
		"code",
		"name",
		"version",
		"apiVersion",
		"hooks[1]",
		"hooks[2]",
		"adminExtensions[0].path",
		"adminExtensions[1].key",
		"adminExtensions[1].label",
		"adminExtensions[1].component",
		"adminExtensions[2].type",
		"permissions[1]",
	]) {
		assert.ok(fields.includes(expected), `${expected} in ${fields}`);
	}
	for (const body of [
		{},
		{ code: null, name: null, version: null, apiVersion: null },
		{ code: 42, hooks: "orderCreated", permissions: [42] },
	]) {
		expectError(
			await req("POST", `${base}/plugins`, body),
			400,
			"VALIDATION_FAILED",
		);
	}
	const incompatible = await req(
		"POST",
		`${base}/plugins`,
		pluginInput({ code: `future-${suffix}`, apiVersion: "2.0.0" }),
	);
	expectError(incompatible, 400, "VALIDATION_FAILED");
	assert.equal(
		incompatible.body.error.details.fields[0].code,
		"API_INCOMPATIBLE",
	);
	const policy = await req("GET", `${base}/policy`);
	const legacy = await req(
		"POST",
		`${base}/plugins`,
		pluginInput({
			code: `legacy-${suffix}`,
			apiVersion: policy.body.data.deprecatedVersions[0].version,
		}),
	);
	assert.equal(legacy.status, 201, JSON.stringify(legacy.body));
	assert.equal(legacy.body.data.compatibility, "deprecated");
});

test("tenant isolation: plugins/installs/admin points never leak", async () => {
	await req("POST", `${base}/plugins/${code}/install`, {});
	const otherBase = `/orgs/${other.tenantId}/extension-sdk`;
	assert.deepEqual(
		(await req("GET", `${otherBase}/plugins`, undefined, other.token)).body
			.data,
		[],
	);
	assert.deepEqual(
		(await req("GET", `${otherBase}/installed`, undefined, other.token))
			.body.data,
		[],
	);
	assert.deepEqual(
		(
			await req(
				"GET",
				`${otherBase}/admin-extensions`,
				undefined,
				other.token,
			)
		).body.data,
		[],
	);
	expectError(
		await req(
			"POST",
			`${otherBase}/plugins/${code}/install`,
			{},
			other.token,
		),
		404,
		"PLUGIN_NOT_FOUND",
	);
	// Same code can be registered independently by another tenant.
	const own = await req(
		"POST",
		`${otherBase}/plugins`,
		pluginInput(),
		other.token,
	);
	assert.equal(own.status, 201, JSON.stringify(own.body));
});
