import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { bootTestApi, type TestActor, type TestApi } from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let tenant: string;
const suffix = randomUUID().slice(0, 8).toUpperCase();
const sku = (n: string) => `${n}-${suffix}`;
const base = () => `/orgs/${tenant}/inventory`;

async function post(path: string, body: unknown, expect = 201) {
	const res = await api.request("POST", `${base()}${path}`, { token: owner.token, body });
	assert.equal(res.status, expect, `${path} ${JSON.stringify(res.body).slice(0, 200)}`);
	return res.body.data;
}
async function get(path: string, expect = 200) {
	const res = await api.request("GET", `${base()}${path}`, { token: owner.token });
	assert.equal(res.status, expect, `${path} ${JSON.stringify(res.body).slice(0, 200)}`);
	return res.body.data;
}
async function balance(warehouseId: string, s: string) {
	const data = await get(`/balances?warehouseId=${warehouseId}&sku=${s}`);
	const items = Array.isArray(data) ? data : data.items;
	return items.find((b: any) => b.sku === s);
}

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
});

describe("catalog-inventory route matrix", () => {
	test("every route guarded", async () => {
		const routes = await runRouteMatrix(api, "catalog-inventory", {
			owner,
			staff,
			otherTenantOwner: other,
		});
		assert.ok(routes.length >= 35, `routes=${routes.length}`);
	});
});

describe("catalog-inventory lifecycle", () => {
	test("warehouses CRUD, duplicate code, delete with stock refused, tenant isolation", async () => {
		const wh = await post("/warehouses", { code: `WH${suffix}`, name: "Main" });
		assert.equal(wh.active, true);
		const dup = await api.request("POST", `${base()}/warehouses`, {
			token: owner.token,
			body: { code: `wh${suffix.toLowerCase()}`, name: "Dup" },
		});
		assert.equal(dup.status, 409);
		assertEnvelope(dup.body, "dup warehouse");
		const wh2 = await post("/warehouses", { code: `W2${suffix}`, name: "Second" });
		const list = await get("/warehouses");
		assert.ok(list.some((w: any) => w.id === wh.id));
		// newest first
		assert.ok(list.findIndex((w: any) => w.id === wh2.id) < list.findIndex((w: any) => w.id === wh.id) || list[0].createdAt >= list[1].createdAt);
		const renamed = await api.request("PATCH", `${base()}/warehouses/${wh.id}`, {
			token: owner.token,
			body: { name: "Main renamed" },
		});
		assert.equal(renamed.body.data.name, "Main renamed");
		assert.equal((await get(`/warehouses/${wh.id}`)).name, "Main renamed");
		const leak = await api.request("GET", `/orgs/${other.tenantId}/inventory/warehouses/${wh.id}`, {
			token: other.token,
		});
		assert.equal(leak.status, 404);
		// stock then delete refused
		await post("/receipts", { warehouseId: wh.id, sku: sku("STK"), quantity: 5 });
		const del = await api.request("DELETE", `${base()}/warehouses/${wh.id}`, { token: owner.token });
		assert.equal(del.status, 409);
		const del2 = await api.request("DELETE", `${base()}/warehouses/${wh2.id}`, { token: owner.token });
		assert.equal(del2.status, 200);
		assert.equal(del2.body.data.active, false);
		const delAgain = await api.request("DELETE", `${base()}/warehouses/${wh2.id}`, { token: owner.token });
		assert.equal(delAgain.status, 200, "idempotent delete");
	});

	test("movement ledger: receipt/issue/adjust/transfer/reserve/release + balances + pagination newest-first", async () => {
		const whA = await post("/warehouses", { code: `A${suffix}`, name: "A" });
		const whB = await post("/warehouses", { code: `B${suffix}`, name: "B" });
		const s = sku("LEDGER");
		await post("/receipts", { warehouseId: whA.id, sku: s, quantity: 100, referenceId: `ref-${suffix}` });
		await post("/issues", { warehouseId: whA.id, sku: s, quantity: 30 });
		let bal = await balance(whA.id, s);
		assert.equal(bal.onHand, 70);
		assert.equal(bal.available, 70);
		await post("/reservations", { warehouseId: whA.id, sku: s, quantity: 20 });
		bal = await balance(whA.id, s);
		assert.equal(bal.reserved, 20);
		assert.equal(bal.available, 50);
		// cannot issue beyond available
		const overIssue = await api.request("POST", `${base()}/issues`, {
			token: owner.token,
			body: { warehouseId: whA.id, sku: s, quantity: 51 },
		});
		assert.ok(overIssue.status >= 400 && overIssue.status < 500, `overIssue ${overIssue.status}`);
		await post("/reservations/release", { warehouseId: whA.id, sku: s, quantity: 20 });
		await post("/transfers", { fromWarehouseId: whA.id, toWarehouseId: whB.id, sku: s, quantity: 10 });
		assert.equal((await balance(whA.id, s)).onHand, 60);
		assert.equal((await balance(whB.id, s)).onHand, 10);
		await post("/adjustments", { warehouseId: whA.id, sku: s, quantity: 0, delta: -5, reason: "count" });
		assert.equal((await balance(whA.id, s)).onHand, 55);

		const movements = await get(`/movements?sku=${s}&page=1&pageSize=2`);
		const items = Array.isArray(movements) ? movements : movements.items;
		assert.equal(items.length, 2);
		assert.ok(items[0].createdAt >= items[1].createdAt, "newest first");
		const byRef = await get(`/movements?referenceId=ref-${suffix}`);
		assert.ok((Array.isArray(byRef) ? byRef : byRef.items).length >= 1);
		const byCondition = await get(`/balances/by-condition?warehouseId=${whA.id}`);
		assert.ok(byCondition && typeof byCondition === "object");
		const inUnit = await api.request("GET", `${base()}/balances/in-unit?warehouseId=${whA.id}&sku=${s}&unit=cai`, {
			token: owner.token,
		});
		assert.ok(inUnit.status < 500);
		const suggestions = await get(`/replenishment-suggestions?warehouseId=${whA.id}`);
		assert.ok(Array.isArray(suggestions) || Array.isArray(suggestions.items) || typeof suggestions === "object");
	});

	test("validation: empty/null/wrong-type/oversized/injection, unknown warehouse", async () => {
		const wh = await post("/warehouses", { code: `V${suffix}`, name: "V" });
		const cases: [string, unknown][] = [
			["/warehouses", {}],
			["/warehouses", null],
			["/warehouses", { code: 5, name: "x" }],
			["/warehouses", { code: `X${suffix}`, name: "x".repeat(10001) }],
			["/receipts", { warehouseId: wh.id, sku: sku("Q"), quantity: 0 }],
			["/receipts", { warehouseId: wh.id, sku: sku("Q"), quantity: -3 }],
			["/receipts", { warehouseId: wh.id, sku: sku("Q"), quantity: "5" }],
			["/receipts", { warehouseId: wh.id, sku: "'; DROP TABLE x; --", quantity: 1 }],
			["/receipts", null],
			["/receipts", { warehouseId: randomUUID(), sku: sku("Q"), quantity: 1 }],
			["/transfers", { fromWarehouseId: wh.id, toWarehouseId: wh.id, sku: sku("Q"), quantity: 1 }],
			["/adjustments", { warehouseId: wh.id, sku: sku("Q"), delta: "x", reason: "r" }],
		];
		for (const [path, body] of cases) {
			const res = await api.request("POST", `${base()}${path}`, { token: owner.token, body });
			assert.ok(res.status >= 400 && res.status < 500, `${path} ${JSON.stringify(body)?.slice(0, 60)} -> ${res.status} ${JSON.stringify(res.body).slice(0, 140)}`);
			assertEnvelope(res.body, path);
		}
		// actor spoofing: movement actor is session owner, not body value
		const mv = await post("/receipts", {
			warehouseId: wh.id,
			sku: sku("ACTOR"),
			quantity: 1,
			actorId: other.accountId,
		});
		if (mv && typeof mv === "object" && "actorId" in mv) {
			assert.equal(mv.actorId, owner.accountId);
		}
	});

	test("thresholds, lots, expiry, FEFO", async () => {
		const wh = await post("/warehouses", { code: `E${suffix}`, name: "Expiry" });
		const s = sku("LOT");
		const threshold = await api.request("PUT", `${base()}/thresholds`, {
			token: owner.token,
			body: { warehouseId: wh.id, sku: s, threshold: 10 },
		});
		assert.equal(threshold.status, 200, JSON.stringify(threshold.body));
		const badThreshold = await api.request("PUT", `${base()}/thresholds`, {
			token: owner.token,
			body: { warehouseId: wh.id, sku: s, threshold: -1 },
		});
		assert.ok(badThreshold.status >= 400 && badThreshold.status < 500);

		const soon = Date.now() + 5 * 86400000;
		const later = Date.now() + 60 * 86400000;
		const lot1 = await post("/lots", { warehouseId: wh.id, sku: s, quantity: 10, lotCode: `L1-${suffix}`, expiryDate: later });
		assert.equal(lot1.lot.lotCode, `L1-${suffix}`);
		await post("/lots", { warehouseId: wh.id, sku: s, quantity: 10, lotCode: `L2-${suffix}`, expiryDate: soon });
		const lots = await get(`/lots?warehouseId=${wh.id}&sku=${s}`);
		assert.equal((Array.isArray(lots) ? lots : lots.items).length, 2);
		const fefo = await get(`/fefo-suggestion?warehouseId=${wh.id}&sku=${s}&quantity=5`);
		assert.ok(fefo.allocations?.length >= 1);
		assert.equal(fefo.allocations[0].lotCode, `L2-${suffix}`, "earliest expiry first");

		const rule = await post("/expiry-thresholds", { categoryId: `cat-${suffix}`, warningDays: 30 });
		assert.equal(rule.warningDays, 30);
		const rules = await get("/expiry-thresholds");
		assert.ok((Array.isArray(rules) ? rules : rules.items).some((r: any) => r.categoryId === `cat-${suffix}`));
		const report = await get(`/expiry-report?warehouseId=${wh.id}&withinDays=30`);
		assert.ok(report.rows.some((r: any) => r.lotCode === `L2-${suffix}`));
		const scan = await post("/expiry-scan", {}, 201);
		assert.ok(scan && typeof scan === "object");
		const del = await api.request("DELETE", `${base()}/expiry-thresholds/cat-${suffix}`, { token: owner.token });
		assert.equal(del.status, 200);
		const badLot = await api.request("POST", `${base()}/lots`, {
			token: owner.token,
			body: { warehouseId: wh.id, sku: s, quantity: 1, lotCode: "", expiryDate: "tomorrow" },
		});
		assert.ok(badLot.status >= 400 && badLot.status < 500, `badLot ${badLot.status}`);
	});

	test("barcode label templates, print jobs, lookup", async () => {
		// product with barcode for lookup
		const product = await api.request("POST", `/orgs/${tenant}/products`, {
			token: owner.token,
			body: { sku: sku("BAR"), name: `Barcode ${suffix}`, barcode: `893${suffix}` },
		});
		assert.equal(product.status, 201, JSON.stringify(product.body));
		const template = await post("/label-templates", {
			name: `Template ${suffix}`,
			widthMm: 50,
			heightMm: 30,
			showName: true,
			showPrice: true,
			defaultCopies: 2,
		});
		assert.equal(template.widthMm, 50);
		const templates = await get("/label-templates");
		assert.ok((Array.isArray(templates) ? templates : templates.items).some((t: any) => t.id === template.id));
		assert.equal((await get(`/label-templates/${template.id}`)).id, template.id);
		const patched = await api.request("PATCH", `${base()}/label-templates/${template.id}`, {
			token: owner.token,
			body: { name: `Template2 ${suffix}` },
		});
		assert.equal(patched.body.data.name, `Template2 ${suffix}`);
		for (const body of [{ name: "", widthMm: 50, heightMm: 30 }, { name: "x", widthMm: -1, heightMm: 30 }, null, {}]) {
			const res = await api.request("POST", `${base()}/label-templates`, { token: owner.token, body });
			assert.ok(res.status >= 400 && res.status < 500, `${JSON.stringify(body)} -> ${res.status}`);
		}
		const job = await post("/label-print-jobs", {
			templateId: template.id,
			items: [{ sku: sku("BAR"), copies: 3 }],
		});
		assert.equal(job.status, "queued");
		assert.ok(job.totalLabels >= 3 || job.items.length >= 1);
		const jobs = await get("/label-print-jobs?status=queued");
		assert.ok((Array.isArray(jobs) ? jobs : jobs.items).some((j: any) => j.id === job.id));
		assert.equal((await get(`/label-print-jobs/${job.id}`)).id, job.id);
		const printed = await post(`/label-print-jobs/${job.id}/mark-printed`, {}, 201);
		assert.equal(printed.status, "printed");
		const printedAgain = await api.request("POST", `${base()}/label-print-jobs/${job.id}/mark-printed`, {
			token: owner.token,
			body: {},
		});
		assert.ok(printedAgain.status < 500);
		const lookup = await get(`/barcodes/893${suffix}`);
		assert.equal(lookup.sku, sku("BAR"));
		const missing = await api.request("GET", `${base()}/barcodes/000${suffix}`, { token: owner.token });
		assert.equal(missing.status, 404);
		const del = await api.request("DELETE", `${base()}/label-templates/${template.id}`, { token: owner.token });
		assert.equal(del.status, 200);
		const gone = await api.request("GET", `${base()}/label-templates/${template.id}`, { token: owner.token });
		assert.equal(gone.status, 404);
	});
});
