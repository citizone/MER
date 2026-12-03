import assert from "node:assert/strict";
import test from "node:test";
import { buildSeoMetadata } from "../../packages/ui/src/seo";

test("storefront pages are indexable with canonical and Open Graph data", () => {
    const metadata = buildSeoMetadata({
        title: "MER Storefront",
        description: "Public product catalog",
        canonicalUrl: "https://shop.example.com/products",
        surface: "storefront",
        locale: "vi_VN",
    });
    assert.equal(metadata.robots, "index,follow");
    assert.equal(metadata.canonicalUrl, "https://shop.example.com/products");
    assert.equal(metadata.openGraph.title, "MER Storefront");
    assert.equal(metadata.openGraph.locale, "vi_VN");
});

test("ERP screens are always noindex and invalid input is rejected", () => {
    const metadata = buildSeoMetadata({
        title: "Orders",
        canonicalUrl: "https://erp.example.com/orders",
        surface: "erp",
    });
    assert.equal(metadata.robots, "noindex,nofollow");
    assert.throws(
        () =>
            buildSeoMetadata({
                title: " ",
                canonicalUrl: "https://erp.example.com/",
                surface: "erp",
            }),
        RangeError,
    );
    assert.throws(
        () =>
            buildSeoMetadata({
                title: "X",
                canonicalUrl: "/relative",
                surface: "storefront",
            }),
        RangeError,
    );
});
