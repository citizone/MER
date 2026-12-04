import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { ProductPimService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-pim/application/product-pim.service";
import { InMemoryProductPimStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-pim/application/product-pim-store";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const PRODUCT_ID = "55555555-5555-4555-8555-555555555555";

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

function makeStack() {
    const audit = new AuditStore();
    const outbox = new OutboxStore();
    const pim = new ProductPimService(new InMemoryProductPimStore(), {
        audit,
        outbox,
    });
    return { audit, outbox, pim };
}

function phoneSet(pim: ProductPimService) {
    return pim.createAttributeSet(TENANT_A, {
        name: "Dien thoai",
        category: "phone",
        attributes: [
            { key: "screen", label: "Man hinh", type: "text", required: true },
            {
                key: "storage",
                label: "Bo nho",
                type: "select",
                required: true,
                options: ["128GB", "256GB"],
            },
            {
                key: "weight",
                label: "Trong luong",
                type: "number",
                required: false,
            },
        ],
    });
}

test("attribute sets: duplicate keys and bad select definitions are refused", () => {
    const s = makeStack();
    throwsCode(
        () =>
            s.pim.createAttributeSet(TENANT_A, {
                name: "Dup",
                attributes: [
                    { key: "a", label: "A", type: "text", required: false },
                    { key: "a", label: "A2", type: "text", required: false },
                ],
            }),
        "INVALID_ATTRIBUTE_SET",
    );
    throwsCode(
        () =>
            s.pim.createAttributeSet(TENANT_A, {
                name: "No options",
                attributes: [
                    { key: "s", label: "S", type: "select", required: false },
                ],
            }),
        "INVALID_ATTRIBUTE_SET",
    );
    const set = phoneSet(s.pim);
    assert.equal(set.attributes.length, 3);
    assert.equal(s.pim.listAttributeSets(TENANT_B).total, 0);
});

test("profiles: values are validated against the set, completeness in quarters", () => {
    const s = makeStack();
    const set = phoneSet(s.pim);
    throwsCode(
        () =>
            s.pim.upsertProfile(TENANT_A, PRODUCT_ID, {
                attributeSetId: set.id,
                attributes: { screen: "6.1 inch", storage: "1TB" },
            }),
        "INVALID_ATTRIBUTE_VALUE",
    );
    throwsCode(
        () =>
            s.pim.upsertProfile(TENANT_A, PRODUCT_ID, {
                attributeSetId: set.id,
                attributes: { unknown: "x" },
            }),
        "UNKNOWN_ATTRIBUTE",
    );
    const bare = s.pim.upsertProfile(TENANT_A, PRODUCT_ID, {
        attributeSetId: set.id,
    });
    assert.equal(bare.completeness, 0);
    const full = s.pim.upsertProfile(TENANT_A, PRODUCT_ID, {
        attributeSetId: set.id,
        shortDescription: "Dien thoai chinh hang",
        longDescription: "Mo ta chi tiet cua san pham...",
        media: [{ kind: "image", url: "https://cdn.example.com/p1.jpg" }],
        attributes: { screen: "6.1 inch", storage: "256GB" },
    });
    // Upsert: same product keeps one profile, now fully complete.
    assert.equal(full.id, bare.id);
    assert.equal(full.completeness, 100);
    assert.equal(s.pim.listProfiles(TENANT_A).total, 1);
    assert.equal(s.pim.getProfileByProduct(TENANT_A, PRODUCT_ID).id, full.id);
});

test("workflow: only an approved profile emits pim.product-approved", () => {
    const s = makeStack();
    const profile = s.pim.upsertProfile(TENANT_A, PRODUCT_ID, {
        shortDescription: "Short",
    });
    throwsCode(
        () => s.pim.approveProfile(TENANT_A, profile.id),
        "PROFILE_NOT_APPROVABLE",
    );
    s.pim.submitProfile(TENANT_A, profile.id);
    throwsCode(
        () =>
            s.pim.upsertProfile(TENANT_A, PRODUCT_ID, {
                shortDescription: "Edited mid-review",
            }),
        "PROFILE_NOT_EDITABLE",
    );
    const rejected = s.pim.rejectProfile(TENANT_A, profile.id, {
        reason: "Thieu hinh anh",
    });
    assert.equal(rejected.status, "rejected");
    // A rejected profile goes straight back into review once fixed.
    s.pim.submitProfile(TENANT_A, profile.id);
    const approved = s.pim.approveProfile(TENANT_A, profile.id, {
        actorId: "editor-1",
    });
    assert.equal(approved.status, "approved");
    assert.equal(approved.approvedBy, "editor-1");
    const events = s.outbox.list(TENANT_A, { type: "pim.product-approved" });
    assert.equal(events.length, 1);
    assert.equal(
        (events[0]?.payload as { productId?: string }).productId,
        PRODUCT_ID,
    );
    assert.equal(s.pim.listProfiles(TENANT_B).total, 0);
});
