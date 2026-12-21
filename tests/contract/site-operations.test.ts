import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { ContentCmsService } from "../../packages/backend-modules/src/groups/system/modules/content-cms/application/content-cms.service";
import { InMemoryContentCmsStore } from "../../packages/backend-modules/src/groups/system/modules/content-cms/application/content-cms-store";
import { CustomizationEngineService } from "../../packages/backend-modules/src/groups/system/modules/customization-engine/application/customization-engine.service";
import { InMemoryCustomizationEngineStore } from "../../packages/backend-modules/src/groups/system/modules/customization-engine/application/customization-engine-store";
import { PlatformCoreService } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core.service";
import { InMemoryPlatformCoreStore } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core-store";
import { SiteBuilderService } from "../../packages/backend-modules/src/groups/system/modules/site-builder/application/site-builder.service";
import { InMemorySiteBuilderStore } from "../../packages/backend-modules/src/groups/system/modules/site-builder/application/site-builder-store";
import { WebsitePacksService } from "../../packages/backend-modules/src/groups/system/modules/website-packs/application/website-packs.service";
import { SiteOperationsService } from "../../packages/backend-modules/src/groups/system/modules/site-operations/application/site-operations.service";
import { InMemorySiteOperationsStore } from "../../packages/backend-modules/src/groups/system/modules/site-operations/application/site-operations-store";
import { HANDOVER_CHECKLIST } from "../../packages/backend-modules/src/groups/system/modules/site-operations/domain/site-operations";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";

function makeStack() {
	const audit = new AuditStore();
	const platformCore = new PlatformCoreService(new InMemoryPlatformCoreStore(), {
		audit,
	});
	const sites = new SiteBuilderService(new InMemorySiteBuilderStore(), {
		audit,
		platformCore,
	});
	const cms = new ContentCmsService(new InMemoryContentCmsStore(), { audit });
	const packs = new WebsitePacksService({ audit, platformCore, sites, cms });
	const customization = new CustomizationEngineService(
		new InMemoryCustomizationEngineStore(),
		{ audit },
	);
	const operations = new SiteOperationsService(
		new InMemorySiteOperationsStore(),
		{ audit, packs, sites, customization },
	);
	return { audit, platformCore, sites, cms, packs, customization, operations };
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

function provisionNews(operations: SiteOperationsService, code = "tin-tuc-abc") {
	return operations.provisionSite(TENANT, {
		blueprintCode: "news",
		siteCode: code,
		siteName: "Tin tức ABC",
		domains: [`${code}.vn`],
		customerName: "Công ty ABC",
		contactEmail: "lienhe@abc.vn",
	});
}

test("SOPS-01: provision news thật qua blueprint, checklist đủ -> handover -> go-live", () => {
	const { operations, sites, cms } = makeStack();
	const { operation, provision } = provisionNews(operations);
	assert.equal(operation.status, "provisioning");
	assert.equal(operation.siteCode, "tin-tuc-abc");
	assert.equal(operation.blueprintCode, "news");
	assert.equal(operation.customerName, "Công ty ABC");
	assert.equal(operation.contactEmail, "lienhe@abc.vn");
	assert.deepEqual(
		operation.checklist.map((item) => item.key),
		HANDOVER_CHECKLIST.map((item) => item.key),
	);
	assert.ok(operation.checklist.every((item) => !item.done));
	// Provisioning thật: site + content types của blueprint đã tồn tại.
	assert.equal(sites.getSite(TENANT, operation.siteId).code, "tin-tuc-abc");
	assert.ok(provision.createdContentTypes.includes("bai-viet"));
	assert.ok(cms.listContentTypes(TENANT).some((t) => t.code === "bai-viet"));

	let current = operation;
	for (const item of HANDOVER_CHECKLIST) {
		current = operations.completeChecklistItem(TENANT, operation.id, item.key, "đã xong", {
			actorId: "ops-1",
		});
	}
	assert.equal(current.status, "handover");
	assert.ok(current.checklist.every((item) => item.done && item.doneBy === "ops-1"));

	const live = operations.goLive(TENANT, operation.id, { actorId: "ops-1" });
	assert.equal(live.status, "live");
	assert.ok(live.liveAt);
	assert.equal(sites.getSite(TENANT, operation.siteId).status, "published");

	// Suspend/resume đồng bộ trạng thái site thật.
	const suspended = operations.suspendOperation(TENANT, operation.id);
	assert.equal(suspended.status, "suspended");
	assert.equal(sites.getSite(TENANT, operation.siteId).status, "suspended");
	const resumed = operations.resumeOperation(TENANT, operation.id);
	assert.equal(resumed.status, "live");
	assert.equal(sites.getSite(TENANT, operation.siteId).status, "published");
});

test("SOPS-01: go-live thiếu checklist bị chặn 409 nêu mục còn thiếu", () => {
	const { operations } = makeStack();
	const { operation } = provisionNews(operations);
	operations.completeChecklistItem(TENANT, operation.id, "ssl");
	const error = throwsCode(
		() => operations.goLive(TENANT, operation.id),
		"HANDOVER_INCOMPLETE",
	);
	assert.equal(error.status, 409);
	const missing = (error.details as { missing: string[] }).missing;
	assert.ok(!missing.includes("ssl"));
	assert.ok(missing.includes("domain-tro-ve-he-thong"));
	assert.equal(missing.length, HANDOVER_CHECKLIST.length - 1);
	// Mục checklist lạ -> 404.
	throwsCode(
		() => operations.completeChecklistItem(TENANT, operation.id, "khong-co"),
		"CHECKLIST_ITEM_NOT_FOUND",
	);
});

test("SOPS-01: email liên hệ sai bị báo lỗi, không tạo site", () => {
	const { operations, sites } = makeStack();
	const error = throwsCode(
		() =>
			operations.provisionSite(TENANT, {
				blueprintCode: "news",
				siteCode: "tin-tuc-sai-email",
				siteName: "Tin tức",
				domains: ["tintucsai.vn"],
				contactEmail: "khong-phai-email",
			}),
		"VALIDATION_FAILED",
	);
	const fields = (error.details as { fields: { field: string }[] }).fields;
	assert.deepEqual(fields.map((f) => f.field), ["contactEmail"]);
	assert.equal(sites.listSites(TENANT).length, 0);
	assert.equal(operations.listOperations(TENANT).length, 0);
});

test("SOPS-05: đợt nâng cấp 2 site — một xung đột tùy biến, một sạch; tùy biến nguyên vẹn", () => {
	const { operations, customization } = makeStack();
	const first = provisionNews(operations, "tin-tuc-mot").operation;
	const second = provisionNews(operations, "tin-tuc-hai").operation;

	// Khách đã tùy biến trường product.diem-thuong kiểu text + có giá trị.
	customization.createField(TENANT, {
		objectType: "product",
		key: "diem-thuong",
		label: "Điểm thưởng (khách tự định nghĩa)",
		type: "text",
	});
	customization.setValues(TENANT, "product", "sp-1", {
		"diem-thuong": "VIP",
	});
	const before = customization.exportCustomizations(TENANT);

	const wave = operations.createUpgradeWave(TENANT, {
		name: "Nâng cấp CORE 2.1",
		targetVersion: "2.1.0",
		siteIds: [first.siteId, second.siteId],
		coreDefaults: [
			{
				objectType: "product",
				key: "han-su-dung",
				label: "Hạn sử dụng",
				type: "date",
			},
		],
		// Site 1 nhận thêm mặc định lõi trùng key nhưng khác kiểu với tùy biến khách.
		siteDefaults: {
			[first.siteId]: [
				{
					objectType: "product",
					key: "diem-thuong",
					label: "Điểm thưởng",
					type: "number",
				},
			],
		},
	});
	assert.equal(wave.status, "planned");
	assert.ok(wave.sites.every((site) => site.status === "pending"));

	const ran = operations.runUpgradeWave(TENANT, wave.id, { actorId: "ops-1" });
	assert.equal(ran.status, "completed_with_conflicts");
	const siteOne = ran.sites[0]!;
	const siteTwo = ran.sites[1]!;
	assert.equal(siteOne.status, "conflict");
	assert.equal(siteOne.conflicts?.length, 1);
	assert.equal(siteOne.conflicts?.[0]?.coreType, "number");
	assert.equal(siteOne.conflicts?.[0]?.customerType, "text");
	assert.equal(siteOne.customizationsIntact, true);
	assert.equal(siteTwo.status, "upgraded");
	assert.equal(siteTwo.customizationsIntact, true);

	// Tùy biến khách nguyên vẹn sau đợt: định nghĩa + giá trị không đổi,
	// trường mặc định mới của lõi đã được thêm.
	const verification = customization.verifyIntact(TENANT, before);
	assert.equal(verification.intact, true, verification.differences.join("; "));
	const after = customization.exportCustomizations(TENANT);
	const customerField = after.fields.find((f) => f.key === "diem-thuong");
	assert.equal(customerField?.type, "text");
	assert.ok(after.fields.some((f) => f.key === "han-su-dung"));
	assert.equal(
		after.values.find((v) => v.objectId === "sp-1")?.values["diem-thuong"],
		"VIP",
	);

	// Chạy lại đợt đã xong bị chặn.
	const error = throwsCode(
		() => operations.runUpgradeWave(TENANT, wave.id),
		"UPGRADE_WAVE_ALREADY_RUN",
	);
	assert.equal(error.status, 409);
});

test("SOPS-05: input đợt nâng cấp sai báo mọi lỗi cùng lúc; site ngoài tenant bị chặn", () => {
	const { operations } = makeStack();
	const { operation } = provisionNews(operations);
	const error = throwsCode(
		() =>
			operations.createUpgradeWave(TENANT, {
				name: "",
				targetVersion: "khong-phai-semver",
				siteIds: [],
				coreDefaults: "khong-phai-mang",
			}),
		"VALIDATION_FAILED",
	);
	const fields = (error.details as { fields: { field: string }[] }).fields
		.map((f) => f.field)
		.sort();
	assert.deepEqual(fields, ["coreDefaults", "name", "siteIds", "targetVersion"]);

	// Site của tenant khác không đưa vào đợt được.
	throwsCode(
		() =>
			operations.createUpgradeWave(OTHER_TENANT, {
				name: "Đợt lạ",
				targetVersion: "2.1.0",
				siteIds: [operation.siteId],
			}),
		"SITE_NOT_FOUND",
	);
});

test("SOPS: cách ly tenant — bản ghi vận hành và đợt nâng cấp của tenant khác là 404", () => {
	const { operations } = makeStack();
	const { operation } = provisionNews(operations);
	const wave = operations.createUpgradeWave(TENANT, {
		name: "Đợt 2.1",
		targetVersion: "2.1.0",
		siteIds: [operation.siteId],
	});
	assert.equal(operations.listOperations(OTHER_TENANT).length, 0);
	assert.equal(operations.listUpgradeWaves(OTHER_TENANT).length, 0);
	throwsCode(
		() => operations.getOperation(OTHER_TENANT, operation.id),
		"SITE_OPERATION_NOT_FOUND",
	);
	throwsCode(
		() => operations.goLive(OTHER_TENANT, operation.id),
		"SITE_OPERATION_NOT_FOUND",
	);
	throwsCode(
		() => operations.getUpgradeWave(OTHER_TENANT, wave.id),
		"UPGRADE_WAVE_NOT_FOUND",
	);
	throwsCode(
		() => operations.runUpgradeWave(OTHER_TENANT, wave.id),
		"UPGRADE_WAVE_NOT_FOUND",
	);
});

test("SOPS-01: updateOperation syncs site code and contact, validates all fields", () => {
	const { operations } = makeStack();
	const { operation } = provisionNews(operations, "seed-ext-ops-site");
	const updated = operations.updateOperation(TENANT, operation.id, {
		siteCode: "mer-api",
		customerName: "MER Team",
		contactEmail: "Phuc.Pham.Dev@Gmail.com",
	});
	assert.equal(updated.siteCode, "mer-api");
	assert.equal(updated.customerName, "MER Team");
	assert.equal(updated.contactEmail, "phuc.pham.dev@gmail.com");
	assert.equal(
		operations.getOperation(TENANT, operation.id).siteCode,
		"mer-api",
	);
	const error = throwsCode(
		() =>
			operations.updateOperation(TENANT, operation.id, {
				siteCode: "Bad Code!",
				customerName: " ",
				contactEmail: "khong-phai-email",
			}),
		"VALIDATION_FAILED",
	);
	const fields = (
		error.details as { fields: { field: string }[] }
	).fields.map((f) => f.field);
	assert.deepEqual(fields.sort(), ["contactEmail", "customerName", "siteCode"]);
	throwsCode(
		() =>
			operations.updateOperation(OTHER_TENANT, operation.id, {
				customerName: "Kẻ lạ",
			}),
		"SITE_OPERATION_NOT_FOUND",
	);
});
