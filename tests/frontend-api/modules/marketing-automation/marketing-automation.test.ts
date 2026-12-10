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
let mkt: any;
const now = Date.now();

before(async () => {
	api = await bootTestApi();
	org = api.newTenant();
	owner = await api.createActor(org, "owner");
	seed = await seedSales(api, owner);
	wireFrontendClient(api, owner);
	mkt = await import("../../../../frontend/src/lib/mer/marketing.js");
});

after(async () => {
	await api.close();
});

test("marketingOrgId resolves the wired tenant", () => {
	assert.equal(mkt.marketingOrgId(), org);
});

test("campaigns, evaluate, usage, budget through the frontend client", async () => {
	const campaign = await mkt.createCampaign(org, {
		name: "Sale FE",
		type: "promotion",
		channels: ["pos"],
		startsAt: now - 1000,
		endsAt: now + 86400000,
		priority: 1,
		stackable: true,
		budgetCap: 1000000,
		rules: [{ kind: "percent", percentOff: 10 }],
	});
	assert.equal(campaign.status, "draft");
	const patched = await mkt.updateCampaign(org, campaign.id, {
		name: "Sale FE VN",
	});
	assert.equal(patched.name, "Sale FE VN");
	assert.equal((await mkt.activateCampaign(org, campaign.id)).status, "active");
	assert.equal((await mkt.getCampaign(org, campaign.id)).id, campaign.id);
	const list = await mkt.listCampaigns(org, { status: "active" }, 1, 10);
	assert.ok(list.items.some((c: any) => c.id === campaign.id));

	const evaluation = await mkt.evaluatePromotions(org, {
		lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 100000 }],
		channel: "pos",
	});
	assert.ok(evaluation.totalDiscount >= 10000);

	const usages = await mkt.recordUsage(org, {
		orderReference: "ORD-FE",
		usages: [{ campaignId: campaign.id, amount: 10000 }],
	});
	assert.equal(usages.length, 1);
	assert.equal(usages[0].amount, 10000);

	const budgetLog = await mkt.getCampaignBudgetLog(org, campaign.id, 1, 10);
	assert.equal(budgetLog.total, 1);
	assert.equal(budgetLog.items[0].amount, 10000);

	assert.equal((await mkt.pauseCampaign(org, campaign.id)).status, "paused");
	assert.equal((await mkt.endCampaign(org, campaign.id)).status, "ended");
});

test("vouchers and flash sales through the frontend client", async () => {
	const voucher = await mkt.createVoucher(org, {
		code: "FE10",
		discountKind: "percent",
		percentOff: 10,
		maxUses: 5,
		perCustomerLimit: 1,
	});
	assert.equal((await mkt.getVoucher(org, voucher.id)).code, "FE10");
	const vouchers = await mkt.listVouchers(org, { status: "active" }, 1, 10);
	assert.ok(vouchers.items.some((v: any) => v.id === voucher.id));

	const redemption = await mkt.redeemVoucher(org, {
		code: "FE10",
		customerId: seed.customerId,
		orderReference: "ORD-FE-1",
		discount: 10000,
	});
	assert.equal(redemption.discount, 10000);
	const redemptions = await mkt.listRedemptions(
		org,
		{ voucherId: voucher.id },
		1,
		10,
	);
	assert.equal(redemptions.total, 1);

	const disabled = await mkt.disableVoucher(org, voucher.id);
	assert.equal(disabled.status, "disabled");

	const flashCampaign = await mkt.createCampaign(org, {
		name: "Flash FE",
		type: "flash-sale",
		channels: ["web"],
		startsAt: now - 1000,
		endsAt: now + 86400000,
		rules: [{ kind: "percent", percentOff: 20 }],
	});
	await mkt.activateCampaign(org, flashCampaign.id);
	const item = await mkt.createFlashItem(org, flashCampaign.id, {
		sku: "SKU-1",
		campaignPrice: 80000,
		quota: 2,
	});
	assert.equal((await mkt.getFlashItem(org, item.id)).id, item.id);
	const items = await mkt.listFlashItems(org, flashCampaign.id, 1, 10);
	assert.ok(items.items.some((i: any) => i.id === item.id));

	const reservation = await mkt.reserveFlashItem(org, item.id, {
		quantity: 1,
		orderReference: "ORD-FE-9",
	});
	assert.equal(
		(await mkt.confirmReservation(org, reservation.id)).status,
		"confirmed",
	);
	const reservation2 = await mkt.reserveFlashItem(org, item.id, {
		quantity: 1,
		orderReference: "ORD-FE-10",
	});
	assert.equal(
		(await mkt.releaseReservation(org, reservation2.id)).status,
		"released",
	);
});

test("carts, journeys, dispatch, offers through the frontend client", async () => {
	const cart = await mkt.recordCartActivity(org, {
		customerId: seed.customerId,
		channel: "web",
		externalCartId: "cart-fe-1",
		lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 100000 }],
		at: now - 7200000,
	});
	assert.equal(cart.total, 100000);
	const carts = await mkt.listCarts(org, { status: "open" }, 1, 10);
	assert.ok(carts.items.some((c: any) => c.id === cart.id));
	const reminders = await mkt.runCartReminders(org, {
		at: now,
		idleMs: 3600000,
	});
	assert.ok(reminders.some((r: any) => r.cartId === cart.id));

	const journey = await mkt.createJourney(org, {
		name: "Welcome FE",
		trigger: "first-purchase",
		steps: [{ delayHours: 1, channel: "email", template: "Hi" }],
	});
	const journeys = await mkt.listJourneys(org);
	assert.ok(journeys.some((j: any) => j.id === journey.id));
	const triggered = await mkt.triggerJourney(org, {
		trigger: "first-purchase",
		customerId: seed.customerId,
	});
	assert.equal(triggered.enrolled, 1);
	const runDue = await mkt.runDueJourneys(org);
	assert.equal(typeof runDue.processed, "number");

	const dispatched = await mkt.dispatchMessage(org, {
		customerId: seed.customerId,
		channels: ["email"],
		content: "Hello FE",
		dedupeKey: "fe-k1",
		consents: { email: true },
	});
	assert.equal(
		dispatched.messages[0].status,
		"awaiting-messaging-provider",
	);
	const messages = await mkt.listOutboundMessages(org);
	assert.ok(messages.length >= 1);

	const offerResult = await mkt.createPersonalOffer(org, {
		customerId: seed.customerId,
		percentOff: 15,
		baselineRevenue: 1000000,
	});
	assert.ok(offerResult.offer.voucherCode);
	const offers = await mkt.listPersonalOffers(org);
	assert.ok(offers.some((o: any) => o.id === offerResult.offer.id));
	const revenue = await mkt.recordOfferRevenue(org, offerResult.offer.id, {
		orderRevenue: 1500000,
		discountGranted: 100000,
	});
	assert.equal(revenue.incrementalRevenue, 500000);
});

test("frontend client surfaces backend errors", async () => {
	await assert.rejects(
		() => mkt.getCampaign(org, randomUUID()),
		(error: any) => error.status === 404,
	);
	await assert.rejects(
		() =>
			mkt.createVoucher(org, {
				code: "BADFE",
				discountKind: "percent",
				percentOff: 150,
				maxUses: 1,
			}),
		(error: any) => error.status === 400,
	);
});
