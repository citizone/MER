import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { assertEnvelope, runRouteMatrix } from "../../../support/route-matrix";

let api: TestApi;
let owner: TestActor;
let staff: TestActor;
let other: TestActor;
let base: string;
const suffix = randomUUID().slice(0, 8);
const objectCode = `phieu-${suffix}`;

before(async () => {
	api = await bootTestApi();
	const tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	other = await api.createActor(api.newTenant(), "owner");
	base = `/orgs/${tenant}/customization-engine`;
});
after(async () => {
	await api.close();
});
function req(
	method: string,
	path: string,
	body?: unknown,
	token: string | undefined = owner.token,
): Promise<ApiResponse> {
	return api.request(method, path, { token, body });
}
function expectError(res: ApiResponse, status: number, code: string) {
	assert.equal(res.status, status, JSON.stringify(res.body));
	assertEnvelope(res.body, code);
	assert.equal(res.body.error.code, code);
}

test("route matrix: every customization-engine route", async () => {
	const routes = await runRouteMatrix(api, "customization-engine", {
		owner,
		staff,
		otherTenantOwner: other,
	});
	assert.equal(routes.length, 23);
});

test("fields + values: round-trip, defaults, partial merge, admin schema, orphan delete", async () => {
	for (const field of [
		{
			objectType: "product",
			key: "han-su-dung",
			label: "Hạn sử dụng",
			type: "date",
			required: true,
			showInList: true,
			order: 2,
		},
		{
			objectType: "product",
			key: "loai-da",
			label: "Loại da",
			type: "select",
			options: ["kho", "dau", "hon-hop"],
			defaultValue: "hon-hop",
			showInList: true,
			order: 1,
		},
		{
			objectType: "product",
			key: "anh-phu",
			label: "Ảnh phụ",
			type: "media",
			order: 3,
		},
	]) {
		const res = await req("POST", `${base}/fields`, field);
		assert.equal(res.status, 201, JSON.stringify(res.body));
	}
	const list = await req("GET", `${base}/fields?objectType=product`);
	assert.equal(list.body.data.length, 3);
	const schema = await req("GET", `${base}/admin-schema/product`);
	assert.deepEqual(
		schema.body.data.formFields.map((f: any) => f.key),
		["loai-da", "han-su-dung", "anh-phu"],
	);
	assert.deepEqual(
		schema.body.data.listColumns.map((c: any) => c.key),
		["loai-da", "han-su-dung"],
	);

	const set = await req("PUT", `${base}/values/product/prod-1`, {
		values: {
			"han-su-dung": "2027-12-31",
			"loai-da": "kho",
			"anh-phu": "https://cdn.example.com/a.jpg",
		},
	});
	assert.equal(set.status, 200, JSON.stringify(set.body));
	assert.equal(set.body.data.values["loai-da"], "kho");
	const merged = await req("PUT", `${base}/values/product/prod-2`, {
		values: { "han-su-dung": "2028-01-15" },
	});
	assert.equal(merged.body.data.values["loai-da"], "hon-hop");
	const read = await req("GET", `${base}/values/product/prod-1`);
	assert.equal(read.body.data.values["han-su-dung"], "2027-12-31");

	const fieldId = list.body.data.find((f: any) => f.key === "anh-phu").id;
	const deleted = await req("DELETE", `${base}/fields/${fieldId}`);
	assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
	assert.equal(deleted.body.data.orphanedValueCount, 1);
	const afterDelete = await req("GET", `${base}/values/product/prod-1`);
	assert.deepEqual(afterDelete.body.data.orphanKeys, ["anh-phu"]);
	expectError(
		await req("DELETE", `${base}/fields/${fieldId}`),
		404,
		"CUSTOM_FIELD_NOT_FOUND",
	);
});

test("fields validation: reserved keys, duplicate, bad definitions, invalid values together", async () => {
	for (const key of ["id", "tenantId", "status", "slug"]) {
		const res = await req("POST", `${base}/fields`, {
			objectType: "product",
			key,
			label: "Trùng lõi",
			type: "text",
		});
		expectError(res, 400, "VALIDATION_FAILED");
		assert.equal(res.body.error.details.fields[0].code, "RESERVED_KEY");
	}
	expectError(
		await req("POST", `${base}/fields`, {
			objectType: "product",
			key: "loai-da",
			label: "Trùng",
			type: "text",
		}),
		409,
		"CUSTOM_FIELD_EXISTS",
	);
	const bad = await req("POST", `${base}/fields`, {
		objectType: "Product X",
		key: "Bad Key",
		label: "",
		type: "select",
		required: "yes",
		order: "first",
	});
	expectError(bad, 400, "VALIDATION_FAILED");
	assert.ok(bad.body.error.details.fields.length >= 5);
	for (const body of [
		{},
		{ objectType: null, key: null, label: null, type: null },
		{ objectType: 1, key: [], label: {}, type: 42 },
	]) {
		expectError(
			await req("POST", `${base}/fields`, body),
			400,
			"VALIDATION_FAILED",
		);
	}

	const invalidValues = await req("PUT", `${base}/values/product/prod-x`, {
		values: {
			"han-su-dung": "2027-02-30",
			"loai-da": "nhay-cam",
			"truong-la": 1,
		},
	});
	expectError(invalidValues, 400, "VALIDATION_FAILED");
	assert.deepEqual(
		invalidValues.body.error.details.fields.map((f: any) => f.field).sort(),
		["han-su-dung", "loai-da", "truong-la"],
	);
	const missing = await req("PUT", `${base}/values/product/prod-y`, {
		values: { "loai-da": "dau" },
	});
	expectError(missing, 400, "VALIDATION_FAILED");
	assert.deepEqual(
		missing.body.error.details.fields.map((f: any) => f.field),
		["han-su-dung"],
	);
});

test("export + merge-defaults: customer config kept, conflicts reported, idempotent rerun", async () => {
	const beforeExport = await req("GET", `${base}/export`);
	assert.equal(beforeExport.status, 200);
	assert.ok(beforeExport.body.data.version > 0);
	assert.ok(beforeExport.body.data.fields.length >= 2);

	const report = await req("POST", `${base}/merge-defaults`, {
		defaults: [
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
				label: "Loại da (lõi)",
				type: "select",
				options: ["kho", "dau"],
			},
			{
				objectType: "product",
				key: "han-su-dung",
				label: "Hạn (lõi)",
				type: "text",
			},
		],
	});
	assert.equal(report.status, 201, JSON.stringify(report.body));
	assert.deepEqual(report.body.data.added, [
		{ objectType: "product", key: "xuat-xu" },
	]);
	assert.deepEqual(report.body.data.kept, [
		{ objectType: "product", key: "loai-da" },
	]);
	assert.equal(report.body.data.conflicts.length, 1);
	assert.equal(report.body.data.conflicts[0].customerType, "date");

	const fields = await req("GET", `${base}/fields?objectType=product`);
	assert.equal(
		fields.body.data.find((f: any) => f.key === "loai-da").label,
		"Loại da",
	);
	const again = await req("POST", `${base}/merge-defaults`, {
		defaults: [
			{
				objectType: "product",
				key: "xuat-xu",
				label: "Xuất xứ",
				type: "text",
			},
		],
	});
	assert.deepEqual(again.body.data.added, []);
	expectError(
		await req("POST", `${base}/merge-defaults`, {
			defaults: "khong-phai-mang",
		}),
		400,
		"VALIDATION_FAILED",
	);
});

test("custom objects + records: CRUD, computed formula, transitions, pagination newest-first", async () => {
	const defined = await req("POST", `${base}/objects`, {
		code: objectCode,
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
			{
				key: "phi-linh-kien",
				label: "Phí linh kiện",
				type: "number",
				defaultValue: 0,
				order: 5,
			},
			{
				key: "phi-cong",
				label: "Phí công",
				type: "number",
				defaultFormula: "100000",
				order: 6,
			},
			{
				key: "giam-gia",
				label: "Giảm giá",
				type: "number",
				defaultValue: 0,
				order: 7,
			},
			{
				key: "tong-phi",
				label: "Tổng phí",
				type: "computed",
				formula: "{phi-linh-kien} + {phi-cong} - {giam-gia}",
				showInList: true,
				order: 8,
			},
		],
	});
	assert.equal(defined.status, 201, JSON.stringify(defined.body));
	expectError(
		await req("POST", `${base}/objects`, {
			code: objectCode,
			name: "Trùng",
			fields: [{ key: "ten", label: "Tên", type: "text" }],
		}),
		409,
		"CUSTOM_OBJECT_EXISTS",
	);
	const objects = await req("GET", `${base}/objects`);
	assert.ok(objects.body.data.some((o: any) => o.code === objectCode));
	const got = await req("GET", `${base}/objects/${objectCode}`);
	assert.equal(got.body.data.fields.length, 8);
	const schema = await req(
		"GET",
		`${base}/objects/${objectCode}/admin-schema`,
	);
	assert.equal(schema.body.data.titleField, "ten-khach");
	assert.ok(
		schema.body.data.listColumns.some((c: any) => c.key === "tong-phi"),
	);

	const created = await req("POST", `${base}/objects/${objectCode}/records`, {
		values: {
			"ten-khach": "Nguyễn Văn A",
			"loai-may": "laptop",
			"ngay-nhan": "2026-12-10",
			"phi-linh-kien": 500000,
			"giam-gia": 50000,
		},
	});
	assert.equal(created.status, 201, JSON.stringify(created.body));
	assert.equal(created.body.data.status, "moi");
	assert.equal(created.body.data.values["tong-phi"], 550000);
	const second = await req("POST", `${base}/objects/${objectCode}/records`, {
		values: { "ten-khach": "Trần Thị B", "ngay-nhan": "2026-12-11" },
	});
	assert.equal(second.status, 201);

	const list = await req(
		"GET",
		`${base}/objects/${objectCode}/records?status=moi&page=1&pageSize=1`,
	);
	assert.equal(list.body.data.total, 2);
	assert.equal(list.body.data.items.length, 1);
	assert.equal(
		list.body.data.items[0].id,
		second.body.data.id,
		"newest first",
	);
	const filtered = await req(
		"GET",
		`${base}/objects/${objectCode}/records?loai-may=laptop`,
	);
	assert.equal(filtered.body.data.total, 1);
	expectError(
		await req("GET", `${base}/objects/${objectCode}/records?truong-la=x`),
		400,
		"VALIDATION_FAILED",
	);

	const updated = await req(
		"PATCH",
		`${base}/objects/${objectCode}/records/${created.body.data.id}`,
		{ values: { "phi-linh-kien": 600000 }, status: "dang-xu-ly" },
	);
	assert.equal(updated.body.data.status, "dang-xu-ly");
	assert.equal(updated.body.data.values["tong-phi"], 650000);
	expectError(
		await req(
			"PATCH",
			`${base}/objects/${objectCode}/records/${second.body.data.id}`,
			{
				status: "hoan-thanh",
			},
		),
		409,
		"INVALID_TRANSITION",
	);

	const badRecord = await req(
		"POST",
		`${base}/objects/${objectCode}/records`,
		{
			values: {
				"loai-may": "may-giat",
				"ngay-nhan": "2026-02-30",
				"phi-linh-kien": "nam-tram",
				"truong-la": true,
			},
		},
	);
	expectError(badRecord, 400, "VALIDATION_FAILED");
	const byField = new Map(
		badRecord.body.error.details.fields.map((f: any) => [f.field, f.code]),
	);
	assert.equal(byField.get("ten-khach"), "REQUIRED");
	assert.equal(byField.get("loai-may"), "INVALID_VALUE");
	assert.equal(byField.get("truong-la"), "UNKNOWN_FIELD");

	const deleted = await req(
		"DELETE",
		`${base}/objects/${objectCode}/records/${second.body.data.id}`,
	);
	assert.equal(deleted.status, 200);
	expectError(
		await req(
			"GET",
			`${base}/objects/${objectCode}/records/${second.body.data.id}`,
		),
		404,
		"CUSTOM_RECORD_NOT_FOUND",
	);
	expectError(
		await req("GET", `${base}/objects/khong-co-${suffix}`),
		404,
		"CUSTOM_OBJECT_NOT_FOUND",
	);
});

test("rules: block/setField/requireField, invalid rule, delete rule", async () => {
	for (const rule of [
		{
			objectCode,
			name: "Phi cao can SDT",
			trigger: "beforeCreate",
			conditions: [
				{ field: "phi-linh-kien", operator: "gt", value: 1000000 },
			],
			actions: [{ type: "requireField", field: "so-dien-thoai" }],
		},
		{
			objectCode,
			name: "Chan giam gia am",
			trigger: "beforeCreate",
			conditions: [{ field: "giam-gia", operator: "lt", value: 0 }],
			actions: [{ type: "block", message: "Giảm giá không được âm" }],
		},
		{
			objectCode,
			name: "Laptop mien phi cong",
			trigger: "beforeCreate",
			conditions: [
				{ field: "loai-may", operator: "eq", value: "laptop" },
			],
			actions: [{ type: "setField", field: "phi-cong", value: 0 }],
		},
	]) {
		const res = await req("POST", `${base}/rules`, rule);
		assert.equal(res.status, 201, JSON.stringify(res.body));
	}
	const rules = await req("GET", `${base}/rules?objectCode=${objectCode}`);
	assert.equal(rules.body.data.length, 3);

	const missingPhone = await req(
		"POST",
		`${base}/objects/${objectCode}/records`,
		{
			values: {
				"ten-khach": "A",
				"ngay-nhan": "2026-12-10",
				"phi-linh-kien": 2000000,
			},
		},
	);
	expectError(missingPhone, 400, "VALIDATION_FAILED");
	assert.ok(
		missingPhone.body.error.details.fields.some(
			(f: any) => f.field === "so-dien-thoai" && f.code === "REQUIRED",
		),
	);
	const blocked = await req("POST", `${base}/objects/${objectCode}/records`, {
		values: { "ten-khach": "A", "ngay-nhan": "2026-12-10", "giam-gia": -1 },
	});
	expectError(blocked, 422, "RULE_BLOCKED");
	assert.equal(blocked.body.error.message, "Giảm giá không được âm");
	const laptop = await req("POST", `${base}/objects/${objectCode}/records`, {
		values: {
			"ten-khach": "B",
			"loai-may": "laptop",
			"ngay-nhan": "2026-12-10",
			"phi-linh-kien": 300000,
		},
	});
	assert.equal(laptop.body.data.values["phi-cong"], 0);
	assert.equal(laptop.body.data.values["tong-phi"], 300000);

	expectError(
		await req("POST", `${base}/rules`, {
			objectCode,
			trigger: "afterCreate",
			conditions: [{ field: "khong-co", operator: "eq", value: 1 }],
			actions: [{ type: "block" }],
		}),
		400,
		"VALIDATION_FAILED",
	);
	const ruleId = rules.body.data[0].id;
	const deleted = await req("DELETE", `${base}/rules/${ruleId}`);
	assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
	expectError(
		await req("DELETE", `${base}/rules/${ruleId}`),
		404,
		"CUSTOM_RULE_NOT_FOUND",
	);
});

test("formula safety: injection-shaped formulas refused at definition", async () => {
	const res = await req("POST", `${base}/objects`, {
		code: `vat-tu-${suffix}`,
		name: "Vật tư",
		fields: [
			{ key: "so-luong", label: "Số lượng", type: "number" },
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
	});
	expectError(res, 400, "VALIDATION_FAILED");
	const codes = res.body.error.details.fields.map((f: any) => f.code);
	assert.ok(codes.includes("UNKNOWN_FIELD"), codes.join(","));
	assert.ok(codes.includes("INVALID_FORMULA"), codes.join(","));
	expectError(
		await req("GET", `${base}/objects/vat-tu-${suffix}`),
		404,
		"CUSTOM_OBJECT_NOT_FOUND",
	);
});

test("import/export/versions/rollback: atomic import, rollback restores definitions", async () => {
	const exported = await req("GET", `${base}/export`);
	assert.ok(
		exported.body.data.objects.some((o: any) => o.code === objectCode),
	);
	const versionAfterSetup = exported.body.data.version;

	// Import into the other tenant, then records work there.
	const otherBase = `/orgs/${other.tenantId}/customization-engine`;
	const imported = await req(
		"POST",
		`${otherBase}/import`,
		{
			fields: exported.body.data.fields,
			objects: exported.body.data.objects,
			rules: exported.body.data.rules,
		},
		other.token,
	);
	assert.equal(imported.status, 201, JSON.stringify(imported.body));
	assert.ok(imported.body.data.imported.objects >= 1);
	const record = await req(
		"POST",
		`${otherBase}/objects/${objectCode}/records`,
		{ values: { "ten-khach": "Khách B", "ngay-nhan": "2026-12-10" } },
		other.token,
	);
	assert.equal(record.status, 201, JSON.stringify(record.body));

	// Broken import applies nothing.
	expectError(
		await req(
			"POST",
			`${otherBase}/import`,
			{
				objects: [
					{
						code: `ok-${suffix}`,
						name: "OK",
						fields: [{ key: "ten", label: "Tên", type: "text" }],
					},
					{ code: "bad object!", name: "", fields: [] },
				],
			},
			other.token,
		),
		400,
		"VALIDATION_FAILED",
	);
	expectError(
		await req(
			"GET",
			`${otherBase}/objects/ok-${suffix}`,
			undefined,
			other.token,
		),
		404,
		"CUSTOM_OBJECT_NOT_FOUND",
	);

	await req("POST", `${base}/objects`, {
		code: `lich-hen-${suffix}`,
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
	const versions = await req("GET", `${base}/versions`);
	assert.ok(
		versions.body.data.snapshots.some(
			(s: any) => s.version === versionAfterSetup,
		),
	);
	const rolled = await req("POST", `${base}/rollback`, {
		version: versionAfterSetup,
	});
	assert.equal(rolled.status, 201, JSON.stringify(rolled.body));
	assert.ok(rolled.body.data.version > versionAfterSetup);
	const objects = await req("GET", `${base}/objects`);
	assert.ok(
		!objects.body.data.some((o: any) => o.code === `lich-hen-${suffix}`),
	);
	expectError(
		await req("POST", `${base}/rollback`, { version: 9999 }),
		404,
		"CONFIG_VERSION_NOT_FOUND",
	);
	expectError(
		await req("POST", `${base}/rollback`, { version: "abc" }),
		400,
		"VALIDATION_FAILED",
	);
});

test("tenant isolation: fields/objects/rules of a fresh tenant are empty", async () => {
	const fresh = await api.createActor(api.newTenant(), "owner");
	const freshBase = `/orgs/${fresh.tenantId}/customization-engine`;
	assert.deepEqual(
		(await req("GET", `${freshBase}/fields`, undefined, fresh.token)).body
			.data,
		[],
	);
	assert.deepEqual(
		(await req("GET", `${freshBase}/objects`, undefined, fresh.token)).body
			.data,
		[],
	);
	assert.deepEqual(
		(await req("GET", `${freshBase}/rules`, undefined, fresh.token)).body
			.data,
		[],
	);
	expectError(
		await req(
			"GET",
			`${freshBase}/objects/${objectCode}`,
			undefined,
			fresh.token,
		),
		404,
		"CUSTOM_OBJECT_NOT_FOUND",
	);
	const exported = await req(
		"GET",
		`${freshBase}/export`,
		undefined,
		fresh.token,
	);
	assert.equal(exported.body.data.version, 0);
});
