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
let lib: typeof import("../../../../frontend/src/lib/mer/companies.js");

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/companies.js");
});

after(async () => {
	await api.close();
});

test("company CRUD through frontend client", async () => {
	assert.equal(lib.companiesOrgId(), tenant);
	const parent = await lib.registerCompany(tenant, {
		code: "fe-parent",
		name: "FE Parent",
		taxCode: "0109999999",
	});
	assert.equal(parent.code, "FE-PARENT");
	const child = await lib.registerCompany(tenant, {
		code: "fe-child",
		name: "FE Child",
		parentCompanyId: parent.id,
	});
	const got = await lib.getCompany(tenant, child.id);
	assert.equal(got.parentCompanyId, parent.id);
	const updated = await lib.updateCompany(tenant, child.id, {
		name: "FE Child 2",
		status: "inactive",
	});
	assert.equal(updated.name, "FE Child 2");
	assert.equal(updated.status, "inactive");
	await lib.updateCompany(tenant, child.id, { status: "active" });

	const page = await lib.listCompanies(tenant, { status: "active" }, 1, 10);
	assert.ok(page.total >= 2);
	assert.ok(page.items.every((c) => c.status === "active"));
	const subsidiaries = await lib.listSubsidiaries(tenant, parent.id);
	assert.deepEqual(subsidiaries.map((c) => c.id), [child.id]);

	await assert.rejects(
		() => lib.registerCompany(tenant, { code: "fe-parent", name: "Dup" }),
		(err: any) => err.status === 409 && err.code === "COMPANY_CODE_TAKEN",
	);
	await assert.rejects(
		() => lib.getCompany(tenant, randomUUID()),
		(err: any) => err.status === 404,
	);
	// Keep ids for the next test via closure on the module object.
	(lib as any).__parentId = parent.id;
	(lib as any).__childId = child.id;
});

test("intercompany, consolidation, grants through frontend client", async () => {
	const parentId = (lib as any).__parentId as string;
	const childId = (lib as any).__childId as string;
	const tx = await lib.recordIntercompanyTransaction(tenant, {
		fromCompanyId: parentId,
		toCompanyId: childId,
		type: "service",
		amount: 2_000_000,
		reference: "FE-IC-1",
	});
	assert.equal(tx.amount, 2_000_000);
	await lib.recordIntercompanyTransaction(tenant, {
		fromCompanyId: childId,
		toCompanyId: parentId,
		type: "service",
		amount: 2_000_000,
		reference: "FE-IC-1",
	});
	const list = await lib.listIntercompanyTransactions(
		tenant,
		{ type: "service" },
		1,
		10,
	);
	assert.ok(list.total >= 2);

	const settlement = await lib.recordPointsSettlement(tenant, {
		chainId: "fe-chain",
		fromCompanyId: parentId,
		toCompanyId: childId,
		netPoints: 50,
		pointsToVnd: 2000,
	});
	assert.equal(settlement.amount, 100_000);

	const report = await lib.consolidate(tenant, [tenant]);
	assert.deepEqual(report.orgIds, [tenant]);
	await assert.rejects(
		() => lib.consolidate(tenant, [api.newTenant()]),
		(err: any) => err.status === 403,
	);

	const realtime = await lib.consolidatedRealtime(tenant);
	assert.ok(realtime.companyCount >= 2);
	const matching = await lib.intercompanyMatching(tenant);
	assert.ok(matching.matchedCount >= 1);

	const accountantId = `fe-acct-${randomUUID().slice(0, 6)}`;
	const grant = await lib.grantAccountantAccess(tenant, {
		accountantId,
		companyId: childId,
		role: "viewer",
	});
	assert.equal(grant.status, "active");
	const grants = await lib.listAccountantGrants(tenant);
	assert.ok(grants.some((g) => g.id === grant.id));
	const portfolio = await lib.accountantPortfolio(tenant, accountantId);
	assert.equal(portfolio.companies.length, 1);
	const revoked = await lib.revokeAccountantAccess(tenant, grant.id);
	assert.equal(revoked.status, "revoked");
});
