import assert from "node:assert/strict";
import test from "node:test";
import {
	FieldValidator,
	ValidationError,
	assertEmail,
	assertEnum,
	assertNumber,
	assertPhoneVN,
	assertRequiredFields,
	assertString,
} from "../../packages/backend-platform/src/validation";
import { assertNonEmptyString } from "../../packages/backend-platform/src/api-standard";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";

const TENANT = "11111111-1111-4111-8111-111111111111";

function fieldsOf(run: () => unknown): string[] {
	try {
		run();
	} catch (error) {
		assert.ok(error instanceof ValidationError, String(error));
		assert.equal(error.status, 400);
		assert.equal(error.code, "VALIDATION_FAILED");
		return error.fields.map((f) => `${f.field}:${f.code}`);
	}
	assert.fail("expected ValidationError");
}

test("email: text, missing @, missing domain and empty are rejected", () => {
	assert.equal(assertEmail("  Ten@CongTy.VN "), "ten@congty.vn");
	for (const bad of ["khong-phai-email", "ten@", "@congty.vn", "ten@congty", "ten congty@x.vn", 123, null]) {
		assert.deepEqual(fieldsOf(() => assertEmail(bad)), [
			typeof bad !== "string" ? "email:REQUIRED" : "email:INVALID_EMAIL",
		]);
	}
	assert.deepEqual(fieldsOf(() => assertEmail("")), ["email:REQUIRED"]);
	assert.deepEqual(fieldsOf(() => assertEmail(undefined)), ["email:REQUIRED"]);
});

test("phone VN: short, long, text, landline prefix rejected; +84 normalized", () => {
	assert.equal(assertPhoneVN("0901 234 567"), "0901234567");
	assert.equal(assertPhoneVN("+84 901 234 567"), "0901234567");
	assert.equal(assertPhoneVN("84901234567"), "0901234567");
	assert.deepEqual(fieldsOf(() => assertPhoneVN("090123")), [
		"phone:INVALID_PHONE_LENGTH",
	]);
	assert.deepEqual(fieldsOf(() => assertPhoneVN("09012345678")), [
		"phone:INVALID_PHONE_LENGTH",
	]);
	assert.deepEqual(fieldsOf(() => assertPhoneVN("abcdefghij")), [
		"phone:INVALID_PHONE",
	]);
	assert.deepEqual(fieldsOf(() => assertPhoneVN("0281234567")), [
		"phone:INVALID_PHONE_PREFIX",
	]);
	assert.deepEqual(fieldsOf(() => assertPhoneVN("")), ["phone:REQUIRED"]);
	assert.deepEqual(fieldsOf(() => assertPhoneVN(901234567)), [
		"phone:REQUIRED",
	]);
});

test("missing fields: every missing field is reported in one error", () => {
	const fields = fieldsOf(() =>
		assertRequiredFields(
			{ a: "x", c: "", e: null },
			["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"],
		),
	);
	assert.equal(fields.length, 9);
	assert.ok(fields.includes("b:REQUIRED"));
	assert.ok(fields.includes("j:REQUIRED"));
});

test("string/number/enum wrong types and ranges are rejected", () => {
	assert.deepEqual(fieldsOf(() => assertString(42, "name")), ["name:REQUIRED"]);
	assert.deepEqual(
		fieldsOf(() => assertString("ab", "name", { minLength: 3 })),
		["name:TOO_SHORT"],
	);
	assert.deepEqual(fieldsOf(() => assertNumber("100", "price")), [
		"price:INVALID_NUMBER",
	]);
	assert.deepEqual(fieldsOf(() => assertNumber(Number.NaN, "price")), [
		"price:INVALID_NUMBER",
	]);
	assert.deepEqual(fieldsOf(() => assertNumber(-1, "qty", { min: 0 })), [
		"qty:TOO_SMALL",
	]);
	assert.deepEqual(
		fieldsOf(() => assertNumber(1.5, "qty", { integer: true })),
		["qty:NOT_INTEGER"],
	);
	assert.deepEqual(
		fieldsOf(() => assertEnum("x", "type", ["individual", "business"])),
		["type:INVALID_ENUM"],
	);
});

test("FieldValidator collects all errors before throwing", () => {
	const validator = new FieldValidator();
	validator.check(() => assertEmail("sai"));
	validator.check(() => assertPhoneVN("123"));
	validator.check(() => assertString("", "name"));
	assert.deepEqual(fieldsOf(() => validator.throwIfInvalid()), [
		"email:INVALID_EMAIL",
		"phone:INVALID_PHONE_LENGTH",
		"name:REQUIRED",
	]);
});

test("assertNonEmptyString is a 400 validation error, not a 500", () => {
	assert.throws(
		() => assertNonEmptyString("", "sku"),
		(error: any) => error.status === 400 && error.code === "VALIDATION_FAILED",
	);
	assert.throws(
		() => assertNonEmptyString(123, "sku"),
		(error: any) => error.status === 400,
	);
});

test("register/invite reject bad email and missing displayName together", () => {
	const accounts = new UserAccountsService(new InMemoryAccountStore());
	assert.deepEqual(
		fieldsOf(() =>
			accounts.registerCustomer(TENANT, {
				email: "khong-phai-email",
				displayName: "",
				password: "MatKhau#2026",
			}),
		),
		["email:INVALID_EMAIL", "displayName:REQUIRED"],
	);
	assert.deepEqual(
		fieldsOf(() =>
			accounts.inviteStaff(TENANT, { email: "a@b", displayName: "An" }),
		),
		["email:INVALID_EMAIL"],
	);
});

test("CRM create/update reject bad phone and email together, normalize valid", () => {
	const crm = new CustomerCrmService(new InMemoryCustomerStore());
	assert.deepEqual(
		fieldsOf(() =>
			crm.createCustomer(TENANT, {
				type: "individual",
				name: "Nguyen Van A",
				phone: "12345",
				email: "sai-email",
			}),
		),
		["phone:INVALID_PHONE_LENGTH", "email:INVALID_EMAIL"],
	);
	const customer = crm.createCustomer(TENANT, {
		type: "individual",
		name: "Nguyen Van A",
		phone: "+84 901 234 567",
		email: "A@Example.COM",
	});
	assert.equal(customer.phone, "0901234567");
	assert.equal(customer.email, "a@example.com");
	assert.deepEqual(
		fieldsOf(() => crm.updateCustomer(TENANT, customer.id, { phone: "abc" })),
		["phone:INVALID_PHONE"],
	);
});
