/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

// real-estate admin screens use the generic platform client.
let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/platform.js");
const slug = "real-estate";

after(async () => {
	await api.close();
});

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/platform.js");
});

test("platform client: project/property/listing/lead mapping", async () => {
	const project: any = await lib.platformCreate(owner.tenantId, slug, "/projects", {
		code: "DA-01",
		name: "Khu đô thị ven sông",
		province: "Hồ Chí Minh",
		district: "Thủ Đức",
	});
	assert.equal(project.status, "dang-mo-ban");
	const property: any = await lib.platformCreate(owner.tenantId, slug, "/properties", {
		code: "CH-001",
		title: "Căn hộ 2PN view sông",
		type: "can-ho",
		province: "Hồ Chí Minh",
		district: "Thủ Đức",
		areaM2: 72,
		bedrooms: 2,
		legalStatus: "so-hong",
		priceVnd: 4_500_000_000,
		projectCode: "DA-01",
	});
	assert.equal(property.code, "CH-001");
	// Paginated envelope is normalised to rows by platformRows.
	const properties = await lib.platformList(owner.tenantId, slug, "/properties");
	assert.deepEqual(properties.map((r) => r.code), ["CH-001"]);

	const listing: any = await lib.platformCreate(owner.tenantId, slug, "/listings", {
		propertyCode: "CH-001",
		kind: "ban",
		status: "pending",
	});
	assert.equal(listing.status, "pending");
	const approved: any = await lib.platformAction(
		owner.tenantId,
		slug,
		`/listings/${listing.id}/approve`,
	);
	assert.equal(approved.status, "approved");
	assert.equal(approved.approvedBy, owner.accountId);
	const search = await lib.platformList(
		owner.tenantId,
		slug,
		"/listings/search?kind=ban",
	);
	assert.equal(search[0]?.id, listing.id);

	const lead: any = await lib.platformCreate(owner.tenantId, slug, "/leads", {
		listingId: listing.id,
		name: "Nguyễn Văn A",
		phone: "+84 901 234 567",
	});
	assert.equal(lead.phone, "0901234567");
	const contacted: any = await lib.platformAction(
		owner.tenantId,
		slug,
		`/leads/${lead.id}/transition`,
		{ to: "contacted" },
	);
	assert.equal(contacted.status, "contacted");
	const patched: any = await lib.platformUpdate(owner.tenantId, slug, `/leads/${lead.id}`, {
		crmLeadId: "crm-1",
	});
	assert.equal(patched.crmLeadId, "crm-1");
});

test("platform client: errors carry status + domain code", async () => {
	await assert.rejects(
		lib.platformCreate(owner.tenantId, slug, "/properties", {
			code: "CH-001",
			title: "Trùng",
			type: "can-ho",
			province: "Hồ Chí Minh",
			district: "Thủ Đức",
			areaM2: 50,
			legalStatus: "so-hong",
			priceVnd: 1_000_000_000,
		}),
		(error: any) => error.status === 409 && error.code === "PROPERTY_EXISTS",
	);
	await assert.rejects(
		lib.platformCreate(owner.tenantId, slug, "/leads", {
			name: "",
			phone: "123",
		}),
		(error: any) => error.status === 400 && error.code === "VALIDATION_FAILED",
	);
});
