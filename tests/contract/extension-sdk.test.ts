import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { ExtensionSdkService } from "../../packages/backend-modules/src/groups/system/modules/extension-sdk/application/extension-sdk.service";
import { InMemoryExtensionSdkStore } from "../../packages/backend-modules/src/groups/system/modules/extension-sdk/application/extension-sdk-store";
import {
	PUBLIC_API_POLICY,
	SAMPLE_EXTENSION,
	STANDARD_HOOK_NAMES,
	checkApiCompatibility,
} from "../../packages/backend-modules/src/groups/system/modules/extension-sdk/domain/extension-sdk";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";

function makeService() {
	const audit = new AuditStore();
	const service = new ExtensionSdkService(new InMemoryExtensionSdkStore(), {
		audit,
	});
	return { audit, service };
}

function throwsCode(fn: () => unknown, code: string): ApiError {
	try {
		fn();
	} catch (error) {
		assert.ok(error instanceof ApiError, `expected ApiError, got ${error}`);
		assert.equal((error as ApiError).code, code);
		return error as ApiError;
	}
	assert.fail(`expected ${code} to be thrown`);
}

function fieldErrors(error: ApiError): { field: string; code: string }[] {
	return (error.details as { fields: { field: string; code: string }[] })
		.fields;
}

function pluginInput(overrides: Record<string, unknown> = {}) {
	return {
		code: "loyalty-plus",
		name: "Loyalty Plus",
		version: "1.0.0",
		apiVersion: PUBLIC_API_POLICY.currentVersion,
		description: "Điểm thưởng riêng cho khách",
		hooks: ["orderCreated", "beforeDelete"],
		adminExtensions: [
			{
				type: "menu",
				key: "loyalty-plus",
				label: "Điểm thưởng",
				path: "/admin/extensions/loyalty-plus",
				order: 80,
			},
			{
				type: "widget",
				key: "loyalty-summary",
				label: "Tổng quan điểm",
				component: "template_admin/widgets/stat-card",
			},
		],
		permissions: ["customer-crm.read"],
		...overrides,
	};
}

test("SDK-05: public API policy and semver compatibility rules", () => {
	const { service } = makeService();
	const policy = service.getPolicy();
	assert.equal(policy.currentVersion, PUBLIC_API_POLICY.currentVersion);
	assert.ok(policy.supportedVersions.includes(policy.currentVersion));
	assert.ok(policy.deprecatedVersions.length > 0);
	assert.ok(policy.deprecatedVersions[0]!.sunsetDate);

	// Current and older minor in the same major: compatible.
	assert.equal(
		checkApiCompatibility(PUBLIC_API_POLICY.currentVersion).status,
		"compatible",
	);
	const olderMinor = checkApiCompatibility("1.1.0");
	assert.equal(olderMinor.status, "compatible");
	assert.equal(olderMinor.compatible, true);

	// Deprecated minor: still runs, with warning + sunset date.
	const deprecated = checkApiCompatibility(
		PUBLIC_API_POLICY.deprecatedVersions[0]!.version,
	);
	assert.equal(deprecated.status, "deprecated");
	assert.equal(deprecated.compatible, true);
	assert.equal(
		deprecated.sunsetDate,
		PUBLIC_API_POLICY.deprecatedVersions[0]!.sunsetDate,
	);
	assert.match(deprecated.reason, /deprecated/);

	// Different major, newer minor, below minimum, garbage: incompatible.
	for (const version of [
		"2.0.0",
		"0.9.0",
		"1.9.0",
		"khong-phai-semver",
		"",
	]) {
		const result = checkApiCompatibility(version);
		assert.equal(result.status, "incompatible", version);
		assert.equal(result.compatible, false, version);
		assert.ok(result.reason.length > 0, version);
	}
});

test("SDK-03: register, install, disable/enable, uninstall keeps registration", () => {
	const { service } = makeService();
	const plugin = service.registerPlugin(TENANT, pluginInput());
	assert.equal(plugin.code, "loyalty-plus");
	assert.equal(plugin.compatibility, "compatible");
	assert.deepEqual(
		service.listPlugins(TENANT).map((p) => p.code),
		["loyalty-plus"],
	);
	throwsCode(
		() => service.registerPlugin(TENANT, pluginInput()),
		"PLUGIN_EXISTS",
	);

	// Not installed yet: no admin extensions, disable refused.
	assert.deepEqual(service.listInstalled(TENANT), []);
	assert.deepEqual(service.getAdminExtensions(TENANT), []);
	throwsCode(
		() => service.disablePlugin(TENANT, "loyalty-plus"),
		"PLUGIN_NOT_INSTALLED",
	);

	const installed = service.installPlugin(TENANT, "loyalty-plus");
	assert.equal(installed.install.status, "installed");
	// Install is idempotent.
	assert.equal(
		service.installPlugin(TENANT, "loyalty-plus").install.installedAt,
		installed.install.installedAt,
	);
	assert.equal(service.listInstalled(TENANT).length, 1);
	assert.equal(service.getAdminExtensions(TENANT).length, 2);

	const disabled = service.disablePlugin(TENANT, "loyalty-plus");
	assert.equal(disabled.install.status, "disabled");
	assert.deepEqual(service.getAdminExtensions(TENANT), []);
	assert.equal(
		service.enablePlugin(TENANT, "loyalty-plus").install.status,
		"installed",
	);

	// Uninstall removes only the install; registration survives.
	assert.equal(
		service.uninstallPlugin(TENANT, "loyalty-plus").uninstalled,
		true,
	);
	assert.deepEqual(service.listInstalled(TENANT), []);
	assert.equal(
		service.getPlugin(TENANT, "loyalty-plus").code,
		"loyalty-plus",
	);
	assert.equal(
		service.uninstallPlugin(TENANT, "loyalty-plus").uninstalled,
		false,
	);
	assert.equal(
		service.installPlugin(TENANT, "loyalty-plus").install.status,
		"installed",
	);
});

test("SDK-03: manifest validation reports every field error together", () => {
	const { service } = makeService();
	const error = throwsCode(
		() =>
			service.registerPlugin(TENANT, {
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
			}),
		"VALIDATION_FAILED",
	);
	const fields = fieldErrors(error).map((f) => f.field);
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
		assert.ok(fields.includes(expected), `missing ${expected}: ${fields}`);
	}
	// Incompatible apiVersion alone is also refused at registration.
	const incompatible = throwsCode(
		() =>
			service.registerPlugin(
				TENANT,
				pluginInput({ code: "future-plugin", apiVersion: "2.0.0" }),
			),
		"VALIDATION_FAILED",
	);
	assert.equal(fieldErrors(incompatible)[0]!.code, "API_INCOMPATIBLE");
	// Deprecated apiVersion registers, with the status recorded.
	const legacy = service.registerPlugin(
		TENANT,
		pluginInput({
			code: "legacy-plugin",
			apiVersion: PUBLIC_API_POLICY.deprecatedVersions[0]!.version,
		}),
	);
	assert.equal(legacy.compatibility, "deprecated");
});

test("SDK-01: hook catalog, subscription gates, ordered emit with isolation", async () => {
	const { service } = makeService();
	for (const hook of [
		"beforeCreate",
		"afterCreate",
		"beforeUpdate",
		"afterUpdate",
		"beforeDelete",
		"afterDelete",
		"orderCreated",
		"entryPublished",
	]) {
		assert.ok(STANDARD_HOOK_NAMES.includes(hook), hook);
	}
	assert.equal(
		service.listHooks().find((h) => h.name === "beforeDelete")?.blockable,
		true,
	);

	service.registerPlugin(TENANT, pluginInput());
	// Not installed yet: subscription refused.
	throwsCode(
		() => service.on(TENANT, "orderCreated", "loyalty-plus", () => {}),
		"PLUGIN_NOT_ENABLED",
	);
	service.installPlugin(TENANT, "loyalty-plus");
	// Undeclared hook and unknown hook refused.
	throwsCode(
		() => service.on(TENANT, "entryPublished", "loyalty-plus", () => {}),
		"HOOK_NOT_DECLARED",
	);
	throwsCode(
		() => service.on(TENANT, "hook-la", "loyalty-plus", () => {}),
		"VALIDATION_FAILED",
	);

	const calls: string[] = [];
	service.on(TENANT, "orderCreated", "loyalty-plus", () => {
		calls.push("first");
		throw new Error("handler hỏng");
	});
	const off = service.on(
		TENANT,
		"orderCreated",
		"loyalty-plus",
		(payload) => {
			calls.push("second");
			return { seen: (payload as { id: string }).id };
		},
	);
	const result = await service.emit(TENANT, "orderCreated", { id: "ord-1" });
	assert.deepEqual(calls, ["first", "second"]);
	assert.equal(result.blocked, false);
	assert.equal(result.results[0]!.status, "error");
	assert.match(result.results[0]!.error!, /handler hỏng/);
	assert.equal(result.results[1]!.status, "ok");
	assert.deepEqual(result.results[1]!.value, { seen: "ord-1" });

	// Unsubscribe + disable both stop delivery.
	off();
	service.disablePlugin(TENANT, "loyalty-plus");
	const afterDisable = await service.emit(TENANT, "orderCreated", {
		id: "ord-2",
	});
	assert.deepEqual(afterDisable.results, []);
	assert.deepEqual(calls, ["first", "second"]);
});

test("SDK-01: before* handler can block, chain stops, reason reported", async () => {
	const { service } = makeService();
	service.registerPlugin(TENANT, pluginInput());
	service.installPlugin(TENANT, "loyalty-plus");
	let secondRan = false;
	service.on(TENANT, "beforeDelete", "loyalty-plus", () => ({
		block: true as const,
		reason: "Khách còn điểm thưởng chưa dùng",
	}));
	service.on(TENANT, "beforeDelete", "loyalty-plus", () => {
		secondRan = true;
	});
	const result = await service.emit(TENANT, "beforeDelete", {
		objectType: "customer",
		id: "cus-1",
	});
	assert.equal(result.blocked, true);
	assert.equal(result.blockedBy, "loyalty-plus");
	assert.equal(result.blockReason, "Khách còn điểm thưởng chưa dùng");
	assert.equal(result.results[0]!.status, "blocked");
	assert.equal(secondRan, false);
});

test("SDK-02: admin extensions aggregate installed+enabled, stable order", () => {
	const { service } = makeService();
	service.registerPlugin(TENANT, pluginInput());
	service.registerPlugin(
		TENANT,
		pluginInput({
			code: "aaa-reports",
			name: "Báo cáo",
			hooks: [],
			adminExtensions: [
				{
					type: "screen",
					key: "bao-cao",
					label: "Báo cáo riêng",
					component: "template_admin/pages/report",
					path: "/admin/extensions/bao-cao",
				},
				{
					type: "menu",
					key: "bao-cao",
					label: "Báo cáo",
					path: "/admin/extensions/bao-cao",
					order: 10,
				},
			],
		}),
	);
	service.installPlugin(TENANT, "loyalty-plus");
	service.installPlugin(TENANT, "aaa-reports");

	const extensions = service.getAdminExtensions(TENANT);
	assert.deepEqual(
		extensions.map((e) => `${e.type}:${e.key}@${e.pluginCode}`),
		[
			"menu:bao-cao@aaa-reports",
			"menu:loyalty-plus@loyalty-plus",
			"screen:bao-cao@aaa-reports",
			"widget:loyalty-summary@loyalty-plus",
		],
	);

	service.disablePlugin(TENANT, "aaa-reports");
	assert.deepEqual(
		service.getAdminExtensions(TENANT).map((e) => e.pluginCode),
		["loyalty-plus", "loyalty-plus"],
	);
});

test("SDK-07: sample extension registers, installs and receives hooks", async () => {
	const { service } = makeService();
	const plugin = service.registerPlugin(
		TENANT,
		structuredClone(SAMPLE_EXTENSION),
	);
	assert.equal(plugin.compatibility, "compatible");
	service.installPlugin(TENANT, SAMPLE_EXTENSION.code);
	let received: unknown;
	service.on(TENANT, "orderCreated", SAMPLE_EXTENSION.code, (payload) => {
		received = payload;
		return { badgeChecked: true };
	});
	const result = await service.emit(TENANT, "orderCreated", {
		customerId: "cus-9",
	});
	assert.deepEqual(received, { customerId: "cus-9" });
	assert.equal(result.results[0]!.status, "ok");
	assert.ok(service.getAdminExtensions(TENANT).length >= 2);
});

test("tenant isolation: plugins, installs, hooks and admin points never leak", async () => {
	const { service } = makeService();
	service.registerPlugin(TENANT, pluginInput());
	service.installPlugin(TENANT, "loyalty-plus");
	let ran = false;
	service.on(TENANT, "orderCreated", "loyalty-plus", () => {
		ran = true;
	});

	assert.deepEqual(service.listPlugins(OTHER_TENANT), []);
	assert.deepEqual(service.listInstalled(OTHER_TENANT), []);
	assert.deepEqual(service.getAdminExtensions(OTHER_TENANT), []);
	throwsCode(
		() => service.getPlugin(OTHER_TENANT, "loyalty-plus"),
		"PLUGIN_NOT_FOUND",
	);
	throwsCode(
		() => service.installPlugin(OTHER_TENANT, "loyalty-plus"),
		"PLUGIN_NOT_FOUND",
	);
	const result = await service.emit(OTHER_TENANT, "orderCreated", {
		id: "x",
	});
	assert.deepEqual(result.results, []);
	assert.equal(ran, false);

	// The same code can be registered independently by another tenant.
	const other = service.registerPlugin(
		OTHER_TENANT,
		pluginInput({ name: "Loyalty của site khác" }),
	);
	assert.equal(other.tenantId, OTHER_TENANT);
});
