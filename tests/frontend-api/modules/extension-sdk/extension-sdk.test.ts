import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/platform.js");
const suffix = randomUUID().slice(0, 8);
const code = `fe-loyalty-${suffix}`;

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/platform.js");
});
after(async () => {
	await api.close();
});

test("policy/hooks/plugin lifecycle through the frontend client", async () => {
	const policy = await lib.platformList(
		owner.tenantId,
		"extension-sdk",
		"/policy",
	);
	assert.ok(policy[0]?.currentVersion);
	const hooks = await lib.platformList(
		owner.tenantId,
		"extension-sdk",
		"/hooks",
	);
	assert.ok(hooks.some((h) => h.name === "beforeDelete"));

	const plugin: any = await lib.platformCreate(
		owner.tenantId,
		"extension-sdk",
		"/plugins",
		{
			code,
			name: "Loyalty FE",
			version: "1.0.0",
			apiVersion: String(policy[0]?.currentVersion),
			hooks: ["orderCreated"],
			adminExtensions: [
				{
					type: "menu",
					key: code,
					label: "Điểm thưởng",
					path: `/admin/extensions/${code}`,
				},
			],
			permissions: ["customer-crm.read"],
		},
	);
	assert.equal(plugin.compatibility, "compatible");
	const plugins = await lib.platformList(
		owner.tenantId,
		"extension-sdk",
		"/plugins",
	);
	assert.ok(plugins.some((p) => p.code === code));

	const installed: any = await lib.platformAction(
		owner.tenantId,
		"extension-sdk",
		`/plugins/${code}/install`,
	);
	assert.equal(installed.install.status, "installed");
	assert.equal(
		(await lib.platformList(owner.tenantId, "extension-sdk", "/installed"))
			.length,
		1,
	);
	assert.equal(
		(
			await lib.platformList(
				owner.tenantId,
				"extension-sdk",
				"/admin-extensions",
			)
		).length,
		1,
	);
	const disabled: any = await lib.platformAction(
		owner.tenantId,
		"extension-sdk",
		`/plugins/${code}/disable`,
	);
	assert.equal(disabled.install.status, "disabled");
	const enabled: any = await lib.platformAction(
		owner.tenantId,
		"extension-sdk",
		`/plugins/${code}/enable`,
	);
	assert.equal(enabled.install.status, "installed");
	const uninstalled: any = await lib.platformAction(
		owner.tenantId,
		"extension-sdk",
		`/plugins/${code}/uninstall`,
	);
	assert.equal(uninstalled.uninstalled, true);
});

test("errors: duplicate and incompatible plugin map to MerApiError", async () => {
	const policy = await lib.platformList(
		owner.tenantId,
		"extension-sdk",
		"/policy",
	);
	await assert.rejects(
		lib.platformCreate(owner.tenantId, "extension-sdk", "/plugins", {
			code,
			name: "Trùng",
			version: "1.0.0",
			apiVersion: String(policy[0]?.currentVersion),
		}),
		(error: any) => error.status === 409 && error.code === "PLUGIN_EXISTS",
	);
	await assert.rejects(
		lib.platformCreate(owner.tenantId, "extension-sdk", "/plugins", {
			code: `fe-future-${suffix}`,
			name: "Future",
			version: "1.0.0",
			apiVersion: "2.0.0",
		}),
		(error: any) =>
			error.status === 400 && error.code === "VALIDATION_FAILED",
	);
	await assert.rejects(
		lib.platformDelete(owner.tenantId, "extension-sdk", `/plugins/${code}`),
		/chưa được khai báo/,
	);
});
