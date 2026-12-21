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
const base = () => `/orgs/${org}/marketing`;
const req = (method: string, path: string, body?: unknown, token = owner.token) =>
	api.request(method, path, { token, body });
const now = Date.now();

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

test("marketing-automation route matrix", async () => {
	const routes = await runRouteMatrix(api, "marketing-automation", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 34);
});

async function makeCampaign(name = "Sale 10", percentOff = 10) {
	return expectStatus(
		await req("POST", `${base()}/campaigns`, {
			name,
			type: "promotion",
			channels: ["pos"],
			startsAt: now - 1000,
			endsAt: now + 86400000,
			priority: 1,
			stackable: true,
			budgetCap: 1000000,
			rules: [{ kind: "percent", percentOff }],
		}),
		201,
		"create campaign",
	);
}

test("campaign lifecycle: create, patch, activate, evaluate, usage, budget, pause, end", async () => {
	const campaign = await makeCampaign();
	assert.equal(campaign.status, "draft");

	const patched = expectStatus(
		await req("PATCH", `${base()}/campaigns/${campaign.id}`, {
			name: "Sale 10 VN",
		}),
		200,
		"patch campaign",
	);
	assert.equal(patched.name, "Sale 10 VN");

	const activated = expectStatus(
		await req("POST", `${base()}/campaigns/${campaign.id}/activate`, {}),
		201,
		"activate",
	);
	assert.equal(activated.status, "active");

	const evaluation = expectStatus(
		await req("POST", `${base()}/evaluate`, {
			lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 100000 }],
			channel: "pos",
		}),
		201,
		"evaluate promotions",
	);
	assert.equal(evaluation.subtotal, 100000);
	assert.ok(evaluation.totalDiscount >= 10000);
	assert.equal(evaluation.payable, 100000 - evaluation.totalDiscount);

	const usage = expectStatus(
		await req("POST", `${base()}/campaigns/record-usage`, {
			orderReference: "ORD-1",
			usages: [{ campaignId: campaign.id, amount: 10000 }],
		}),
		201,
		"record usage",
	);
	assert.equal((usage.usages ?? usage).length, 1);

	const budget = expectStatus(
		await req("GET", `${base()}/campaigns/${campaign.id}/budget-log`),
		200,
		"budget log",
	);
	assert.equal(budget.budgetSpent, 10000);
	assert.equal(budget.usages.length, 1);

	const got = expectStatus(
		await req("GET", `${base()}/campaigns/${campaign.id}`),
		200,
		"get campaign",
	);
	assert.equal(got.budgetSpent, 10000);

	const paused = expectStatus(
		await req("POST", `${base()}/campaigns/${campaign.id}/pause`, {}),
		201,
		"pause",
	);
	assert.equal(paused.status, "paused");
	const ended = expectStatus(
		await req("POST", `${base()}/campaigns/${campaign.id}/end`, {}),
		201,
		"end",
	);
	assert.equal(ended.status, "ended");

	const list = expectStatus(
		await req("GET", `${base()}/campaigns?status=ended`),
		200,
		"list ended campaigns",
	);
	assert.ok(list.items.some((c: any) => c.id === campaign.id));
	expectError(
		await req("GET", `${base()}/campaigns/${randomUUID()}`),
		404,
		"missing campaign",
	);
});

test("vouchers: create, get, redeem, per-customer limit, disable, redemptions", async () => {
	const voucher = expectStatus(
		await req("POST", `${base()}/vouchers`, {
			code: "SALE10",
			discountKind: "percent",
			percentOff: 10,
			maxUses: 5,
			perCustomerLimit: 1,
		}),
		201,
		"create voucher",
	);
	assert.equal(voucher.status, "active");

	// Duplicate code conflicts.
	expectError(
		await req("POST", `${base()}/vouchers`, {
			code: "SALE10",
			discountKind: "percent",
			percentOff: 10,
			maxUses: 5,
		}),
		409,
		"duplicate voucher code",
	);

	const got = expectStatus(
		await req("GET", `${base()}/vouchers/${voucher.id}`),
		200,
		"get voucher",
	);
	assert.equal(got.code, "SALE10");

	const redemption = expectStatus(
		await req("POST", `${base()}/vouchers/redeem`, {
			code: "SALE10",
			customerId: seed.customerId,
			orderReference: "ORD-1",
			discount: 10000,
		}),
		201,
		"redeem voucher",
	);
	assert.equal(redemption.discount, 10000);

	expectError(
		await req("POST", `${base()}/vouchers/redeem`, {
			code: "SALE10",
			customerId: seed.customerId,
			orderReference: "ORD-2",
			discount: 10000,
		}),
		409,
		"per-customer limit",
		"VOUCHER_NOT_USABLE",
	);

	const redemptions = expectStatus(
		await req("GET", `${base()}/redemptions?voucherId=${voucher.id}`),
		200,
		"list redemptions",
	);
	assert.equal(redemptions.total, 1);

	const disabled = expectStatus(
		await req("POST", `${base()}/vouchers/${voucher.id}/disable`, {}),
		201,
		"disable voucher",
	);
	assert.equal(disabled.status, "disabled");
	expectError(
		await req("POST", `${base()}/vouchers/redeem`, {
			code: "SALE10",
			customerId: seed.customer2Id,
			orderReference: "ORD-3",
			discount: 10000,
		}),
		409,
		"redeem disabled",
	);

	const list = expectStatus(
		await req("GET", `${base()}/vouchers?status=disabled`),
		200,
		"list disabled vouchers",
	);
	assert.ok(list.items.some((v: any) => v.id === voucher.id));
});

test("flash sales: item, reserve, confirm, release, quota guard", async () => {
	const campaign = expectStatus(
		await req("POST", `${base()}/campaigns`, {
			name: "Flash",
			type: "flash-sale",
			channels: ["web"],
			startsAt: now - 1000,
			endsAt: now + 86400000,
			rules: [{ kind: "percent", percentOff: 20 }],
		}),
		201,
		"flash campaign",
	);
	await req("POST", `${base()}/campaigns/${campaign.id}/activate`, {});
	const item = expectStatus(
		await req("POST", `${base()}/flash-sales`, {
			campaignId: campaign.id,
			sku: "SKU-1",
			campaignPrice: 80000,
			quota: 2,
		}),
		201,
		"flash item",
	);
	const got = expectStatus(
		await req("GET", `${base()}/flash-sales/${item.id}`),
		200,
		"get flash item",
	);
	assert.equal(got.quota, 2);

	const reservation = expectStatus(
		await req("POST", `${base()}/flash-sales/${item.id}/reserve`, {
			quantity: 1,
			orderReference: "ORD-9",
		}),
		201,
		"reserve flash",
	);
	assert.equal(reservation.status, "reserved");

	// Over-quota reservation conflicts (1 reserved of 2, asking 2 more).
	expectError(
		await req("POST", `${base()}/flash-sales/${item.id}/reserve`, {
			quantity: 2,
			orderReference: "ORD-10",
		}),
		409,
		"over quota",
	);

	const confirmed = expectStatus(
		await req(
			"POST",
			`${base()}/flash-sales/reservations/${reservation.id}/confirm`,
			{},
		),
		201,
		"confirm reservation",
	);
	assert.equal(confirmed.status, "confirmed");

	const reservation2 = expectStatus(
		await req("POST", `${base()}/flash-sales/${item.id}/reserve`, {
			quantity: 1,
			orderReference: "ORD-11",
		}),
		201,
		"reserve 2",
	);
	const released = expectStatus(
		await req(
			"POST",
			`${base()}/flash-sales/reservations/${reservation2.id}/release`,
			{},
		),
		201,
		"release reservation",
	);
	assert.equal(released.status, "released");

	const list = expectStatus(
		await req("GET", `${base()}/flash-sales?campaignId=${campaign.id}`),
		200,
		"list flash items",
	);
	assert.ok(list.items.some((i: any) => i.id === item.id));
});

test("abandoned carts: activity, list, reminders", async () => {
	const cart = expectStatus(
		await req("POST", `${base()}/carts/activity`, {
			customerId: seed.customerId,
			channel: "web",
			externalCartId: "cart-1",
			lines: [{ sku: "SKU-1", quantity: 1, unitPrice: 100000 }],
			at: now - 7200000,
		}),
		201,
		"cart activity",
	);
	assert.equal(cart.total, 100000);
	assert.equal(cart.status, "open");

	const list = expectStatus(
		await req("GET", `${base()}/carts?status=open&channel=web`),
		200,
		"list carts",
	);
	assert.ok(list.items.some((c: any) => c.id === cart.id));

	const reminders = expectStatus(
		await req("POST", `${base()}/carts/run-reminders`, {
			at: now,
			idleMs: 3600000,
		}),
		201,
		"run reminders",
	);
	assert.ok(Array.isArray(reminders.sent));
	assert.ok(reminders.sent.some((r: any) => r.cartId === cart.id));
});

test("journeys, dispatch (messaging seam), personal offers", async () => {
	const journey = expectStatus(
		await req("POST", `${base()}/journeys`, {
			name: "Welcome",
			trigger: "first-purchase",
			steps: [{ delayHours: 1, channel: "email", template: "Hi" }],
		}),
		201,
		"create journey",
	);
	assert.equal(journey.status, "active");

	const journeys = expectStatus(await req("GET", `${base()}/journeys`), 200, "list journeys");
	const journeyRows = Array.isArray(journeys) ? journeys : journeys.items;
	assert.ok(journeyRows.some((j: any) => j.id === journey.id));

	const triggered = expectStatus(
		await req("POST", `${base()}/journeys/trigger`, {
			trigger: "first-purchase",
			customerId: seed.customerId,
		}),
		201,
		"trigger journey",
	);
	assert.equal(triggered.enrolled, 1);

	const runDue = expectStatus(
		await req("POST", `${base()}/journeys/run-due`, {}),
		201,
		"run due journeys",
	);
	assert.equal(typeof runDue.processed, "number");

	const dispatched = expectStatus(
		await req("POST", `${base()}/messages/dispatch`, {
			customerId: seed.customerId,
			channels: ["email"],
			content: "Hello",
			dedupeKey: "k1",
			consents: { email: true },
		}),
		201,
		"dispatch message",
	);
	assert.equal(
		dispatched.messages[0].status,
		"awaiting-messaging-provider",
		"provider seam is explicit, not fake-sent",
	);

	const dup = expectStatus(
		await req("POST", `${base()}/messages/dispatch`, {
			customerId: seed.customerId,
			channels: ["email"],
			content: "Hello",
			dedupeKey: "k1",
			consents: { email: true },
		}),
		201,
		"dispatch duplicate",
	);
	assert.equal(dup.messages[0].status, "duplicate");

	const noConsent = expectStatus(
		await req("POST", `${base()}/messages/dispatch`, {
			customerId: seed.customerId,
			channels: ["sms"],
			content: "Hello",
			dedupeKey: "k2",
			consents: { sms: false },
		}),
		201,
		"dispatch without consent",
	);
	assert.equal(noConsent.messages[0].status, "skipped-no-consent");

	const messages = expectStatus(
		await req("GET", `${base()}/messages`),
		200,
		"list messages",
	);
	const messageRows = Array.isArray(messages) ? messages : messages.items;
	assert.ok(messageRows.length >= 3);

	const offerResult = expectStatus(
		await req("POST", `${base()}/personal-offers`, {
			customerId: seed.customerId,
			percentOff: 15,
			baselineRevenue: 1000000,
		}),
		201,
		"create personal offer",
	);
	const offer = offerResult.offer ?? offerResult;
	assert.ok(offer.voucherCode);

	const offers = expectStatus(
		await req("GET", `${base()}/personal-offers`),
		200,
		"list offers",
	);
	const offerRows = Array.isArray(offers) ? offers : offers.items;
	assert.ok(offerRows.some((o: any) => o.id === offer.id));

	const revenue = expectStatus(
		await req("POST", `${base()}/personal-offers/${offer.id}/revenue`, {
			orderRevenue: 1500000,
			discountGranted: 100000,
		}),
		201,
		"record offer revenue",
	);
	assert.equal(revenue.attributedRevenue, 1500000);
	assert.equal(revenue.incrementalRevenue, 500000);
});

test("validation boundaries, injection, envelope", async () => {
	const bad: [string, string, unknown][] = [
		["empty campaign", "/campaigns", {}],
		["no rules", "/campaigns", { name: "X", startsAt: now, endsAt: now + 1000, rules: [] }],
		["null rules", "/campaigns", { name: "X", startsAt: now, endsAt: now + 1000, rules: null }],
		["null rule", "/campaigns", { name: "X", startsAt: now, endsAt: now + 1000, rules: [null] }],
		["percent over 100", "/campaigns", { name: "X", startsAt: now, endsAt: now + 1000, rules: [{ kind: "percent", percentOff: 101 }] }],
		["end before start", "/campaigns", { name: "X", startsAt: now + 1000, endsAt: now, rules: [{ kind: "percent", percentOff: 10 }] }],
		["empty voucher", "/vouchers", {}],
		["voucher percent over", "/vouchers", { code: "BAD1", discountKind: "percent", percentOff: 150, maxUses: 1 }],
		["voucher zero uses", "/vouchers", { code: "BAD2", discountKind: "fixed", fixedOff: 1000, maxUses: 0 }],
		["evaluate null lines", "/evaluate", { lines: null }],
		["evaluate null line", "/evaluate", { lines: [null] }],
		["journey bad trigger", "/journeys", { name: "J", trigger: "exploded", steps: [{ delayHours: 1, channel: "email", template: "hi" }] }],
		["dispatch empty channels", "/messages/dispatch", { customerId: seed.customerId, channels: [], content: "hi", dedupeKey: "kx" }],
		["offer percent over", "/personal-offers", { customerId: seed.customerId, percentOff: 101 }],
	];
	for (const [label, path, body] of bad) {
		const res = await req("POST", `${base()}${path}`, body);
		assert.ok(
			[400, 404, 409, 422].includes(res.status),
			`${label}: got ${res.status} ${JSON.stringify(res.body).slice(0, 200)}`,
		);
		assertEnvelope(res.body, label);
	}
});

test("pagination, newest-first, tenant isolation", async () => {
	for (let i = 0; i < 3; i++) await makeCampaign(`PageCamp-${i}`, 5);
	const page1 = expectStatus(
		await req("GET", `${base()}/campaigns?page=1&pageSize=2`),
		200,
		"page1",
	);
	assert.equal(page1.items.length, 2);
	for (let i = 1; i < page1.items.length; i++) {
		assert.ok(page1.items[i - 1].createdAt >= page1.items[i].createdAt);
	}
	const id = page1.items[0].id;
	expectError(
		await api.request("GET", `/orgs/${other.tenantId}/marketing/campaigns/${id}`, {
			token: other.token,
		}),
		404,
		"cross-tenant campaign",
	);
	const otherList = expectStatus(
		await api.request("GET", `/orgs/${other.tenantId}/marketing/campaigns`, {
			token: other.token,
		}),
		200,
		"other campaigns",
	);
	assert.equal(otherList.total, 0);
});
