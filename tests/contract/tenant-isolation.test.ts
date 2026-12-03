import assert from "node:assert/strict";
import test from "node:test";
import {
    TenantScopeError,
    assertPermission,
    assertSameTenant,
    createTenantContext,
    requireTenantRow,
    scopeToTenant,
} from "../../packages/backend-platform/src/tenant";

const tenantA = createTenantContext({
    tenantId: "Org-A",
    userId: "user-1",
    permissions: ["catalog.product.read"],
});
const rows = [
    { id: "p1", tenantId: "org-a" },
    { id: "p2", tenantId: "org-b" },
    { id: "p3", tenantId: "org-a" },
];

test("tenant context normalizes the tenant id and defaults permissions", () => {
    assert.equal(tenantA.tenantId, "org-a");
    assert.deepEqual(
        createTenantContext({ tenantId: "org-b" }).permissions,
        [],
    );
    assert.throws(
        () => createTenantContext({ tenantId: "bad tenant!" }),
        RangeError,
    );
});

test("cross-tenant reads are filtered out and direct access is denied", () => {
    assert.deepEqual(
        scopeToTenant(tenantA, rows).map((row) => row.id),
        ["p1", "p3"],
    );
    assert.throws(() => assertSameTenant(tenantA, "org-b"), TenantScopeError);
    assert.throws(() => requireTenantRow(tenantA, rows[1]), TenantScopeError);
    assert.equal(requireTenantRow(tenantA, rows[0])?.id, "p1");
});

test("permission checks follow the session permission list", () => {
    assert.doesNotThrow(() =>
        assertPermission(tenantA, "catalog.product.read"),
    );
    assert.throws(
        () => assertPermission(tenantA, "architecture-operations.trace.read"),
        /PERMISSION_DENIED|Missing permission/,
    );
});
