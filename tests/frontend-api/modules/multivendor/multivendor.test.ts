import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/multivendor.js");

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/multivendor.js");
});
after(async () => {
	await api.close();
});

test("multivendor reads through the frontend client are fail-closed empty", async () => {
	const org = owner.tenantId;
	assert.deepEqual(await lib.listMvSellers(org), []);
	assert.deepEqual(await lib.listMvSellerProducts(org), []);
	assert.deepEqual(await lib.listMvSubOrders(org), []);
	assert.deepEqual(await lib.listMvPayouts(org), []);
	assert.deepEqual(await lib.listMvCommissionRules(org), []);
});
