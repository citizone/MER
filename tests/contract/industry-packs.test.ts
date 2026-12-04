import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { MODULE_CATALOG } from "../../packages/backend-modules/src/module-catalog";
import { IndustryPacksService } from "../../packages/backend-modules/src/groups/system/modules/industry-packs/application/industry-packs.service";
import { InMemoryIndustryPacksStore } from "../../packages/backend-modules/src/groups/system/modules/industry-packs/application/industry-packs-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

function makeStack() {
    const audit = new AuditStore();
    const ent = new IndustryPacksService(new InMemoryIndustryPacksStore(), {
        audit,
    });
    return { audit, ent };
}

test("templates: every pack recommends only catalog modules", () => {
    const s = makeStack();
    const packs = s.ent.listPacks();
    assert.ok(packs.length >= 4);
    const known = new Set(MODULE_CATALOG.map((entry) => entry.slug));
    for (const pack of packs) {
        const fetched = s.ent.getPack(pack.code);
        assert.equal(fetched.code, pack.code);
        for (const slug of pack.recommendedModules) {
            assert.ok(known.has(slug), `${pack.code} -> ${slug}`);
        }
    }
    throwsCode(() => s.ent.getPack("no-such-pack"), "PACK_NOT_FOUND");
});

test("retail-electronics carries the benchmarked retail defaults", () => {
    const s = makeStack();
    const pack = s.ent.getPack("retail-electronics");
    assert.equal(pack.settings.exchangeWindowDays, 30);
    assert.equal(pack.settings.freeShipThreshold, 5_000_000);
    assert.deepEqual(
        pack.settings.membershipTierThresholds,
        [3_000_000, 15_000_000, 50_000_000],
    );
    assert.ok(pack.recommendedModules.includes("support-warranty"));
    assert.ok(pack.recommendedModules.includes("marketing-automation"));
    assert.ok(pack.seedDatasets.includes("products.json"));
    assert.ok(pack.seedDatasets.includes("promotions.json"));
});

test("apply: snapshot is frozen, re-applying is idempotent, tenants isolated", () => {
    const s = makeStack();
    const pack = s.ent.getPack("retail-electronics");
    const application = s.ent.applyPack(TENANT_A, "retail-electronics", {
        actorId: "admin-1",
    });
    assert.equal(application.status, "applied");
    assert.deepEqual(application.enabledModules, pack.recommendedModules);
    assert.deepEqual(application.appliedSettings, pack.settings);
    const replay = s.ent.applyPack(TENANT_A, "retail-electronics");
    assert.equal(replay.id, application.id);
    assert.equal(s.ent.listApplications(TENANT_A).total, 1);
    const configuration = s.ent.getTenantConfiguration(TENANT_A);
    assert.equal(configuration.settings.exchangeWindowDays, 30);
    assert.ok(configuration.enabledModules.includes("pos-sales"));
    // Nothing leaks into another tenant.
    assert.equal(s.ent.listApplications(TENANT_B).total, 0);
    assert.deepEqual(s.ent.getTenantConfiguration(TENANT_B).settings, {});
});

test("compare: module and setting differences between two packs", () => {
    const s = makeStack();
    const diff = s.ent.comparePacks("retail-electronics", "fnb");
    assert.ok(diff.commonModules.includes("pos-sales"));
    assert.ok(diff.modulesOnlyInA.includes("support-warranty"));
    assert.ok(diff.modulesOnlyInB.includes("fnb-kitchen"));
    const threshold = diff.settingDiffs.find(
        (entry) => entry.key === "freeShipThreshold",
    );
    assert.equal(threshold?.a, 5_000_000);
    assert.equal(threshold?.b, 300_000);
});
