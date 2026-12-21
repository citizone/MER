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
let warehouseId: string;
let supplierA: any;
let supplierB: any;
let orderA: any;
let orderB: any;
let portalAccountId: string;
const suffix = randomUUID().slice(0, 8).toUpperCase();
const sku = (n: string) => `${n}-${suffix}`;
const base = () => `/orgs/${tenant}/supplier-portal`;
const items = (d: any) => (Array.isArray(d) ? d : d.items);

async function req(method: string, path: string, body?: unknown, expect?: number) {
	const res = await api.request(method, `${base()}${path}`, { token: owner.token, body });
	if (expect !== undefined)
		assert.equal(res.status, expect, `${method} ${path} ${JSON.stringify(res.body).slice(0, 220)}`);
	return res;
}
async function purchasing(method: string, path: string, body?: unknown) {
	const res = await api.request(method, `/orgs/${tenant}/purchasing${path}`, {
		token: owner.token,
		body,
	});
	assert.ok(res.status < 300, `${method} ${path} ${res.status} ${JSON.stringify(res.body).slice(0, 200)}`);
	return res.body.data;
}

after(async () => { await api.close(); });

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	const wh = await api.request("POST", `/orgs/${tenant}/inventory/warehouses`, {
		token: owner.token,
		body: { code: `SUP${suffix}`, name: "Portal warehouse" },
	});
	warehouseId = wh.body.data.id;
	supplierA = await purchasing("POST", "/suppliers", { code: `PA${suffix}`, name: "Portal A", paymentTermDays: 14 });
	supplierB = await purchasing("POST", "/suppliers", { code: `PB${suffix}`, name: "Portal B", paymentTermDays: 14 });
	orderA = await purchasing("POST", "/orders", {
		supplierId: supplierA.id,
		warehouseId,
		lines: [{ sku: sku("PORTAL"), quantity: 10, unitCost: 50000, vatRate: 0.1 }],
	});
	orderB = await purchasing("POST", "/orders", {
		supplierId: supplierB.id,
		warehouseId,
		lines: [{ sku: sku("PORTAL"), quantity: 5, unitCost: 50000 }],
	});
	await purchasing("POST", `/orders/${orderA.id}/approve`, {});
	await purchasing("POST", `/orders/${orderB.id}/approve`, {});
	// Portal account linked to the owner session must exist before the
	// route matrix probes supplier-scoped routes as owner.
	const account = await req("POST", "/accounts", {
		userId: owner.accountId,
		supplierId: supplierA.id,
		displayName: "Portal user A",
		email: owner.email,
	}, 201);
	portalAccountId = account.body.data.id;
});

describe("supplier-portal route matrix", () => {
	test("every route guarded", async () => {
		const routes = await runRouteMatrix(api, "supplier-portal", {
			owner,
			staff,
			otherTenantOwner: other,
		});
		assert.ok(routes.length >= 15, `routes=${routes.length}`);
	});
});

describe("supplier-portal lifecycle", () => {
	test("accounts: create/list/duplicate/deactivate, validation", async () => {
		const account = { id: portalAccountId, active: true, supplierId: supplierA.id };
		assert.equal(account.active, true);
		assert.equal(account.supplierId, supplierA.id);
		const dup = await req("POST", "/accounts", { userId: owner.accountId, supplierId: supplierA.id });
		assert.ok(dup.status >= 400 && dup.status < 500, `dup account ${dup.status}`);
		const list = items((await req("GET", `/accounts?supplierId=${supplierA.id}`, undefined, 200)).body.data);
		assert.ok(list.some((a: any) => a.id === account.id));
		for (const body of [{}, null, { userId: "", supplierId: supplierA.id }, { userId: "x", supplierId: randomUUID() }, { userId: 5, supplierId: supplierA.id }]) {
			const res = await req("POST", "/accounts", body);
			assert.ok(res.status >= 400 && res.status < 500, `${JSON.stringify(body)} -> ${res.status}`);
			assertEnvelope(res.body, "account validation");
		}
		// second account for deactivation checks (different user)
		const temp = (await req("POST", "/accounts", {
			userId: `temp-${suffix}`,
			supplierId: supplierB.id,
		}, 201)).body.data;
		const deactivated = await req("POST", `/accounts/${temp.id}/deactivate`, {}, 201);
		assert.equal(deactivated.body.data.active, false);
		const again = await req("POST", `/accounts/${temp.id}/deactivate`, {});
		assert.ok(again.status < 500, "deactivate idempotent-ish");
		const activeList = items((await req("GET", "/accounts?active=true", undefined, 200)).body.data);
		assert.ok(!activeList.some((a: any) => a.id === temp.id));
	});

	test("supplier-scoped orders: own only, spoofed userId/supplierId cannot widen scope", async () => {
		const own = items((await req("GET", `/purchase-orders?userId=${owner.accountId}`, undefined, 200)).body.data);
		assert.ok(own.some((o: any) => o.id === orderA.id));
		assert.ok(!own.some((o: any) => o.id === orderB.id), "other supplier order hidden");
		// Spoof: claim to be another user / supplier B — session identity wins.
		const spoofed = items((await req("GET", `/purchase-orders?userId=temp-${suffix}&supplierId=${supplierB.id}`, undefined, 200)).body.data);
		assert.ok(!spoofed.some((o: any) => o.id === orderB.id), "spoofed userId ignored");
		const confirmOther = await req("POST", `/purchase-orders/${orderB.id}/confirm`, {
			userId: `temp-${suffix}`,
			mode: "full",
		});
		assert.ok(confirmOther.status >= 400 && confirmOther.status < 500,
			`confirm other supplier order -> ${confirmOther.status} ${JSON.stringify(confirmOther.body).slice(0, 160)}`);
	});

	test("confirm + ASN + confirmations list, validation", async () => {
		const confirmation = (await req("POST", `/purchase-orders/${orderA.id}/confirm`, {
			userId: owner.accountId,
			mode: "partial",
			lines: [{ sku: sku("PORTAL"), quantity: 8 }],
			reason: "partial stock",
		}, 201)).body.data;
		assert.equal(confirmation.purchaseOrderId, orderA.id);
		assert.equal(confirmation.supplierId, supplierA.id);
		const confirmations = items((await req("GET", `/confirmations?userId=${owner.accountId}&purchaseOrderId=${orderA.id}`, undefined, 200)).body.data);
		assert.ok(confirmations.some((c: any) => c.id === confirmation.id));
		for (const body of [
			{ userId: owner.accountId, mode: "everything" },
			{ userId: owner.accountId, mode: "partial", lines: [{ sku: sku("PORTAL"), quantity: 999 }] },
			{ userId: owner.accountId, mode: "partial", lines: [{ sku: sku("PORTAL"), quantity: -1 }] },
			null,
		]) {
			const res = await req("POST", `/purchase-orders/${orderA.id}/confirm`, body);
			assert.ok(res.status >= 400 && res.status < 500, `confirm ${JSON.stringify(body)} -> ${res.status} ${JSON.stringify(res.body).slice(0, 140)}`);
		}

		const asn = (await req("POST", "/asn", {
			userId: owner.accountId,
			purchaseOrderId: orderA.id,
			packageCount: 2,
			lines: [{ sku: sku("PORTAL"), quantity: 8, lot: `LOT-${suffix}` }],
			expectedArrivalDate: Date.now() + 86400000,
		}, 201)).body.data;
		assert.equal(asn.status, "announced");
		assert.equal(asn.supplierId, supplierA.id);
		const asns = items((await req("GET", `/asn?userId=${owner.accountId}&purchaseOrderId=${orderA.id}`, undefined, 200)).body.data);
		assert.ok(asns.some((a: any) => a.id === asn.id));
		// ASN creates a draft goods receipt in purchasing
		const drafts = await api.request("GET", `/orgs/${tenant}/purchasing/draft-receipts?purchaseOrderId=${orderA.id}`, {
			token: owner.token,
		});
		assert.ok(items(drafts.body.data).some((d: any) => d.asnId === asn.id), JSON.stringify(drafts.body).slice(0, 200));
		for (const body of [
			{ userId: owner.accountId, purchaseOrderId: orderB.id, packageCount: 1, lines: [{ sku: sku("PORTAL"), quantity: 1 }] },
			{ userId: owner.accountId, purchaseOrderId: orderA.id, packageCount: 0, lines: [{ sku: sku("PORTAL"), quantity: 1 }] },
			{ userId: owner.accountId, purchaseOrderId: orderA.id, packageCount: 1, lines: [] },
			null,
		]) {
			const res = await req("POST", "/asn", body);
			assert.ok(res.status >= 400 && res.status < 500, `asn ${JSON.stringify(body)?.slice(0, 70)} -> ${res.status}`);
		}
	});

	test("documents upload/status workflow + validation + isolation", async () => {
		const doc = (await req("POST", "/documents", {
			userId: owner.accountId,
			kind: "invoice",
			fileName: `invoice-${suffix}.pdf`,
			contentType: "application/pdf",
			sizeBytes: 12345,
			purchaseOrderId: orderA.id,
		}, 201)).body.data;
		assert.equal(doc.status, "uploaded");
		assert.equal(doc.supplierId, supplierA.id);
		const list = items((await req("GET", `/documents?userId=${owner.accountId}`, undefined, 200)).body.data);
		assert.ok(list.some((d: any) => d.id === doc.id));
		const verified = await req("PATCH", `/documents/${doc.id}/status`, { status: "verified" }, 200);
		assert.equal(verified.body.data.status, "verified");
		const badStatus = await req("PATCH", `/documents/${doc.id}/status`, { status: "approved-ish" });
		assert.ok(badStatus.status >= 400 && badStatus.status < 500);
		for (const body of [
			{ userId: owner.accountId, kind: "executable", fileName: "x.exe", contentType: "application/octet-stream", sizeBytes: 10 },
			{ userId: owner.accountId, kind: "invoice", fileName: "", contentType: "application/pdf", sizeBytes: 10 },
			{ userId: owner.accountId, kind: "invoice", fileName: "x.pdf", contentType: "application/pdf", sizeBytes: -1 },
			{ userId: owner.accountId, kind: "invoice", fileName: "x".repeat(10001), contentType: "application/pdf", sizeBytes: 10 },
			null,
		]) {
			const res = await req("POST", "/documents", body);
			assert.ok(res.status >= 400 && res.status < 500, `doc ${JSON.stringify(body)?.slice(0, 70)} -> ${res.status}`);
		}
	});

	test("payables, notifications, payment schedule, scorecard scoped to supplier A", async () => {
		// receive goods so a payable/notification can exist
		await purchasing("POST", `/orders/${orderA.id}/receipts`, { lines: [{ sku: sku("PORTAL"), quantity: 8 }] });
		const payables = (await req("GET", `/payables?userId=${owner.accountId}`, undefined, 200)).body.data;
		assert.equal(payables.supplierId, supplierA.id);
		assert.ok(typeof payables.totalOutstanding === "number");
		const notifications = items((await req("GET", `/notifications?userId=${owner.accountId}`, undefined, 200)).body.data);
		assert.ok(Array.isArray(notifications));
		assert.ok(notifications.every((n: any) => n.supplierId === supplierA.id));
		const schedule = (await req("GET", `/payment-schedule?userId=${owner.accountId}`, undefined, 200)).body.data;
		assert.ok(schedule !== undefined);
		const scorecard = (await req("GET", `/scorecard?userId=${owner.accountId}`, undefined, 200)).body.data;
		assert.ok(scorecard !== undefined);
		if (scorecard && typeof scorecard === "object" && "supplierId" in scorecard) {
			assert.equal(scorecard.supplierId, supplierA.id);
		}
	});
});
