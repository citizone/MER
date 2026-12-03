import assert from "node:assert/strict";
import test from "node:test";
import { normalizeSku } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/domain/product";
import { ListProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/list-products";
test("SKU normalization rejects unsupported characters", () => {
    assert.equal(normalizeSku(" ab-1 "), "AB-1");
    assert.throws(() => normalizeSku("ab/1"), RangeError);
});
test("list forwards tenant scope and limits results", async () => {
    const service = new ListProducts({
        async list(scope, limit) {
            assert.equal(scope, "org-a");
            assert.equal(limit, 50);
            return [];
        },
    });
    assert.deepEqual(await service.execute("org-a"), []);
});
