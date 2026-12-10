/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";
import { CustomerCrmService } from "../../../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";

let api: TestApi;
let tenant: string;
let otherTenant: string;
let owner: TestActor;
let otherOwner: TestActor;
let crm: any;
let customer: any;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	otherTenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	otherOwner = await api.createActor(otherTenant, "owner");
	wireFrontendClient(api, owner);
	crm = await import("../../../../frontend/src/lib/mer/crm.js");
});
after(async () => {
	await api.close();
});

test("customers CRUD, search, pagination and error mapping", async () => {
	assert.equal(crm.crmOrgId(), tenant);
	customer = await crm.createCustomer(tenant, {
		type: "individual",
		name: "Frontend Customer",
		phone: "0904444001",
		birthDate: "1992-03-04",
		consent: { channels: ["in-app"], source: "web" },
	});
	assert.equal(customer.tenantId, tenant);
	assert.equal(customer.status, "active");
	const second = await crm.createCustomer(tenant, {
		type: "business",
		name: "Frontend Business",
		phone: "0904444002",
	});
	const page = await crm.listCustomers(tenant, { search: "frontend" }, 1, 1);
	assert.equal(page.total, 2);
	assert.equal(page.items[0]!.id, second.id, "newest first");
	const got = await crm.getCustomer(tenant, customer.id);
	assert.equal(got.name, "Frontend Customer");
	const updated = await crm.updateCustomer(tenant, customer.id, {
		address: "Quan 3",
	});
	assert.equal(updated.address, "Quan 3");
	await assert.rejects(
		() => crm.getCustomer(tenant, randomUUID()),
		(error: any) => error.status === 404 && error.code === "CUSTOMER_NOT_FOUND",
	);
	await assert.rejects(
		() =>
			crm.createCustomer(tenant, {
				type: "individual",
				name: "",
			}),
		(error: any) => error.status === 400,
	);
});

test("segments, consent, points, benefits, CLV, purchases", async () => {
	const segment = await crm.createSegment(tenant, { name: "FE Segment" });
	const segments = await crm.listSegments(tenant);
	assert.equal(segments[0]!.id, segment.id);
	const assigned = await crm.assignSegment(tenant, customer.id, segment.id);
	assert.deepEqual(assigned.segmentIds, [segment.id]);
	const consented = await crm.updateCustomerConsent(tenant, customer.id, {
		channels: ["email", "in-app"],
		source: "form",
	});
	assert.equal((consented as any).consent.channels.length, 2);

	const adjusted = await crm.adjustPoints(tenant, customer.id, {
		points: 100,
		reference: "fe-grant",
	});
	assert.equal(adjusted.transaction.points, 100);
	assert.equal(adjusted.customer.loyaltyPoints, 100);
	const balance = await crm.getPointsBalance(tenant, customer.id);
	assert.equal(balance.balance, 100);
	const spent = await crm.spendPoints(tenant, customer.id, {
		points: 25,
		reference: "fe-spend",
	});
	assert.equal(spent.vndValue, 25);
	const transactions = await crm.listPointTransactions(tenant, customer.id);
	assert.equal(transactions.total, 2);
	assert.equal(transactions.items[0]!.reference, "fe-spend");
	const expired = await crm.expirePoints(tenant, customer.id);
	assert.equal(expired.expiredPoints, 0);
	await assert.rejects(
		() =>
			crm.spendPoints(tenant, customer.id, {
				points: 9999,
				reference: "fe-too-much",
			}),
		(error: any) => error.status === 409,
	);

	api.get(CustomerCrmService).recordPurchase(tenant, {
		customerId: customer.id,
		orderId: "fe-order-1",
		total: 1_000_000,
		occurredAt: Date.now() - 90 * 86_400_000,
	});
	const purchases = await crm.listPurchases(tenant, customer.id);
	assert.equal(purchases.total, 1);
	const benefits = await crm.getBenefits(tenant, customer.id);
	assert.equal(benefits.customerId, customer.id);
	const clv = await crm.getClv(tenant, customer.id);
	assert.equal(clv.historicalValue, 1_000_000);
	const voucher = await crm.claimBirthdayVoucher(tenant, customer.id);
	assert.equal(voucher.kind, "birthday-voucher");
	const atRisk = await crm.listAtRiskCustomers(tenant, {
		minRiskScore: 0,
		limit: 50,
	});
	assert.ok(Array.isArray(atRisk));
});

test("merge and winback mapping", async () => {
	const duplicate = await crm.createCustomer(tenant, {
		type: "individual",
		name: "FE Duplicate",
		phone: "0904444003",
	});
	await crm.adjustPoints(tenant, duplicate.id, {
		points: 10,
		reference: "fe-dup-grant",
	});
	const merged = await crm.mergeCustomers(tenant, {
		primaryId: customer.id,
		duplicateId: duplicate.id,
	});
	assert.equal(merged.duplicate.status, "merged");
	assert.equal(merged.movedPoints, 10);

	const campaign = await crm.createWinbackCampaign(tenant, {
		name: "FE Winback",
		inactiveDays: 30,
		channel: "in-app",
		messageTemplate: "Chao {name}",
	});
	const campaigns = await crm.listWinbackCampaigns(tenant);
	assert.equal(campaigns[0]!.id, campaign.id);
	const result = await crm.runWinbackCampaign(tenant, campaign.id);
	assert.equal(result.campaignId, campaign.id);
	assert.ok(result.sent >= 1, JSON.stringify(result));
	const outreaches = await crm.listWinbackOutreaches(tenant, campaign.id);
	assert.ok(outreaches.total >= 1);
});

test("chain points and voucher wallet through frontend client", async () => {
	const chainId = `fe-chain-${randomUUID().slice(0, 8)}`;
	const configured = await crm.configureChain(tenant, {
		chainId,
		memberTenantIds: [tenant, otherTenant],
	});
	assert.equal(configured.chainId, chainId);
	// Second store consents via its own session (backend call).
	const consent = await api.request(
		"POST",
		`/orgs/${otherTenant}/customers/chains`,
		{
			token: otherOwner.token,
			body: { chainId, memberTenantIds: [tenant, otherTenant] },
		},
	);
	assert.equal(consent.status, 201, JSON.stringify(consent.body));
	const chainCustomer = await crm.createCustomer(tenant, {
		type: "individual",
		name: "FE Chain",
		phone: "0904444004",
	});
	const otherCustomer = await api.request(
		"POST",
		`/orgs/${otherTenant}/customers`,
		{
			token: otherOwner.token,
			body: { type: "individual", name: "FE Chain", phone: "0904444004" },
		},
	);
	assert.equal(otherCustomer.status, 201);
	await crm.adjustPoints(tenant, chainCustomer.id, {
		points: 100,
		reference: "fe-chain-grant",
	});
	const chain = await crm.getChain(tenant, chainId);
	assert.equal(chain.chainId, chainId);
	const view = await crm.getChainPoints(tenant, chainCustomer.id, chainId);
	assert.equal(view.totalSpendable, 100);
	const transfer = await crm.transferChainPoints(tenant, chainCustomer.id, {
		chainId,
		toTenantId: otherTenant,
		points: 40,
		reference: "fe-transfer-1",
	});
	assert.equal(transfer.toCustomer.id, otherCustomer.body.data.id);
	const chainSpend = await crm.spendChainPoints(tenant, chainCustomer.id, {
		chainId,
		points: 80,
		reference: "fe-chain-spend",
	});
	assert.equal(chainSpend.vndValue, 80);
	const voucher = await crm.issueChainVoucher(tenant, chainCustomer.id, {
		chainId,
		valueVnd: 30_000,
	});
	const wallet = await crm.getVoucherWallet(tenant, chainCustomer.id, chainId);
	assert.equal(wallet[0]!.id, voucher.id);
	const redeemed = await crm.redeemChainVoucher(
		tenant,
		chainCustomer.id,
		voucher.id,
		chainId,
	);
	assert.equal(redeemed.status, "redeemed");
	const transfers = await crm.listChainTransfers(tenant, chainId);
	assert.ok(transfers.total >= 2);
	const settlement = await crm.getChainSettlement(tenant, chainId);
	assert.equal(settlement.stores.length, 2);
});

test("delete archives the customer", async () => {
	const disposable = await crm.createCustomer(tenant, {
		type: "individual",
		name: "FE Disposable",
		phone: "0904444005",
	});
	const archived = await crm.deleteCustomer(tenant, disposable.id);
	assert.equal(archived.status, "archived");
});
