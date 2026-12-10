import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let biz: TestActor;
const base = (a: TestActor) => `/orgs/${a.tenantId}/growth-ai`;
const req = (a: TestActor, method: string, path: string, body?: unknown) =>
	api.request(method, `${base(a)}${path}`, { token: a.token, body });

after(async () => {
	await api.close();
});

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	staff = await api.createActor(owner.tenantId, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	biz = await api.createActor(api.newTenant(), "owner");
});

test("route matrix: every growth-ai route (72)", async () => {
	const routes = await runRouteMatrix(api, "growth-ai", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 72);
});

test("model registry seam, prompt versioning, usage metering per tenant", async () => {
	const models = await req(biz, "GET", "/models");
	assert.equal(models.status, 200);
	assert.equal(models.body.data.length, 5);
	// External AI providers are a seam: defaults are deterministic-mock.
	assert.ok(models.body.data.every((m: any) => m.provider === "deterministic-mock"));

	const registered = await req(biz, "POST", "/models", {
		key: "mer-custom-1",
		displayName: "Custom classifier",
		capability: "classification",
		costPer1kInputTokens: 10,
		costPer1kOutputTokens: 20,
	});
	assert.equal(registered.status, 201, JSON.stringify(registered.body));
	assert.equal((await req(biz, "GET", "/models")).body.data.length, 6);
	const badModel = await req(biz, "POST", "/models", {
		key: "",
		displayName: "",
		capability: "telepathy",
		costPer1kInputTokens: -1,
		costPer1kOutputTokens: -2,
	});
	assert.ok(badModel.status >= 400 && badModel.status < 500, JSON.stringify(badModel.body));

	const v1 = await req(biz, "POST", "/prompts", {
		key: "inbox.reply",
		template: "Trả lời khách: {text}",
	});
	assert.equal(v1.body.data.version, 1);
	const v2 = await req(biz, "POST", "/prompts", {
		key: "inbox.reply",
		template: "Trả lời lịch sự: {text}",
	});
	assert.equal(v2.body.data.version, 2);
	assert.ok((await req(biz, "GET", "/prompts")).body.data.length >= 2);

	const usage = await req(biz, "POST", "/usage", {
		modelKey: "mer-nl-executor",
		operation: "command.parse",
		inputText: "nhập 50 cái CA-CHA-01",
		outputText: "{}",
	});
	assert.equal(usage.body.data.recorded, true);
	const summary = await req(biz, "GET", "/usage/summary");
	assert.equal(summary.body.data.totalCalls, 1);
	assert.ok(summary.body.data.totalCost > 0);
	assert.equal((await req(other, "GET", "/usage/summary")).body.data.totalCalls, 0);
});

test("policy gates: confidence, blocked kinds, kill switch, incidents", async () => {
	const policy = await req(biz, "GET", "/policy");
	assert.equal(policy.body.data.killSwitch, false);
	const draft = {
		kind: "price.change",
		source: "pricing",
		title: "Đổi giá",
		explanation: "test",
		payload: { sku: "X", newPrice: 100 },
		confidence: 0.9,
	};
	const suggested = await req(biz, "POST", "/actions", { ...draft, confidence: 0.3 });
	assert.equal(suggested.status, 201, JSON.stringify(suggested.body));
	assert.equal(suggested.body.data.status, "suggested");
	assert.equal(suggested.body.data.executable, false);
	const approveSuggested = await req(
		biz,
		"POST",
		`/actions/${suggested.body.data.id}/approve`,
		{},
	);
	assert.ok(approveSuggested.status >= 400 && approveSuggested.status < 500);
	assert.equal(approveSuggested.body.error.code, "ACTION_NOT_PENDING");

	await req(biz, "PUT", "/policy", { blockedKinds: ["price.change"] });
	const blocked = await req(biz, "POST", "/actions", draft);
	assert.ok(blocked.status >= 400);
	assert.equal(blocked.body.error.code, "ACTION_KIND_BLOCKED");

	await req(biz, "PUT", "/policy", { blockedKinds: [], killSwitch: true });
	const killed = await req(biz, "POST", "/actions", draft);
	assert.ok(killed.status >= 400);
	assert.equal(killed.body.error.code, "AI_DISABLED_FOR_TENANT");
	// Restore for later tests.
	await req(biz, "PUT", "/policy", { killSwitch: false });
	assert.equal((await req(biz, "GET", "/policy")).body.data.killSwitch, false);

	const incident = await req(biz, "POST", "/incidents", { detail: "Operator spotted drift" });
	assert.equal(incident.status, 201, JSON.stringify(incident.body));
	const incidents = await req(biz, "GET", "/incidents?page=1&pageSize=20");
	assert.ok(incidents.body.data.total >= 3);
	assert.ok(incidents.body.data.items.some((i: any) => i.kind === "kill-switch-blocked"));
	assert.equal(incidents.body.data.items[0].detail, "Operator spotted drift", "newest first");

	const badPolicy = await req(biz, "PUT", "/policy", { minConfidenceToExecute: 7 });
	assert.ok(badPolicy.status >= 400 && badPolicy.status < 500, JSON.stringify(badPolicy.body));
});

test("action queue: create/get/list filters/pagination, reject, approve executes once", async () => {
	const manual = await req(biz, "POST", "/actions", {
		kind: "price.change",
		source: "pricing",
		title: "Đổi giá thủ công",
		explanation: "test",
		payload: { sku: "CHA-CA", newPrice: 99000 },
		confidence: 0.95,
		actorId: "spoofed-actor",
	});
	assert.equal(manual.status, 201, JSON.stringify(manual.body));
	assert.equal(manual.body.data.status, "pending");
	const id = manual.body.data.id;
	assert.equal((await req(biz, "GET", `/actions/${id}`)).body.data.id, id);
	assert.equal((await req(biz, "GET", `/actions/${randomUUID()}`)).status, 404);

	const pending = await req(biz, "GET", "/actions?status=pending&page=1&pageSize=2");
	assert.ok(pending.body.data.items.every((a: any) => a.status === "pending"));
	assert.ok(pending.body.data.total >= 1);
	const byKind = await req(biz, "GET", "/actions?kind=price.change&source=pricing");
	assert.ok(byKind.body.data.items.some((a: any) => a.id === id));

	const rejected = await req(biz, "POST", `/actions/${id}/reject`, {
		note: "không cần",
		actorId: "spoofed-actor",
	});
	assert.equal(rejected.body.data.status, "rejected");
	assert.equal(rejected.body.data.decisionNote, "không cần");
	const approveRejected = await req(biz, "POST", `/actions/${id}/approve`, {});
	assert.ok(approveRejected.status >= 400 && approveRejected.status < 500);

	// Pricing recommendation drafts a pending action; approval executes it.
	const rec = await req(biz, "POST", "/pricing/recommendations", {
		sku: "CA-CHA-01",
		costPrice: 40000,
		currentPrice: 55000,
		targetMarginPct: 0.25,
	});
	assert.equal(rec.status, 201, JSON.stringify(rec.body));
	assert.equal(rec.body.data.action.status, "pending");
	const executed = await req(biz, "POST", `/actions/${rec.body.data.action.id}/approve`, {});
	assert.equal(executed.body.data.status, "executed", JSON.stringify(executed.body));
	// Re-approving an executed action is idempotent: same action, no re-run.
	const approveAgain = await req(biz, "POST", `/actions/${rec.body.data.action.id}/approve`, {});
	assert.equal(approveAgain.status, 201, JSON.stringify(approveAgain.body));
	assert.equal(approveAgain.body.data.id, rec.body.data.action.id);
	assert.equal(approveAgain.body.data.status, "executed");
});

test("commands + inbox: ambiguous clarified, sensitive never auto-sent", async () => {
	const ambiguous = await req(biz, "POST", "/commands", { text: "nhập thêm hàng đi shop" });
	assert.equal(ambiguous.status, 201, JSON.stringify(ambiguous.body));
	assert.equal(ambiguous.body.data.status, "clarification-needed");
	assert.ok(ambiguous.body.data.missing.includes("sku"));
	assert.equal(ambiguous.body.data.action, undefined);
	const empty = await req(biz, "POST", "/commands", { text: "" });
	assert.ok(empty.status >= 400 && empty.status < 500);

	const greeting = await req(biz, "POST", "/inbox/messages", {
		channel: "zalo",
		conversationId: "conv-1",
		text: "xin chào shop",
	});
	assert.equal(greeting.status, 201, JSON.stringify(greeting.body));
	assert.equal(greeting.body.data.intent, "greeting");
	assert.equal(greeting.body.data.status, "drafted");

	await req(biz, "PUT", "/policy", { inboxAutomationLevel: "auto", inboxAutoSendMinConfidence: 0.8 });
	const complaint = await req(biz, "POST", "/inbox/messages", {
		channel: "facebook",
		conversationId: "conv-2",
		text: "hàng bị hỏng, tôi muốn khiếu nại hoàn tiền",
	});
	assert.equal(complaint.body.data.sensitive, true);
	assert.equal(complaint.body.data.status, "queued", "sensitive queues for a human");
	await req(biz, "PUT", "/policy", { inboxAutomationLevel: "suggest" });

	const messages = await req(biz, "GET", "/inbox/messages?page=1&pageSize=10");
	assert.ok(messages.body.data.total >= 2);
	assert.equal(messages.body.data.items[0].conversationId, "conv-2", "newest first");
	const stats = await req(biz, "GET", "/inbox/stats");
	assert.ok(stats.body.data.total >= 2);
});

test("seasonal events CRUD + forecast run/reorder proposals", async () => {
	const seeded = await req(biz, "GET", "/seasonal-events");
	assert.ok(seeded.body.data.some((e: any) => e.name === "Tết Nguyên Đán"));
	const created = await req(biz, "POST", "/seasonal-events", {
		name: "Sale kiểm thử",
		startDate: "2027-01-01",
		endDate: "2027-01-07",
		upliftFactor: 1.5,
	});
	assert.equal(created.status, 201, JSON.stringify(created.body));
	const bad = await req(biz, "POST", "/seasonal-events", {
		name: "",
		startDate: "2027-02-01",
		endDate: "2027-01-01",
		upliftFactor: -1,
	});
	assert.ok(bad.status >= 400 && bad.status < 500);
	assert.equal(
		(await req(biz, "DELETE", `/seasonal-events/${created.body.data.id}`)).status,
		200,
	);
	assert.equal((await req(biz, "DELETE", `/seasonal-events/${randomUUID()}`)).status, 404);

	const run = await req(biz, "POST", "/forecasts/run", { windowDays: 14, horizonDays: 14 });
	assert.equal(run.status, 201, JSON.stringify(run.body));
	assert.ok(Array.isArray(run.body.data.skus));
	assert.equal((await req(biz, "GET", `/forecasts/${run.body.data.id}`)).body.data.id, run.body.data.id);
	assert.equal((await req(biz, "GET", `/forecasts/${randomUUID()}`)).status, 404);
	const proposals = await req(biz, "POST", `/forecasts/${run.body.data.id}/reorder-proposals`, {});
	assert.equal(proposals.status, 201, JSON.stringify(proposals.body));
	assert.ok(Array.isArray(proposals.body.data.created));
	assert.ok(Array.isArray(proposals.body.data.skipped));
});

test("pricing simulate/auto loss guard, transfers + route plan", async () => {
	const loss = await req(biz, "POST", "/pricing/simulate", {
		sku: "CA-CHA-01", currentPrice: 55000, costPrice: 40000, discountPercent: 30,
	});
	assert.equal(loss.body.data.lossBlocked, true);
	const healthy = await req(biz, "POST", "/pricing/simulate", {
		sku: "CA-CHA-01", currentPrice: 55000, costPrice: 40000, discountPercent: 10,
	});
	assert.equal(healthy.body.data.lossBlocked, false);
	const auto = await req(biz, "POST", "/pricing/auto", {
		sku: "CHA-CA", currentPrice: 100000, costPrice: 60000,
		availableStock: 1000, monthlyVolume: 100,
	});
	assert.equal(auto.body.data.discountPercent, 15);
	assert.equal(auto.body.data.action.status, "pending");
	const autoBad = await req(biz, "POST", "/pricing/auto", {
		sku: "", currentPrice: -1, costPrice: -2,
	});
	assert.equal(autoBad.status, 400);

	const transfers = await req(biz, "POST", "/transfers/recommendations", {});
	assert.equal(transfers.status, 201, JSON.stringify(transfers.body));
	assert.ok(Array.isArray(transfers.body.data));
	const plan = await req(biz, "POST", "/delivery/route-plan", {
		depotZone: "Z0",
		stops: [
			{ id: "S1", zone: "Z1" },
			{ id: "S2", zone: "Z2" },
			{ id: "S3", zone: "Z3" },
		],
		zoneDistances: [
			{ from: "Z0", to: "Z1", km: 2, minutes: 6 },
			{ from: "Z0", to: "Z2", km: 9, minutes: 20 },
			{ from: "Z0", to: "Z3", km: 5, minutes: 12 },
			{ from: "Z1", to: "Z2", km: 3, minutes: 8 },
			{ from: "Z1", to: "Z3", km: 8, minutes: 18 },
			{ from: "Z2", to: "Z3", km: 4, minutes: 10 },
		],
	});
	assert.deepEqual([...plan.body.data.orderedStopIds].sort(), ["S1", "S2", "S3"]);
	assert.ok(plan.body.data.totalCost <= plan.body.data.baselineCost);
});

test("offline sync dedupe/conflict, reconciliation, tax checks", async () => {
	const warehouseId = randomUUID();
	const batchBody = {
		deviceId: "POS-TILL-1",
		transactions: [
			{
				clientTxId: "tx-1",
				warehouseId,
				lines: [{ sku: "CA-CHA-01", quantity: 3, unitPrice: 55000 }],
				total: 165000,
				createdOfflineAt: Date.now(),
			},
		],
	};
	const batch = await req(biz, "POST", "/offline/batches", batchBody);
	assert.equal(batch.status, 201, JSON.stringify(batch.body));
	const again = await req(biz, "POST", "/offline/batches", batchBody);
	assert.equal(again.body.data.duplicateTxIds.length, 1, "re-sync is a no-op");
	assert.equal(again.body.data.acceptedTxIds.length, 0);
	const batches = await req(biz, "GET", "/offline/batches?page=1&pageSize=10");
	assert.ok(batches.body.data.total >= 1);
	const conflicts = await req(biz, "GET", "/offline/conflicts?status=open");
	assert.equal(conflicts.status, 200);
	assert.ok(Array.isArray(conflicts.body.data));
	assert.equal(
		(await req(biz, "POST", `/offline/conflicts/${randomUUID()}/resolve`, { resolution: "discard" })).status,
		404,
	);

	const rec = await req(biz, "POST", "/reconciliation/run", {
		statementLines: [
			{ reference: "TT-404", date: Date.now(), amount: 7000000 },
		],
	});
	assert.equal(rec.status, 201, JSON.stringify(rec.body));
	assert.deepEqual(rec.body.data.unmatchedStatementIndexes, [0]);
	const runs = await req(biz, "GET", "/reconciliation/runs");
	assert.ok((runs.body.data.items ?? runs.body.data).length >= 1);

	const badTax = await req(biz, "POST", "/tax/checks", {
		invoiceNumber: "VAT-1", supplierTaxCode: "0312345678",
		totalAmount: 1100000, vatAmount: 150000, vatRate: 0.1,
	});
	assert.equal(badTax.body.data.valid, false);
	assert.ok(badTax.body.data.alerts.some((a: any) => a.kind === "vat-mismatch"));
	const goodTax = await req(biz, "POST", "/tax/checks", {
		invoiceNumber: "VAT-2", supplierTaxCode: "0312345678",
		totalAmount: 1100000, vatAmount: 100000, vatRate: 0.1,
	});
	assert.equal(goodTax.body.data.valid, true);
	assert.equal((await req(biz, "GET", "/tax/alerts")).body.data.length, 1);
});

test("documents intake drafts, CDP refresh/segments/winback guard", async () => {
	const intake = await req(biz, "POST", "/documents/intake", {
		document: {
			documentType: "purchase-invoice",
			invoiceNumber: "HD-1001",
			supplierName: "Supplier CA-CHA-01",
			supplierTaxCode: "0312345678",
			lines: [{ description: "Chả cá thác lác", sku: "CA-CHA-01", quantity: 10, unitPrice: 40000 }],
		},
		warehouseId: randomUUID(),
	});
	assert.ok(intake.status < 500, JSON.stringify(intake.body));
	if (intake.status === 201) {
		assert.equal(intake.body.data.status, "draft");
		const drafts = await req(biz, "GET", "/documents/drafts?page=1&pageSize=10");
		assert.ok(drafts.body.data.items.some((d: any) => d.id === intake.body.data.id));
		assert.equal(
			(await req(biz, "GET", `/documents/drafts/${intake.body.data.id}`)).body.data.id,
			intake.body.data.id,
		);
	}
	assert.equal((await req(biz, "GET", `/documents/drafts/${randomUUID()}`)).status, 404);

	const refreshed = await req(biz, "POST", "/cdp/refresh", {});
	assert.equal(refreshed.status, 201, JSON.stringify(refreshed.body));
	assert.ok(Array.isArray(refreshed.body.data));
	const customers = await req(biz, "GET", "/cdp/customers?page=1&pageSize=10");
	assert.equal(customers.status, 200);
	const segments = await req(biz, "GET", "/cdp/segments");
	assert.ok(Array.isArray(segments.body.data));
	const winbackMissing = await req(biz, "POST", "/cdp/customers/missing-customer/winback-offer", {
		channel: "zalo",
	});
	assert.ok(winbackMissing.status >= 400 && winbackMissing.status < 500);
});

test("partners, benchmarks, owner alerts, social, payments", async () => {
	const app = await req(biz, "POST", "/partners/apps", {
		name: "Đối tác giao vận",
		scopes: ["orders.read"],
	});
	assert.equal(app.status, 201, JSON.stringify(app.body));
	assert.equal(app.body.data.status, "pending");
	const earlyKey = await req(biz, "POST", `/partners/apps/${app.body.data.id}/keys`, {});
	assert.ok(earlyKey.status >= 400);
	assert.equal(earlyKey.body.error.code, "PARTNER_APP_NOT_ACTIVE");
	await req(biz, "POST", `/partners/apps/${app.body.data.id}/review`, { decision: "approve" });
	const issued = await req(biz, "POST", `/partners/apps/${app.body.data.id}/keys`, {});
	assert.ok(issued.body.data.apiKey.startsWith("mer_live_"));
	const allowed = await req(biz, "POST", "/partners/access-check", {
		apiKey: issued.body.data.apiKey, scope: "orders.read",
	});
	assert.equal(allowed.body.data.allowed, true);
	const denied = await req(biz, "POST", "/partners/access-check", {
		apiKey: issued.body.data.apiKey, scope: "payments.write",
	});
	assert.equal(denied.body.data.allowed, false);
	assert.equal((await req(biz, "GET", "/partners/access-log")).body.data.length, 2);
	assert.ok((await req(biz, "GET", "/partners/apps")).body.data.length >= 1);
	await req(biz, "POST", `/partners/apps/${app.body.data.id}/revoke`, {});
	const afterRevoke = await req(biz, "POST", "/partners/access-check", {
		apiKey: issued.body.data.apiKey, scope: "orders.read",
	});
	assert.equal(afterRevoke.body.data.allowed, false);

	// Benchmarks: opt-in + snapshot, small cohort refused, no tenant leak.
	await req(biz, "POST", "/benchmarks/opt-in", { industry: "fnb", sizeBand: "small" });
	await req(biz, "POST", "/benchmarks/snapshots", {
		period: "2026-11", revenue: 100000000, grossMarginPct: 30, inventoryTurnover: 6,
	});
	const report = await req(biz, "GET", "/benchmarks/report?period=2026-11");
	if (report.status === 200) {
		assert.ok(!JSON.stringify(report.body).includes(biz.tenantId));
	} else {
		assert.equal(report.body.error.code, "BENCHMARK_COHORT_TOO_SMALL");
	}
	assert.equal((await req(biz, "DELETE", "/benchmarks/opt-in")).status, 200);
	const notOpted = await req(biz, "GET", "/benchmarks/report?period=2026-11");
	assert.ok(notOpted.status >= 400);

	const overview = await req(biz, "GET", "/owner/overview");
	assert.equal(typeof overview.body.data.revenueToday, "number");
	assert.equal(typeof overview.body.data.pendingActions, "number");
	const rule = await req(biz, "POST", "/owner/alert-rules", {
		metric: "pending-actions", threshold: 0, direction: "above",
	});
	assert.equal(rule.status, 201, JSON.stringify(rule.body));
	assert.ok((await req(biz, "GET", "/owner/alert-rules")).body.data.length >= 1);
	const evaluated = await req(biz, "POST", "/owner/alerts/evaluate", {});
	assert.ok(Array.isArray(evaluated.body.data));
	assert.ok(Array.isArray((await req(biz, "GET", "/owner/alerts")).body.data));
	assert.equal((await req(biz, "DELETE", `/owner/alert-rules/${rule.body.data.id}`)).status, 200);

	const listing = await req(biz, "POST", "/social/listings", {
		sessionId: "LIVE-1", channel: "tiktok", sku: "CA-CHA-01",
		title: "Chả cá thác lác chiên giòn",
	});
	assert.equal(listing.status, 201, JSON.stringify(listing.body));
	const variants = await req(biz, "POST", `/social/listings/${listing.body.data.id}/variants`, { count: 2 });
	assert.equal(variants.body.data.length, 2);
	const publishEarly = await req(biz, "POST", `/social/variants/${variants.body.data[0].id}/publish`, {});
	assert.ok(publishEarly.status >= 400);
	assert.equal(publishEarly.body.error.code, "SOCIAL_VARIANT_NOT_APPROVED");
	await req(biz, "POST", `/social/variants/${variants.body.data[0].id}/approve`, {});
	const published = await req(biz, "POST", `/social/variants/${variants.body.data[0].id}/publish`, {});
	assert.ok(published.body.data.action, JSON.stringify(published.body));
	await req(biz, "POST", "/social/attributions", {
		listingId: listing.body.data.id, orderId: randomUUID(), amount: 110000,
	});
	const performance = await req(biz, "GET", "/social/performance");
	assert.equal(performance.body.data[0].attributedRevenue, 110000);

	const qr = await req(biz, "POST", "/payments/qr", { orderId: "ORD-1", amount: 500000 });
	assert.ok(qr.body.data.qrPayload.includes("ORD-1"));
	assert.equal(qr.body.data.status, "pending");
	const card = await req(biz, "POST", "/payments/qr", {
		orderId: "ORD-2", amount: 100000, cardNumber: "4111111111111111",
	});
	assert.ok(card.status >= 400);
	assert.equal(card.body.error.code, "SENSITIVE_PAYMENT_DATA");
	const quote = await req(biz, "POST", "/payments/installments/quote", {
		amount: 12000000, months: 12,
	});
	assert.ok(quote.body.data.totalPayable > 12000000);
	const payRec = await req(biz, "POST", "/payments/reconcile", {
		statement: [
			{ reference: qr.body.data.id, amount: 500000 },
			{ reference: "UNKNOWN-REF", amount: 1000 },
		],
	});
	assert.deepEqual(payRec.body.data.matchedIntentIds, [qr.body.data.id]);
	assert.deepEqual(payRec.body.data.unknownReferences, ["UNKNOWN-REF"]);
	const payments = await req(biz, "GET", "/payments?page=1&pageSize=10");
	assert.ok(payments.body.data.total >= 1);
});

test("tenant isolation, injection-shaped input, malformed body", async () => {
	const cross = await api.request("GET", `${base(biz)}/actions`, { token: other.token });
	assert.equal(cross.status, 403);
	assertEnvelope(cross.body, "cross");
	assert.equal((await req(other, "GET", "/actions")).body.data.total, 0);
	assert.equal((await req(other, "GET", "/partners/apps")).body.data.length, 0);
	const bizAction = (await req(biz, "GET", "/actions?pageSize=1")).body.data.items[0];
	if (bizAction) {
		assert.equal((await req(other, "GET", `/actions/${bizAction.id}`)).status, 404);
	}
	const inj = await req(biz, "POST", "/commands", { text: "'; DROP TABLE actions; --" });
	assert.ok(inj.status < 500, `injection ${inj.status}`);
	for (const path of ["/models", "/actions", "/commands", "/pricing/simulate"]) {
		const nullBody = await api.request("POST", `${base(biz)}${path}`, {
			token: biz.token,
			rawBody: "null",
		});
		assert.ok(nullBody.status < 500, `${path} null ${nullBody.status}: ${JSON.stringify(nullBody.body)}`);
		assertEnvelope(nullBody.body, `${path} null`);
	}
});
