import assert from "node:assert/strict";
import test from "node:test";
import { messages, translate } from "../../packages/i18n/src/index";

test("every locale exposes exactly the same message keys", () => {
    const enKeys = Object.keys(messages.en).sort();
    const viKeys = Object.keys(messages.vi).sort();
    assert.deepEqual(viKeys, enKeys);
    for (const key of enKeys) {
        assert.ok(translate("en", key as keyof typeof messages.en).length > 0);
        assert.ok(translate("vi", key as keyof typeof messages.vi).length > 0);
    }
});

test("platform messages exist in English and Vietnamese", () => {
    assert.equal(
        translate("en", "traceNotFound"),
        "Transaction trace not found",
    );
    assert.equal(
        translate("vi", "traceNotFound"),
        "Không tìm thấy dấu vết giao dịch",
    );
    assert.notEqual(
        translate("en", "permissionDenied"),
        translate("vi", "permissionDenied"),
    );
});
