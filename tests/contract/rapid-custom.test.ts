import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { CustomizationEngineService } from "../../packages/backend-modules/src/groups/system/modules/customization-engine/application/customization-engine.service";
import { InMemoryCustomizationEngineStore } from "../../packages/backend-modules/src/groups/system/modules/customization-engine/application/customization-engine-store";
import { parseFormula } from "../../packages/backend-modules/src/groups/system/modules/customization-engine/domain/formula";

const SITE_A = "11111111-1111-4111-8111-111111111111";
const SITE_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) =>
			error instanceof Error && (error as ApiError).code === code,
	);
}

function validationFields(
	fn: () => unknown,
): { field: string; code: string }[] {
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

/** A warranty-ticket object a shop might need, defined by config only. */
function defineWarranty(cust: CustomizationEngineService, tenant = SITE_A) {
	return cust.defineObject(
		tenant,
		{
			code: "phieu-bao-hanh",
			name: "Phiếu bảo hành",
			titleField: "ten-khach",
			statuses: ["moi", "dang-xu-ly", "hoan-thanh", "huy"],
			transitions: {
				moi: ["dang-xu-ly", "huy"],
				"dang-xu-ly": ["hoan-thanh", "huy"],
				"hoan-thanh": [],
				huy: [],
			},
			fields: [
				{
					key: "ten-khach",
					label: "Tên khách",
					type: "text",
					required: true,
					showInList: true,
					order: 1,
				},
				{
					key: "so-dien-thoai",
					label: "Số điện thoại",
					type: "text",
					section: "Liên hệ",
					order: 2,
				},
				{
					key: "loai-may",
					label: "Loại máy",
					type: "select",
					options: ["dien-thoai", "laptop", "khac"],
					defaultValue: "khac",
					showInList: true,
					order: 3,
				},
				{
					key: "ngay-nhan",
					label: "Ngày nhận",
					type: "date",
					required: true,
					order: 4,
				},
				{ key: "anh-may", label: "Ảnh máy", type: "media", order: 5 },
				{
					key: "phi-linh-kien",
					label: "Phí linh kiện",
					type: "number",
					defaultValue: 0,
					order: 6,
				},
				{
					key: "phi-cong",
					label: "Phí công",
					type: "number",
					defaultFormula: "100000",
					order: 7,
				},
				{
					key: "giam-gia",
					label: "Giảm giá",
					type: "number",
					defaultValue: 0,
					order: 8,
				},
				{
					key: "tong-phi",
					label: "Tổng phí",
					type: "computed",
					formula: "{phi-linh-kien} + {phi-cong} - {giam-gia}",
					showInList: true,
					order: 9,
				},
			],
		},
		{ actorId: "dev-a" },
	);
}

test("CUST-02/03/05: custom object CRUD, computed formula, admin schema", () => {
	const { cust } = makeStack();
	const object = defineWarranty(cust);
	assert.equal(object.fields.length, 9);
	throwsCode(() => defineWarranty(cust), "CUSTOM_OBJECT_EXISTS");

	const created = cust.createRecord(SITE_A, "phieu-bao-hanh", {
		values: {
			"ten-khach": "Nguyễn Văn A",
			"loai-may": "laptop",
			"ngay-nhan": "2026-12-10",
			"phi-linh-kien": 500000,
			"giam-gia": 50000,
		},
	});
	assert.equal(created.status, "moi");
	assert.equal(created.title, "Nguyễn Văn A");
	// phi-cong defaults by formula (100000); tong-phi is computed.
	assert.equal(created.values["phi-cong"], 100000);
	assert.equal(created.values["tong-phi"], 550000);

	cust.createRecord(SITE_A, "phieu-bao-hanh", {
		"ten-khach": "Trần Thị B",
		"ngay-nhan": "2026-12-11",
	});
	const list = cust.listRecords(SITE_A, "phieu-bao-hanh", {
		"loai-may": "laptop",
		page: "1",
		pageSize: "10",
	});
	assert.equal(list.total, 1);
	assert.equal(list.items[0]!.values["ten-khach"], "Nguyễn Văn A");
	const all = cust.listRecords(SITE_A, "phieu-bao-hanh", { status: "moi" });
	assert.equal(all.total, 2);

	const updated = cust.updateRecord(SITE_A, "phieu-bao-hanh", created.id, {
		values: { "phi-linh-kien": 600000 },
		status: "dang-xu-ly",
	});
	assert.equal(updated.status, "dang-xu-ly");
	assert.equal(updated.values["tong-phi"], 650000);

	// Invalid transition moi -> hoan-thanh is refused with 409.
	const second = all.items.find((r) => r.id !== created.id)!;
	throwsCode(
		() =>
			cust.updateRecord(SITE_A, "phieu-bao-hanh", second.id, {
				status: "hoan-thanh",
			}),
		"INVALID_TRANSITION",
	);

	const schema = cust.getObjectAdminSchema(SITE_A, "phieu-bao-hanh");
	assert.equal(schema.titleField, "ten-khach");
	assert.ok(schema.listColumns.some((c) => c.key === "tong-phi"));
	assert.ok(
		schema.detailSections.some((s) => s.label === "Liên hệ"),
		"detail sections group by field section",
	);
	assert.deepEqual(schema.statusActions.find((a) => a.from === "moi")?.to, [
		"dang-xu-ly",
		"huy",
	]);

	const deleted = cust.deleteRecord(SITE_A, "phieu-bao-hanh", second.id);
	assert.equal(deleted.deleted.id, second.id);
	throwsCode(
		() => cust.getRecord(SITE_A, "phieu-bao-hanh", second.id),
		"CUSTOM_RECORD_NOT_FOUND",
	);
});

test("CUST-02: record validation reports every field error together", () => {
	const { cust } = makeStack();
	defineWarranty(cust);
	const fields = validationFields(() =>
		cust.createRecord(SITE_A, "phieu-bao-hanh", {
			values: {
				"loai-may": "may-giat",
				"ngay-nhan": "2026-02-30",
				"anh-may": "khong-phai-url",
				"phi-linh-kien": "nam-tram",
				"tong-phi": 1,
				"truong-la": true,
			},
		}),
	);
	const byField = new Map(fields.map((f) => [f.field, f.code]));
	assert.equal(byField.get("ten-khach"), "REQUIRED");
	assert.equal(byField.get("loai-may"), "INVALID_VALUE");
	assert.equal(byField.get("ngay-nhan"), "INVALID_VALUE");
	assert.equal(byField.get("anh-may"), "INVALID_VALUE");
	assert.equal(byField.get("phi-linh-kien"), "INVALID_VALUE");
	assert.equal(byField.get("truong-la"), "UNKNOWN_FIELD");
});

test("CUST-04: rules block, setField and requireField on record CRUD", () => {
	const { cust } = makeStack();
	defineWarranty(cust);
	// Expensive repairs need a phone number and get flagged by fee.
	cust.defineRule(SITE_A, {
		objectCode: "phieu-bao-hanh",
		name: "Phi cao can SDT",
		trigger: "beforeCreate",
		conditions: [
			{ field: "phi-linh-kien", operator: "gt", value: 1000000 },
		],
		actions: [{ type: "requireField", field: "so-dien-thoai" }],
	});
	cust.defineRule(SITE_A, {
		objectCode: "phieu-bao-hanh",
		name: "Chan giam gia am",
		trigger: "beforeCreate",
		conditions: [{ field: "giam-gia", operator: "lt", value: 0 }],
		actions: [{ type: "block", message: "Giảm giá không được âm" }],
	});
	cust.defineRule(SITE_A, {
		objectCode: "phieu-bao-hanh",
		name: "Laptop mien phi cong",
		trigger: "beforeCreate",
		conditions: [{ field: "loai-may", operator: "eq", value: "laptop" }],
		actions: [{ type: "setField", field: "phi-cong", value: 0 }],
	});

	const missing = validationFields(() =>
		cust.createRecord(SITE_A, "phieu-bao-hanh", {
			values: {
				"ten-khach": "A",
				"ngay-nhan": "2026-12-10",
				"phi-linh-kien": 2000000,
			},
		}),
	);
	assert.ok(
		missing.some(
			(f) => f.field === "so-dien-thoai" && f.code === "REQUIRED",
		),
	);

	assert.throws(
		() =>
			cust.createRecord(SITE_A, "phieu-bao-hanh", {
				values: {
					"ten-khach": "A",
					"ngay-nhan": "2026-12-10",
					"giam-gia": -1,
				},
			}),
		(error: unknown) =>
			error instanceof Error &&
			(error as ApiError).code === "RULE_BLOCKED" &&
			(error as Error).message === "Giảm giá không được âm",
	);

	const laptop = cust.createRecord(SITE_A, "phieu-bao-hanh", {
		values: {
			"ten-khach": "B",
			"loai-may": "laptop",
			"ngay-nhan": "2026-12-10",
			"phi-linh-kien": 300000,
		},
	});
	assert.equal(laptop.values["phi-cong"], 0);
	assert.equal(laptop.values["tong-phi"], 300000);

	// Invalid rule definitions are refused with grouped errors.
	const ruleFields = validationFields(() =>
		cust.defineRule(SITE_A, {
			objectCode: "phieu-bao-hanh",
			trigger: "afterCreate",
			conditions: [{ field: "khong-co", operator: "eq", value: 1 }],
			actions: [{ type: "block" }],
		}),
	);
	assert.ok(ruleFields.length >= 2);
	assert.equal(cust.listRules(SITE_A, "phieu-bao-hanh").length, 3);
});

test("CUST-05: bad formulas are refused at definition time, parser is safe", () => {
	const { cust } = makeStack();
	const fields = validationFields(() =>
		cust.defineObject(SITE_A, {
			code: "vat-tu",
			name: "Vật tư",
			fields: [
				{ key: "so-luong", label: "Số lượng", type: "number" },
				{ key: "don-gia", label: "Đơn giá", type: "number" },
				{ key: "ten", label: "Tên", type: "text" },
				{
					key: "thanh-tien",
					label: "Thành tiền",
					type: "computed",
					formula: "{so-luong} * {khong-co}",
				},
				{
					key: "xau",
					label: "Xấu",
					type: "computed",
					formula: "process.exit(1)",
				},
				{
					key: "vong-a",
					label: "Vòng A",
					type: "computed",
					formula: "{vong-b} + 1",
				},
				{
					key: "vong-b",
					label: "Vòng B",
					type: "computed",
					formula: "{vong-a} + 1",
				},
			],
		}),
	);
	assert.ok(fields.some((f) => f.code === "UNKNOWN_FIELD"));
	assert.ok(fields.some((f) => f.code === "INVALID_FORMULA"));
	// Nothing was defined.
	throwsCode(
		() => cust.getObject(SITE_A, "vat-tu"),
		"CUSTOM_OBJECT_NOT_FOUND",
	);

	assert.throws(() => parseFormula("1; DROP TABLE"));
	assert.throws(() => parseFormula("a.b"));
	assert.equal(
		parseFormula("-(1 + 2) * {so-luong}").references[0],
		"so-luong",
	);
});

test("CUST-06: export/import round-trip, atomic import, version rollback", () => {
	const { cust } = makeStack();
	defineWarranty(cust);
	cust.defineRule(SITE_A, {
		objectCode: "phieu-bao-hanh",
		trigger: "beforeCreate",
		conditions: [],
		actions: [{ type: "setField", field: "giam-gia", value: 0 }],
	});
	const exported = cust.exportCustomizations(SITE_A);
	assert.equal(exported.objects?.length, 1);
	assert.equal(exported.rules?.length, 1);
	const versionAfterSetup = exported.version;

	// Import into another tenant: object + rule arrive, records work.
	const imported = cust.importCustomizations(SITE_B, {
		fields: exported.fields,
		objects: exported.objects,
		rules: exported.rules,
	});
	assert.equal(imported.imported.objects, 1);
	const record = cust.createRecord(SITE_B, "phieu-bao-hanh", {
		values: { "ten-khach": "Khách B", "ngay-nhan": "2026-12-10" },
	});
	assert.equal(record.values["tong-phi"], 100000);

	// Broken import applies nothing at all.
	validationFields(() =>
		cust.importCustomizations(SITE_B, {
			objects: [
				{
					code: "ok-object",
					name: "OK",
					fields: [{ key: "ten", label: "Tên", type: "text" }],
				},
				{ code: "bad object!", name: "", fields: [] },
			],
		}),
	);
	throwsCode(
		() => cust.getObject(SITE_B, "ok-object"),
		"CUSTOM_OBJECT_NOT_FOUND",
	);

	// Rollback: define another object, then roll config back.
	cust.defineObject(SITE_A, {
		code: "lich-hen",
		name: "Lịch hẹn",
		fields: [
			{
				key: "noi-dung",
				label: "Nội dung",
				type: "text",
				required: true,
			},
		],
	});
	assert.equal(cust.listObjects(SITE_A).length, 2);
	const versions = cust.listVersions(SITE_A);
	assert.ok(versions.snapshots.some((s) => s.version === versionAfterSetup));
	const rolled = cust.rollbackConfig(SITE_A, versionAfterSetup);
	assert.ok(rolled.version > versionAfterSetup);
	assert.deepEqual(
		cust.listObjects(SITE_A).map((o) => o.code),
		["phieu-bao-hanh"],
	);
	throwsCode(
		() => cust.rollbackConfig(SITE_A, 9999),
		"CONFIG_VERSION_NOT_FOUND",
	);
});

test("Rapid Custom: tenant isolation for objects, records and rules", () => {
	const { cust, audit } = makeStack();
	defineWarranty(cust);
	const record = cust.createRecord(SITE_A, "phieu-bao-hanh", {
		values: { "ten-khach": "A", "ngay-nhan": "2026-12-10" },
	});
	throwsCode(
		() => cust.getObject(SITE_B, "phieu-bao-hanh"),
		"CUSTOM_OBJECT_NOT_FOUND",
	);
	throwsCode(
		() => cust.getRecord(SITE_B, "phieu-bao-hanh", record.id),
		"CUSTOM_OBJECT_NOT_FOUND",
	);
	assert.deepEqual(cust.listObjects(SITE_B), []);
	assert.deepEqual(cust.listRules(SITE_B), []);
	assert.ok(
		audit
			.query(SITE_A, { action: "customization.object-defined" })
			.items.some(
				(entry) => entry.action === "customization.object-defined",
			),
	);
});
