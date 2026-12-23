import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	apiErrorDiagnostic,
	isTransientApiError,
	retryOnceOnTransient,
	templateApiPath,
	withApiErrorDiagnostic,
} from "../../frontend/src/lib/mer/apiError";
import {
	mergePanelErrorTexts,
	settlePanelLoads,
	withPanelError,
} from "../../frontend/src/lib/mer/panelLoad";

const ORG = "457d18c5-f962-5c77-b6c7-cc075302f3d8";
const PRODUCT = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";

test("prodedit2: api path templating strips org/product ids, query, tokens", () => {
	assert.equal(
		templateApiPath(`/orgs/${ORG}/products/${PRODUCT}`),
		"/orgs/:orgId/products/:id",
	);
	assert.equal(
		templateApiPath(
			`/api/v1/orgs/${ORG}/products/${PRODUCT}/variants?page=1&token=secret`,
		),
		"/orgs/:orgId/products/:id/variants",
	);
	assert.equal(
		templateApiPath(
			`https://mercms.shop/api/v1/orgs/${ORG}/catalog/taxonomy/categories`,
		),
		"/orgs/:orgId/catalog/taxonomy/categories",
	);
	// Opaque/token-shaped and numeric segments never survive.
	const templated = templateApiPath(
		`/orgs/${ORG}/sessions/eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9/12345`,
	);
	assert.equal(templated, "/orgs/:orgId/sessions/:id/:id");
	assert.ok(!templated?.includes("eyJ"));
	assert.equal(templateApiPath(undefined), undefined);
	assert.equal(templateApiPath(""), undefined);
});

test("prodedit2: 5xx diagnostic identifies the call without real ids", () => {
	const diagnostic = apiErrorDiagnostic({
		status: 500,
		code: "INTERNAL_ERROR",
		method: "patch",
		path: `/orgs/${ORG}/products/${PRODUCT}`,
	});
	assert.equal(
		diagnostic,
		"(HTTP 500 · PATCH /orgs/:orgId/products/:id · INTERNAL_ERROR)",
	);
	assert.ok(!diagnostic.includes(ORG));
	assert.ok(!diagnostic.includes(PRODUCT));
	assert.equal(
		withApiErrorDiagnostic("Máy chủ gặp sự cố", {
			status: 503,
			code: "HTTP_503",
			method: "GET",
			path: `/orgs/${ORG}/products/${PRODUCT}`,
		}),
		"Máy chủ gặp sự cố (HTTP 503 · GET /orgs/:orgId/products/:id · HTTP_503)",
	);
	// Network failure is diagnosed too; 4xx stays clean (specific text).
	assert.match(
		apiErrorDiagnostic({
			status: 0,
			code: "NETWORK_ERROR",
			method: "GET",
			path: `/orgs/${ORG}/products/${PRODUCT}`,
		}),
		/^\(NETWORK · GET \/orgs\/:orgId\/products\/:id · NETWORK_ERROR\)$/,
	);
	assert.equal(
		apiErrorDiagnostic({
			status: 422,
			code: "VALIDATION",
			method: "PATCH",
			path: "/orgs/x/products/y",
		}),
		"",
	);
	// A hostile code/method cannot inject arbitrary text.
	assert.equal(
		apiErrorDiagnostic({
			status: 500,
			code: "x); DROP",
			method: "EVIL",
			path: `/orgs/${ORG}/products/${PRODUCT}`,
		}),
		"(HTTP 500 · /orgs/:orgId/products/:id)",
	);
});

test("prodedit2: primary GET retries once on 5xx/network, never on 4xx", async () => {
	let calls = 0;
	const recovered = await retryOnceOnTransient(async () => {
		calls += 1;
		if (calls === 1)
			throw Object.assign(new Error("boom"), { status: 500 });
		return "product";
	}, 0);
	assert.equal(recovered, "product");
	assert.equal(calls, 2);

	calls = 0;
	await assert.rejects(
		retryOnceOnTransient(async () => {
			calls += 1;
			throw Object.assign(new Error("nope"), { status: 404 });
		}, 0),
	);
	assert.equal(calls, 1);

	calls = 0;
	await assert.rejects(
		retryOnceOnTransient(async () => {
			calls += 1;
			throw Object.assign(new Error("down"), {
				status: 0,
				code: "NETWORK_ERROR",
			});
		}, 0),
	);
	assert.equal(calls, 2);
	assert.equal(isTransientApiError({ status: 500 }), true);
	assert.equal(isTransientApiError({ status: 400 }), false);
});

test("prodedit2: panel retry success clears stale error, others keep theirs", async () => {
	const previous = {
		categories: "old 500",
		tags: "tag 500",
		variants: "v 500",
	};
	const result = await settlePanelLoads([
		{ key: "categories", load: async () => [], apply: () => {} },
		{
			key: "tags",
			load: async () => {
				throw Object.assign(new Error("still down"), { status: 500 });
			},
			apply: () => {},
		},
	]);
	const merged = mergePanelErrorTexts(
		previous,
		["categories", "tags"],
		result,
		(e) => `err:${(e as Error).message}`,
	);
	assert.deepEqual(merged, { tags: "err:still down", variants: "v 500" });
	assert.deepEqual(withPanelError(merged, "tags", null), {
		variants: "v 500",
	});
	assert.deepEqual(withPanelError(merged, "options", "opt 500"), {
		...merged,
		options: "opt 500",
	});
});

test("prodedit2: editor wiring — no t-dep rerun, panel-scoped errors/retries", () => {
	const editor = readFileSync(
		"frontend/src/components/mer/catalog/ProductEditor.tsx",
		"utf8",
	);
	// Load effect must not depend on translator identity or a reload tick.
	assert.ok(!editor.includes("reloadTick"));
	assert.match(editor, /const tRef = useRef\(t\)/);
	assert.ok(
		!/\}, \[orgId, productId, duplicateFromId, reloadProduct, reloadTick/.test(
			editor,
		),
	);
	// Panel actions report into their own panel, never setError banner.
	assert.ok(editor.includes('onError={panelErrorHandler("variants")}'));
	assert.ok(editor.includes('onError={panelErrorHandler("options")}'));
	assert.ok(!editor.includes("onError={setError}"));
	// Quick-add taxonomy errors are panel-scoped by kind.
	assert.ok(editor.includes("setPanelError(kind, errText(e))"));
	assert.ok(editor.includes('setPanelError("categories", errText(e))'));
	assert.ok(editor.includes('setPanelError("tags", errText(e))'));
	// onChanged reloads variants only; retry reruns one panel.
	assert.ok(editor.includes("await reloadVariants(product.id)"));
	assert.ok(editor.includes('onRetry={() => retryPanel("categories")}'));
	assert.ok(editor.includes('onRetry={() => retryPanel("variants")}'));
	// First primary load retries once; already-loaded keeps the form.
	assert.ok(
		editor.includes("retryOnceOnTransient(() => reloadProduct(productId))"),
	);
	assert.ok(editor.includes('setPanelError("product", errText(e))'));
});

test("prodedit2: detail page keeps data on reload/partial failure", () => {
	const detail = readFileSync(
		"frontend/src/components/mer/catalog/ProductDetailPage.tsx",
		"utf8",
	);
	assert.ok(
		detail.includes(
			"const keepExisting = productRef.current?.id === productId",
		),
	);
	assert.ok(detail.includes("setReloadWarning(errText(e))"));
	// Section renders warning AND children (partial data stays visible).
	assert.match(detail, /\{error && \([\s\S]*?\{children\}/);
	assert.ok(!detail.includes(") : (\n          children\n        )}"));
});

test("prodedit2: api client stamps method+templated path on MerApiError", () => {
	const api = readFileSync("frontend/src/lib/mer/api.ts", "utf8");
	assert.ok(api.includes("method: error.config?.method"));
	assert.ok(api.includes("path: error.config?.url"));
	assert.ok(api.includes("this.path = templateApiPath(shape.path)"));
	assert.ok(api.includes("withApiErrorDiagnostic("));
});
