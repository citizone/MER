/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/growthAi.js");

after(async () => {
	await api.close();
});

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/growthAi.js");
});

test("growthAi client: overview, models seam, prompts, usage, policy", async () => {
	const overview = await lib.getOwnerOverview(owner.tenantId);
	assert.equal(typeof overview.revenueToday, "number");
	assert.equal(typeof overview.pendingActions, "number");

	// Provider seam: registered defaults are deterministic-mock, no real AI call.
	const models = await lib.listAiModels(owner.tenantId);
	assert.equal(models.length, 5);
	assert.ok(models.every((m) => m.provider === "deterministic-mock"));
	const registered = await lib.registerAiModel(owner.tenantId, {
		key: "mer-custom-fe",
		displayName: "Custom FE model",
		capability: "classification",
		costPer1kInputTokens: 10,
		costPer1kOutputTokens: 20,
	});
	assert.equal(registered.provider, "deterministic-mock");
	assert.equal((await lib.listAiModels(owner.tenantId)).length, 6);

	const prompt = await lib.registerPrompt(owner.tenantId, {
		key: "inbox.reply",
		template: "Trả lời khách: {text}",
	});
	assert.equal(prompt.version, 1);
	assert.ok((await lib.listPrompts(owner.tenantId)).length >= 1);

	const summary = await lib.getUsageSummary(owner.tenantId);
	assert.equal(typeof summary.totalCalls, "number");

	const policy = await lib.getAiPolicy(owner.tenantId);
	assert.equal(policy.killSwitch, false);
	const updated = await lib.updateAiPolicy(owner.tenantId, {
		inboxAutomationLevel: "draft",
	});
	assert.equal(updated.inboxAutomationLevel, "draft");
	await lib.updateAiPolicy(owner.tenantId, { inboxAutomationLevel: "suggest" });
});

test("growthAi client: forecast, pricing, actions approve/reject, command, inbox", async () => {
	const run = await lib.runGrowthForecast(owner.tenantId, {
		windowDays: 14,
		horizonDays: 14,
	});
	assert.ok(Array.isArray(run.skus));
	const proposals: any = await lib.createReorderProposals(owner.tenantId, run.id);
	assert.ok(Array.isArray(proposals.created));

	const sim = await lib.simulatePricing(owner.tenantId, {
		sku: "CA-CHA-01",
		currentPrice: 55000,
		costPrice: 40000,
		discountPercent: 30,
	});
	assert.equal(sim.lossBlocked, true);

	// Command drafts an action only when unambiguous; otherwise clarifies.
	const ambiguous: any = await lib.submitGrowthCommand(
		owner.tenantId,
		"nhập thêm hàng đi shop",
	);
	assert.equal(ambiguous.status, "clarification-needed");

	const actions = await lib.listGrowthActions(owner.tenantId);
	assert.equal(typeof actions.total, "number");
	assert.ok(Array.isArray(actions.items));
	const pending = await lib.listGrowthActions(owner.tenantId, "pending");
	assert.ok(pending.items.every((a) => a.status === "pending"));
	if (pending.items[0]) {
		const rejected = await lib.rejectGrowthAction(
			owner.tenantId,
			pending.items[0].id,
			"không cần",
		);
		assert.equal(rejected.status, "rejected");
	}
	await assert.rejects(
		lib.approveGrowthAction(owner.tenantId, "00000000-0000-4000-8000-000000000000"),
		(error: any) => error.status === 404,
	);

	const inbox = await lib.listInboxMessages(owner.tenantId);
	assert.ok(Array.isArray(inbox.items));
});

test("growthAi client: incidents, seasonal events CRUD, error mapping", async () => {
	const incident = await lib.reportAiIncident(owner.tenantId, "FE spotted drift");
	assert.equal(incident.detail, "FE spotted drift");
	const incidents = await lib.listAiIncidents(owner.tenantId);
	assert.ok(incidents.items.some((i) => i.id === incident.id));

	const seeded = await lib.listSeasonalEvents(owner.tenantId);
	assert.ok(seeded.some((e) => e.name === "Tết Nguyên Đán"));
	const created = await lib.createSeasonalEvent(owner.tenantId, {
		name: "Sale FE",
		startDate: "2027-01-01",
		endDate: "2027-01-07",
		upliftFactor: 1.5,
	});
	assert.equal(created.name, "Sale FE");
	await lib.deleteSeasonalEvent(owner.tenantId, created.id);
	assert.ok(
		!(await lib.listSeasonalEvents(owner.tenantId)).some((e) => e.id === created.id),
	);

	await assert.rejects(
		lib.simulatePricing(owner.tenantId, {
			sku: "",
			currentPrice: -1,
			costPrice: -2,
		}),
		(error: any) => error.status >= 400 && typeof error.code === "string",
	);
});
