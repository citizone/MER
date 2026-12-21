import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import {
	MODULE_CATALOG,
	validateModuleCatalog,
} from "../../packages/backend-modules/src/module-catalog";
import { PlatformCoreService } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core.service";
import { InMemoryPlatformCoreStore } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core-store";
import {
	CORE_MODULE_SLUGS,
	satisfiesVersionRange,
	validateManifest,
	type ModuleManifest,
} from "../../packages/backend-modules/src/groups/system/modules/platform-core/domain/platform-core";

const SITE_A = "11111111-1111-4111-8111-111111111111";
const SITE_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) =>
			error instanceof Error &&
			(error as ApiError).code === code,
	);
}

function manifest(overrides: Partial<ModuleManifest>): ModuleManifest {
	return {
		slug: "future-site-module",
		name: "Site Builder",
		version: "1.0.0",
		group: "H",
		tier: "core",
		core: false,
		packageTiers: ["starter", "growth", "business", "enterprise"],
		dependencies: [{ slug: "platform-core", versionRange: "^1.0.0" }],
		permissions: ["site-builder.read", "site-builder.manage"],
		routePrefixes: ["/orgs/:orgId/sites"],
		migrations: [],
		seeders: [],
		events: [],
		configKeys: [],
		...overrides,
	};
}

function makeStack(extra: ModuleManifest[] = []) {
	const audit = new AuditStore();
	const core = new PlatformCoreService(new InMemoryPlatformCoreStore(), {
		audit,
		manifests: extra,
	});
	return { audit, core };
}

test("PLAT-02: registry holds a valid manifest for every catalog module", () => {
	const { core } = makeStack();
	assert.deepEqual(validateModuleCatalog(), []);
	const manifests = core.listManifests();
	assert.equal(manifests.length, MODULE_CATALOG.length);
	for (const entry of MODULE_CATALOG) {
		const found = core.getManifest(entry.slug);
		assert.deepEqual(validateManifest(found), [], entry.slug);
		assert.deepEqual(
			found.dependencies.map((d) => d.slug),
			[...entry.dependencies],
			entry.slug,
		);
	}
	const kernel = core.getManifest("platform-core");
	assert.equal(kernel.group, "H");
	assert.equal(kernel.core, true);
	for (const slug of CORE_MODULE_SLUGS) {
		assert.equal(core.getManifest(slug).core, true, slug);
	}
	throwsCode(() => core.getManifest("no-such-module"), "MODULE_NOT_FOUND");
});

test("PLAT-02: invalid and duplicate manifests are refused at registration", () => {
	const { core } = makeStack();
	throwsCode(
		() => core.registerManifest(manifest({ slug: "Bad Slug!" })),
		"MANIFEST_INVALID",
	);
	throwsCode(
		() => core.registerManifest(manifest({ version: "1.0" })),
		"MANIFEST_INVALID",
	);
	throwsCode(
		() =>
			core.registerManifest(
				manifest({
					dependencies: [{ slug: "future-site-module", versionRange: "^1.0.0" }],
				}),
			),
		"MANIFEST_INVALID",
	);
	core.registerManifest(manifest({}));
	throwsCode(() => core.registerManifest(manifest({})), "MANIFEST_DUPLICATE");
});

test("PLAT-03: version ranges follow exact, caret and floor semantics", () => {
	assert.equal(satisfiesVersionRange("1.2.3", "1.2.3"), true);
	assert.equal(satisfiesVersionRange("1.2.4", "1.2.3"), false);
	assert.equal(satisfiesVersionRange("1.9.0", "^1.2.0"), true);
	assert.equal(satisfiesVersionRange("2.0.0", "^1.2.0"), false);
	assert.equal(satisfiesVersionRange("1.1.9", "^1.2.0"), false);
	assert.equal(satisfiesVersionRange("0.2.9", "^0.2.0"), true);
	assert.equal(satisfiesVersionRange("0.3.0", "^0.2.0"), false);
	assert.equal(satisfiesVersionRange("3.0.0", ">=1.2.0"), true);
	assert.equal(satisfiesVersionRange("1.0.0", ">=1.2.0"), false);
	assert.equal(satisfiesVersionRange("x", "^1.0.0"), false);
});

test("PLAT-03: resolution returns the dependency closure, dependencies first", () => {
	const { core } = makeStack();
	const plan = core.resolve(["pos-sales"]);
	assert.deepEqual(plan.problems, []);
	assert.equal(plan.order.at(-1), "pos-sales");
	for (const dep of [
		"catalog-inventory",
		"customer-crm",
		"accounting",
		"catalog",
		"hrm-payroll",
		"performance",
	]) {
		assert.ok(plan.order.includes(dep), dep);
		assert.ok(
			plan.order.indexOf(dep) < plan.order.indexOf("pos-sales"),
			`${dep} before pos-sales`,
		);
	}
	// Transitive: catalog-inventory depends on catalog.
	assert.ok(
		plan.order.indexOf("catalog") < plan.order.indexOf("catalog-inventory"),
	);
});

test("PLAT-03: every resolution problem is reported together", () => {
	const { core } = makeStack([
		manifest({
			slug: "future-pack",
			dependencies: [
				{ slug: "ghost-module", versionRange: "^1.0.0" },
				{ slug: "platform-core", versionRange: "^2.0.0" },
			],
		}),
		manifest({
			slug: "cycle-a",
			dependencies: [{ slug: "cycle-b", versionRange: "^1.0.0" }],
		}),
		manifest({
			slug: "cycle-b",
			dependencies: [{ slug: "cycle-a", versionRange: "^1.0.0" }],
		}),
	]);
	const plan = core.resolve(["future-pack", "cycle-a", "no-such-module"], {
		packageTier: "starter",
	});
	const codes = plan.problems.map((p) => p.code);
	assert.ok(codes.includes("UNKNOWN_DEPENDENCY"), codes.join(","));
	assert.ok(codes.includes("VERSION_INCOMPATIBLE"), codes.join(","));
	assert.ok(codes.includes("DEPENDENCY_CYCLE"), codes.join(","));
	assert.ok(codes.includes("UNKNOWN_MODULE"), codes.join(","));

	const tierPlan = core.resolve(["ai-copilot"], { packageTier: "starter" });
	assert.ok(
		tierPlan.problems.some((p) => p.code === "PACKAGE_TIER_EXCLUDED"),
	);
	// A failed resolution enables nothing.
	throwsCode(
		() => core.enableModules(SITE_A, ["future-pack"]),
		"MODULE_RESOLUTION_FAILED",
	);
	assert.equal(core.isEnabled(SITE_A, "future-pack"), false);
});

test("PLAT-04: CORE is always on and cannot be disabled", () => {
	const { core } = makeStack();
	const states = core.listSiteModules(SITE_A);
	for (const slug of CORE_MODULE_SLUGS) {
		assert.equal(
			states.find((s) => s.slug === slug)?.enabled,
			true,
			slug,
		);
	}
	// Non-core modules default to off for a fresh site.
	assert.equal(
		states.find((s) => s.slug === "pos-sales")?.enabled,
		false,
	);
	throwsCode(
		() => core.disableModule(SITE_A, "platform-core"),
		"CORE_MODULE_LOCKED",
	);
	throwsCode(
		() => core.disableModule(SITE_A, "user-accounts"),
		"CORE_MODULE_LOCKED",
	);
});

test("PLAT-04: enable pulls dependencies, is idempotent and site-isolated", () => {
	const { core } = makeStack();
	const first = core.enableModules(SITE_A, ["omnichannel"], {
		actorId: "owner-1",
	});
	assert.ok(first.changed.includes("omnichannel"));
	assert.ok(first.changed.includes("catalog-inventory"));
	assert.ok(first.changed.includes("product-seo"));
	assert.equal(
		first.modules.find((s) => s.slug === "catalog-inventory")
			?.autoEnabled,
		true,
	);
	assert.equal(core.isEnabled(SITE_A, "omnichannel"), true);
	// Another site is untouched.
	assert.equal(core.isEnabled(SITE_B, "omnichannel"), false);

	const again = core.enableModules(SITE_A, ["omnichannel"]);
	assert.deepEqual(again.changed, []);
	assert.deepEqual(again.alreadyEnabled, ["omnichannel"]);

	const history = core.listHistory(SITE_A);
	assert.ok(history.length >= 3);
	assert.ok(history.every((entry) => entry.action === "enabled"));
});

test("PLAT-04: disable is blocked by enabled dependents, then retains state", () => {
	const { core } = makeStack();
	core.enableModules(SITE_A, ["omnichannel"]);
	assert.throws(
		() => core.disableModule(SITE_A, "catalog-inventory"),
		(error: unknown) =>
			error instanceof Error &&
			(error as ApiError).code === "MODULE_HAS_DEPENDENTS" &&
			JSON.stringify((error as ApiError).details).includes("omnichannel"),
	);
	const disabled = core.disableModule(SITE_A, "omnichannel", {
		actorId: "owner-1",
		reason: "tạm dừng bán đa kênh",
	});
	assert.deepEqual(disabled.changed, ["omnichannel"]);
	assert.equal(core.isEnabled(SITE_A, "omnichannel"), false);
	// Dependencies stay enabled; disabling again is a no-op, and
	// re-enabling restores the module without any data step.
	assert.equal(core.isEnabled(SITE_A, "catalog-inventory"), true);
	assert.deepEqual(core.disableModule(SITE_A, "omnichannel").changed, []);
	core.enableModules(SITE_A, ["omnichannel"]);
	assert.equal(core.isEnabled(SITE_A, "omnichannel"), true);
	const actions = core
		.listHistory(SITE_A)
		.filter((entry) => entry.slug === "omnichannel")
		.map((entry) => entry.action);
	assert.deepEqual(actions, ["enabled", "disabled", "enabled"]);
});
