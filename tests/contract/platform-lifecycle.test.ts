import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { PlatformCoreService } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core.service";
import { InMemoryPlatformCoreStore } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core-store";
import type { ModuleManifest } from "../../packages/backend-modules/src/groups/system/modules/platform-core/domain/platform-core";

const SITE_A = "11111111-1111-4111-8111-111111111111";
const SITE_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) =>
			error instanceof Error && (error as ApiError).code === code,
	);
}

function packManifest(overrides: Partial<ModuleManifest> = {}): ModuleManifest {
	return {
		slug: "future-pack",
		name: "Future Pack",
		version: "1.0.0",
		group: "H",
		tier: "industry",
		core: false,
		packageTiers: ["starter", "growth", "business", "enterprise"],
		dependencies: [{ slug: "platform-core", versionRange: "^1.0.0" }],
		permissions: ["future-pack.read", "future-pack.manage"],
		routePrefixes: ["/orgs/:orgId/future-pack"],
		migrations: ["001-create-tables", "002-add-index"],
		seeders: ["seed-defaults"],
		events: [],
		configKeys: ["displayName", "maxItems", "theme", "betaUi"],
		...overrides,
	};
}

function makeStack(
	deps: ConstructorParameters<typeof PlatformCoreService>[1] = {},
) {
	const audit = new AuditStore();
	const core = new PlatformCoreService(new InMemoryPlatformCoreStore(), {
		audit,
		manifests: [packManifest()],
		...deps,
	});
	return { audit, core };
}

test("PLAT-05: install runs declared migrate/seed steps in order and traces them", () => {
	const ran: string[] = [];
	const { core } = makeStack({
		lifecycleRunner: (step) => ran.push(`${step.kind}:${step.name}`),
	});
	const record = core.installModule(SITE_A, "future-pack", {
		actorId: "owner-1",
	});
	assert.equal(record.version, "1.0.0");
	assert.equal(record.status, "installed");
	assert.deepEqual(ran, [
		"migration:001-create-tables",
		"migration:002-add-index",
		"seeder:seed-defaults",
	]);
	assert.equal(record.history.length, 1);
	assert.equal(record.history[0]?.action, "install");
	assert.equal(record.history[0]?.fromVersion, null);
	assert.equal(record.history[0]?.toVersion, "1.0.0");
	assert.ok(
		record.history[0]?.steps.every((step) => step.status === "completed"),
	);
	// Another tenant has no lifecycle record yet.
	assert.deepEqual(core.listLifecycle(SITE_B), []);
	throwsCode(
		() => core.installModule(SITE_A, "future-pack"),
		"MODULE_ALREADY_INSTALLED",
	);
	throwsCode(
		() => core.installModule(SITE_A, "no-such-module"),
		"MODULE_NOT_FOUND",
	);
});

test("PLAT-05: upgrade runs supplementary steps, blocks downgrade, rollback returns", () => {
	const ran: string[] = [];
	const { core } = makeStack({
		lifecycleRunner: (step) => ran.push(`${step.kind}:${step.name}`),
	});
	core.installModule(SITE_A, "future-pack");
	ran.length = 0;

	const upgraded = core.upgradeModule(SITE_A, "future-pack", {
		version: "1.1.0",
		migrations: ["003-add-column"],
		seeders: [],
	});
	assert.equal(upgraded.version, "1.1.0");
	assert.equal(upgraded.status, "upgraded");
	assert.deepEqual(ran, ["migration:003-add-column"]);

	// Equal and lower versions are refused; rollback is the way down.
	throwsCode(
		() => core.upgradeModule(SITE_A, "future-pack", { version: "1.1.0" }),
		"VERSION_NOT_NEWER",
	);
	throwsCode(
		() => core.upgradeModule(SITE_A, "future-pack", { version: "1.0.0" }),
		"VERSION_NOT_NEWER",
	);
	throwsCode(
		() => core.upgradeModule(SITE_A, "future-pack", { version: "1.2" }),
		"VALIDATION_FAILED",
	);
	throwsCode(
		() => core.upgradeModule(SITE_B, "future-pack", { version: "2.0.0" }),
		"MODULE_NOT_INSTALLED",
	);

	const rolled = core.rollbackModule(SITE_A, "future-pack");
	assert.equal(rolled.version, "1.0.0");
	assert.equal(rolled.status, "installed");
	assert.equal(rolled.history.at(-1)?.action, "rollback");
	assert.equal(rolled.history.at(-1)?.steps[0]?.kind, "rollback");
	assert.equal(rolled.history.at(-1)?.steps[0]?.status, "completed");
	// Rolling forward again is an upgrade; no older version remains
	// below the first install for a fresh tenant.
	throwsCode(
		() => core.rollbackModule(SITE_B, "future-pack"),
		"MODULE_NOT_INSTALLED",
	);
});

test("PLAT-05: uninstall retains version/data, CORE cannot be uninstalled", () => {
	const { core } = makeStack();
	core.installModule(SITE_A, "future-pack");
	const removed = core.uninstallModule(SITE_A, "future-pack", {
		reason: "khách tạm dừng",
	});
	assert.equal(removed.status, "uninstalled");
	assert.equal(removed.version, "1.0.0");
	assert.equal(removed.history.at(-1)?.action, "uninstall");
	throwsCode(
		() => core.uninstallModule(SITE_A, "future-pack"),
		"MODULE_NOT_INSTALLED",
	);

	core.installModule(SITE_A, "platform-core");
	throwsCode(
		() => core.uninstallModule(SITE_A, "platform-core"),
		"CORE_MODULE_LOCKED",
	);

	// Reinstall after uninstall works and does not re-run completed steps.
	const ran: string[] = [];
	const { core: core2 } = makeStack({
		lifecycleRunner: (step) => ran.push(step.name),
	});
	core2.installModule(SITE_A, "future-pack");
	core2.uninstallModule(SITE_A, "future-pack");
	ran.length = 0;
	const reinstalled = core2.installModule(SITE_A, "future-pack");
	assert.equal(reinstalled.status, "installed");
	assert.deepEqual(ran, []);
	assert.deepEqual(
		reinstalled.history.map((entry) => entry.action),
		["install", "uninstall", "install"],
	);
});

test("PLAT-05: a failing step stops the action and the version does not move", () => {
	const { core } = makeStack({
		lifecycleRunner: (step) => {
			if (step.name === "003-broken") throw new Error("SQL lỗi cú pháp");
		},
	});
	core.installModule(SITE_A, "future-pack");
	throwsCode(
		() =>
			core.upgradeModule(SITE_A, "future-pack", {
				version: "1.1.0",
				migrations: ["003-broken", "004-never-runs"],
				seeders: [],
			}),
		"LIFECYCLE_STEP_FAILED",
	);
	const record = core.getLifecycle(SITE_A, "future-pack");
	assert.equal(record?.version, "1.0.0");
	assert.equal(record?.status, "installed");
	const failed = record?.history.at(-1);
	assert.equal(failed?.action, "upgrade");
	assert.equal(failed?.status, "failed");
	assert.equal(failed?.toVersion, "1.1.0");
	assert.deepEqual(
		failed?.steps.map((step) => `${step.name}:${step.status}`),
		["003-broken:failed"],
	);

	// A failed first install traces the attempt but installs nothing.
	const { core: core2 } = makeStack({
		lifecycleRunner: () => {
			throw new Error("db chưa sẵn sàng");
		},
	});
	throwsCode(
		() => core2.installModule(SITE_A, "future-pack"),
		"LIFECYCLE_STEP_FAILED",
	);
	const attempt = core2.getLifecycle(SITE_A, "future-pack");
	assert.equal(attempt?.version, null);
	assert.equal(attempt?.history[0]?.status, "failed");
});

test("PLAT-06: config merges schema default, package default, tenant override", () => {
	const { core } = makeStack();
	core.registerConfigSchema({
		moduleSlug: "future-pack",
		fields: [
			{
				key: "displayName",
				label: "Tên hiển thị",
				type: "text",
				required: true,
			},
			{
				key: "maxItems",
				label: "Số mục tối đa",
				type: "number",
				defaultValue: 20,
				packageDefaults: { growth: 100, enterprise: 1000 },
			},
			{
				key: "theme",
				label: "Giao diện",
				type: "select",
				options: ["light", "dark"],
				defaultValue: "light",
				packageDefaults: { enterprise: "dark" },
			},
			{
				key: "betaUi",
				label: "Giao diện beta",
				type: "boolean",
				defaultValue: false,
			},
		],
	});

	// Required field without any default blocks an empty set.
	throwsCode(
		() => core.setConfig(SITE_A, "future-pack", {}),
		"VALIDATION_FAILED",
	);

	core.setConfig(SITE_A, "future-pack", { displayName: "Cửa hàng A" });
	const starter = core.getConfig(SITE_A, "future-pack", "starter");
	assert.deepEqual(starter.values, {
		displayName: "Cửa hàng A",
		maxItems: 20,
		theme: "light",
		betaUi: false,
	});
	assert.equal(
		starter.entries.find((e) => e.key === "displayName")?.source,
		"tenant",
	);
	assert.equal(
		starter.entries.find((e) => e.key === "maxItems")?.source,
		"default",
	);

	const enterprise = core.getConfig(SITE_A, "future-pack", "enterprise");
	assert.equal(enterprise.values.maxItems, 1000);
	assert.equal(enterprise.values.theme, "dark");
	assert.equal(
		enterprise.entries.find((e) => e.key === "maxItems")?.source,
		"package",
	);

	// Tenant override beats the package layer; null removes it again.
	core.setConfig(SITE_A, "future-pack", { maxItems: 5 });
	assert.equal(
		core.getConfig(SITE_A, "future-pack", "enterprise").values.maxItems,
		5,
	);
	core.setConfig(SITE_A, "future-pack", { maxItems: null });
	assert.equal(
		core.getConfig(SITE_A, "future-pack", "enterprise").values.maxItems,
		1000,
	);

	// Tenant isolation: SITE_B sees defaults only.
	const other = core.getConfig(SITE_B, "future-pack", "growth");
	assert.equal(other.values.maxItems, 100);
	assert.equal(other.values.displayName, undefined);
});

test("PLAT-06: schema and values validate with every error reported together", () => {
	const { core } = makeStack();
	assert.throws(
		() =>
			core.registerConfigSchema({
				moduleSlug: "future-pack",
				fields: [
					{
						key: "maxItems",
						label: "Tối đa",
						type: "number",
						defaultValue: "nhiều",
					},
					{ key: "maxItems", label: "", type: "select" },
					{ key: "unknownKey", label: "Lạ", type: "text" },
					{
						key: "theme",
						label: "Giao diện",
						type: "select",
						options: ["light"],
						packageDefaults: { vip: "light" } as never,
					},
				],
			}),
		(error: unknown) => {
			assert.ok(error instanceof ApiError);
			assert.equal(error.code, "VALIDATION_FAILED");
			const fields = (error.details as { fields: unknown[] }).fields;
			assert.ok(fields.length >= 5, JSON.stringify(fields));
			return true;
		},
	);
	throwsCode(
		() => core.registerConfigSchema({ moduleSlug: "ghost", fields: [] }),
		"MODULE_NOT_FOUND",
	);
	throwsCode(
		() => core.getConfig(SITE_A, "future-pack"),
		"CONFIG_SCHEMA_NOT_FOUND",
	);

	core.registerConfigSchema({
		moduleSlug: "future-pack",
		fields: [
			{ key: "maxItems", label: "Tối đa", type: "number" },
			{
				key: "theme",
				label: "Giao diện",
				type: "select",
				options: ["light", "dark"],
			},
			{ key: "betaUi", label: "Beta", type: "boolean" },
		],
	});
	assert.throws(
		() =>
			core.setConfig(SITE_A, "future-pack", {
				maxItems: "mười",
				theme: "neon",
				betaUi: "có",
				khongCo: 1,
			}),
		(error: unknown) => {
			assert.ok(error instanceof ApiError);
			const fields = (error.details as { fields: { field: string }[] })
				.fields;
			assert.deepEqual(fields.map((f) => f.field).sort(), [
				"betaUi",
				"khongCo",
				"maxItems",
				"theme",
			]);
			return true;
		},
	);
	// Nothing was written by the failed set.
	assert.deepEqual(core.getConfig(SITE_A, "future-pack").values, {});
});

test("PLAT-07: override wins, rollout bucket is stable, raising percent never disables", () => {
	const { core } = makeStack();
	core.createFlag({
		key: "new-checkout",
		description: "Thanh toán mới",
		defaultEnabled: false,
		rolloutPercent: 0,
		tenantOverrides: { [SITE_A]: true },
	});
	assert.equal(core.isFlagEnabled(SITE_A, "new-checkout"), true);
	assert.equal(core.evaluateFlag(SITE_A, "new-checkout").source, "override");
	assert.equal(core.isFlagEnabled(SITE_B, "new-checkout"), false);
	assert.equal(core.evaluateFlag(SITE_B, "new-checkout").source, "default");

	// Staged rollout across many tenants: stable per tenant and
	// monotonic as the percent grows.
	const tenants = Array.from(
		{ length: 200 },
		(_, i) => `tenant-${String(i).padStart(3, "0")}`,
	);
	core.createFlag({
		key: "beta-search",
		description: "Tìm kiếm beta",
		rolloutPercent: 10,
	});
	const enabledAt = (percent: number) => {
		core.updateFlag("beta-search", { rolloutPercent: percent });
		return new Set(
			tenants.filter((t) => core.isFlagEnabled(t, "beta-search")),
		);
	};
	const at10 = enabledAt(10);
	assert.ok(at10.size > 0 && at10.size < 200, `at10=${at10.size}`);
	// Same tenant, same answer, every time.
	for (const tenant of tenants.slice(0, 20)) {
		assert.equal(
			core.evaluateFlag(tenant, "beta-search").bucket,
			core.evaluateFlag(tenant, "beta-search").bucket,
		);
	}
	const at50 = enabledAt(50);
	for (const tenant of at10) assert.ok(at50.has(tenant), tenant);
	const at100 = enabledAt(100);
	assert.equal(at100.size, 200);

	// Override beats a full rollout too, and can be removed.
	core.updateFlag("beta-search", { tenantOverrides: { [SITE_B]: false } });
	assert.equal(core.isFlagEnabled(SITE_B, "beta-search"), false);
	core.updateFlag("beta-search", { tenantOverrides: { [SITE_B]: null } });
	assert.equal(core.isFlagEnabled(SITE_B, "beta-search"), true);

	// Listing annotates the evaluation for the requesting tenant.
	const listed = core.listFlags(SITE_A);
	assert.equal(listed.find((f) => f.key === "new-checkout")?.enabled, true);
	assert.equal(
		listed.find((f) => f.key === "new-checkout")?.source,
		"override",
	);
});

test("PLAT-07: flag definition validates and duplicates are refused", () => {
	const { core } = makeStack();
	assert.throws(
		() =>
			core.createFlag({
				key: "Bad Key!",
				description: "",
				rolloutPercent: 150,
				defaultEnabled: "yes" as never,
			}),
		(error: unknown) => {
			assert.ok(error instanceof ApiError);
			const fields = (error.details as { fields: unknown[] }).fields;
			assert.equal(fields.length, 4);
			return true;
		},
	);
	core.createFlag({ key: "flag-a", description: "A" });
	throwsCode(
		() => core.createFlag({ key: "flag-a", description: "A2" }),
		"FEATURE_FLAG_EXISTS",
	);
	throwsCode(
		() => core.evaluateFlag(SITE_A, "ghost-flag"),
		"FEATURE_FLAG_NOT_FOUND",
	);
	throwsCode(
		() => core.updateFlag("flag-a", { rolloutPercent: -1 }),
		"VALIDATION_FAILED",
	);
	assert.equal(core.getFlag("flag-a").rolloutPercent, 0);
});
