import assert from "node:assert/strict";
import test from "node:test";
import {
    GROUP_FOLDERS,
    MODULE_CATALOG,
    getModuleClassification,
    isModuleEnabledForPackage,
    listModulesByFolder,
    listModulesByGroup,
    validateModuleCatalog,
} from "../../packages/backend-modules/src/module-catalog";

const VALID_GROUPS = ["A", "B", "C", "D", "E", "F", "G"];
const VALID_TIERS = ["core", "extended", "industry"];

test("every catalog module declares a valid group, tier and package tiers", () => {
    assert.ok(MODULE_CATALOG.length >= 4);
    for (const entry of MODULE_CATALOG) {
        assert.ok(VALID_GROUPS.includes(entry.group), `${entry.slug} group`);
        assert.ok(VALID_TIERS.includes(entry.tier), `${entry.slug} tier`);
        assert.ok(entry.packageTiers.length > 0, `${entry.slug} package tiers`);
    }
    const slugs = MODULE_CATALOG.map((entry) => entry.slug);
    assert.equal(new Set(slugs).size, slugs.length, "slugs are unique");
});

test("every declared dependency exists in the catalog", () => {
    assert.deepEqual(validateModuleCatalog(), []);
    for (const entry of MODULE_CATALOG) {
        for (const dependency of entry.dependencies) {
            assert.ok(
                getModuleClassification(dependency),
                `${entry.slug} -> ${dependency}`,
            );
        }
    }
});

test("the platform modules are classified as group G, tier core", () => {
    for (const slug of [
        "architecture-operations",
        "user-accounts",
        "audit-activity",
    ]) {
        const entry = getModuleClassification(slug);
        assert.equal(entry?.group, "G", slug);
        assert.equal(entry?.tier, "core", slug);
    }
    assert.deepEqual(
        listModulesByGroup("G")
            .map((entry) => entry.slug)
            .sort(),
        [
            "architecture-operations",
            "audit-activity",
            "automation-api",
            "industry-packs",
            "multi-company",
            "user-accounts",
        ],
    );
    assert.equal(
        getModuleClassification("user-accounts")?.dependencies.includes(
            "audit-activity",
        ),
        true,
    );
});

test("entitlement lookup follows package tiers", () => {
    assert.equal(isModuleEnabledForPackage("user-accounts", "starter"), true);
    assert.equal(
        isModuleEnabledForPackage("audit-activity", "enterprise"),
        true,
    );
    assert.equal(isModuleEnabledForPackage("does-not-exist", "starter"), false);
});

test("every catalog module declares the folder GROUP_FOLDERS assigns to it (ARCH-18)", () => {
    for (const entry of MODULE_CATALOG) {
        assert.equal(
            entry.folder,
            GROUP_FOLDERS[entry.slug],
            `${entry.slug} folder`,
        );
    }
    assert.deepEqual(
        listModulesByFolder("system")
            .map((entry) => entry.slug)
            .sort(),
        [
            "architecture-operations",
            "audit-activity",
            "automation-api",
            "industry-packs",
            "multi-company",
            "user-accounts",
        ],
    );
    assert.deepEqual(
        listModulesByFolder("ecommerce")
            .map((entry) => entry.slug)
            .sort(),
        ["catalog", "omnichannel", "product-pim", "product-seo"],
    );
    // Batch-1 + batch-2 folders: supply, sales and finance hold both batches.
    assert.deepEqual(
        listModulesByFolder("supply")
            .map((entry) => entry.slug)
            .sort(),
        ["advanced-warehouse", "catalog-inventory", "purchasing"],
    );
    assert.deepEqual(
        listModulesByFolder("sales")
            .map((entry) => entry.slug)
            .sort(),
        [
            "b2b-sales",
            "customer-crm",
            "marketing-automation",
            "pos-sales",
            "trade-in",
        ],
    );
    assert.deepEqual(
        listModulesByFolder("finance")
            .map((entry) => entry.slug)
            .sort(),
        ["accounting", "finance-receivables", "integrations-invoicing"],
    );
    // Batch-3 folders: people holds HRM + performance, operations holds
    // projects + documents.
    assert.deepEqual(
        listModulesByFolder("people")
            .map((entry) => entry.slug)
            .sort(),
        ["hrm-payroll", "performance"],
    );
    assert.deepEqual(
        listModulesByFolder("operations")
            .map((entry) => entry.slug)
            .sort(),
        ["documents-approvals", "projects-tasks", "support-warranty"],
    );
    // Batch-4 populated the industry folder with the five verticals.
    assert.deepEqual(
        listModulesByFolder("industry")
            .map((entry) => entry.slug)
            .sort(),
        [
            "assets-maintenance",
            "delivery-cod",
            "fnb-kitchen",
            "manufacturing-quality",
            "services-booking",
        ],
    );
});

test("validateModuleCatalog rejects a folder that disagrees with GROUP_FOLDERS", () => {
    const broken = MODULE_CATALOG.map((entry) =>
        entry.slug === "catalog"
            ? { ...entry, folder: "system" as const }
            : entry,
    );
    const problems = validateModuleCatalog(broken);
    assert.ok(
        problems.some(
            (problem) =>
                problem.includes("catalog") && problem.includes("folder"),
        ),
    );
});
