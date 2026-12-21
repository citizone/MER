import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { CustomizationEngineService } from "../../packages/backend-modules/src/groups/system/modules/customization-engine/application/customization-engine.service";
import { InMemoryCustomizationEngineStore } from "../../packages/backend-modules/src/groups/system/modules/customization-engine/application/customization-engine-store";

const SITE_A = "11111111-1111-4111-8111-111111111111";
const SITE_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) =>
			error instanceof Error && (error as ApiError).code === code,
	);
}

function validationFields(fn: () => unknown): { field: string; code: string }[] {
	try {
		fn();
	} catch (error) {
		assert.ok(error instanceof Error);
		assert.equal((error as ApiError).code, "VALIDATION_FAILED");
		const details = (error as ApiError).details as {
			fields: { field: string; code: string }[];
		};
		return details.fields;
	}
	assert.fail("expected VALIDATION_FAILED");
}

function makeStack() {
	const audit = new AuditStore();
	const cust = new CustomizationEngineService(
		new InMemoryCustomizationEngineStore(),
		{ audit },
	);
	return { audit, cust };
}

function makeProductFields(cust: CustomizationEngineService, tenant = SITE_A) {
	cust.createField(
		tenant,
		{
			objectType: "product",
			key: "han-su-dung",
			label: "Hạn sử dụng",
			type: "date",
			required: true,
			showInList: true,
			order: 2,
		},
		{ actorId: "admin-a" },
	);
	cust.createField(tenant, {
		objectType: "product",
		key: "loai-da",
		label: "Loại da",
		type: "select",
		options: ["kho", "dau", "hon-hop"],
		defaultValue: "hon-hop",
		showInList: true,
		order: 1,
	});
	cust.createField(tenant, {
		objectType: "product",
		key: "ghi-chu-noi-bo",
		label: "Ghi chú nội bộ",
		type: "richtext",
		showInForm: false,
		order: 3,
	});
	cust.createField(tenant, {
		objectType: "product",
		key: "anh-phu",
		label: "Ảnh phụ",
		type: "media",
		order: 4,
	});
}

test("CUST-01: custom fields + values round-trip with defaults and partial merge", () => {
	const { cust } = makeStack();
	makeProductFields(cust);

	const set = cust.setValues(SITE_A, "product", "prod-1", {
		"han-su-dung": "2027-12-31",
		"loai-da": "kho",
	});
	assert.equal(set.values["han-su-dung"], "2027-12-31");
	assert.equal(set.values["loai-da"], "kho");
	assert.equal(set.fields.length, 4);
	assert.deepEqual(set.orphanKeys, []);

	// Partial merge keeps earlier values; default fills the rest.
	const merged = cust.setValues(SITE_A, "product", "prod-2", {
		"han-su-dung": "2028-01-15",
	});
	assert.equal(merged.values["loai-da"], "hon-hop");
	const again = cust.setValues(SITE_A, "product", "prod-1", {
		"anh-phu": "https://cdn.example.com/a.jpg",
	});
	assert.equal(again.values["han-su-dung"], "2027-12-31");
	assert.equal(again.values["anh-phu"], "https://cdn.example.com/a.jpg");
});

test("CUST-01: invalid values report every field error together", () => {
	const { cust } = makeStack();
	makeProductFields(cust);
	const fields = validationFields(() =>
		cust.setValues(SITE_A, "product", "prod-x", {
			"han-su-dung": "2027-02-30",
			"loai-da": "nhay-cam",
			"anh-phu": "khong-phai-url",
			"truong-la": 1,
		}),
	);
	assert.deepEqual(
		fields.map((f) => f.field).sort(),
		["anh-phu", "han-su-dung", "loai-da", "truong-la"],
	);
	// Missing required is reported too.
	const missing = validationFields(() =>
		cust.setValues(SITE_A, "product", "prod-y", { "loai-da": "dau" }),
	);
	assert.deepEqual(missing.map((f) => f.field), ["han-su-dung"]);
});

test("CUST-01: reserved core keys, duplicate keys and bad definitions are refused", () => {
	const { cust } = makeStack();
	makeProductFields(cust);
	for (const key of ["id", "tenantId", "createdAt", "status", "slug", "name"]) {
		const fields = validationFields(() =>
			cust.createField(SITE_A, {
				objectType: "product",
				key,
				label: "Trùng lõi",
				type: "text",
			}),
		);
		assert.equal(fields[0]!.code, "RESERVED_KEY", key);
	}
	throwsCode(
		() =>
			cust.createField(SITE_A, {
				objectType: "product",
				key: "loai-da",
				label: "Trùng",
				type: "text",
			}),
		"CUSTOM_FIELD_EXISTS",
	);
	// Same key on another objectType is fine.
	cust.createField(SITE_A, {
		objectType: "customer",
		key: "loai-da",
		label: "Loại da khách",
		type: "text",
	});
	// Definition errors aggregate: bad slug, missing label, unknown
	// type, select without options, bad default.
	const fields = validationFields(() =>
		cust.createField(SITE_A, {
			objectType: "Product X",
			key: "Bad Key",
			label: "",
			type: "select",
			required: "yes",
			order: "first",
		}),
	);
	assert.ok(fields.length >= 5, JSON.stringify(fields));
});

test("CUST-01: admin schema orders form fields and list columns by config", () => {
	const { cust } = makeStack();
	makeProductFields(cust);
	const schema = cust.getAdminSchema(SITE_A, "product");
	assert.deepEqual(
		schema.formFields.map((f) => f.key),
		["loai-da", "han-su-dung", "anh-phu"],
	);
	assert.deepEqual(schema.formFields[0]!.options, ["kho", "dau", "hon-hop"]);
	assert.equal(schema.formFields[0]!.defaultValue, "hon-hop");
	assert.equal(schema.formFields[1]!.required, true);
	assert.deepEqual(
		schema.listColumns.map((c) => c.key),
		["loai-da", "han-su-dung"],
	);
});

test("CUST-01: deleting a definition keeps values as orphans", () => {
	const { cust } = makeStack();
	makeProductFields(cust);
	cust.setValues(SITE_A, "product", "prod-1", {
		"han-su-dung": "2027-12-31",
		"anh-phu": "https://cdn.example.com/a.jpg",
	});
	const field = cust
		.listFields(SITE_A, "product")
		.find((f) => f.key === "anh-phu")!;
	const result = cust.deleteField(SITE_A, field.id, { actorId: "admin-a" });
	assert.equal(result.orphanedValueCount, 1);
	assert.deepEqual(result.orphanedObjectIds, ["prod-1"]);
	const values = cust.getValues(SITE_A, "product", "prod-1");
	assert.equal(values.values["anh-phu"], "https://cdn.example.com/a.jpg");
	assert.deepEqual(values.orphanKeys, ["anh-phu"]);
	throwsCode(() => cust.deleteField(SITE_A, field.id), "CUSTOM_FIELD_NOT_FOUND");
});

test("CUST-07: core upgrade merge adds defaults, keeps customer config, reports conflicts", () => {
	const { cust } = makeStack();
	makeProductFields(cust);
	cust.setValues(SITE_A, "product", "prod-1", {
		"han-su-dung": "2027-12-31",
		"loai-da": "kho",
	});
	const before = cust.exportCustomizations(SITE_A);
	assert.equal(before.version, 4);
	assert.equal(before.history.length, 4);
	assert.equal(before.history[0]!.actorId, "admin-a");

	// Simulated core/blueprint upgrade: one brand-new default, one
	// identical-key default (customer already customized the label),
	// one colliding key with a different type.
	const report = cust.mergeCoreDefaults(
		SITE_A,
		[
			{
				objectType: "product",
				key: "xuat-xu",
				label: "Xuất xứ",
				type: "text",
				showInList: true,
			},
			{
				objectType: "product",
				key: "loai-da",
				label: "Loại da (mặc định lõi)",
				type: "select",
				options: ["kho", "dau"],
			},
			{
				objectType: "product",
				key: "han-su-dung",
				label: "Hạn sử dụng (lõi)",
				type: "text",
			},
		],
		{ actorId: "core-upgrade" },
	);
	assert.deepEqual(report.added, [{ objectType: "product", key: "xuat-xu" }]);
	assert.deepEqual(report.kept, [{ objectType: "product", key: "loai-da" }]);
	assert.deepEqual(report.conflicts, [
		{
			objectType: "product",
			key: "han-su-dung",
			coreType: "text",
			customerType: "date",
		},
	]);
	assert.equal(report.version, 5);

	// Customer definition and values untouched by the upgrade.
	const fields = cust.listFields(SITE_A, "product");
	assert.equal(fields.find((f) => f.key === "loai-da")?.label, "Loại da");
	assert.equal(fields.find((f) => f.key === "han-su-dung")?.type, "date");
	assert.equal(fields.find((f) => f.key === "xuat-xu")?.source, "core-default");
	assert.equal(
		cust.getValues(SITE_A, "product", "prod-1").values["loai-da"],
		"kho",
	);

	// Pre-upgrade snapshot still verifies intact after the upgrade.
	assert.deepEqual(cust.verifyIntact(SITE_A, before), {
		intact: true,
		differences: [],
	});
	// A tampered snapshot is detected.
	const tampered = structuredClone(before);
	tampered.values[0]!.values["loai-da"] = "dau";
	tampered.fields = tampered.fields.filter((f) => f.key !== "anh-phu");
	const check = cust.verifyIntact(SITE_A, {
		...tampered,
		fields: [
			...tampered.fields,
			{ ...before.fields[0]!, key: "khong-ton-tai" },
		],
	});
	assert.equal(check.intact, false);
	assert.ok(check.differences.length >= 2, JSON.stringify(check));

	// Re-running the same upgrade is a no-op (no version bump).
	const again = cust.mergeCoreDefaults(SITE_A, [
		{ objectType: "product", key: "xuat-xu", label: "Xuất xứ", type: "text" },
	]);
	assert.deepEqual(again.added, []);
	assert.equal(again.version, 5);
});

test("CUST: tenant isolation is absolute", () => {
	const { cust } = makeStack();
	makeProductFields(cust);
	cust.setValues(SITE_A, "product", "prod-1", {
		"han-su-dung": "2027-12-31",
	});
	assert.deepEqual(cust.listFields(SITE_B, "product"), []);
	assert.deepEqual(cust.getValues(SITE_B, "product", "prod-1").values, {});
	assert.deepEqual(cust.getAdminSchema(SITE_B, "product").formFields, []);
	const fieldId = cust.listFields(SITE_A, "product")[0]!.id;
	throwsCode(() => cust.deleteField(SITE_B, fieldId), "CUSTOM_FIELD_NOT_FOUND");
	const snapshotB = cust.exportCustomizations(SITE_B);
	assert.equal(snapshotB.fields.length, 0);
	assert.equal(snapshotB.version, 0);
	// Same definition in tenant B does not collide with tenant A.
	cust.createField(SITE_B, {
		objectType: "product",
		key: "loai-da",
		label: "Loại da B",
		type: "text",
	});
	assert.equal(cust.listFields(SITE_B, "product").length, 1);
});
