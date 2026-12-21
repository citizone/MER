import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/audit.js");

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/audit.js");
	// Seed real audit events through the backend API.
	for (let i = 0; i < 2; i++) {
		const res = await api.request("POST", `/orgs/${tenant}/user-accounts/invite`, {
			token: owner.token,
			body: {
				email: `fe-audit-${i}-${randomUUID().slice(0, 6)}@mer.test`,
				displayName: `FE Audit ${i}`,
			},
		});
		assert.ok(res.status < 300, JSON.stringify(res.body));
	}
});

after(async () => {
	await api.close();
});

test("queryAuditLogs maps page envelope and filters", async () => {
	assert.equal(lib.auditOrgId(), tenant);
	const page = await lib.queryAuditLogs(tenant, {}, 1, 2);
	assert.equal(page.items.length, 2);
	assert.ok(page.total >= 2);
	assert.equal(page.page, 1);
	assert.equal(page.pageSize, 2);
	assert.ok(page.items[0]!.timestamp >= page.items[1]!.timestamp);
	const filtered = await lib.queryAuditLogs(tenant, {
		action: "user-account.invited",
		actorId: owner.accountId,
	});
	assert.ok(filtered.total >= 2);
	assert.ok(
		filtered.items.every(
			(e) => e.action === "user-account.invited" && e.actorId === owner.accountId,
		),
	);
	const none = await lib.queryAuditLogs(tenant, { action: "no.such.action" });
	assert.equal(none.total, 0);
	assert.deepEqual(none.items, []);
});

test("getAuditEvent, listAuditAlerts, getUserTimeline", async () => {
	const page = await lib.queryAuditLogs(tenant, {}, 1, 1);
	const event = await lib.getAuditEvent(tenant, page.items[0]!.id);
	assert.equal(event.id, page.items[0]!.id);
	assert.equal(event.tenantId, tenant);
	assert.match(event.hash, /^[0-9a-f]{64}$/);

	await assert.rejects(
		() => lib.getAuditEvent(tenant, randomUUID()),
		(err: any) => err.status === 404 && err.code === "AUDIT_EVENT_NOT_FOUND",
	);

	const alerts = await lib.listAuditAlerts(tenant, 1, 20);
	assert.ok(Array.isArray(alerts.items));
	assert.ok(alerts.items.every((a) => a.tenantId === tenant));

	const timeline = await lib.getUserTimeline(tenant, owner.accountId, 1, 5);
	assert.ok(timeline.total >= 2);
	assert.ok(timeline.items.every((e) => e.actorId === owner.accountId));

	// Cross-tenant reads surface the API error, not empty data.
	await assert.rejects(
		() => lib.queryAuditLogs(api.newTenant()),
		(err: any) => err.status === 403,
	);
});
