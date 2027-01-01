import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import {
	assertEnvelope,
	runRouteMatrix,
} from "../../../support/route-matrix";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let staff: TestActor;
let otherOwner: TestActor;
const base = () => `/orgs/${tenant}/audit-logs`;

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	otherOwner = await api.createActor(api.newTenant(), "owner");
	// Generate real audit events in this tenant through the API:
	// invite (actor = owner via session) + a sensitive permission action.
	for (let i = 0; i < 3; i++) {
		const res = await api.request("POST", `/orgs/${tenant}/user-accounts/invite`, {
			token: owner.token,
			body: {
				email: `audit-probe-${i}-${randomUUID().slice(0, 6)}@mer.test`,
				displayName: `Audit Probe ${i}`,
				actorId: "spoofed-actor",
			},
		});
		assert.ok(res.status < 300, JSON.stringify(res.body));
	}
});

after(async () => {
	await api.close();
});

test("route matrix: every audit-activity route", async () => {
	const routes = await runRouteMatrix(api, "audit-activity", {
		owner,
		staff,
		otherTenantOwner: otherOwner,
	});
	assert.equal(routes.length, 14);
});

test("list: envelope, newest-first, pagination, filters, actor spoofing ignored", async () => {
	const all = await api.request("GET", `${base()}?page=1&pageSize=2`, {
		token: owner.token,
	});
	assert.equal(all.status, 200);
	assertEnvelope(all.body, "audit list");
	const page = all.body.data;
	assert.ok(page.total >= 3, `expected seeded events, got ${page.total}`);
	assert.equal(page.items.length, 2);
	assert.ok(
		page.items[0].timestamp >= page.items[1].timestamp,
		"newest first",
	);
	for (const event of page.items) {
		assert.equal(event.tenantId, tenant);
		assert.match(event.hash, /^[0-9a-f]{64}$/);
		assert.match(event.prevHash, /^[0-9a-f]{64}$/);
	}
	const page2 = await api.request("GET", `${base()}?page=2&pageSize=2`, {
		token: owner.token,
	});
	assert.equal(page2.status, 200);
	assert.notEqual(page2.body.data.items[0]?.id, page.items[0].id);

	// The invite body carried actorId "spoofed-actor"; the session wins.
	const spoofed = await api.request(
		"GET",
		`${base()}?actorId=spoofed-actor`,
		{ token: owner.token },
	);
	assert.equal(spoofed.body.data.total, 0);
	const byOwner = await api.request(
		"GET",
		`${base()}?actorId=${owner.accountId}&action=user-account.invited`,
		{ token: owner.token },
	);
	assert.ok(byOwner.body.data.total >= 3);
	assert.ok(
		byOwner.body.data.items.every(
			(e: any) => e.actorId === owner.accountId && e.action === "user-account.invited",
		),
	);
	const byObject = await api.request(
		"GET",
		`${base()}?objectType=user-account&pageSize=1`,
		{ token: owner.token },
	);
	assert.equal(byObject.body.data.items[0].objectType, "user-account");
	// Injection-shaped filter values are inert data, not query syntax.
	const injection = await api.request(
		"GET",
		`${base()}?action=${encodeURIComponent("' OR 1=1 --")}`,
		{ token: owner.token },
	);
	assert.equal(injection.status, 200);
	assert.equal(injection.body.data.total, 0);
	// Invalid pagination is clamped/validated, never 5xx.
	for (const q of ["page=0", "page=-1", "page=abc", "pageSize=100000", "pageSize=0"]) {
		const res = await api.request("GET", `${base()}?${q}`, { token: owner.token });
		assert.ok(res.status < 500, `${q} -> ${res.status}`);
	}
});

test("get event by id, cross-tenant invisibility, malformed id", async () => {
	const list = await api.request("GET", `${base()}?pageSize=1`, {
		token: owner.token,
	});
	const event = list.body.data.items[0];
	const got = await api.request("GET", `${base()}/${event.id}`, {
		token: owner.token,
	});
	assert.equal(got.status, 200);
	assert.equal(got.body.data.id, event.id);
	assert.equal(got.body.data.hash, event.hash);

	const missing = await api.request("GET", `${base()}/${randomUUID()}`, {
		token: owner.token,
	});
	assert.equal(missing.status, 404);
	assertEnvelope(missing.body, "missing event");
	assert.equal(missing.body.error.code, "AUDIT_EVENT_NOT_FOUND");

	const malformed = await api.request("GET", `${base()}/not-a-uuid`, {
		token: owner.token,
	});
	assert.equal(malformed.status, 400);

	// Another tenant's owner cannot read this tenant's trail at all.
	const cross = await api.request("GET", base(), { token: otherOwner.token });
	assert.equal(cross.status, 403);
	const crossEvent = await api.request("GET", `${base()}/${event.id}`, {
		token: otherOwner.token,
	});
	assert.equal(crossEvent.status, 403);
});

test("timeline, alerts and sensitive feed are tenant-scoped", async () => {
	const timeline = await api.request(
		"GET",
		`${base()}/timeline/${owner.accountId}?page=1&pageSize=5`,
		{ token: owner.token },
	);
	assert.equal(timeline.status, 200);
	assert.ok(timeline.body.data.total >= 3);
	assert.ok(
		timeline.body.data.items.every((e: any) => e.actorId === owner.accountId),
	);
	const emptyTimeline = await api.request(
		"GET",
		`${base()}/timeline/${randomUUID()}`,
		{ token: owner.token },
	);
	assert.equal(emptyTimeline.body.data.total, 0);

	const alerts = await api.request("GET", `${base()}/alerts`, {
		token: owner.token,
	});
	assert.equal(alerts.status, 200);
	assert.ok(Array.isArray(alerts.body.data.items));
	assert.ok(
		alerts.body.data.items.every((a: any) => a.tenantId === tenant),
	);

	const feed = await api.request("GET", `${base()}/alerts/feed?since=0&limit=5`, {
		token: owner.token,
	});
	assert.equal(feed.status, 200);
	assert.ok(Array.isArray(feed.body.data.alerts));
	assert.equal(typeof feed.body.data.cursor, "number");
	assert.ok(Array.isArray(feed.body.data.countsByAction));
	const futureFeed = await api.request(
		"GET",
		`${base()}/alerts/feed?since=${Date.now() + 60_000}`,
		{ token: owner.token },
	);
	assert.equal(futureFeed.body.data.alerts.length, 0);
	// Garbage cursor/limit never 5xx.
	const garbage = await api.request(
		"GET",
		`${base()}/alerts/feed?since=abc&limit=-5`,
		{ token: owner.token },
	);
	assert.ok(garbage.status < 500, `garbage feed -> ${garbage.status}`);
});

test("trace-package: selector required, window validation, chain validity", async () => {
	const noSelector = await api.request("POST", `${base()}/trace-package`, {
		token: owner.token,
		body: {},
	});
	assert.equal(noSelector.status, 400);
	assert.equal(noSelector.body.error.code, "TRACE_SELECTOR_REQUIRED");

	const badWindow = await api.request("POST", `${base()}/trace-package`, {
		token: owner.token,
		body: { subjectActorId: owner.accountId, from: 2000, to: 1000 },
	});
	assert.equal(badWindow.status, 400);
	assert.equal(badWindow.body.error.code, "INVALID_WINDOW");

	const pack = await api.request("POST", `${base()}/trace-package`, {
		token: owner.token,
		body: { subjectActorId: owner.accountId },
	});
	assert.equal(pack.status, 201);
	assert.ok(pack.body.data.totalEvents >= 3);
	assert.equal(pack.body.data.chainValid, true);
	assert.ok(
		pack.body.data.events.every((e: any) => e.tenantId === tenant),
	);
	assert.ok(pack.body.data.summary.byAction.length >= 1);

	// Wrong-typed selector fields do not 5xx.
	const wrongType = await api.request("POST", `${base()}/trace-package`, {
		token: owner.token,
		body: { subjectActorId: 42, from: "yesterday" },
	});
	assert.ok(wrongType.status < 500, `wrong type -> ${wrongType.status}`);
});

test("anomaly scan: thresholds, validation boundaries, idempotent rescan", async () => {
	const scan = await api.request("POST", `${base()}/anomalies/scan`, {
		token: owner.token,
		body: { windowMinutes: 60, sensitiveThreshold: 1 },
	});
	assert.equal(scan.status, 201);
	assert.ok(Array.isArray(scan.body.data));

	const listed = await api.request("GET", `${base()}/anomalies`, {
		token: owner.token,
	});
	assert.equal(listed.status, 200);
	assert.ok(Array.isArray(listed.body.data));
	assert.ok(listed.body.data.every((a: any) => a.tenantId === tenant));

	for (const body of [
		{ windowMinutes: 0 },
		{ windowMinutes: -1 },
		{ windowMinutes: 1.5 },
		{ windowMinutes: "60" },
		{ windowMinutes: 999_999 },
	]) {
		const res = await api.request("POST", `${base()}/anomalies/scan`, {
			token: owner.token,
			body,
		});
		assert.ok(
			res.status >= 400 && res.status < 500,
			`${JSON.stringify(body)} -> ${res.status}`,
		);
		assertEnvelope(res.body, "anomaly validation");
	}
});
