/// <reference path="../../../../frontend/global.d.ts" />
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

// classifieds admin screens use the generic platform client.
let api: TestApi;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/platform.js");
const slug = "classifieds";

after(async () => {
	await api.close();
});

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/platform.js");
});

test("platform client: category/listing moderation/report mapping", async () => {
	const category: any = await lib.platformCreate(owner.tenantId, slug, "/categories", {
		code: "xe-may",
		name: "Xe máy",
		attributes: [
			{
				key: "hang",
				label: "Hãng xe",
				type: "select",
				required: true,
				options: ["honda", "yamaha"],
			},
		],
	});
	assert.equal(category.code, "xe-may");

	const listing: any = await lib.platformCreate(owner.tenantId, slug, "/listings", {
		categoryCode: "xe-may",
		title: "Bán Honda Wave 2022 chính chủ",
		description: "Xe đi ít, máy êm.",
		priceVnd: 18_500_000,
		province: "Hà Nội",
		images: ["https://cdn.example.vn/xe/wave-1.jpg"],
		attributes: { hang: "honda" },
		posterId: "poster-1",
		posterPhone: "0901 234 567",
	});
	assert.equal(listing.status, "pending");
	assert.equal(listing.posterPhone, "0901234567");

	const approved: any = await lib.platformAction(
		owner.tenantId,
		slug,
		`/listings/${listing.id}/approve`,
	);
	assert.equal(approved.status, "approved");
	assert.equal(approved.approvedBy, owner.accountId);

	// Paginated list envelope normalised to rows, newest first.
	const rows = await lib.platformList(owner.tenantId, slug, "/listings?status=approved");
	assert.deepEqual(rows.map((r) => r.id), [listing.id]);

	const report: any = await lib.platformCreate(owner.tenantId, slug, "/reports", {
		listingId: listing.id,
		reporterId: "user-9",
		reason: "Giá đăng không đúng thực tế",
	});
	assert.equal(report.status, "open");
	const resolved: any = await lib.platformAction(
		owner.tenantId,
		slug,
		`/reports/${report.id}/resolve`,
		{ status: "resolved", note: "Đã xử lý" },
	);
	assert.equal(resolved.status, "resolved");
});

test("platform client: duplicate + validation errors surface with codes", async () => {
	await assert.rejects(
		lib.platformCreate(owner.tenantId, slug, "/listings", {
			categoryCode: "xe-may",
			title: "ban honda wave 2022 chinh chu!!!",
			description: "Trùng",
			priceVnd: 18_500_000,
			province: "Hà Nội",
			images: ["https://cdn.example.vn/xe/wave-1.jpg"],
			attributes: { hang: "honda" },
			posterId: "poster-1",
			posterPhone: "0901234567",
		}),
		(error: any) => error.status === 409 && error.code === "DUPLICATE_LISTING",
	);
	await assert.rejects(
		lib.platformCreate(owner.tenantId, slug, "/categories", {
			code: "Bad Code",
			name: "",
		}),
		(error: any) => error.status === 400 && error.code === "VALIDATION_FAILED",
	);
});
