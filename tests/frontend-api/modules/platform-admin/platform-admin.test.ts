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
let platform: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/platformAdmin.js");
const state: { tenantId?: string } = {};

before(async () => {
	api = await bootTestApi();
	// Platform-scope session (no product issuance route yet — seam):
	// promote the harness session row to the reserved platform scope.
	platform = await api.createActor("platform", "owner");
	for (const row of api.db.sessions.values()) {
		if (row.account_id === platform.accountId)
			row.permissions = [
				"platform.tenants.read",
				"platform.tenants.manage",
				"platform.support.manage",
				"platform-admin.branding.read",
				"platform-admin.support.consent",
			];
	}
	wireFrontendClient(api, platform);
	lib = await import("../../../../frontend/src/lib/mer/platformAdmin.js");
});

after(async () => {
	await api.close();
});

test("provision, list, get, suspend/activate through frontend client", async () => {
	const slug = `fe-shop-${randomUUID().slice(0, 8)}`;
	const tenant = await lib.provisionTenant({
		slug,
		name: "FE Shop",
		packageTier: "starter",
		ownerEmail: `fe-owner-${randomUUID().slice(0, 6)}@mer.test`,
		ownerDisplayName: "FE Owner",
		requestKey: `fe-req-${randomUUID()}`,
	});
	state.tenantId = tenant.id;
	assert.equal(tenant.slug, slug);
	assert.equal(tenant.status, "active");

	const page = await lib.listTenants({ status: "active" }, 1, 50);
	assert.ok(page.items.some((t) => t.id === tenant.id));
	const got = await lib.getTenant(tenant.id);
	assert.equal(got.name, "FE Shop");

	const suspended = await lib.setTenantSuspended(tenant.id, true);
	assert.equal(suspended.status, "suspended");
	const activated = await lib.setTenantSuspended(tenant.id, false);
	assert.equal(activated.status, "active");

	await assert.rejects(
		() => lib.getTenant(randomUUID()),
		(err: any) => err.status === 404,
	);
	await assert.rejects(
		() =>
			lib.provisionTenant({
				slug,
				name: "Dup",
				packageTier: "starter",
				ownerEmail: "dup@mer.test",
				requestKey: `fe-req-${randomUUID()}`,
			}),
		(err: any) => err.status === 409,
	);
});

test("branding admin + tenant own-branding through frontend client", async () => {
	const tenantId = state.tenantId!;
	const branding = await lib.getTenantBrandingAdmin(tenantId);
	assert.equal(branding.tenantId, tenantId);
	const updated = await lib.updateTenantBranding(tenantId, {
		appName: "FE Shop Deluxe",
		primaryColor: "#123456",
	});
	assert.equal(updated.appName, "FE Shop Deluxe");
	assert.equal(updated.primaryColor, "#123456");
	await assert.rejects(
		() => lib.updateTenantBranding(tenantId, { primaryColor: "blue" }),
		(err: any) => err.status >= 400 && err.status < 500,
	);

	// Tenant-side read needs a session inside that tenant.
	const insider = await api.createActor(tenantId, "owner");
	wireFrontendClient(api, insider);
	assert.equal(lib.platformOrgId(), tenantId);
	const own = await lib.getOwnBranding(tenantId);
	assert.equal(own.appName, "FE Shop Deluxe");
	// Tenant session cannot use the platform console surface.
	await assert.rejects(
		() => lib.listTenants(),
		(err: any) => err.status === 403,
	);
});
