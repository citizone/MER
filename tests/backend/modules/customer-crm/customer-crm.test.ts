import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";
import { CustomerCrmService } from "../../../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";

let api: TestApi;
let tenant: string;
let otherTenant: string;
let owner: TestActor;
let staff: TestActor;
let otherOwner: TestActor;
const base = () => `/orgs/${tenant}/customers`;
const otherBase = () => `/orgs/${otherTenant}/customers`;
const DAY = 86_400_000;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	otherTenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	otherOwner = await api.createActor(otherTenant, "owner");
});
after(async () => {
	await api.close();
});

async function createCustomer(body: Record<string, unknown>, token = owner.token, root = base()) {
	const res = await api.request("POST", root, { token, body });
	assert.equal(res.status, 201, JSON.stringify(res.body));
	assertEnvelope(res.body, "createCustomer");
	return res.body.data;
}

test("route matrix: auth, cross-tenant, staff permission, owner probes", async () => {
	const routes = await runRouteMatrix(api, "customer-crm", {
		owner,
		staff,
		otherTenantOwner: otherOwner,
	});
	assert.equal(routes.length, 34);
});

test("customer CRUD lifecycle, duplicate phone, search, pagination newest-first", async () => {
	const a = await createCustomer({
		type: "individual",
		name: "Nguyen Van An",
		phone: "0901234567",
		email: "an@example.com",
		birthDate: "1990-05-01",
		consent: { channels: ["in-app", "sms"], source: "pos" },
		// Injection-shaped extra fields must never override server state.
		tenantId: otherTenant,
		status: "archived",
		loyaltyPoints: 999999,
		tier: "platinum",
		actorId: staff.accountId,
	});
	assert.equal(a.tenantId, tenant);
	assert.equal(a.status, "active");
	assert.equal(a.loyaltyPoints, 0);
	assert.equal(a.tier, "standard");
	assert.deepEqual(a.consent.channels, ["in-app", "sms"]);

	const dup = await createCustomer({
		type: "individual",
		name: "An Duplicate",
		phone: "+84 901 234 567",
	});
	assert.equal(dup.id, a.id);
	assert.equal(dup.duplicated, true);

	const b = await createCustomer({
		type: "business",
		name: "Pagination Bravo",
		phone: "0901234568",
		taxCode: "0312345678",
	});
	const c = await createCustomer({
		type: "individual",
		name: "Pagination Charlie",
		phone: "0901234569",
	});
	const page1 = await api.request(
		"GET",
		`${base()}?search=pagination&page=1&pageSize=1`,
		{ token: owner.token },
	);
	assert.equal(page1.status, 200);
	assert.equal(page1.body.data.total, 2);
	assert.equal(page1.body.data.items[0].id, c.id, "newest first");
	const page2 = await api.request(
		"GET",
		`${base()}?search=PAGINATION&page=2&pageSize=1`,
		{ token: owner.token },
	);
	assert.equal(page2.body.data.items[0].id, b.id);
	const badPage = await api.request(
		"GET",
		`${base()}?page=-3&pageSize=99999`,
		{ token: owner.token },
	);
	assert.equal(badPage.status, 200);
	assert.equal(badPage.body.data.page, 1);
	assert.ok(badPage.body.data.pageSize <= 200);

	const got = await api.request("GET", `${base()}/${a.id}`, {
		token: owner.token,
	});
	assert.equal(got.body.data.name, "Nguyen Van An");
	const patched = await api.request("PATCH", `${base()}/${a.id}`, {
		token: owner.token,
		body: { name: "Nguyen Van An Updated", address: "Quan 1" },
	});
	assert.equal(patched.status, 200);
	assert.equal(patched.body.data.name, "Nguyen Van An Updated");

	// Tenant isolation: the same id is invisible in the other tenant.
	const cross = await api.request("GET", `${otherBase()}/${a.id}`, {
		token: otherOwner.token,
	});
	assert.equal(cross.status, 404);
	assert.equal(cross.body.error.code, "CUSTOMER_NOT_FOUND");
	assertEnvelope(cross.body, "cross-tenant customer");

	// Injection-shaped search is a literal string, never a query.
	const inj = await api.request(
		"GET",
		`${base()}?search=${encodeURIComponent("' OR 1=1 --")}`,
		{ token: owner.token },
	);
	assert.equal(inj.status, 200);
	assert.equal(inj.body.data.total, 0);
	const script = await createCustomer({
		type: "individual",
		name: "<script>alert(1)</script>",
		phone: "0901234570",
	});
	assert.equal(script.name, "<script>alert(1)</script>");
});

test("validation boundaries: empty, null, wrong type, oversized, bad formats", async () => {
	const cases: Record<string, unknown>[] = [
		{},
		{ type: "individual" },
		{ type: "alien", name: "X" },
		{ type: "individual", name: "   " },
		{ type: "individual", name: 123 },
		{ type: "individual", name: null },
		{ type: "individual", name: "X", phone: "123" },
		{ type: "individual", name: "X", phone: 901234567 },
		{ type: "individual", name: "X", email: "not-an-email" },
		{ type: "individual", name: "X", taxCode: { nested: true } },
		{ type: "individual", name: "X", audience: { kind: "alien", verified: true } },
		{ type: "individual", name: "X", audience: { kind: "student", verified: "yes" } },
		{ type: "individual", name: "X", consent: null },
		{ type: "individual", name: "X", consent: { channels: "sms" } },
		{ type: "individual", name: "X", consent: { channels: ["pigeon"] } },
		{ type: "individual", name: "x".repeat(10_001) },
	];
	for (const body of cases) {
		const res = await api.request("POST", base(), {
			token: owner.token,
			body,
		});
		assert.equal(res.status, 400, `${JSON.stringify(body).slice(0, 80)} -> ${res.status}`);
		assertEnvelope(res.body, "validation");
		assert.equal(typeof res.body.error.code, "string");
	}
	for (const rawBody of ["null", "[]", '"text"', "{invalid json"]) {
		const res = await api.request("POST", base(), {
			token: owner.token,
			rawBody,
		});
		assert.equal(res.status, 400, rawBody);
		assertEnvelope(res.body, "raw body");
	}
	const badId = await api.request("GET", `${base()}/not-a-uuid`, {
		token: owner.token,
	});
	assert.equal(badId.status, 400);
	const missing = await api.request("GET", `${base()}/${randomUUID()}`, {
		token: owner.token,
	});
	assert.equal(missing.status, 404);
	assert.equal(missing.body.error.code, "CUSTOMER_NOT_FOUND");
});

test("segments: create, assign idempotently, filter, unknown segment", async () => {
	const seg = await api.request("POST", `${base()}/segments`, {
		token: owner.token,
		body: { name: "VIP Segment", description: "High value" },
	});
	assert.equal(seg.status, 201);
	const seg2 = await api.request("POST", `${base()}/segments`, {
		token: owner.token,
		body: { name: "Second Segment" },
	});
	const list = await api.request("GET", `${base()}/segments`, {
		token: owner.token,
	});
	assert.equal(list.body.data[0].id, seg2.body.data.id, "newest first");
	const customer = await createCustomer({
		type: "individual",
		name: "Segment Member",
		phone: "0901234571",
	});
	for (let i = 0; i < 2; i++) {
		const assigned = await api.request(
			"POST",
			`${base()}/${customer.id}/segments`,
			{ token: owner.token, body: { segmentId: seg.body.data.id } },
		);
		assert.equal(assigned.status, 201);
		assert.deepEqual(assigned.body.data.segmentIds, [seg.body.data.id]);
	}
	const filtered = await api.request(
		"GET",
		`${base()}?segmentId=${seg.body.data.id}`,
		{ token: owner.token },
	);
	assert.equal(filtered.body.data.total, 1);
	const unknown = await api.request(
		"POST",
		`${base()}/${customer.id}/segments`,
		{ token: owner.token, body: { segmentId: randomUUID() } },
	);
	assert.equal(unknown.status, 404);
	assert.equal(unknown.body.error.code, "SEGMENT_NOT_FOUND");
	const emptyName = await api.request("POST", `${base()}/segments`, {
		token: owner.token,
		body: { name: "" },
	});
	assert.equal(emptyName.status, 400);
});

test("points ledger: adjust/spend idempotency, insufficient, expire, transactions", async () => {
	const customer = await createCustomer({
		type: "individual",
		name: "Points Owner",
		phone: "0901234572",
	});
	const adjust = await api.request(
		"POST",
		`${base()}/${customer.id}/points/adjust`,
		{
			token: owner.token,
			body: { points: 100, reference: "grant-1", reason: "goodwill" },
		},
	);
	assert.equal(adjust.status, 201);
	assert.equal(adjust.body.data.transaction.points, 100);
	assert.equal(adjust.body.data.customer.loyaltyPoints, 100);
	const replay = await api.request(
		"POST",
		`${base()}/${customer.id}/points/adjust`,
		{ token: owner.token, body: { points: 100, reference: "grant-1" } },
	);
	assert.equal(replay.body.data.transaction.id, adjust.body.data.transaction.id);
	let balance = await api.request("GET", `${base()}/${customer.id}/points`, {
		token: owner.token,
	});
	assert.equal(balance.body.data.balance, 100);
	assert.equal(balance.body.data.spendable, 100);
	assert.equal(balance.body.data.lots.length, 1);

	const spend = await api.request(
		"POST",
		`${base()}/${customer.id}/points/spend`,
		{ token: owner.token, body: { points: 30, reference: "order-1" } },
	);
	assert.equal(spend.status, 201);
	assert.equal(spend.body.data.vndValue, 30);
	const spendReplay = await api.request(
		"POST",
		`${base()}/${customer.id}/points/spend`,
		{ token: owner.token, body: { points: 30, reference: "order-1" } },
	);
	assert.equal(
		spendReplay.body.data.transaction.id,
		spend.body.data.transaction.id,
	);
	const tooMuch = await api.request(
		"POST",
		`${base()}/${customer.id}/points/spend`,
		{ token: owner.token, body: { points: 1000, reference: "order-2" } },
	);
	assert.equal(tooMuch.status, 409);
	assert.equal(tooMuch.body.error.code, "INSUFFICIENT_POINTS");
	for (const body of [
		{ points: 0, reference: "x" },
		{ points: -5, reference: "x" },
		{ points: 1.5, reference: "x" },
		{ points: "10", reference: "x" },
		{ points: 10 },
		{ points: 10, reference: "" },
	]) {
		const res = await api.request(
			"POST",
			`${base()}/${customer.id}/points/spend`,
			{ token: owner.token, body },
		);
		assert.equal(res.status, 400, JSON.stringify(body));
	}
	const negative = await api.request(
		"POST",
		`${base()}/${customer.id}/points/adjust`,
		{ token: owner.token, body: { points: -20, reference: "claw-1" } },
	);
	assert.equal(negative.body.data.customer.loyaltyPoints, 50);
	const expire = await api.request(
		"POST",
		`${base()}/${customer.id}/points/expire`,
		{ token: owner.token, body: {} },
	);
	assert.equal(expire.status, 201);
	assert.equal(expire.body.data.expiredPoints, 0);
	const txs = await api.request(
		"GET",
		`${base()}/${customer.id}/points/transactions?page=1&pageSize=2`,
		{ token: owner.token },
	);
	assert.equal(txs.body.data.total, 3);
	assert.equal(txs.body.data.items.length, 2);
	assert.equal(txs.body.data.items[0].reference, "claw-1", "newest first");
	balance = await api.request("GET", `${base()}/${customer.id}/points`, {
		token: owner.token,
	});
	assert.equal(balance.body.data.balance, 50);
});

test("purchases, benefits, CLV, birthday voucher, consent", async () => {
	const customer = await createCustomer({
		type: "individual",
		name: "Buyer One",
		phone: "0901234573",
		birthDate: "1995-01-15",
	});
	const crm = api.get(CustomerCrmService);
	crm.recordPurchase(tenant, {
		customerId: customer.id,
		orderId: "seed-order-1",
		total: 2_000_000,
		occurredAt: Date.now() - 10 * DAY,
	});
	crm.recordPurchase(tenant, {
		customerId: customer.id,
		orderId: "seed-order-1",
		total: 2_000_000,
		occurredAt: Date.now() - 10 * DAY,
	});
	const purchases = await api.request(
		"GET",
		`${base()}/${customer.id}/purchases`,
		{ token: owner.token },
	);
	assert.equal(purchases.body.data.total, 1, "purchase idempotent by orderId");
	assert.equal(purchases.body.data.items[0].pointsEarned, 200);
	const benefits = await api.request(
		"GET",
		`${base()}/${customer.id}/benefits?categoryId=default`,
		{ token: owner.token },
	);
	assert.equal(benefits.body.data.customerId, customer.id);
	assert.equal(benefits.body.data.birthdayVoucherEligible, true);
	assert.equal(typeof benefits.body.data.discountPercent, "number");
	const clv = await api.request("GET", `${base()}/${customer.id}/clv`, {
		token: owner.token,
	});
	assert.equal(clv.body.data.orderCount, 1);
	assert.equal(clv.body.data.historicalValue, 2_000_000);
	assert.ok(clv.body.data.clv >= 2_000_000);

	const year = new Date().getFullYear();
	const claim = await api.request(
		"POST",
		`${base()}/${customer.id}/benefits/birthday-voucher`,
		{ token: owner.token, body: { year } },
	);
	assert.equal(claim.status, 201);
	const claimAgain = await api.request(
		"POST",
		`${base()}/${customer.id}/benefits/birthday-voucher`,
		{ token: owner.token, body: { year } },
	);
	assert.equal(claimAgain.body.data.id, claim.body.data.id);
	const badYear = await api.request(
		"POST",
		`${base()}/${customer.id}/benefits/birthday-voucher`,
		{ token: owner.token, body: { year: "next" } },
	);
	assert.equal(badYear.status, 400);
	const noBirth = await createCustomer({
		type: "individual",
		name: "No Birthdate",
		phone: "0901234574",
	});
	const denied = await api.request(
		"POST",
		`${base()}/${noBirth.id}/benefits/birthday-voucher`,
		{ token: owner.token, body: {} },
	);
	assert.equal(denied.status, 400);
	assert.equal(denied.body.error.code, "BIRTHDATE_REQUIRED");

	const consent = await api.request(
		"PATCH",
		`${base()}/${customer.id}/consent`,
		{
			token: owner.token,
			body: { channels: ["email", "email", "zalo"], source: "web-form" },
		},
	);
	assert.equal(consent.status, 200);
	assert.deepEqual(consent.body.data.consent.channels, ["email", "zalo"]);
	const badConsent = await api.request(
		"PATCH",
		`${base()}/${customer.id}/consent`,
		{ token: owner.token, body: { channels: ["pigeon"] } },
	);
	assert.equal(badConsent.status, 400);
});

test("merge and archive state transitions", async () => {
	const primary = await createCustomer({
		type: "individual",
		name: "Merge Primary",
		phone: "0901234575",
	});
	const duplicate = await createCustomer({
		type: "individual",
		name: "Merge Duplicate",
		phone: "0901234576",
	});
	await api.request("POST", `${base()}/${duplicate.id}/points/adjust`, {
		token: owner.token,
		body: { points: 40, reference: "merge-grant" },
	});
	const selfMerge = await api.request("POST", `${base()}/merge`, {
		token: owner.token,
		body: { primaryId: primary.id, duplicateId: primary.id },
	});
	assert.equal(selfMerge.status, 400);
	const merged = await api.request("POST", `${base()}/merge`, {
		token: owner.token,
		body: { primaryId: primary.id, duplicateId: duplicate.id },
	});
	assert.equal(merged.status, 201);
	assert.equal(merged.body.data.primary.loyaltyPoints, 40);
	assert.equal(merged.body.data.duplicate.status, "merged");
	assert.equal(merged.body.data.movedPoints, 40);
	const editMerged = await api.request("PATCH", `${base()}/${duplicate.id}`, {
		token: owner.token,
		body: { name: "Nope" },
	});
	assert.equal(editMerged.status, 409);
	const deleteMerged = await api.request(
		"DELETE",
		`${base()}/${duplicate.id}`,
		{ token: owner.token },
	);
	assert.equal(deleteMerged.status, 409);
	const mergeAgain = await api.request("POST", `${base()}/merge`, {
		token: owner.token,
		body: { primaryId: primary.id, duplicateId: duplicate.id },
	});
	assert.equal(mergeAgain.status, 409);

	const archived = await api.request("DELETE", `${base()}/${primary.id}`, {
		token: owner.token,
	});
	assert.equal(archived.body.data.status, "archived");
	const archiveAgain = await api.request("DELETE", `${base()}/${primary.id}`, {
		token: owner.token,
	});
	assert.equal(archiveAgain.status, 200, "archive is idempotent");
	const editArchived = await api.request("PATCH", `${base()}/${primary.id}`, {
		token: owner.token,
		body: { name: "Nope" },
	});
	assert.equal(editArchived.status, 409);
	const list = await api.request(
		"GET",
		`${base()}?search=${encodeURIComponent("Merge Primary")}`,
		{ token: owner.token },
	);
	assert.equal(list.body.data.total, 0, "archived hidden from default list");
});

test("winback campaigns and at-risk list", async () => {
	const crm = api.get(CustomerCrmService);
	const consented = await createCustomer({
		type: "individual",
		name: "Winback Consented",
		phone: "0901234577",
		consent: { channels: ["in-app"] },
	});
	const silent = await createCustomer({
		type: "individual",
		name: "Winback Silent",
		phone: "0901234578",
	});
	for (const customer of [consented, silent]) {
		crm.recordPurchase(tenant, {
			customerId: customer.id,
			orderId: `old-${customer.id}`,
			total: 500_000,
			occurredAt: Date.now() - 90 * DAY,
		});
	}
	const atRisk = await api.request(
		"GET",
		`${base()}/at-risk?minRiskScore=50&limit=50`,
		{ token: owner.token },
	);
	assert.equal(atRisk.status, 200);
	assert.ok(
		atRisk.body.data.some((row: any) => row.customerId === consented.id),
	);
	const badRisk = await api.request("GET", `${base()}/at-risk?minRiskScore=abc`, {
		token: owner.token,
	});
	assert.equal(badRisk.status, 400);

	for (const body of [
		{ name: "X", inactiveDays: 3, messageTemplate: "Hi" },
		{ name: "X", inactiveDays: 30, channel: "pigeon", messageTemplate: "Hi" },
		{ name: "", inactiveDays: 30, messageTemplate: "Hi" },
		{ name: "X", inactiveDays: 30, messageTemplate: "" },
	]) {
		const res = await api.request("POST", `${base()}/winback-campaigns`, {
			token: owner.token,
			body,
		});
		assert.equal(res.status, 400, JSON.stringify(body));
	}
	const campaign = await api.request("POST", `${base()}/winback-campaigns`, {
		token: owner.token,
		body: {
			name: "Winback 30d",
			inactiveDays: 30,
			channel: "in-app",
			messageTemplate: "Chao {name}, da {days} ngay",
		},
	});
	assert.equal(campaign.status, 201);
	const campaigns = await api.request("GET", `${base()}/winback-campaigns`, {
		token: owner.token,
	});
	assert.equal(campaigns.body.data[0].id, campaign.body.data.id);
	const run = await api.request(
		"POST",
		`${base()}/winback-campaigns/${campaign.body.data.id}/run`,
		{ token: owner.token, body: {} },
	);
	assert.equal(run.status, 201);
	assert.ok(run.body.data.sent >= 1);
	assert.ok(run.body.data.skippedNoConsent >= 1);
	const outreaches = await api.request(
		"GET",
		`${base()}/winback-campaigns/${campaign.body.data.id}/outreaches`,
		{ token: owner.token },
	);
	assert.ok(
		outreaches.body.data.items.some(
			(row: any) => row.customerId === consented.id,
		),
	);
	const rerun = await api.request(
		"POST",
		`${base()}/winback-campaigns/${campaign.body.data.id}/run`,
		{ token: owner.token, body: {} },
	);
	assert.equal(rerun.body.data.sent, 0);
	assert.ok(rerun.body.data.skippedAlreadyContacted >= 1);
	const missingCampaign = await api.request(
		"POST",
		`${base()}/winback-campaigns/${randomUUID()}/run`,
		{ token: owner.token, body: {} },
	);
	assert.equal(missingCampaign.status, 404);
});

test("chain points, transfer, voucher wallet and settlement across tenants", async () => {
	const chainId = `chain-${randomUUID().slice(0, 8)}`;
	const invalid = await api.request("POST", `${base()}/chains`, {
		token: owner.token,
		body: { chainId, memberTenantIds: "not-an-array" },
	});
	assert.equal(invalid.status, 400);
	const notMember = await api.request("POST", `${base()}/chains`, {
		token: owner.token,
		body: { chainId, memberTenantIds: [otherTenant, randomUUID()] },
	});
	assert.equal(notMember.status, 400);
	const configured = await api.request("POST", `${base()}/chains`, {
		token: owner.token,
		body: { chainId, memberTenantIds: [tenant, otherTenant], pointsToVnd: 2 },
	});
	assert.equal(configured.status, 201);
	assert.equal(configured.body.data.ownerTenantId, tenant);
	// The second store consents to join by configuring the same chain.
	const consented = await api.request("POST", `${otherBase()}/chains`, {
		token: otherOwner.token,
		body: { chainId, memberTenantIds: [tenant, otherTenant] },
	});
	assert.equal(consented.status, 201);
	assert.ok(consented.body.data.approvedMemberTenantIds.includes(otherTenant));

	const mine = await createCustomer({
		type: "individual",
		name: "Chain Customer",
		phone: "0901234579",
	});
	const theirs = await createCustomer(
		{ type: "individual", name: "Chain Customer", phone: "0901234579" },
		otherOwner.token,
		otherBase(),
	);
	await api.request("POST", `${base()}/${mine.id}/points/adjust`, {
		token: owner.token,
		body: { points: 100, reference: "chain-grant" },
	});
	const chain = await api.request("GET", `${base()}/chains/${chainId}`, {
		token: owner.token,
	});
	assert.equal(chain.body.data.chainId, chainId);
	const view = await api.request(
		"GET",
		`${base()}/${mine.id}/chain-points?chainId=${chainId}`,
		{ token: owner.token },
	);
	assert.equal(view.body.data.totalSpendable, 100);
	assert.equal(view.body.data.stores.length, 2);

	const transfer = await api.request(
		"POST",
		`${base()}/${mine.id}/chain-points/transfer`,
		{
			token: owner.token,
			body: {
				chainId,
				toTenantId: otherTenant,
				points: 40,
				reference: "transfer-1",
			},
		},
	);
	assert.equal(transfer.status, 201, JSON.stringify(transfer.body));
	assert.equal(transfer.body.data.toCustomer.id, theirs.id);
	const transferReplay = await api.request(
		"POST",
		`${base()}/${mine.id}/chain-points/transfer`,
		{
			token: owner.token,
			body: {
				chainId,
				toTenantId: otherTenant,
				points: 40,
				reference: "transfer-1",
			},
		},
	);
	assert.equal(
		transferReplay.body.data.transfer.id,
		transfer.body.data.transfer.id,
	);
	const sameStore = await api.request(
		"POST",
		`${base()}/${mine.id}/chain-points/transfer`,
		{
			token: owner.token,
			body: { chainId, toTenantId: tenant, points: 1, reference: "t-2" },
		},
	);
	assert.equal(sameStore.status, 400);

	// Spend more than the local balance: pulls the shortfall from the chain.
	const chainSpend = await api.request(
		"POST",
		`${base()}/${mine.id}/chain-points/spend`,
		{
			token: owner.token,
			body: { chainId, points: 80, reference: "chain-spend-1" },
		},
	);
	assert.equal(chainSpend.status, 201, JSON.stringify(chainSpend.body));
	assert.equal(chainSpend.body.data.vndValue, 80);

	const voucher = await api.request(
		"POST",
		`${base()}/${mine.id}/chain-vouchers`,
		{ token: owner.token, body: { chainId, valueVnd: 50_000 } },
	);
	assert.equal(voucher.status, 201);
	const wallet = await api.request(
		"GET",
		`${base()}/${mine.id}/voucher-wallet?chainId=${chainId}`,
		{ token: owner.token },
	);
	assert.equal(wallet.body.data.totalActiveValue, 50_000);
	assert.equal(wallet.body.data.vouchers[0].id, voucher.body.data.id);
	const redeemed = await api.request(
		"POST",
		`${otherBase()}/${theirs.id}/voucher-wallet/${voucher.body.data.id}/redeem`,
		{ token: otherOwner.token, body: { chainId } },
	);
	assert.equal(redeemed.status, 201, JSON.stringify(redeemed.body));
	assert.equal(redeemed.body.data.status, "redeemed");
	const redeemAgain = await api.request(
		"POST",
		`${otherBase()}/${theirs.id}/voucher-wallet/${voucher.body.data.id}/redeem`,
		{ token: otherOwner.token, body: { chainId } },
	);
	assert.equal(redeemAgain.status, 409);

	const transfers = await api.request(
		"GET",
		`${base()}/chains/${chainId}/transfers`,
		{ token: owner.token },
	);
	assert.ok(transfers.body.data.total >= 2);
	const settlement = await api.request(
		"GET",
		`${base()}/chains/${chainId}/settlement`,
		{ token: owner.token },
	);
	assert.equal(settlement.body.data.stores.length, 2);
	const unknownChain = await api.request("GET", `${base()}/chains/nope`, {
		token: owner.token,
	});
	assert.equal(unknownChain.status, 404);
	const missingChainId = await api.request(
		"POST",
		`${base()}/${mine.id}/chain-points/transfer`,
		{ token: owner.token, body: {} },
	);
	assert.equal(missingChainId.status, 400);
});
