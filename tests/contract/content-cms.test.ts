import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { ContentCmsService } from "../../packages/backend-modules/src/groups/system/modules/content-cms/application/content-cms.service";
import { InMemoryContentCmsStore } from "../../packages/backend-modules/src/groups/system/modules/content-cms/application/content-cms-store";

const SITE_A = "11111111-1111-4111-8111-111111111111";
const SITE_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) =>
			error instanceof Error && (error as ApiError).code === code,
	);
}

function validationFields(fn: () => unknown): string[] {
	try {
		fn();
	} catch (error) {
		assert.ok(error instanceof Error);
		assert.equal((error as ApiError).code, "VALIDATION_FAILED");
		const details = (error as ApiError).details as {
			fields: { field: string; code: string }[];
		};
		return details.fields.map((f) => f.field);
	}
	assert.fail("expected VALIDATION_FAILED");
}

function makeStack() {
	const audit = new AuditStore();
	const cms = new ContentCmsService(new InMemoryContentCmsStore(), { audit });
	return { audit, cms };
}

function makeArticleType(cms: ContentCmsService, tenant = SITE_A) {
	return cms.createContentType(
		tenant,
		{
			code: "bai-viet",
			name: "Bài viết",
			fields: [
				{ key: "tom-tat", label: "Tóm tắt", type: "text", required: true },
				{ key: "noi-dung", label: "Nội dung", type: "richtext" },
				{ key: "luot-doc", label: "Lượt đọc", type: "number" },
				{ key: "noi-bat", label: "Nổi bật", type: "boolean" },
				{ key: "ngay-dang", label: "Ngày đăng", type: "date" },
				{
					key: "chuyen-muc",
					label: "Chuyên mục",
					type: "select",
					required: true,
					options: ["kinh-doanh", "cong-nghe"],
				},
				{ key: "anh-bia", label: "Ảnh bìa", type: "media" },
			],
		},
		{ actorId: "editor-1" },
	);
}

test("CMS-01: create a content type and a valid entry in draft", () => {
	const { cms } = makeStack();
	const type = makeArticleType(cms);
	assert.equal(type.code, "bai-viet");
	assert.equal(type.fields.length, 7);
	assert.equal(cms.listContentTypes(SITE_A).length, 1);
	assert.equal(cms.getContentType(SITE_A, "bai-viet").name, "Bài viết");

	const entry = cms.createEntry(
		SITE_A,
		{
			typeCode: "bai-viet",
			slug: "bai-dau-tien",
			title: "Bài đầu tiên",
			fields: {
				"tom-tat": "Tóm tắt ngắn",
				"chuyen-muc": "kinh-doanh",
				"luot-doc": 12,
				"noi-bat": true,
				"ngay-dang": "2026-12-10",
				"anh-bia": "https://cdn.example.com/anh.jpg",
			},
		},
		{ actorId: "editor-1" },
	);
	assert.equal(entry.status, "draft");
	assert.equal(entry.locale, "vi");
	assert.equal(entry.publishedAt, undefined);
	assert.equal(cms.getEntry(SITE_A, entry.id).slug, "bai-dau-tien");
});

test("CMS-01: invalid type definitions report every error together", () => {
	const { cms } = makeStack();
	const fields = validationFields(() =>
		cms.createContentType(SITE_A, {
			code: "Bad Code!",
			name: "",
			fields: [
				{ key: "trung", label: "Một", type: "text" },
				{ key: "trung", label: "Hai", type: "text" },
				{ key: "loai-la", label: "Lạ", type: "video" },
				{ key: "chon", label: "Chọn", type: "select" },
				{ key: "Bad Key", label: "", type: "number", required: "yes" },
			],
		}),
	);
	for (const expected of [
		"code",
		"name",
		"fields[1].key",
		"fields[2].type",
		"fields[3].options",
		"fields[4].key",
		"fields[4].label",
		"fields[4].required",
	]) {
		assert.ok(fields.includes(expected), `${expected} in ${fields.join(",")}`);
	}
	// Nothing was stored.
	assert.equal(cms.listContentTypes(SITE_A).length, 0);

	makeArticleType(cms);
	throwsCode(() => makeArticleType(cms), "CONTENT_TYPE_EXISTS");
});

test("CMS-01: entry schema violations report every field together", () => {
	const { cms } = makeStack();
	makeArticleType(cms);
	const fields = validationFields(() =>
		cms.createEntry(SITE_A, {
			typeCode: "bai-viet",
			slug: "bai-sai",
			title: "Bài sai",
			fields: {
				// tom-tat (required) missing
				"chuyen-muc": "the-thao",
				"luot-doc": "nhiều",
				"noi-bat": "có",
				"ngay-dang": "2026-02-30",
				"anh-bia": "khong-phai-url",
				"truong-la": 1,
			},
		}),
	);
	for (const expected of [
		"fields.tom-tat",
		"fields.chuyen-muc",
		"fields.luot-doc",
		"fields.noi-bat",
		"fields.ngay-dang",
		"fields.anh-bia",
		"fields.truong-la",
	]) {
		assert.ok(fields.includes(expected), `${expected} in ${fields.join(",")}`);
	}
	assert.equal(cms.listEntries(SITE_A).total, 0);
	throwsCode(
		() =>
			cms.createEntry(SITE_A, {
				typeCode: "khong-co",
				slug: "x",
				title: "X",
				fields: {},
			}),
		"CONTENT_TYPE_NOT_FOUND",
	);
});

test("CMS-01: slug is unique per tenant + type + locale", () => {
	const { cms } = makeStack();
	makeArticleType(cms);
	const base = {
		typeCode: "bai-viet",
		slug: "trung-slug",
		title: "Một",
		fields: { "tom-tat": "a", "chuyen-muc": "kinh-doanh" },
	};
	cms.createEntry(SITE_A, base);
	throwsCode(() => cms.createEntry(SITE_A, base), "ENTRY_SLUG_EXISTS");
	// Same slug in another locale is a different entry.
	const en = cms.createEntry(SITE_A, { ...base, locale: "en" });
	assert.equal(en.locale, "en");
	// Same slug on another site is fine too.
	makeArticleType(cms, SITE_B);
	assert.ok(cms.createEntry(SITE_B, base).id);
});

test("CMS-04: editorial workflow, publish stamp and invalid transitions", () => {
	const { cms } = makeStack();
	makeArticleType(cms);
	const entry = cms.createEntry(SITE_A, {
		typeCode: "bai-viet",
		slug: "quy-trinh",
		title: "Quy trình",
		fields: { "tom-tat": "a", "chuyen-muc": "cong-nghe" },
	});
	// draft cannot jump straight to published.
	assert.throws(
		() => cms.transitionEntry(SITE_A, entry.id, "published"),
		(error: unknown) =>
			error instanceof Error &&
			(error as ApiError).code === "INVALID_TRANSITION" &&
			JSON.stringify((error as ApiError).details).includes('"from":"draft"') &&
			JSON.stringify((error as ApiError).details).includes(
				'"to":"published"',
			),
	);
	throwsCode(
		() => cms.transitionEntry(SITE_A, entry.id, "dang-len"),
		"VALIDATION_FAILED",
	);

	assert.equal(
		cms.transitionEntry(SITE_A, entry.id, "in_review").status,
		"in_review",
	);
	// Sent back for edits, then through review again.
	assert.equal(cms.transitionEntry(SITE_A, entry.id, "draft").status, "draft");
	cms.transitionEntry(SITE_A, entry.id, "in_review");
	const published = cms.transitionEntry(SITE_A, entry.id, "published", {
		actorId: "chief-editor",
	});
	assert.equal(published.status, "published");
	assert.ok(published.publishedAt && published.publishedAt > 0);
	assert.equal(published.publishedBy, "chief-editor");

	// Published entries are not editable until unpublished.
	throwsCode(
		() => cms.updateEntry(SITE_A, entry.id, { title: "Sửa lén" }),
		"ENTRY_NOT_EDITABLE",
	);
	const backToDraft = cms.transitionEntry(SITE_A, entry.id, "draft");
	assert.equal(backToDraft.publishedAt, undefined);
	const edited = cms.updateEntry(SITE_A, entry.id, {
		title: "Quy trình (bản sửa)",
		fields: { "luot-doc": 99 },
	});
	assert.equal(edited.title, "Quy trình (bản sửa)");
	assert.equal(edited.fields["luot-doc"], 99);
	assert.equal(edited.fields["tom-tat"], "a");

	// Archive from draft; archived is terminal.
	assert.equal(
		cms.transitionEntry(SITE_A, entry.id, "archived").status,
		"archived",
	);
	throwsCode(
		() => cms.transitionEntry(SITE_A, entry.id, "draft"),
		"INVALID_TRANSITION",
	);
	throwsCode(
		() => cms.updateEntry(SITE_A, entry.id, { title: "X" }),
		"ENTRY_NOT_EDITABLE",
	);
});

test("CMS-04: list filters by type/status/locale with pagination", () => {
	const { cms } = makeStack();
	makeArticleType(cms);
	for (let i = 0; i < 3; i += 1) {
		cms.createEntry(SITE_A, {
			typeCode: "bai-viet",
			slug: `bai-${i}`,
			title: `Bài ${i}`,
			fields: { "tom-tat": "a", "chuyen-muc": "kinh-doanh" },
		});
	}
	const en = cms.createEntry(SITE_A, {
		typeCode: "bai-viet",
		slug: "english-post",
		title: "English",
		locale: "en",
		fields: { "tom-tat": "a", "chuyen-muc": "kinh-doanh" },
	});
	cms.transitionEntry(SITE_A, en.id, "in_review");

	assert.equal(cms.listEntries(SITE_A).total, 4);
	assert.equal(cms.listEntries(SITE_A, { locale: "en" }).total, 1);
	assert.equal(cms.listEntries(SITE_A, { status: "in_review" }).total, 1);
	assert.equal(cms.listEntries(SITE_A, { status: "draft" }).total, 3);
	const page = cms.listEntries(SITE_A, { page: 2, pageSize: 2 });
	assert.equal(page.items.length, 2);
	assert.equal(page.total, 4);
	assert.equal(page.totalPages, 2);
	throwsCode(
		() => cms.listEntries(SITE_A, { status: "live" }),
		"VALIDATION_FAILED",
	);
});

test("CMS: tenant isolation is absolute (404 across sites)", () => {
	const { cms } = makeStack();
	makeArticleType(cms);
	const entry = cms.createEntry(SITE_A, {
		typeCode: "bai-viet",
		slug: "rieng-tu",
		title: "Riêng tư",
		fields: { "tom-tat": "a", "chuyen-muc": "kinh-doanh" },
	});
	throwsCode(() => cms.getContentType(SITE_B, "bai-viet"), "CONTENT_TYPE_NOT_FOUND");
	throwsCode(() => cms.getEntry(SITE_B, entry.id), "ENTRY_NOT_FOUND");
	throwsCode(
		() => cms.transitionEntry(SITE_B, entry.id, "in_review"),
		"ENTRY_NOT_FOUND",
	);
	throwsCode(
		() => cms.updateEntry(SITE_B, entry.id, { title: "Chiếm" }),
		"ENTRY_NOT_FOUND",
	);
	assert.equal(cms.listEntries(SITE_B).total, 0);
	assert.equal(cms.listContentTypes(SITE_B).length, 0);
});
