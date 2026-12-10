import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Google tag (gtag.js) coverage: every HTML surface of mercms.shop and
 * its subdomains carries measurement ID G-SS0HEQPR5S, guarded to those
 * hosts so localhost/preview traffic never reaches the property. The
 * api./db. subdomains serve no HTML, so they carry no tag.
 */
const SURFACES = [
	"apps/web/app/layout.tsx", // mercms.shop (apex storefront)
	"frontend/src/app/layout.tsx", // admin.mercms.shop
	"infra/docs-site/index.html", // docs.mercms.shop
	"infra/docs-site/api-reference.html",
	"infra/docs-site/integration-guide.html",
];

test("google tag: every mercms.shop HTML surface loads G-SS0HEQPR5S", () => {
	for (const surface of SURFACES) {
		const source = readFileSync(surface, "utf8");
		assert.ok(
			source.includes(
				"https://www.googletagmanager.com/gtag/js?id=G-SS0HEQPR5S",
			),
			`${surface} loads gtag.js for G-SS0HEQPR5S`,
		);
		assert.ok(
			source.includes('gtag("config", "G-SS0HEQPR5S")'),
			`${surface} configures G-SS0HEQPR5S`,
		);
		assert.ok(
			source.includes('host !== "mercms.shop"') &&
				source.includes('!host.endsWith(".mercms.shop")'),
			`${surface} only fires on mercms.shop and its subdomains`,
		);
	}
});
