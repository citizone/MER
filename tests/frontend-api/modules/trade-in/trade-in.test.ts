import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";
import { seedSales, type SalesSeed } from "../../../support/sales-test-seed";

let api: TestApi;
let owner: TestActor;
let seed: SalesSeed;
let org: string;
let tradeIn: any;

before(async () => {
	api = await bootTestApi();
	org = api.newTenant();
	owner = await api.createActor(org, "owner");
	seed = await seedSales(api, owner);
	wireFrontendClient(api, owner);
	tradeIn = await import("../../../../frontend/src/lib/mer/tradeIn.js");
});

after(async () => {
	await api.close();
});

test("tradeInOrgId and grades constant", () => {
	assert.equal(tradeIn.tradeInOrgId(), org);
	assert.deepEqual(tradeIn.TRADE_IN_GRADES, ["A", "B", "C", "D"]);
});

test("config, subsidies, valuation lifecycle through the frontend client", async () => {
	const config = await tradeIn.getTradeInConfig(org);
	assert.equal(config.conditionFactors.A, 0.85);
	const updated = await tradeIn.updateTradeInConfig(org, {
		conditionFactors: { A: 0.9 },
		collectionWindowDays: 3,
	});
	assert.equal(updated.conditionFactors.A, 0.9);

	const subsidy = await tradeIn.createSubsidy(org, {
		targetModelPattern: "iPhone 16",
		subsidyAmount: 1000000,
	});
	const subsidies = await tradeIn.listSubsidies(org);
	assert.ok(subsidies.some((s: any) => s.id === subsidy.id));

	const valuation = await tradeIn.createValuation(org, {
		customerId: seed.customerId,
		deviceModel: "iPhone 12",
		deviceSerial: "SN-FE",
		conditionGrade: "A",
		basePrice: 5000000,
		targetModel: "iPhone 16",
		salePrice: 20000000,
		warehouseId: seed.warehouseId,
	});
	assert.equal(valuation.tradeInValue, 4500000);
	assert.equal(valuation.subsidyAmount, 1000000);

	const list = await tradeIn.listValuations(org, { status: "quoted" }, 1, 10);
	assert.ok(list.items.some((v: any) => v.id === valuation.id));
	assert.equal((await tradeIn.getValuation(org, valuation.id)).id, valuation.id);

	const accepted = await tradeIn.acceptValuation(org, valuation.id, {
		orderReference: "ORD-FE",
		salePrice: 20000000,
	});
	assert.equal(accepted.status, "accepted");
	const collected = await tradeIn.collectValuation(org, valuation.id, {
		warehouseId: seed.warehouseId,
	});
	assert.equal(collected.status, "collected");

	const expired = await tradeIn.expireOverdueValuations(
		org,
		Date.now() + 10 * 86400000,
	);
	assert.ok(Array.isArray(expired.expired ?? expired));
});

test("frontend client surfaces backend errors", async () => {
	await assert.rejects(
		() => tradeIn.getValuation(org, randomUUID()),
		(error: any) => error.status === 404,
	);
	await assert.rejects(
		() =>
			tradeIn.createValuation(org, {
				deviceModel: "X",
				conditionGrade: "Z",
				basePrice: 1000,
			}),
		(error: any) => error.status === 400,
	);
});
