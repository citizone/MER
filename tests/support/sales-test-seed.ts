import assert from "node:assert/strict";
import type { ApiResponse, TestActor, TestApi } from "./api-harness";

export interface SalesSeed {
	warehouseId: string;
	customerId: string;
	customer2Id: string;
	productId: string;
	product2Id: string;
	buildProductId: string;
	comboId: string;
}

/** Assert a response status, printing the body on mismatch. */
export function expectStatus(
	res: ApiResponse,
	status: number,
	label: string,
): any {
	assert.equal(
		res.status,
		status,
		`${label}: expected ${status}, got ${res.status} ${JSON.stringify(res.body).slice(0, 400)}`,
	);
	return res.body?.data;
}

/** Assert a domain error envelope with the given status (and code). */
export function expectError(
	res: ApiResponse,
	status: number,
	label: string,
	code?: string,
): void {
	expectStatus(res, status, label);
	assert.equal(typeof res.body?.error?.code, "string", `${label}: error.code`);
	assert.equal(
		typeof res.body?.error?.message,
		"string",
		`${label}: error.message`,
	);
	if (code) assert.equal(res.body.error.code, code, `${label}: error code`);
}

/**
 * Seed the cross-module prerequisites the sales modules validate
 * against (warehouse, CRM customers, catalog products/variants, stock)
 * through the real APIs, in the actor's tenant.
 */
export async function seedSales(
	api: TestApi,
	owner: TestActor,
): Promise<SalesSeed> {
	const org = owner.tenantId;
	const post = async (path: string, body: unknown, label: string) =>
		expectStatus(
			await api.request("POST", path, { token: owner.token, body }),
			201,
			label,
		);

	const warehouse = await post(
		`/orgs/${org}/inventory/warehouses`,
		{ code: "MAIN", name: "Main warehouse" },
		"seed warehouse",
	);
	const customer = await post(
		`/orgs/${org}/customers`,
		{
			type: "individual",
			name: "Cust One",
			phone: "0901234567",
			email: "cust1@mer.test",
		},
		"seed customer",
	);
	const customer2 = await post(
		`/orgs/${org}/customers`,
		{ type: "business", name: "Cust Two", phone: "0901234568" },
		"seed customer2",
	);
	const product = await post(
		`/orgs/${org}/products`,
		{ sku: "P-1", name: "Product One" },
		"seed product",
	);
	await post(
		`/orgs/${org}/products/${product.id}/variants`,
		{ sku: "SKU-1", price: 100000, attributes: {} },
		"seed variant",
	);
	const product2 = await post(
		`/orgs/${org}/products`,
		{ sku: "P-2", name: "Product Two" },
		"seed product2",
	);
	await post(
		`/orgs/${org}/products/${product2.id}/variants`,
		{ sku: "SKU-2", price: 120000 },
		"seed variant2",
	);
	const buildProduct = await post(
		`/orgs/${org}/products`,
		{
			sku: "BUILD-1",
			name: "Custom Build",
			productType: "configurable-build",
			buildSpec: {
				assemblyFee: 10000,
				slots: [
					{
						key: "main",
						label: "Main",
						required: true,
						componentSkus: ["SKU-1"],
					},
				],
				rules: [],
			},
		},
		"seed build product",
	);
	const combo = await post(
		`/orgs/${org}/products`,
		{
			sku: "COMBO-1",
			name: "Combo",
			productType: "combo",
			comboSpec: {
				components: [
					{ sku: "SKU-1", quantity: 1 },
					{ sku: "SKU-2", quantity: 2 },
				],
				price: 300000,
				version: 1,
			},
		},
		"seed combo",
	);
	for (const sku of ["SKU-1", "SKU-2"]) {
		await post(
			`/orgs/${org}/inventory/receipts`,
			{ warehouseId: warehouse.id, sku, quantity: 100 },
			`seed stock ${sku}`,
		);
	}
	return {
		warehouseId: warehouse.id,
		customerId: customer.id,
		customer2Id: customer2.id,
		productId: product.id,
		product2Id: product2.id,
		buildProductId: buildProduct.id,
		comboId: combo.id,
	};
}
