import assert from "node:assert/strict";
import test from "node:test";
import { CustomerSelfServiceController } from "../../packages/backend-modules/src/groups/sales/modules/customer-self-service/presentation/http/customer-self-service.controller";
import { resolveSessionUserId as resolveCustomerUserId } from "../../packages/backend-modules/src/groups/sales/modules/customer-self-service/presentation/http/session-identity";
import { SupplierPortalController } from "../../packages/backend-modules/src/groups/supply/modules/supplier-portal/presentation/http/supplier-portal.controller";
import { resolveSessionUserId as resolveSupplierUserId } from "../../packages/backend-modules/src/groups/supply/modules/supplier-portal/presentation/http/session-identity";

const ORG = "11111111-1111-4111-8111-111111111111";
const ACTOR = "actor-from-session";
const VICTIM = "victim-user-id";

function recorder() {
	const calls: { method: string; args: unknown[] }[] = [];
	const service = new Proxy(
		{},
		{
			get:
				(_target, method) =>
				(...args: unknown[]) => {
					calls.push({ method: String(method), args });
					return { ok: true };
				},
		},
	);
	return { calls, service };
}

test("session identity helper: trusted actor wins, legacy fallback preserved", () => {
	for (const resolve of [resolveCustomerUserId, resolveSupplierUserId]) {
		assert.equal(resolve(ACTOR, VICTIM), ACTOR);
		assert.equal(resolve(` ${ACTOR} `, VICTIM), ACTOR);
		assert.equal(resolve(undefined, VICTIM), VICTIM);
		assert.equal(resolve("", VICTIM), VICTIM);
		assert.equal(resolve("   ", VICTIM), VICTIM);
		assert.equal(resolve(undefined, undefined), undefined);
	}
});

test("customer self-service: x-actor-id overrides query and body userId", async () => {
	const self = recorder();
	const up26 = recorder();
	const controller = new CustomerSelfServiceController(
		self.service as never,
		up26.service as never,
	);

	await controller.listOwnOrders(ORG, VICTIM, ACTOR);
	await controller.setNotificationPreferences(
		ORG,
		{ userId: VICTIM, preferences: {} },
		ACTOR,
	);
	await controller.createReturnRequest(
		ORG,
		{
			userId: VICTIM,
			source: "pos" as never,
			orderId: "order-1",
			reason: "hong",
			actorId: VICTIM,
		},
		ACTOR,
	);
	await controller.getWallet(ORG, VICTIM, ACTOR);

	assert.equal(self.calls[0]?.method, "listOwnOrders");
	assert.equal(self.calls[0]?.args[1], ACTOR);
	assert.equal(self.calls[1]?.method, "setNotificationPreferences");
	assert.equal(self.calls[1]?.args[1], ACTOR);
	assert.equal(self.calls[2]?.method, "createReturnRequest");
	assert.equal(self.calls[2]?.args[1], ACTOR);
	assert.deepEqual(self.calls[2]?.args[3], { actorId: ACTOR });
	assert.equal(up26.calls[0]?.method, "getWallet");
	assert.equal(up26.calls[0]?.args[1], ACTOR);
});

test("customer self-service: without session actor the legacy userId is kept", async () => {
	const self = recorder();
	const controller = new CustomerSelfServiceController(
		self.service as never,
		recorder().service as never,
	);

	await controller.getOwnLoyalty(ORG, VICTIM, undefined);
	assert.equal(self.calls[0]?.args[1], VICTIM);
});

test("customer self-service manage route: body userId stays the target, actor is session", async () => {
	const self = recorder();
	const controller = new CustomerSelfServiceController(
		self.service as never,
		recorder().service as never,
	);

	await controller.createAccount(
		ORG,
		{ userId: VICTIM, customerId: "customer-1", actorId: "spoofed" },
		ACTOR,
	);
	assert.equal((self.calls[0]?.args[1] as { userId: string }).userId, VICTIM);
	assert.deepEqual(self.calls[0]?.args[2], { actorId: ACTOR });
});

test("supplier portal: x-actor-id overrides query/body userId and document scope", async () => {
	const portal = recorder();
	const controller = new SupplierPortalController(portal.service as never);

	await controller.listOwnPurchaseOrders(ORG, VICTIM, ACTOR);
	await controller.confirmPurchaseOrder(
		ORG,
		"22222222-2222-4222-8222-222222222222",
		{ userId: VICTIM, actorId: VICTIM },
		ACTOR,
	);
	// Even with a foreign supplierId in the query, the resolved user
	// scope is the session actor; the service derives supplierId from
	// that user's linked account and ignores the client supplierId.
	await controller.listDocuments(ORG, VICTIM, ACTOR, "other-supplier");
	await controller.paymentSchedule(ORG, VICTIM, ACTOR);

	assert.equal(portal.calls[0]?.method, "listOwnPurchaseOrders");
	assert.equal(portal.calls[0]?.args[1], ACTOR);
	assert.equal(portal.calls[1]?.method, "confirmPurchaseOrder");
	assert.equal(portal.calls[1]?.args[1], ACTOR);
	assert.deepEqual(portal.calls[1]?.args[4], { actorId: ACTOR });
	assert.equal(portal.calls[2]?.method, "listDocuments");
	assert.deepEqual(portal.calls[2]?.args[1], {
		userId: ACTOR,
		supplierId: "other-supplier",
	});
	assert.equal(portal.calls[3]?.method, "getPaymentSchedule");
	assert.equal(portal.calls[3]?.args[1], ACTOR);
});

test("supplier portal: without session actor the legacy userId is kept", async () => {
	const portal = recorder();
	const controller = new SupplierPortalController(portal.service as never);

	await controller.getOwnPayables(ORG, VICTIM, undefined);
	assert.equal(portal.calls[0]?.args[1], VICTIM);
});

test("supplier portal manage route: body userId/supplierId stay targets, actor is session", async () => {
	const portal = recorder();
	const controller = new SupplierPortalController(portal.service as never);

	await controller.createAccount(
		ORG,
		{ userId: VICTIM, supplierId: "supplier-1", actorId: "spoofed" },
		ACTOR,
	);
	const body = portal.calls[0]?.args[1] as {
		userId: string;
		supplierId: string;
	};
	assert.equal(body.userId, VICTIM);
	assert.equal(body.supplierId, "supplier-1");
	assert.deepEqual(portal.calls[0]?.args[2], { actorId: ACTOR });
});
