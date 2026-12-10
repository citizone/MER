import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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
const suffix = randomUUID().slice(0, 8);
const objectCode = `fe-phieu-${suffix}`;

before(async () => {
	api = await bootTestApi();
	owner = await api.createActor(api.newTenant(), "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/platform.js");
});
after(async () => {
	await api.close();
});

test("fields/values/schema/export/merge through the frontend client", async () => {
	const field: any = await lib.platformCreate(
		owner.tenantId,
		"customization-engine",
		"/fields",
		{
			objectType: "product",
			key: "loai-da",
			label: "Loại da",
			type: "select",
			options: ["kho", "dau"],
			defaultValue: "kho",
			showInList: true,
			order: 1,
		},
	);
	assert.equal(field.key, "loai-da");
	const fields = await lib.platformList(
		owner.tenantId,
		"customization-engine",
		"/fields",
	);
	assert.ok(fields.some((f) => f.id === field.id));

	const set: any = await lib.platformUpdate(
		owner.tenantId,
		"customization-engine",
		"/values/product/prod-1",
		{ values: { "loai-da": "dau" } },
		"PUT",
	);
	assert.equal(set.values["loai-da"], "dau");
	const read = await lib.platformList(
		owner.tenantId,
		"customization-engine",
		"/values/product/prod-1",
	);
	assert.equal((read[0]?.values as any)["loai-da"], "dau");
	const schema = await lib.platformList(
		owner.tenantId,
		"customization-engine",
		"/admin-schema/product",
	);
	assert.equal((schema[0]?.formFields as any[])[0].key, "loai-da");

	const exported = await lib.platformList(
		owner.tenantId,
		"customization-engine",
		"/export",
	);
	assert.ok(Number(exported[0]?.version) > 0);
	const merged: any = await lib.platformAction(
		owner.tenantId,
		"customization-engine",
		"/merge-defaults",
		{
			defaults: [
				{
					objectType: "product",
					key: "xuat-xu",
					label: "Xuất xứ",
					type: "text",
				},
			],
		},
	);
	assert.deepEqual(merged.added, [{ objectType: "product", key: "xuat-xu" }]);

	await lib.platformDelete(
		owner.tenantId,
		"customization-engine",
		`/fields/${field.id}`,
	);
	const afterDelete = await lib.platformList(
		owner.tenantId,
		"customization-engine",
		"/fields",
	);
	assert.ok(!afterDelete.some((f) => f.id === field.id));
});

test("objects/records/rules lifecycle through the frontend client", async () => {
	const object: any = await lib.platformCreate(
		owner.tenantId,
		"customization-engine",
		"/objects",
		{
			code: objectCode,
			name: "Phiếu FE",
			titleField: "ten-khach",
			statuses: ["moi", "hoan-thanh"],
			transitions: { moi: ["hoan-thanh"], "hoan-thanh": [] },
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
					key: "phi",
					label: "Phí",
					type: "number",
					defaultValue: 0,
					order: 2,
				},
				{
					key: "tong",
					label: "Tổng",
					type: "computed",
					formula: "{phi} * 2",
					showInList: true,
					order: 3,
				},
			],
		},
	);
	assert.equal(object.code, objectCode);
	const objects = await lib.platformList(
		owner.tenantId,
		"customization-engine",
		"/objects",
	);
	assert.ok(objects.some((o) => o.code === objectCode));
	const one = await lib.platformList(
		owner.tenantId,
		"customization-engine",
		`/objects/${objectCode}`,
	);
	assert.equal(one[0]?.name, "Phiếu FE");
	const schema = await lib.platformList(
		owner.tenantId,
		"customization-engine",
		`/objects/${objectCode}/admin-schema`,
	);
	assert.equal(schema[0]?.titleField, "ten-khach");

	const record: any = await lib.platformCreate(
		owner.tenantId,
		"customization-engine",
		`/objects/${objectCode}/records`,
		{ values: { "ten-khach": "A", phi: 150 } },
	);
	assert.equal(record.values.tong, 300);
	const records = await lib.platformList(
		owner.tenantId,
		"customization-engine",
		`/objects/${objectCode}/records`,
	);
	assert.ok(records.some((r) => r.id === record.id));
	const oneRecord = await lib.platformList(
		owner.tenantId,
		"customization-engine",
		`/objects/${objectCode}/records/${record.id}`,
	);
	assert.equal(oneRecord[0]?.title, "A");
	const updated: any = await lib.platformUpdate(
		owner.tenantId,
		"customization-engine",
		`/objects/${objectCode}/records/${record.id}`,
		{ values: { phi: 200 }, status: "hoan-thanh" },
	);
	assert.equal(updated.values.tong, 400);
	assert.equal(updated.status, "hoan-thanh");

	const rule: any = await lib.platformCreate(
		owner.tenantId,
		"customization-engine",
		"/rules",
		{
			objectCode,
			name: "Chan phi am",
			trigger: "beforeCreate",
			conditions: [{ field: "phi", operator: "lt", value: 0 }],
			actions: [{ type: "block", message: "Phí không được âm" }],
		},
	);
	const rules = await lib.platformList(
		owner.tenantId,
		"customization-engine",
		"/rules",
	);
	assert.ok(rules.some((r) => r.id === rule.id));
	await assert.rejects(
		lib.platformCreate(
			owner.tenantId,
			"customization-engine",
			`/objects/${objectCode}/records`,
			{
				values: { "ten-khach": "B", phi: -1 },
			},
		),
		(error: any) => error.code === "RULE_BLOCKED",
	);
	await lib.platformDelete(
		owner.tenantId,
		"customization-engine",
		`/rules/${rule.id}`,
	);
	await lib.platformDelete(
		owner.tenantId,
		"customization-engine",
		`/objects/${objectCode}/records/${record.id}`,
	);
	await assert.rejects(
		lib.platformList(
			owner.tenantId,
			"customization-engine",
			`/objects/${objectCode}/records/${record.id}`,
		),
		(error: any) =>
			error.status === 404 && error.code === "CUSTOM_RECORD_NOT_FOUND",
	);
});

test("versions list maps snapshots; import + rollback actions", async () => {
	const versions = await lib.platformList(
		owner.tenantId,
		"customization-engine",
		"/versions",
	);
	assert.ok(versions.length > 0);
	assert.ok(versions.every((v) => typeof v.version === "number"));
	const target = Number(versions[0]?.version);

	const imported: any = await lib.platformAction(
		owner.tenantId,
		"customization-engine",
		"/import",
		{
			objects: [
				{
					code: `fe-import-${suffix}`,
					name: "Import",
					fields: [{ key: "ten", label: "Tên", type: "text" }],
				},
			],
		},
	);
	assert.equal(imported.imported.objects, 1);
	const rolled: any = await lib.platformAction(
		owner.tenantId,
		"customization-engine",
		"/rollback",
		{
			version: target,
		},
	);
	assert.ok(rolled.version > target);
	const objects = await lib.platformList(
		owner.tenantId,
		"customization-engine",
		"/objects",
	);
	assert.ok(!objects.some((o) => o.code === `fe-import-${suffix}`));
});

test("errors map to MerApiError", async () => {
	await assert.rejects(
		lib.platformCreate(owner.tenantId, "customization-engine", "/fields", {
			objectType: "product",
			key: "id",
			label: "Trùng lõi",
			type: "text",
		}),
		(error: any) =>
			error.status === 400 && error.code === "VALIDATION_FAILED",
	);
	await assert.rejects(
		lib.platformList(
			owner.tenantId,
			"customization-engine",
			`/objects/khong-co-${suffix}`,
		),
		(error: any) =>
			error.status === 404 && error.code === "CUSTOM_OBJECT_NOT_FOUND",
	);
});
