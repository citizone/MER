import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";
import {
	expectError,
	expectStatus,
	seedSales,
	type SalesSeed,
} from "../../../support/sales-test-seed";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let seed: SalesSeed;
let org: string;
const base = () => `/orgs/${org}/trade-in`;
const req = (method: string, path: string, body?: unknown, token = owner.token) =>
	api.request(method, path, { token, body });

before(async () => {
	api = await bootTestApi();
	org = api.newTenant();
	owner = await api.createActor(org, "owner");
	staff = await api.createActor(org, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	seed = await seedSales(api, owner);
});

after(async () => {
	await api.close();
});

test("trade-in route matrix", async () => {
	const routes = await runRouteMatrix(api, "trade-in", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 10);
});

test("condition-grade config: defaults, update, tenant-scoped", async () => {
	const config = expectStatus(
		await req("GET", `${base()}/condition-grades`),
		200,
		"get config",
	);
	assert.equal(config.conditionFactors.A, 0.85);
	assert.equal(config.collectionWindowDays, 3);

	const updated = expectStatus(
		await req("PUT", `${base()}/condition-grades`, {
			conditionFactors: { A: 0.9 },
			tierBonusCap: 500000,
			collectionWindowDays: 3,
		}),
		200,
		"update config",
	);
	assert.equal(updated.conditionFactors.A, 0.9);
	assert.equal(updated.conditionFactors.B, 0.7, "other grades preserved");

	const otherConfig = expectStatus(
		await api.request("GET", `/orgs/${other.tenantId}/trade-in/condition-grades`, {
			token: other.token,
		}),
		200,
		"other tenant config",
	);
	assert.equal(otherConfig.conditionFactors.A, 0.85, "config is tenant-scoped");
});

test("subsidies and valuation lifecycle: quote, accept, collect", async () => {
	const subsidy = expectStatus(
		await req("POST", `${base()}/subsidies`, {
			targetModelPattern: "iPhone 16",
			subsidyAmount: 1000000,
		}),
		201,
		"create subsidy",
	);
	assert.equal(subsidy.subsidyAmount, 1000000);

	const subsidies = expectStatus(
		await req("GET", `${base()}/subsidies`),
		200,
		"list subsidies",
	);
	const rows = Array.isArray(subsidies) ? subsidies : subsidies.items;
	assert.ok(rows.some((s: any) => s.id === subsidy.id));

	const valuation = expectStatus(
		await req("POST", `${base()}/valuations`, {
			customerId: seed.customerId,
			deviceModel: "iPhone 12",
			deviceSerial: "SN1",
			conditionGrade: "A",
			basePrice: 5000000,
			targetModel: "iPhone 16",
			salePrice: 20000000,
			warehouseId: seed.warehouseId,
			actorId: "spoofed-actor",
		}),
		201,
		"create valuation",
	);
	assert.equal(valuation.status, "quoted");
	assert.equal(valuation.conditionFactor, 0.9);
	assert.equal(valuation.tradeInValue, 4500000);
	assert.equal(valuation.subsidyAmount, 1000000);
	assert.equal(
		valuation.totalDeduction,
		valuation.tradeInValue + valuation.tierBonusAmount + 1000000,
	);
	assert.equal(valuation.amountDue, 20000000 - valuation.totalDeduction);
	if (valuation.actorId) assert.equal(valuation.actorId, owner.accountId);

	// Collect before accept conflicts.
	expectError(
		await req("POST", `${base()}/valuations/${valuation.id}/collect`, {
			warehouseId: seed.warehouseId,
		}),
		409,
		"collect before accept",
	);

	const accepted = expectStatus(
		await req("POST", `${base()}/valuations/${valuation.id}/accept`, {
			orderReference: "ORD-1",
			salePrice: 20000000,
		}),
		201,
		"accept valuation",
	);
	assert.equal(accepted.status, "accepted");

	const collected = expectStatus(
		await req("POST", `${base()}/valuations/${valuation.id}/collect`, {
			warehouseId: seed.warehouseId,
		}),
		201,
		"collect valuation",
	);
	assert.equal(collected.status, "collected");

	const got = expectStatus(
		await req("GET", `${base()}/valuations/${valuation.id}`),
		200,
		"get valuation",
	);
	assert.equal(got.status, "collected");

	expectError(
		await req("GET", `${base()}/valuations/${randomUUID()}`),
		404,
		"missing valuation",
	);
});

test("expire overdue valuations", async () => {
	const valuation = expectStatus(
		await req("POST", `${base()}/valuations`, {
			customerId: seed.customerId,
			deviceModel: "Galaxy S21",
			conditionGrade: "C",
			basePrice: 2000000,
			warehouseId: seed.warehouseId,
			collectionWindowDays: 1,
		}),
		201,
		"valuation to expire",
	);
	await req("POST", `${base()}/valuations/${valuation.id}/accept`, {});
	const result = expectStatus(
		await req("POST", `${base()}/valuations/expire-overdue`, {
			asOf: Date.now() + 10 * 86400000,
		}),
		201,
		"expire overdue",
	);
	const expired = result.expired ?? result;
	assert.ok(Array.isArray(expired));
	assert.ok(expired.some((v: any) => (v.id ?? v) === valuation.id));
	const got = expectStatus(
		await req("GET", `${base()}/valuations/${valuation.id}`),
		200,
		"expired valuation",
	);
	assert.equal(got.status, "expired");
});

test("validation boundaries, injection, envelope", async () => {
	const bad: [string, string, string, unknown][] = [
		["empty valuation", "POST", "/valuations", {}],
		["bad grade", "POST", "/valuations", { deviceModel: "X", conditionGrade: "Z", basePrice: 1000 }],
		["null model", "POST", "/valuations", { deviceModel: null, conditionGrade: "A", basePrice: 1000 }],
		["negative base price", "POST", "/valuations", { deviceModel: "X", conditionGrade: "A", basePrice: -1 }],
		["oversized base price", "POST", "/valuations", { deviceModel: "X", conditionGrade: "A", basePrice: 1e15 }],
		["wrong type base price", "POST", "/valuations", { deviceModel: "X", conditionGrade: "A", basePrice: "1000" }],
		["unknown customer", "POST", "/valuations", { customerId: randomUUID(), deviceModel: "X", conditionGrade: "A", basePrice: 1000 }],
		["empty subsidy", "POST", "/subsidies", {}],
		["negative subsidy", "POST", "/subsidies", { targetModelPattern: "X", subsidyAmount: -1 }],
		["factor over 1", "PUT", "/condition-grades", { conditionFactors: { A: 1.5 } }],
		["negative factor", "PUT", "/condition-grades", { conditionFactors: { A: -0.1 } }],
		["bad window", "PUT", "/condition-grades", { collectionWindowDays: 0 }],
	];
	for (const [label, method, path, body] of bad) {
		const res = await req(method, `${base()}${path}`, body);
		assert.ok(
			[400, 404, 409, 422].includes(res.status),
			`${label}: got ${res.status} ${JSON.stringify(res.body).slice(0, 200)}`,
		);
		assertEnvelope(res.body, label);
	}
});

test("pagination, filter, newest-first, tenant isolation", async () => {
	for (let i = 0; i < 3; i++) {
		expectStatus(
			await req("POST", `${base()}/valuations`, {
				deviceModel: `PagePhone-${i}`,
				conditionGrade: "B",
				basePrice: 1000000,
			}),
			201,
			`page valuation ${i}`,
		);
	}
	const page1 = expectStatus(
		await req("GET", `${base()}/valuations?status=quoted&page=1&pageSize=2`),
		200,
		"page1",
	);
	assert.ok(page1.total >= 3);
	assert.equal(page1.items.length, 2);
	assert.ok(page1.items.every((v: any) => v.status === "quoted"));
	for (let i = 1; i < page1.items.length; i++) {
		assert.ok(page1.items[i - 1].createdAt >= page1.items[i].createdAt);
	}

	const id = page1.items[0].id;
	expectError(
		await api.request("GET", `/orgs/${other.tenantId}/trade-in/valuations/${id}`, {
			token: other.token,
		}),
		404,
		"cross-tenant valuation",
	);
});
