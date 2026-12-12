import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	SEED_MODULE_COVERAGE,
	seedExtendedModules,
} from "../../apps/api/src/seed/seed-extended";
import { GROUP_FOLDERS, MODULE_CATALOG } from "../../packages/backend-modules/src/module-catalog";
import { PLATFORM_PERMISSIONS } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/domain/platform-admin";
import { PlatformAdminService } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-admin.service";
import { bootTestApi, type TestApi } from "../support/api-harness";
import { listBackendModules } from "../support/inventory";

/**
 * Seed-extended coverage gate: the manifest must cover exactly the
 * backend module inventory derived from code (module catalog +
 * on-disk module folders), every seeded module must actually produce
 * records through the domain services, and a second run must be
 * idempotent (nothing created twice, same per-state counts).
 */

function deterministicRng(seed = 42): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state * 1664525 + 1013904223) >>> 0;
		return state / 0x100000000;
	};
}

test("manifest covers exactly the module inventory from code/catalog", () => {
	const manifestModules = Object.keys(SEED_MODULE_COVERAGE).sort();
	const catalogModules = MODULE_CATALOG.map((m) => m.slug).sort();
	const folderModules = Object.keys(GROUP_FOLDERS).sort();
	const diskModules = [...listBackendModules()].sort();

	assert.deepEqual(manifestModules, catalogModules);
	assert.deepEqual(manifestModules, folderModules);
	assert.deepEqual(manifestModules, diskModules);
	assert.equal(manifestModules.length, 60);

	for (const [module, coverage] of Object.entries(SEED_MODULE_COVERAGE)) {
		assert.ok(
			["seeded", "core", "not-seedable"].includes(coverage.status),
			`${module}: unknown status ${coverage.status}`,
		);
		assert.ok(coverage.note.length > 0, `${module}: missing coverage note`);
		if (coverage.status === "not-seedable")
			assert.ok(
				coverage.note.length > 20,
				`${module}: not-seedable needs an honest reason`,
			);
	}
	const seeded = Object.values(SEED_MODULE_COVERAGE).filter(
		(c) => c.status === "seeded",
	).length;
	const core = Object.values(SEED_MODULE_COVERAGE).filter(
		(c) => c.status === "core",
	).length;
	assert.ok(seeded >= 40, `expected most modules seeded, got ${seeded}`);
	assert.ok(core > 0, "core modules must be declared, not silently missing");
});

let api: TestApi;
before(async () => {
	api = await bootTestApi();
});
after(async () => {
	await api.close();
});

/** Mirror the core seeder: the org tenant exists before extended seed. */
function provisionOrg(orgId: string): void {
	const platform = api.get(PlatformAdminService);
	try {
		platform.getTenant(
			{ actorId: "seed-test", permissions: [PLATFORM_PERMISSIONS.tenantsRead] },
			orgId,
		);
		return;
	} catch {
		// Not provisioned yet.
	}
	platform.provisionTenant(
		{
			actorId: "seed-test",
			permissions: [
				PLATFORM_PERMISSIONS.tenantsManage,
				PLATFORM_PERMISSIONS.tenantsRead,
			],
		},
		{
			name: "Seed Extended Test Org",
			slug: `seed-ext-test-${orgId.slice(0, 8)}`,
			tenantId: orgId,
			ownerEmail: `seed-ext-owner-${orgId.slice(0, 8)}@example.vn`,
			ownerName: "Seed Extended Owner",
			packageTier: "enterprise",
			requestKey: `seed-ext-test-${orgId}`,
		},
	);
}

async function runSeed(orgId: string, profile: "small" | "large") {
	provisionOrg(orgId);
	const reports = new Map<string, Record<string, number>>();
	const started = Date.now();
	await seedExtendedModules(api, {
		orgId,
		profile,
		rng: deterministicRng(),
		report: (module, counts) => reports.set(module, counts),
	});
	return { reports, runtimeMs: Date.now() - started };
}

test("seedExtendedModules seeds every seeded module and is idempotent", async () => {
	const orgId = randomUUID();
	const first = await runSeed(orgId, "small");

	// Report covers all 60 modules exactly once.
	assert.equal(first.reports.size, 60);
	// Report covers all 56 modules exactly once.
	for (const [module, coverage] of Object.entries(SEED_MODULE_COVERAGE)) {
		const counts = first.reports.get(module);
		assert.ok(counts, `${module}: no report`);
		assert.equal(counts.error ?? 0, 0, `${module}: section errored`);
		if (coverage.status === "seeded") {
			const stateCounts = Object.entries(counts).filter(
				([key]) => key.includes(":"),
			);
			assert.ok(stateCounts.length > 0, `${module}: no per-state counts`);
			assert.ok(
				stateCounts.every(([, value]) => value > 0),
				`${module}: non-positive state count`,
			);
			// audit-activity records are append-only side effects of the
			// other sections, not entities this seeder creates directly.
			if (module !== "audit-activity")
				assert.ok(
					(counts.created ?? 0) > 0,
					`${module}: first run created nothing`,
				);
		}
		if (coverage.status === "core") assert.deepEqual(counts, { core: 1 });
	}

	const second = await runSeed(orgId, "small");
	for (const [module, coverage] of Object.entries(SEED_MODULE_COVERAGE)) {
		if (coverage.status !== "seeded") continue;
		const firstCounts = first.reports.get(module) ?? {};
		const secondCounts = second.reports.get(module) ?? {};
		assert.equal(
			secondCounts.error ?? 0,
			0,
			`${module}: second run errored`,
		);
		if (module !== "audit-activity")
			assert.equal(
				secondCounts.created ?? 0,
				0,
				`${module}: second run created duplicates`,
			);
		// Per-state counts are identical across runs.
		const states = (counts: Record<string, number>) =>
			Object.fromEntries(
				Object.entries(counts).filter(([key]) => key.includes(":")),
			);
		assert.deepEqual(
			states(secondCounts),
			states(firstCounts),
			`${module}: per-state counts drifted on re-run`,
		);
	}
});

test("large profile seeds at least as much as small", async () => {
	const small = await runSeed(randomUUID(), "small");
	const large = await runSeed(randomUUID(), "large");
	const totalCreated = (reports: Map<string, Record<string, number>>) =>
		[...reports.values()].reduce((sum, c) => sum + (c.created ?? 0), 0);
	for (const counts of large.reports.values())
		assert.equal(counts.error ?? 0, 0, "large profile section errored");
	assert.ok(
		totalCreated(large.reports) > totalCreated(small.reports),
		"large profile should create more records than small",
	);
});
