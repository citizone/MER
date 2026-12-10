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
let parentId: string;
let childId: string;
const base = () => `/orgs/${tenant}/companies`;

async function createCompany(code: string, extra: object = {}) {
	const res = await api.request("POST", base(), {
		token: owner.token,
		body: { code, name: `Company ${code}`, ...extra },
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	return res.body.data;
}

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	otherOwner = await api.createActor(api.newTenant(), "owner");
});

after(async () => {
	await api.close();
});

test("route matrix: every multi-company route", async () => {
	const routes = await runRouteMatrix(api, "multi-company", {
		owner,
		staff,
		otherTenantOwner: otherOwner,
	});
	assert.equal(routes.length, 15);
});

test("company registry lifecycle: create, duplicate, parent, update, subsidiaries", async () => {
	const parent = await createCompany("parent-co", { taxCode: "0101234567" });
	parentId = parent.id;
	assert.equal(parent.code, "PARENT-CO", "code normalized upper-case");
	assert.equal(parent.status, "active");
	assert.equal(parent.tenantId, tenant);

	const duplicate = await api.request("POST", base(), {
		token: owner.token,
		body: { code: "parent-co", name: "Duplicate" },
	});
	assert.equal(duplicate.status, 409);
	assert.equal(duplicate.body.error.code, "COMPANY_CODE_TAKEN");

	const child = await createCompany("child-co", { parentCompanyId: parentId });
	childId = child.id;
	const orphan = await api.request("POST", base(), {
		token: owner.token,
		body: { code: "orphan", name: "Orphan", parentCompanyId: randomUUID() },
	});
	assert.equal(orphan.status, 404);

	const got = await api.request("GET", `${base()}/${childId}`, {
		token: owner.token,
	});
	assert.equal(got.body.data.parentCompanyId, parentId);

	const subsidiaries = await api.request(
		"GET",
		`${base()}/${parentId}/subsidiaries`,
		{ token: owner.token },
	);
	assert.deepEqual(
		subsidiaries.body.data.map((c: any) => c.id),
		[childId],
	);

	const updated = await api.request("PATCH", `${base()}/${childId}`, {
		token: owner.token,
		body: { name: "Child Renamed", status: "inactive" },
	});
	assert.equal(updated.body.data.name, "Child Renamed");
	assert.equal(updated.body.data.status, "inactive");

	const selfParent = await api.request("PATCH", `${base()}/${childId}`, {
		token: owner.token,
		body: { parentCompanyId: childId },
	});
	assert.equal(selfParent.status, 400);
	assert.equal(selfParent.body.error.code, "COMPANY_PARENT_SELF");

	// Restore for later tests.
	await api.request("PATCH", `${base()}/${childId}`, {
		token: owner.token,
		body: { status: "active" },
	});
});

test("list companies: newest-first, filters, pagination, validation", async () => {
	await createCompany("third-co");
	const list = await api.request("GET", `${base()}?page=1&pageSize=2`, {
		token: owner.token,
	});
	assert.equal(list.status, 200);
	assertEnvelope(list.body, "companies");
	assert.ok(list.body.data.total >= 3);
	assert.equal(list.body.data.items.length, 2);
	assert.ok(
		list.body.data.items[0].createdAt >= list.body.data.items[1].createdAt,
		"newest first",
	);
	const active = await api.request("GET", `${base()}?status=active`, {
		token: owner.token,
	});
	assert.ok(active.body.data.items.every((c: any) => c.status === "active"));
	const children = await api.request(
		"GET",
		`${base()}?parentCompanyId=${parentId}`,
		{ token: owner.token },
	);
	assert.deepEqual(
		children.body.data.items.map((c: any) => c.id),
		[childId],
	);

	for (const body of [
		{},
		null,
		{ code: "", name: "x" },
		{ code: 42, name: "x" },
		{ code: "ok-code", name: "" },
		{ code: "ok-code", name: null },
		{ code: "x".repeat(5000), name: "x" },
	]) {
		const res = await api.request("POST", base(), {
			token: owner.token,
			body,
		});
		assert.ok(
			res.status >= 400 && res.status < 500,
			`${JSON.stringify(body)?.slice(0, 50)} -> ${res.status}`,
		);
	}
	for (const patch of [{ status: "gone" }, { name: "" }, { taxCode: 42 }]) {
		const res = await api.request("PATCH", `${base()}/${childId}`, {
			token: owner.token,
			body: patch,
		});
		assert.ok(res.status >= 400 && res.status < 500, JSON.stringify(patch));
	}
	const missing = await api.request("GET", `${base()}/${randomUUID()}`, {
		token: owner.token,
	});
	assert.equal(missing.status, 404);
	assert.equal(missing.body.error.code, "COMPANY_NOT_FOUND");
	const malformed = await api.request("GET", `${base()}/nope`, {
		token: owner.token,
	});
	assert.equal(malformed.status, 400);
});

test("intercompany transactions, points settlement idempotency, matching", async () => {
	const tx = await api.request("POST", `${base()}/intercompany-transactions`, {
		token: owner.token,
		body: {
			fromCompanyId: parentId,
			toCompanyId: childId,
			type: "sale",
			amount: 5_000_000,
			reference: "IC-1",
			actorId: "spoofed",
		},
	});
	assert.equal(tx.status, 201, JSON.stringify(tx.body));
	assert.equal(tx.body.data.createdBy, owner.accountId, "session actor wins");
	assert.match(tx.body.data.mirrorNote, /mirror/);

	// Mirror transaction enables two-sided matching.
	const mirror = await api.request(
		"POST",
		`${base()}/intercompany-transactions`,
		{
			token: owner.token,
			body: {
				fromCompanyId: childId,
				toCompanyId: parentId,
				type: "sale",
				amount: 5_000_000,
				reference: "IC-1",
			},
		},
	);
	assert.equal(mirror.status, 201);
	const matching = await api.request("GET", `${base()}/intercompany-matching`, {
		token: owner.token,
	});
	assert.equal(matching.status, 200);
	assert.ok(matching.body.data.matchedCount >= 1);

	for (const body of [
		{ fromCompanyId: parentId, toCompanyId: parentId, type: "sale", amount: 1 },
		{ fromCompanyId: parentId, toCompanyId: childId, type: "bogus", amount: 1 },
		{ fromCompanyId: parentId, toCompanyId: childId, type: "sale", amount: 0 },
		{ fromCompanyId: parentId, toCompanyId: childId, type: "sale", amount: -5 },
		{ fromCompanyId: parentId, toCompanyId: childId, type: "sale", amount: 1.5 },
		{ fromCompanyId: parentId, toCompanyId: childId, type: "sale", amount: "100" },
		{ fromCompanyId: randomUUID(), toCompanyId: childId, type: "sale", amount: 1 },
		null,
	]) {
		const res = await api.request("POST", `${base()}/intercompany-transactions`, {
			token: owner.token,
			body,
		});
		assert.ok(
			res.status >= 400 && res.status < 500,
			`${JSON.stringify(body)?.slice(0, 60)} -> ${res.status}`,
		);
	}

	const list = await api.request(
		"GET",
		`${base()}/intercompany-transactions?type=sale&fromCompanyId=${parentId}`,
		{ token: owner.token },
	);
	assert.ok(list.body.data.items.length >= 1);
	assert.ok(
		list.body.data.items.every(
			(t: any) => t.type === "sale" && t.fromCompanyId === parentId,
		),
	);

	const settlementBody = {
		chainId: "chain-1",
		fromCompanyId: parentId,
		toCompanyId: childId,
		netPoints: -120,
		pointsToVnd: 1000,
	};
	const settlement = await api.request("POST", `${base()}/points-settlements`, {
		token: owner.token,
		body: settlementBody,
	});
	assert.equal(settlement.status, 201);
	assert.equal(settlement.body.data.amount, 120_000);
	const replay = await api.request("POST", `${base()}/points-settlements`, {
		token: owner.token,
		body: settlementBody,
	});
	assert.equal(replay.body.data.id, settlement.body.data.id, "idempotent");
	for (const body of [
		{ ...settlementBody, netPoints: 0 },
		{ ...settlementBody, netPoints: 1.5 },
		{ ...settlementBody, pointsToVnd: 0 },
		{ ...settlementBody, chainId: "" },
	]) {
		const res = await api.request("POST", `${base()}/points-settlements`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, JSON.stringify(body));
	}
});

test("consolidation is own-books only; realtime view aggregates", async () => {
	const own = await api.request("POST", `${base()}/consolidation`, {
		token: owner.token,
		body: { orgIds: [tenant] },
	});
	assert.equal(own.status, 201, JSON.stringify(own.body));
	assert.deepEqual(own.body.data.orgIds, [tenant]);
	assert.equal(typeof own.body.data.balanced, "boolean");
	assert.ok(Array.isArray(own.body.data.rows));

	const foreign = await api.request("POST", `${base()}/consolidation`, {
		token: owner.token,
		body: { orgIds: [otherOwner.tenantId] },
	});
	assert.equal(foreign.status, 403);
	assert.equal(foreign.body.error.code, "CONSOLIDATION_ORG_FORBIDDEN");

	for (const body of [{}, { orgIds: [] }, { orgIds: "x" }, null]) {
		const res = await api.request("POST", `${base()}/consolidation`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, JSON.stringify(body));
	}

	const realtime = await api.request("POST", `${base()}/consolidated-realtime`, {
		token: owner.token,
		body: {},
	});
	assert.equal(realtime.status, 201);
	assert.ok(realtime.body.data.companyCount >= 3);
	assert.ok(Array.isArray(realtime.body.data.perCompany));
	const parentRow = realtime.body.data.perCompany.find(
		(c: any) => c.companyId === parentId,
	);
	assert.ok(parentRow.intercompanyOut >= 5_000_000);
	const foreignRealtime = await api.request(
		"POST",
		`${base()}/consolidated-realtime`,
		{ token: owner.token, body: { orgIds: [otherOwner.tenantId] } },
	);
	assert.equal(foreignRealtime.status, 403);
});

test("accountant grants lifecycle and portfolio, tenant isolation", async () => {
	const accountantId = `acct-${randomUUID().slice(0, 8)}`;
	const grant = await api.request("POST", `${base()}/accountant-grants`, {
		token: owner.token,
		body: { accountantId, companyId: childId, role: "preparer" },
	});
	assert.equal(grant.status, 201, JSON.stringify(grant.body));
	assert.equal(grant.body.data.status, "active");
	assert.equal(grant.body.data.grantedBy, owner.accountId);

	// Re-grant updates role instead of duplicating.
	const regrant = await api.request("POST", `${base()}/accountant-grants`, {
		token: owner.token,
		body: { accountantId, companyId: childId, role: "approver" },
	});
	assert.equal(regrant.body.data.id, grant.body.data.id);
	assert.equal(regrant.body.data.role, "approver");

	const grants = await api.request("GET", `${base()}/accountant-grants`, {
		token: owner.token,
	});
	assert.equal(
		grants.body.data.filter((g: any) => g.id === grant.body.data.id).length,
		1,
	);

	const portfolio = await api.request(
		"GET",
		`${base()}/accountant-portfolio?accountantId=${accountantId}`,
		{ token: owner.token },
	);
	assert.equal(portfolio.body.data.companies.length, 1);
	assert.equal(portfolio.body.data.companies[0].companyId, childId);

	for (const body of [
		{},
		null,
		{ accountantId, companyId: childId, role: "owner" },
		{ accountantId, companyId: randomUUID(), role: "viewer" },
		{ accountantId: "", companyId: childId, role: "viewer" },
	]) {
		const res = await api.request("POST", `${base()}/accountant-grants`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, JSON.stringify(body));
	}

	const revoked = await api.request(
		"POST",
		`${base()}/accountant-grants/${grant.body.data.id}/revoke`,
		{ token: owner.token, body: {} },
	);
	assert.equal(revoked.body.data.status, "revoked");
	assert.ok(revoked.body.data.revokedAt > 0);
	const afterRevoke = await api.request(
		"GET",
		`${base()}/accountant-portfolio?accountantId=${accountantId}`,
		{ token: owner.token },
	);
	assert.equal(afterRevoke.body.data.companies.length, 0);

	const missing = await api.request(
		"POST",
		`${base()}/accountant-grants/${randomUUID()}/revoke`,
		{ token: owner.token, body: {} },
	);
	assert.equal(missing.status, 404);

	// Other tenant cannot see this registry.
	const cross = await api.request("GET", base(), { token: otherOwner.token });
	assert.equal(cross.status, 403);
	const otherList = await api.request(
		"GET",
		`/orgs/${otherOwner.tenantId}/companies`,
		{ token: otherOwner.token },
	);
	assert.ok(
		otherList.body.data.items.every((c: any) => c.tenantId !== tenant),
	);
});
