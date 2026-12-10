import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { MODULE_CATALOG } from "../../packages/backend-modules/src/module-catalog";
import { MediaPublishingService } from "../../packages/backend-modules/src/groups/system/modules/media-publishing/application/media-publishing.service";
import { InMemoryMediaPublishingStore } from "../../packages/backend-modules/src/groups/system/modules/media-publishing/application/media-publishing-store";
import { NEWS_BLUEPRINT } from "../../packages/backend-modules/src/groups/system/modules/media-publishing/domain/media-publishing";
import { WebsitePacksService } from "../../packages/backend-modules/src/groups/system/modules/website-packs/application/website-packs.service";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
const HOUR = 3_600_000;

function makeStack() {
	const audit = new AuditStore();
	let now = Date.parse("2026-12-10T08:00:00.000Z");
	const news = new MediaPublishingService(new InMemoryMediaPublishingStore(), {
		audit,
		now: () => now,
	});
	return {
		audit,
		news,
		now: () => now,
		advance: (ms: number) => {
			now += ms;
		},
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

function fieldErrors(error: ApiError): string[] {
	const fields = (error.details as { fields?: { field: string }[] })?.fields;
	assert.ok(Array.isArray(fields), "details.fields present");
	return fields.map((field) => field.field);
}

test("NEWS-01: category tree with unique codes, parent validation and ordering", () => {
	const { news } = makeStack();
	news.createCategory(TENANT, { code: "thoi-su", name: "Thời sự", order: 2 });
	news.createCategory(TENANT, { code: "kinh-te", name: "Kinh tế", order: 1 });
	const child = news.createCategory(TENANT, {
		code: "chung-khoan",
		name: "Chứng khoán",
		parentCode: "kinh-te",
		order: 1,
	});
	assert.equal(child.parentCode, "kinh-te");
	assert.deepEqual(
		news.listCategories(TENANT).map((c) => c.code),
		["chung-khoan", "kinh-te", "thoi-su"],
	);

	// Duplicate code is a conflict; bad parent / self parent / cycle
	// and missing name are reported together as field errors.
	throwsCode(
		() => news.createCategory(TENANT, { code: "thoi-su", name: "Trùng" }),
		"CATEGORY_EXISTS",
	);
	const invalid = throwsCode(
		() =>
			news.createCategory(TENANT, {
				code: "Bad Code!",
				name: "",
				parentCode: "khong-ton-tai",
				order: "cao",
				active: "yes",
			}),
		"VALIDATION_FAILED",
	);
	assert.deepEqual(fieldErrors(invalid).sort(), [
		"active",
		"code",
		"name",
		"order",
		"parentCode",
	]);
	throwsCode(
		() =>
			news.updateCategory(TENANT, "kinh-te", { parentCode: "chung-khoan" }),
		"VALIDATION_FAILED",
	);

	// Deactivating hides the category from the default list.
	news.updateCategory(TENANT, "thoi-su", { active: false });
	assert.deepEqual(
		news.listCategories(TENANT).map((c) => c.code),
		["chung-khoan", "kinh-te"],
	);
	assert.equal(news.listCategories(TENANT, { includeInactive: true }).length, 3);
});

test("NEWS-01: breaking news with priority, expiry and homepage slots", () => {
	const { news, now, advance } = makeStack();
	news.createCategory(TENANT, { code: "thoi-su", name: "Thời sự" });

	news.markBreaking(TENANT, {
		entrySlug: "tin-thuong",
		priority: 2,
		ttlMinutes: 60,
	});
	news.markBreaking(TENANT, {
		articleRef: "tin-khan",
		priority: 5,
		expiresAt: now() + 2 * HOUR,
	});
	// Re-marking updates priority/expiry instead of duplicating.
	news.markBreaking(TENANT, {
		articleRef: "tin-thuong",
		priority: 4,
		ttlMinutes: 30,
	});
	assert.deepEqual(
		news.listBreaking(TENANT).map((b) => b.articleRef),
		["tin-khan", "tin-thuong"],
	);

	const invalid = throwsCode(
		() =>
			news.markBreaking(TENANT, {
				articleRef: "",
				priority: 9,
				expiresAt: now() - HOUR,
			}),
		"VALIDATION_FAILED",
	);
	assert.deepEqual(fieldErrors(invalid).sort(), [
		"articleRef",
		"expiresAt",
		"priority",
	]);

	// Homepage curation: set, place, move, remove.
	news.setSlotItems(TENANT, "hero", ["bai-mot", "bai-hai"]);
	news.placeInSlot(TENANT, "hero", { articleRef: "bai-ba", position: 0 });
	news.moveInSlot(TENANT, "hero", { articleRef: "bai-hai", toIndex: 0 });
	news.setSlotItems(TENANT, "category:thoi-su", ["tin-khan"]);
	news.removeFromSlot(TENANT, "hero", "bai-mot");

	const layout = news.getHomepageLayout(TENANT);
	assert.deepEqual(
		layout.slots.map((s) => s.slot),
		["hero", "top-stories", "latest", "category:thoi-su"],
	);
	assert.deepEqual(layout.slots[0]?.items, ["bai-hai", "bai-ba"]);
	assert.deepEqual(layout.slots[1]?.items, []);
	assert.deepEqual(
		layout.breaking.map((b) => b.articleRef),
		["tin-khan", "tin-thuong"],
	);

	// Expired breaking drops out of the layout; bad slot/items fail.
	advance(31 * 60_000);
	assert.deepEqual(
		news.getHomepageLayout(TENANT).breaking.map((b) => b.articleRef),
		["tin-khan"],
	);
	const badSlot = throwsCode(
		() => news.setSlotItems(TENANT, "sidebar", ["a", "a", ""]),
		"VALIDATION_FAILED",
	);
	assert.deepEqual(fieldErrors(badSlot).sort(), [
		"items[1]",
		"items[2]",
		"slot",
	]);
	throwsCode(
		() => news.removeFromSlot(TENANT, "hero", "khong-co"),
		"SLOT_ITEM_NOT_FOUND",
	);
	news.removeBreaking(TENANT, "tin-khan");
	assert.deepEqual(news.listBreaking(TENANT), []);
});

test("NEWS-02: editorial workflow, scheduling, publishDue and rejection", () => {
	const { news, now, advance, audit } = makeStack();
	const assignment = news.createAssignment(
		TENANT,
		{
			articleRef: "bai-dieu-tra",
			authorId: "phong-vien-1",
			editorId: "bien-tap-1",
			dueAt: now() + 24 * HOUR,
		},
		{ actorId: "thu-ky-1" },
	);
	assert.equal(assignment.status, "assigned");

	// Illegal jumps and invalid payloads are refused with all errors.
	throwsCode(
		() => news.transitionAssignment(TENANT, assignment.id, { to: "published" }),
		"INVALID_TRANSITION",
	);
	const invalidCreate = throwsCode(
		() =>
			news.createAssignment(TENANT, {
				articleRef: "",
				authorId: "",
				dueAt: "khong-phai-ngay",
			}),
		"VALIDATION_FAILED",
	);
	assert.deepEqual(fieldErrors(invalidCreate).sort(), [
		"articleRef",
		"authorId",
		"dueAt",
	]);

	news.transitionAssignment(TENANT, assignment.id, { to: "writing" });
	news.transitionAssignment(TENANT, assignment.id, { to: "editing" });
	news.transitionAssignment(TENANT, assignment.id, { to: "approved" });

	// Scheduling needs a future time.
	throwsCode(
		() => news.transitionAssignment(TENANT, assignment.id, { to: "scheduled" }),
		"VALIDATION_FAILED",
	);
	throwsCode(
		() =>
			news.transitionAssignment(TENANT, assignment.id, {
				to: "scheduled",
				scheduledAt: now() - HOUR,
			}),
		"VALIDATION_FAILED",
	);
	const scheduled = news.transitionAssignment(TENANT, assignment.id, {
		to: "scheduled",
		scheduledAt: new Date(now() + 2 * HOUR).toISOString(),
	});
	assert.equal(scheduled.status, "scheduled");
	assert.equal(scheduled.scheduledAt, now() + 2 * HOUR);

	// Not due yet, then due: publishDue publishes exactly once.
	assert.deepEqual(news.publishDue(TENANT), []);
	advance(2 * HOUR);
	const published = news.publishDue(TENANT);
	assert.equal(published.length, 1);
	assert.equal(published[0]?.status, "published");
	assert.equal(published[0]?.publishedAt, now());
	assert.deepEqual(news.publishDue(TENANT), []);
	assert.deepEqual(
		news.getAssignment(TENANT, assignment.id).history.map((h) => h.to),
		["assigned", "writing", "editing", "approved", "scheduled", "published"],
	);

	// Rejection requires a reason and can be re-assigned.
	const second = news.createAssignment(TENANT, {
		articleRef: "bai-bi-tra",
		authorId: "phong-vien-2",
	});
	news.transitionAssignment(TENANT, second.id, { to: "writing" });
	throwsCode(
		() => news.transitionAssignment(TENANT, second.id, { to: "rejected" }),
		"VALIDATION_FAILED",
	);
	const rejected = news.transitionAssignment(TENANT, second.id, {
		to: "rejected",
		reason: "Thiếu nguồn kiểm chứng",
	});
	assert.equal(rejected.rejectionReason, "Thiếu nguồn kiểm chứng");
	const reassigned = news.transitionAssignment(TENANT, second.id, {
		to: "assigned",
	});
	assert.equal(reassigned.status, "assigned");
	assert.equal(reassigned.rejectionReason, undefined);
	assert.deepEqual(
		news.listAssignments(TENANT, { status: "published" }).map((a) => a.id),
		[assignment.id],
	);

	// Every step is audited under the tenant.
	const actions = audit
		.query(TENANT, { objectType: "media-publishing" }, { pageSize: 100 })
		.items.map((event) => event.action);
	assert.ok(actions.includes("media-publishing.assignment-created"));
	assert.ok(actions.includes("media-publishing.assignment-transitioned"));
	assert.ok(actions.includes("media-publishing.assignment-published"));
});

test("NEWS-07: news-pro blueprint registers into the real WebsitePacksService", () => {
	assert.equal(NEWS_BLUEPRINT.code, "news-pro");
	for (const slug of [
		"platform-core",
		"site-builder",
		"content-cms",
		"headless-api",
		"media-publishing",
		"platform-seo",
	]) {
		assert.ok(NEWS_BLUEPRINT.modules.includes(slug), `news-pro has ${slug}`);
	}
	assert.deepEqual(
		NEWS_BLUEPRINT.contentTypes.map((t) => t.code),
		["bai-viet", "chuyen-muc", "trang-tinh", "tac-gia"],
	);
	// Every module except media-publishing itself already exists in
	// the catalog; media-publishing joins it at integration time, so
	// the registry slug list for this test adds it explicitly.
	const catalogSlugs = new Set(MODULE_CATALOG.map((entry) => entry.slug));
	for (const slug of NEWS_BLUEPRINT.modules) {
		if (slug !== "media-publishing") {
			assert.ok(catalogSlugs.has(slug), `${slug} in catalog`);
		}
	}
	const packs = new WebsitePacksService({
		manifestSlugs: [...catalogSlugs, "media-publishing"],
	});
	const news = new MediaPublishingService(new InMemoryMediaPublishingStore(), {
		packs,
	});
	assert.deepEqual(news.registerBlueprint(), {
		code: "news-pro",
		registered: true,
		skipped: false,
	});
	// Second registration is skipped quietly, blueprint is intact.
	assert.deepEqual(news.registerBlueprint(), {
		code: "news-pro",
		registered: false,
		skipped: true,
	});
	const registered = packs.getBlueprint("news-pro");
	assert.equal(registered.version, NEWS_BLUEPRINT.version);
	assert.deepEqual(
		registered.roles.map((r) => r.code),
		["tong-bien-tap", "bien-tap-vien", "phong-vien", "thu-ky-toa-soan"],
	);
	assert.ok(registered.sampleEntries.length >= 5);
	assert.ok(registered.menu.length >= 8);

	// Without packs wired, registration reports skipped, never throws.
	const unwired = new MediaPublishingService(
		new InMemoryMediaPublishingStore(),
	);
	assert.deepEqual(unwired.registerBlueprint(), {
		code: "news-pro",
		registered: false,
		skipped: true,
	});
});

test("NEWS: tenant isolation across categories, breaking, slots and assignments", () => {
	const { news, now } = makeStack();
	news.createCategory(TENANT, { code: "thoi-su", name: "Thời sự" });
	news.markBreaking(TENANT, {
		articleRef: "tin-nong-1",
		priority: 5,
		expiresAt: now() + HOUR,
	});
	news.setSlotItems(TENANT, "hero", ["tin-nong-1"]);
	const assignment = news.createAssignment(TENANT, {
		articleRef: "tin-nong-1",
		authorId: "phong-vien-1",
	});

	assert.deepEqual(news.listCategories(OTHER_TENANT), []);
	throwsCode(() => news.getCategory(OTHER_TENANT, "thoi-su"), "CATEGORY_NOT_FOUND");
	assert.deepEqual(news.listBreaking(OTHER_TENANT), []);
	throwsCode(
		() => news.removeBreaking(OTHER_TENANT, "tin-nong-1"),
		"BREAKING_NOT_FOUND",
	);
	const otherLayout = news.getHomepageLayout(OTHER_TENANT);
	assert.deepEqual(
		otherLayout.slots.map((s) => s.items),
		[[], [], []],
	);
	assert.deepEqual(otherLayout.breaking, []);
	assert.deepEqual(news.listAssignments(OTHER_TENANT), []);
	throwsCode(
		() => news.getAssignment(OTHER_TENANT, assignment.id),
		"ASSIGNMENT_NOT_FOUND",
	);
	// The same category code is free in the other tenant.
	news.createCategory(OTHER_TENANT, { code: "thoi-su", name: "Thời sự khác" });
	assert.equal(news.getCategory(OTHER_TENANT, "thoi-su").name, "Thời sự khác");
});
