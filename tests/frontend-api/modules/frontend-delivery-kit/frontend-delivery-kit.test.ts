import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/platform.js");

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/platform.js");
});
after(async () => {
	await api.close();
});

test("frontend-delivery-kit lifecycle through the frontend client", async () => {
	const org = owner.tenantId;
	const kit: any = await lib.platformCreate(
		org,
		"frontend-delivery-kit",
		"/kits",
		{ name: "Kit FE" },
	);
	assert.equal(kit.framework, "nuxt");

	const page: any = await lib.platformCreate(
		org,
		"frontend-delivery-kit",
		"/pages",
		{ kitId: kit.id, name: "Trang chủ", routePath: "/" },
	);
	assert.equal(page.responsive, true);

	const kits = await lib.platformList(org, "frontend-delivery-kit", "/kits");
	assert.ok(kits.some((row: any) => row.id === kit.id));

	await lib.platformDelete(org, "frontend-delivery-kit", `/pages/${page.id}`);
	await lib.platformDelete(org, "frontend-delivery-kit", `/kits/${kit.id}`);
});
