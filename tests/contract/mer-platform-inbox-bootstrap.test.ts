import assert from "node:assert/strict";
import test from "node:test";
import {
	InMemoryMerPlatformStore,
	MerPlatformService,
} from "../../packages/backend-modules/src/groups/system/modules/mer-platform/public";
import { InMemoryPlatformTenantStore } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/application/platform-tenant-store";
import { MerPlatformBootstrapService } from "../../apps/api/src/bootstrap/mer-platform-bootstrap.service";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";
import { submitMerSubmission } from "../../apps/web/components/site/submissions";

/**
 * Regression (2026-12-13): visitor submitted /lien-he, the form
 * reported success, but the admin inbox was empty. The public site
 * key must belong to the super admin organisation; bootstrap now
 * verifies/repairs the claim (including transferring submissions
 * out of a wrong/demo org), and the web client only reports success
 * when the API returns a stored-record id.
 */

const REAL_ORG = "fba150f3-5cad-5d86-b5a1-9aced5eccdc7";
const DEMO_ORG = "457d18c5-f962-5c77-b6c7-cc075302f3d8";
const OTHER_ORG = "11111111-2222-5333-8444-555555555555";

const ENV_KEYS = [
	"MER_PLATFORM_AUTOSEED",
	"MER_PLATFORM_OWNER_ORG_ID",
	"NEXT_PUBLIC_MER_ORG_ID",
	"BOOTSTRAP_ORG_SLUG",
	"BOOTSTRAP_ORG_NAME",
	"MER_DEMO_ORG_SLUG",
] as const;

function withEnv(env: Record<string, string>, run: () => void): void {
	const saved = new Map<string, string | undefined>();
	for (const key of ENV_KEYS) {
		saved.set(key, process.env[key]);
		delete process.env[key];
	}
	for (const [key, value] of Object.entries(env)) process.env[key] = value;
	try {
		run();
	} finally {
		for (const key of ENV_KEYS) {
			const value = saved.get(key);
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
	}
}

function tenant(id: string, slug: string) {
	return {
		id,
		slug,
		name: slug,
		status: "active" as const,
		packageTier: "growth" as never,
		ownerAccountId: "owner-1",
		ownerEmail: "owner@example.com",
		provisioningKey: `key-${slug}`,
		createdAt: 1,
		updatedAt: 1,
	};
}

function makeStack(orgs: [string, string][]) {
	const tenants = new InMemoryPlatformTenantStore();
	for (const [id, slug] of orgs) tenants.insertTenant(tenant(id, slug));
	const platform = new MerPlatformService(new InMemoryMerPlatformStore());
	const bootstrap = new MerPlatformBootstrapService(
		platform,
		tenants,
		new ManageProducts(new InMemoryProductRepository()),
	);
	return { tenants, platform, bootstrap };
}

const FORM = {
	kind: "contact",
	name: "Khach Test",
	phone: "0900000000",
	email: "khach@example.com",
	subject: "Tu van website",
	message: "Toi muon lam website ban hang cho chuoi cua minh.",
	channel: "web",
	sourcePath: "/lien-he",
	locale: "vi",
	website: "",
};

test("bootstrap claims mercms for the configured owner org even with several orgs, form lands in its inbox", () => {
	withEnv({ MER_PLATFORM_OWNER_ORG_ID: REAL_ORG }, () => {
		const { platform, bootstrap } = makeStack([
			[REAL_ORG, "mer"],
			[OTHER_ORG, "other"],
			[DEMO_ORG, "mer-demo"],
		]);
		bootstrap.ensurePublicSite();
		assert.equal(platform.siteKeyOwner("mercms"), REAL_ORG);
		const saved = platform.submitPublic("mercms", FORM, { ip: "1.2.3.4" });
		assert.ok(saved.id);
		const inbox = platform.listSubmissions(REAL_ORG, {});
		assert.equal(inbox.total, 1);
		assert.equal(inbox.items[0]?.name, "Khach Test");
		assert.equal(platform.listSubmissions(DEMO_ORG, {}).total, 0);
		assert.equal(platform.listSubmissions(OTHER_ORG, {}).total, 0);
		// Idempotent: a second verification keeps the same inbox.
		bootstrap.ensurePublicSite();
		assert.equal(platform.listSubmissions(REAL_ORG, {}).total, 1);
	});
});

test("bootstrap transfers mercms + existing submissions out of the demo org to the owner org", () => {
	withEnv({ NEXT_PUBLIC_MER_ORG_ID: REAL_ORG }, () => {
		const { platform, bootstrap } = makeStack([
			[REAL_ORG, "mer"],
			[DEMO_ORG, "mer-demo"],
		]);
		// Wrong claim: demo org published mercms and already received
		// a customer submission the super admin never saw.
		platform.updateSettings(DEMO_ORG, { siteKey: "mercms" });
		platform.seedDefaults(DEMO_ORG);
		platform.submitPublic("mercms", FORM, { ip: "1.2.3.4" });
		assert.equal(platform.listSubmissions(DEMO_ORG, {}).total, 1);
		assert.equal(platform.listSubmissions(REAL_ORG, {}).total, 0);

		bootstrap.ensurePublicSite();

		assert.equal(platform.siteKeyOwner("mercms"), REAL_ORG);
		assert.equal(platform.listSubmissions(REAL_ORG, {}).total, 1);
		assert.equal(platform.listSubmissions(DEMO_ORG, {}).total, 0);
		// New submissions keep landing in the owner inbox.
		platform.submitPublic(
			"mercms",
			{ ...FORM, phone: "0900000001" },
			{ ip: "1.2.3.5" },
		);
		assert.equal(platform.listSubmissions(REAL_ORG, {}).total, 2);
	});
});

test("bootstrap resolves the first-run org from BOOTSTRAP_ORG_SLUG when no owner env is set", () => {
	withEnv({ BOOTSTRAP_ORG_SLUG: "mer" }, () => {
		// REAL_ORG is the deterministic first-run id for slug "mer".
		const { platform, bootstrap } = makeStack([
			[REAL_ORG, "mer"],
			[OTHER_ORG, "other"],
			[DEMO_ORG, "mer-demo"],
		]);
		bootstrap.ensurePublicSite();
		assert.equal(platform.siteKeyOwner("mercms"), REAL_ORG);
	});
});

test("web client never reports success without a stored-record id", async () => {
	const noId = await submitMerSubmission(
		{ kind: "contact", name: "Khach Test", phone: "0900000000" },
		{
			fetchImpl: async () =>
				new Response(JSON.stringify({ data: { status: "new" } }), {
					status: 201,
					headers: { "content-type": "application/json" },
				}),
		},
	);
	assert.equal(noId.ok, false);

	const withId = await submitMerSubmission(
		{ kind: "contact", name: "Khach Test", phone: "0900000000" },
		{
			fetchImpl: async () =>
				new Response(
					JSON.stringify({ data: { id: "abc-123", status: "new" } }),
					{ status: 201, headers: { "content-type": "application/json" } },
				),
		},
	);
	assert.equal(withId.ok, true);
});
