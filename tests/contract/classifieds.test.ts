import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { MODULE_CATALOG } from "../../packages/backend-modules/src/module-catalog";
import { WebsitePacksService } from "../../packages/backend-modules/src/groups/system/modules/website-packs/application/website-packs.service";
import { CORE_WEBSITE_MODULES } from "../../packages/backend-modules/src/groups/system/modules/website-packs/domain/website-packs";
import { ClassifiedsService } from "../../packages/backend-modules/src/groups/system/modules/classifieds/application/classifieds.service";
import { InMemoryClassifiedsStore } from "../../packages/backend-modules/src/groups/system/modules/classifieds/application/classifieds-store";
import {
	CLASSIFIEDS_BLUEPRINT,
	LISTING_TTL_MS,
	MAX_PENDING_PER_POSTER,
} from "../../packages/backend-modules/src/groups/system/modules/classifieds/domain/classifieds";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
const DAY = 24 * 60 * 60 * 1000;

function makeService(start = 1_700_000_000_000) {
	const audit = new AuditStore();
	let now = start;
	const service = new ClassifiedsService(new InMemoryClassifiedsStore(), {
		audit,
		now: () => now,
	});
	return {
		audit,
		service,
		advance: (ms: number) => {
			now += ms;
		},
		now: () => now,
	};
}

function throwsCode(fn: () => unknown, code: string): ApiError {
	try {
		fn();
	} catch (error) {
		assert.ok(error instanceof ApiError, `expected ApiError, got ${error}`);
		assert.equal((error as ApiError).code, code);
		return error as ApiError;
	}
	assert.fail(`expected ${code} to be thrown`);
}

function fieldErrors(error: ApiError): { field: string; code: string }[] {
	return (error.details as { fields: { field: string; code: string }[] })
		.fields;
}

function seedCategory(service: ClassifiedsService, tenant = TENANT) {
	return service.createCategory(tenant, {
		code: "xe-may",
		name: "Xe máy",
		attributes: [
			{
				key: "hang",
				label: "Hãng xe",
				type: "select",
				required: true,
				options: ["honda", "yamaha", "khac"],
			},
			{
				key: "nam-san-xuat",
				label: "Năm sản xuất",
				type: "number",
				required: true,
			},
			{
				key: "con-bao-hanh",
				label: "Còn bảo hành",
				type: "boolean",
				required: false,
			},
			{ key: "mau-sac", label: "Màu sắc", type: "text", required: false },
		],
	});
}

function listingInput(overrides: Record<string, unknown> = {}) {
	return {
		categoryCode: "xe-may",
		title: "Bán Honda Wave 2022 chính chủ",
		description: "Xe đi ít, máy êm, giấy tờ đầy đủ.",
		priceVnd: 18_500_000,
		province: "Hà Nội",
		images: ["https://cdn.example.vn/xe/wave-1.jpg"],
		attributes: {
			hang: "honda",
			"nam-san-xuat": 2022,
			"con-bao-hanh": true,
		},
		posterId: "poster-1",
		posterPhone: "0901 234 567",
		...overrides,
	};
}

test("CLS-01: category with attribute schema; definition errors reported together", () => {
	const { service } = makeService();
	const category = seedCategory(service);
	assert.equal(category.code, "xe-may");
	assert.equal(category.attributes.length, 4);

	const child = service.createCategory(TENANT, {
		code: "xe-so",
		name: "Xe số",
		parentCode: "xe-may",
	});
	assert.equal(child.parentCode, "xe-may");
	assert.deepEqual(
		service.listCategories(TENANT).map((c) => c.code),
		["xe-may", "xe-so"],
	);
	throwsCode(() => seedCategory(service), "CATEGORY_EXISTS");
	throwsCode(
		() => service.getCategory(TENANT, "khong-co"),
		"CATEGORY_NOT_FOUND",
	);

	const error = throwsCode(
		() =>
			service.createCategory(TENANT, {
				code: "Danh Mục Sai",
				name: "",
				parentCode: "cha-khong-ton-tai",
				attributes: [
					{ key: "1sai", label: "", type: "date", required: "co" },
					{
						key: "hang",
						label: "Hãng",
						type: "select",
						required: true,
					},
					{
						key: "hang",
						label: "Hãng trùng",
						type: "text",
						required: false,
						options: ["a"],
					},
					{
						key: "gia",
						label: "Giá",
						type: "select",
						required: false,
						options: ["a", "a"],
					},
				],
			}),
		"VALIDATION_FAILED",
	);
	const fields = fieldErrors(error).map((f) => f.field);
	for (const expected of [
		"code",
		"name",
		"parentCode",
		"attributes[0].key",
		"attributes[0].label",
		"attributes[0].type",
		"attributes[0].required",
		"attributes[1].options",
		"attributes[2].key",
		"attributes[2].options",
		"attributes[3].options",
	]) {
		assert.ok(
			fields.includes(expected),
			`missing error for ${expected}: ${fields}`,
		);
	}
});

test("CLS-02: post listing validated against category; approve/reject moderation", () => {
	const { service, now } = makeService();
	seedCategory(service);

	const listing = service.createListing(TENANT, listingInput());
	assert.equal(listing.status, "pending");
	assert.equal(listing.posterPhone, "0901234567"); // normalized
	assert.equal(listing.priceVnd, 18_500_000);

	// Every field error at once: bad category attrs, phone, price, image.
	const error = throwsCode(
		() =>
			service.createListing(
				TENANT,
				listingInput({
					title: "Tin sai dữ liệu",
					priceVnd: -5,
					province: "",
					images: ["khong-phai-url"],
					posterPhone: "12345",
					attributes: {
						hang: "ducati",
						"nam-san-xuat": "hai-nghin",
						la: 1,
					},
				}),
			),
		"VALIDATION_FAILED",
	);
	const fields = fieldErrors(error).map((f) => f.field);
	for (const expected of [
		"priceVnd",
		"province",
		"images[0]",
		"posterPhone",
		"attributes.hang",
		"attributes.nam-san-xuat",
		"attributes.la",
	]) {
		assert.ok(
			fields.includes(expected),
			`missing error for ${expected}: ${fields}`,
		);
	}

	// Missing required attribute + unknown category.
	const missing = throwsCode(
		() =>
			service.createListing(
				TENANT,
				listingInput({
					title: "Thiếu thuộc tính",
					attributes: { hang: "honda" },
				}),
			),
		"VALIDATION_FAILED",
	);
	assert.ok(
		fieldErrors(missing).some((f) => f.field === "attributes.nam-san-xuat"),
	);
	throwsCode(
		() =>
			service.createListing(
				TENANT,
				listingInput({ categoryCode: "khong-co" }),
			),
		"VALIDATION_FAILED",
	);

	// Reject requires a reason; approved listing gets +30d expiry.
	const rejected = service.createListing(
		TENANT,
		listingInput({ title: "Tin sẽ bị từ chối", priceVnd: 1_000_000 }),
	);
	throwsCode(
		() => service.rejectListing(TENANT, rejected.id, {}),
		"VALIDATION_FAILED",
	);
	const rejectedDone = service.rejectListing(TENANT, rejected.id, {
		reason: "Ảnh không rõ, giá không thật",
	});
	assert.equal(rejectedDone.status, "rejected");
	assert.equal(rejectedDone.rejectReason, "Ảnh không rõ, giá không thật");
	throwsCode(
		() => service.approveListing(TENANT, rejected.id),
		"INVALID_TRANSITION",
	);

	const approved = service.approveListing(TENANT, listing.id, {
		actorId: "mod-1",
	});
	assert.equal(approved.status, "approved");
	assert.equal(approved.approvedBy, "mod-1");
	assert.equal(approved.expiresAt, now() + LISTING_TTL_MS);
	assert.equal(service.listListings(TENANT, { status: "approved" }).total, 1);
	throwsCode(
		() => service.listListings(TENANT, { status: "la" }),
		"VALIDATION_FAILED",
	);
});

test("CLS-03: expiry auto-recognized, renew +30d, refresh once per 24h, hide/show", () => {
	const { service, advance, now } = makeService();
	seedCategory(service);
	const listing = service.createListing(TENANT, listingInput());
	service.approveListing(TENANT, listing.id);

	// Refresh too soon (right after approval) -> 429 with retry info.
	const tooSoon = throwsCode(
		() => service.refreshListing(TENANT, listing.id),
		"LISTING_REFRESH_TOO_SOON",
	);
	assert.equal(tooSoon.status, 429);
	advance(DAY + 1);
	const refreshed = service.refreshListing(TENANT, listing.id);
	assert.equal(refreshed.refreshedAt, now());
	throwsCode(
		() => service.refreshListing(TENANT, listing.id),
		"LISTING_REFRESH_TOO_SOON",
	);

	// Hide/show round trip.
	assert.equal(service.hideListing(TENANT, listing.id).status, "hidden");
	assert.equal(service.showListing(TENANT, listing.id).status, "approved");

	// Renew extends from current expiry, not from now.
	const before = service.getListing(TENANT, listing.id);
	const renewed = service.renewListing(TENANT, listing.id);
	assert.equal(renewed.expiresAt, (before.expiresAt ?? 0) + LISTING_TTL_MS);

	// Past expiry the listing is auto-recognized as expired on read/list.
	advance(61 * DAY);
	assert.equal(service.getListing(TENANT, listing.id).status, "expired");
	assert.equal(service.listListings(TENANT, { status: "expired" }).total, 1);
	throwsCode(
		() => service.refreshListing(TENANT, listing.id),
		"INVALID_TRANSITION",
	);
	throwsCode(
		() => service.hideListing(TENANT, listing.id),
		"INVALID_TRANSITION",
	);

	// Renewing an expired listing relists it for another 30 days.
	const relisted = service.renewListing(TENANT, listing.id);
	assert.equal(relisted.status, "approved");
	assert.equal(relisted.expiresAt, now() + LISTING_TTL_MS);
});

test("CLS-05: duplicate within 7 days, pending cap, reports, poster block", () => {
	const { service, advance } = makeService();
	seedCategory(service);
	const first = service.createListing(TENANT, listingInput());

	// Same poster + normalized title (diacritics/punctuation) + price.
	const duplicate = throwsCode(
		() =>
			service.createListing(
				TENANT,
				listingInput({ title: "ban honda wave 2022 chinh chu!!!" }),
			),
		"DUPLICATE_LISTING",
	);
	assert.equal(duplicate.status, 409);
	// Different price is a different listing; after 7 days it is allowed.
	service.createListing(TENANT, listingInput({ priceVnd: 17_000_000 }));
	advance(7 * DAY + 1);
	service.createListing(TENANT, listingInput());

	// Pending cap: 10 pending per poster.
	for (
		let i = service.listListings(TENANT, {
			posterId: "poster-1",
			status: "pending",
		}).total;
		i < MAX_PENDING_PER_POSTER;
		i++
	) {
		service.createListing(
			TENANT,
			listingInput({ title: `Tin phụ ${i}`, priceVnd: 1_000_000 + i }),
		);
	}
	const capped = throwsCode(
		() =>
			service.createListing(
				TENANT,
				listingInput({ title: "Tin vượt hạn mức", priceVnd: 999 }),
			),
		"POSTER_PENDING_LIMIT",
	);
	assert.equal(capped.status, 429);
	// Another poster is unaffected.
	service.createListing(
		TENANT,
		listingInput({
			posterId: "poster-2",
			title: "Tin của người khác",
			priceVnd: 2_000_000,
		}),
	);

	// Reports: create, duplicate open report blocked, resolve/dismiss.
	const report = service.createReport(TENANT, {
		listingId: first.id,
		reporterId: "user-9",
		reason: "Giá đăng không đúng thực tế",
	});
	assert.equal(report.status, "open");
	throwsCode(
		() =>
			service.createReport(TENANT, {
				listingId: first.id,
				reporterId: "user-9",
				reason: "Báo lại",
			}),
		"REPORT_EXISTS",
	);
	throwsCode(
		() =>
			service.createReport(TENANT, {
				listingId: "khong-co",
				reporterId: "",
				reason: "",
			}),
		"VALIDATION_FAILED",
	);
	const resolved = service.resolveReport(TENANT, report.id, {
		status: "resolved",
		note: "Đã nhắc người đăng sửa giá",
	});
	assert.equal(resolved.status, "resolved");
	throwsCode(
		() => service.resolveReport(TENANT, report.id, { status: "dismissed" }),
		"INVALID_TRANSITION",
	);
	assert.equal(service.listReports(TENANT, { status: "open" }).total, 0);

	// Poster block: cannot post (403) until unblocked.
	service.blockPoster(TENANT, "poster-2", { reason: "Spam nhiều lần" });
	assert.equal(service.getPosterBlock(TENANT, "poster-2").blocked, true);
	const blocked = throwsCode(
		() =>
			service.createListing(
				TENANT,
				listingInput({
					posterId: "poster-2",
					title: "Tin khi bị khóa",
					priceVnd: 3_000_000,
				}),
			),
		"POSTER_BLOCKED",
	);
	assert.equal(blocked.status, 403);
	service.unblockPoster(TENANT, "poster-2");
	service.createListing(
		TENANT,
		listingInput({
			posterId: "poster-2",
			title: "Tin sau mở khóa",
			priceVnd: 3_000_000,
		}),
	);
});

test("CLS-07: classifieds blueprint registers into WebsitePacksService, duplicate skipped", () => {
	// Real catalog slugs plus "classifieds" (added to the catalog at
	// integration time, which is what feeds the manifest registry).
	const packs = new WebsitePacksService({
		manifestSlugs: [
			...MODULE_CATALOG.map((entry) => entry.slug),
			"classifieds",
		],
	});
	const audit = new AuditStore();
	new ClassifiedsService(new InMemoryClassifiedsStore(), { audit, packs });
	// Second wiring with the same packs registry must not throw.
	new ClassifiedsService(new InMemoryClassifiedsStore(), { audit, packs });

	const blueprint = packs.getBlueprint("classifieds");
	assert.equal(blueprint.code, CLASSIFIEDS_BLUEPRINT.code);
	for (const core of CORE_WEBSITE_MODULES) {
		assert.ok(
			blueprint.modules.includes(core),
			`blueprint has CORE ${core}`,
		);
	}
	for (const slug of ["classifieds", "customer-crm", "platform-seo"]) {
		assert.ok(blueprint.modules.includes(slug), `blueprint has ${slug}`);
	}
	assert.deepEqual(
		blueprint.contentTypes.map((t) => t.code),
		["trang-tinh", "banner", "bai-viet"],
	);
	assert.ok(blueprint.roles.some((role) => role.code === "kiem-duyet"));
	assert.ok(
		blueprint.roles
			.find((role) => role.code === "kiem-duyet")
			?.permissions.includes("classifieds.manage"),
	);
	assert.ok(blueprint.menu.length > 0);
	assert.ok(blueprint.sampleEntries.length > 0);
});

test("tenant isolation: categories, listings, reports and blocks never leak", () => {
	const { service } = makeService();
	seedCategory(service);
	const listing = service.createListing(TENANT, listingInput());
	const report = service.createReport(TENANT, {
		listingId: listing.id,
		reporterId: "user-1",
		reason: "Nghi ngờ lừa đảo",
	});
	service.blockPoster(TENANT, "poster-1", { reason: "Spam" });

	assert.equal(service.listCategories(OTHER_TENANT).length, 0);
	throwsCode(
		() => service.getCategory(OTHER_TENANT, "xe-may"),
		"CATEGORY_NOT_FOUND",
	);
	throwsCode(
		() => service.getListing(OTHER_TENANT, listing.id),
		"LISTING_NOT_FOUND",
	);
	assert.equal(service.listListings(OTHER_TENANT).total, 0);
	assert.equal(service.listReports(OTHER_TENANT).total, 0);
	throwsCode(
		() =>
			service.resolveReport(OTHER_TENANT, report.id, {
				status: "resolved",
			}),
		"REPORT_NOT_FOUND",
	);
	assert.equal(
		service.getPosterBlock(OTHER_TENANT, "poster-1").blocked,
		false,
	);
	// Same category code can exist independently in the other tenant.
	seedCategory(service, OTHER_TENANT);
	assert.equal(service.listCategories(OTHER_TENANT).length, 1);
});
