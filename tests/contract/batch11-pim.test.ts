import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { TraceStore } from "../../packages/backend-platform/src/observability/tracing";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { ManageProducts } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/application/manage-products";
import { InMemoryProductRepository } from "../../packages/backend-modules/src/groups/ecommerce/modules/catalog/infrastructure/persistence/in-memory-product-repository";
import { CatalogInventoryService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/catalog-inventory.service";
import { InMemoryInventoryStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/inventory-store";
import { BarcodeLabelService } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/barcode-label.service";
import { InMemoryLabelStore } from "../../packages/backend-modules/src/groups/supply/modules/catalog-inventory/application/label-store";
import { AccountingService } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting.service";
import { InMemoryAccountingStore } from "../../packages/backend-modules/src/groups/finance/modules/accounting/application/accounting-store";
import { CustomerCrmService } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-crm.service";
import { InMemoryCustomerStore } from "../../packages/backend-modules/src/groups/sales/modules/customer-crm/application/customer-store";
import { PosSalesService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-sales.service";
import { InMemoryPosStore } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-store";
import { PosCheckoutService } from "../../packages/backend-modules/src/groups/sales/modules/pos-sales/application/pos-checkout.service";
import { SupportWarrantyService } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty.service";
import { InMemorySupportWarrantyStore } from "../../packages/backend-modules/src/groups/operations/modules/support-warranty/application/support-warranty-store";
import { ProductPimService } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-pim/application/product-pim.service";
import { InMemoryProductPimStore } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-pim/application/product-pim-store";
import { MockChannelPublisher } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-pim/application/mock-channel-publisher";

const TENANT = "11111111-1111-4111-8111-111111111111";
const ACTOR = { actorId: "staff-1" };

function throwsCode(fn: () => unknown, code: string) {
	assert.throws(
		fn,
		(error: unknown) => error instanceof ApiError && error.code === code,
	);
}

async function rejectsCode(promise: Promise<unknown>, code: string) {
	await assert.rejects(
		promise,
		(error: unknown) => error instanceof ApiError && error.code === code,
	);
}

/**
 * Phase-2 Batch 11 stack: PIM completion wired exactly as the Nest
 * modules wire it — catalog's barcode registry and transaction lookup
 * ports are the catalog-inventory label service and movement ledger,
 * POS checkout expands combos through the catalog, and PIM publishes
 * through the deterministic mock channel adapter.
 */
function makeStack() {
	const audit = new AuditStore();
	const outbox = new OutboxStore();
	const traces = new TraceStore();
	const catalog = new ManageProducts(new InMemoryProductRepository());
	const inventory = new CatalogInventoryService(
		new InMemoryInventoryStore(),
		{ audit, outbox, catalog },
	);
	const labels = new BarcodeLabelService(new InMemoryLabelStore(), {
		audit,
		catalog,
	});
	// The CATALOG_PIM_COMPLETION_WIRING adapters of catalog-inventory.
	catalog.setBarcodeRegistry({
		ensureCode: (tenantId, sku) =>
			labels.ensureBarcode(tenantId, sku).barcode,
		registerCode: (tenantId, sku, code) => {
			labels.registerBarcode(tenantId, sku, code);
		},
		replaceCode: (tenantId, sku, rejectedCode) =>
			labels.replaceBarcode(tenantId, sku, rejectedCode).barcode,
		ownerOf: (tenantId, code) => labels.findSkuByBarcode(tenantId, code),
	});
	catalog.setSkuTransactionLookup({
		async hasTransactions(tenantId, sku) {
			const page = inventory.listMovements(
				tenantId,
				{ sku },
				{ page: 1, pageSize: 1 },
			);
			return page.total > 0;
		},
	});
	const crm = new CustomerCrmService(new InMemoryCustomerStore(), {
		audit,
		outbox,
	});
	const accounting = new AccountingService(new InMemoryAccountingStore(), {
		audit,
		outbox,
	});
	const warranty = new SupportWarrantyService(
		new InMemorySupportWarrantyStore(),
		{ audit, outbox },
	);
	const pos = new PosSalesService(new InMemoryPosStore(), {
		audit,
		outbox,
		inventory,
		warranty,
		catalog,
	});
	const checkout = new PosCheckoutService({
		pos,
		inventory,
		crm,
		accounting,
		outbox,
		audit,
		traces,
		warranty,
		catalog,
	});
	const pim = new ProductPimService(new InMemoryProductPimStore(), {
		audit,
		outbox,
		publisher: new MockChannelPublisher(),
	});
	return { audit, outbox, catalog, inventory, labels, pos, checkout, pim };
}

test("PIM-01: auto-SKU is unique across a batch, caller-supplied SKUs still work", async () => {
	const s = makeStack();
	s.catalog.setSkuRule(TENANT, {
		prefix: "DT",
		sequenceWidth: 4,
		separator: "-",
		categoryId: "cat-phone",
	});
	const skus = new Set<string>();
	for (let index = 0; index < 5; index += 1) {
		const product = await s.catalog.create(TENANT, {
			name: `Phone ${index}`,
			categoryId: "cat-phone",
		});
		skus.add(product.sku);
	}
	assert.equal(skus.size, 5, "generated SKUs never collide");
	assert.ok([...skus].every((sku) => /^DT-\d{4}$/.test(sku)));
	const manual = await s.catalog.create(TENANT, {
		sku: "MANUAL-1",
		name: "Manual",
		categoryId: "cat-phone",
	});
	assert.equal(manual.sku, "MANUAL-1");
	const variant = await s.catalog.createVariant(TENANT, manual.id, {
		price: 100_000,
	});
	assert.ok(
		variant.sku.startsWith("DT-"),
		"variants share the SKU namespace",
	);
	throwsCode(
		() =>
			s.catalog.setSkuRule(TENANT, {
				prefix: "bad prefix!",
			}),
		"INVALID_SKU_RULE",
	);
});

test("PIM-01: SKU is locked once the product has transactions (409), free before", async () => {
	const s = makeStack();
	const product = await s.catalog.create(TENANT, {
		sku: "LOCK-1",
		name: "Lockable",
	});
	const warehouse = s.inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main",
	});
	// No movement yet: the rename is still allowed.
	const renamed = await s.catalog.update(TENANT, product.id, {
		sku: "LOCK-2",
	});
	assert.equal(renamed.sku, "LOCK-2");
	s.inventory.receiveStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "LOCK-2",
		quantity: 3,
	});
	await rejectsCode(
		s.catalog.update(TENANT, product.id, { sku: "LOCK-3" }),
		"SKU_LOCKED_BY_TRANSACTIONS",
	);
});

test("PIM-01: master barcode agrees with the INV-BARCODE-01 registry", async () => {
	const s = makeStack();
	const product = await s.catalog.create(TENANT, {
		sku: "BC-1",
		name: "Barcoded",
		barcode: "8936000000011",
	});
	assert.equal(product.barcode, "8936000000011");
	assert.equal(
		s.labels.findSkuByBarcode(TENANT, "8936000000011"),
		"BC-1",
		"the registry resolves the master barcode to the same SKU",
	);
	await rejectsCode(
		s.catalog.create(TENANT, {
			sku: "BC-2",
			name: "Clash",
			barcode: "8936000000011",
		}),
		"BARCODE_TAKEN",
	);
});

test("PIM-01: unit conversions drive stock display and issue quantities", async () => {
	const s = makeStack();
	await s.catalog.create(TENANT, {
		sku: "EGG-1",
		name: "Eggs",
		baseUnit: "piece",
		unitConversions: [{ unit: "tray", factor: 30 }],
	});
	const warehouse = s.inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main",
	});
	await s.inventory.receiveStockInUnit(TENANT, {
		warehouseId: warehouse.id,
		sku: "EGG-1",
		quantity: 2,
		unit: "tray",
	});
	assert.equal(
		s.inventory.getBalance(TENANT, warehouse.id, "EGG-1").onHand,
		60,
		"2 trays land as 60 base pieces",
	);
	const inTrays = await s.inventory.getBalanceInUnit(
		TENANT,
		warehouse.id,
		"EGG-1",
		"tray",
	);
	assert.equal(inTrays.onHandInUnit, 2);
	assert.equal(inTrays.unit, "tray");
	await s.inventory.issueStockInUnit(TENANT, {
		warehouseId: warehouse.id,
		sku: "EGG-1",
		quantity: 1,
		unit: "tray",
	});
	assert.equal(
		s.inventory.getBalance(TENANT, warehouse.id, "EGG-1").onHand,
		30,
	);
	await rejectsCode(
		s.inventory.getBalanceInUnit(TENANT, warehouse.id, "EGG-1", "crate"),
		"UNKNOWN_UNIT",
	);
});

test("PIM-02: combo availability is the limiting component; POS deducts and restores components", async () => {
	const s = makeStack();
	await s.catalog.create(TENANT, { sku: "COMP-A", name: "Part A" });
	await s.catalog.create(TENANT, { sku: "COMP-B", name: "Part B" });
	const combo = await s.catalog.create(TENANT, {
		sku: "COMBO-1",
		name: "Gift combo",
		productType: "combo",
		comboSpec: {
			components: [
				{ sku: "COMP-A", quantity: 2 },
				{ sku: "COMP-B", quantity: 1 },
			],
			price: 500_000,
			version: 1,
		},
	});
	const warehouse = s.inventory.createWarehouse(TENANT, {
		code: "MAIN",
		name: "Main",
	});
	s.inventory.receiveStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "COMP-A",
		quantity: 5,
	});
	s.inventory.receiveStock(TENANT, {
		warehouseId: warehouse.id,
		sku: "COMP-B",
		quantity: 4,
	});
	const availability = await s.pos.getComboAvailability(
		TENANT,
		combo.id,
		warehouse.id,
	);
	assert.equal(availability.combosAvailable, 2);
	assert.deepEqual(availability.limitingSkus, ["COMP-A"]);

	const shift = s.pos.openShift(TENANT, {
		cashierId: "cashier-1",
		openingCash: 100_000,
	});
	const { order } = await s.checkout.checkout(TENANT, {
		shiftId: shift.id,
		warehouseId: warehouse.id,
		lines: [{ sku: "COMBO-1", quantity: 1, unitPrice: 1 }],
		paymentMethod: "cash",
		actorId: "cashier-1",
	});
	assert.equal(order.subtotal, 500_000, "the combo's own price wins");
	const line = order.lines.find((entry) => entry.sku === "COMBO-1")!;
	assert.deepEqual(line.comboComponents, [
		{ sku: "COMP-A", quantity: 2 },
		{ sku: "COMP-B", quantity: 1 },
	]);
	assert.equal(line.comboVersion, 1);
	assert.equal(
		s.inventory.getBalance(TENANT, warehouse.id, "COMP-A").onHand,
		3,
	);
	assert.equal(
		s.inventory.getBalance(TENANT, warehouse.id, "COMP-B").onHand,
		3,
	);
	const after = await s.pos.getComboAvailability(
		TENANT,
		combo.id,
		warehouse.id,
	);
	assert.equal(after.combosAvailable, 1);

	await s.checkout.processReturn(TENANT, {
		orderId: order.id,
		lines: [{ sku: "COMBO-1", quantity: 1 }],
		reason: "Changed mind",
		actorId: "cashier-1",
	});
	assert.equal(
		s.inventory.getBalance(TENANT, warehouse.id, "COMP-A").onHand,
		5,
		"the return restores components exactly",
	);
	assert.equal(
		s.inventory.getBalance(TENANT, warehouse.id, "COMP-B").onHand,
		4,
	);
});

test("PIM-03: channel profiles layer over the master and every change is versioned", () => {
	const s = makeStack();
	const profile = s.pim.upsertProfile(
		TENANT,
		"prod-1",
		{ shortDescription: "Master short" },
		ACTOR,
	);
	assert.equal(profile.version, 1);
	const layer = s.pim.upsertChannelProfile(
		TENANT,
		profile.id,
		"shopee",
		{ title: "Shopee title", attributes: { color: "red" } },
		ACTOR,
	);
	assert.equal(layer.version, 1);
	const effective = s.pim.getEffectiveChannelProfile(
		TENANT,
		profile.id,
		"shopee",
	);
	assert.equal(effective.effective.title, "Shopee title");
	assert.equal(
		effective.effective.shortDescription,
		"Master short",
		"unset channel fields fall back to the master",
	);
	s.pim.updateProfile(
		TENANT,
		profile.id,
		{ longDescription: "Master long" },
		ACTOR,
	);
	const versions = s.pim.listProfileVersions(TENANT, profile.id);
	assert.deepEqual(
		versions.map((entry) => [entry.scope, entry.version]),
		[
			["master", 1],
			["shopee", 1],
			["master", 2],
		],
	);
	assert.ok(versions[2]!.diffSummary.includes("longDescription"));
	assert.equal(versions[0]!.authorId, "staff-1");
});

test("PIM-03: channel SKU mapping is unique per channel", () => {
	const s = makeStack();
	s.pim.setChannelSkuMapping(TENANT, {
		productId: "prod-1",
		channel: "shopee",
		channelSku: "SP-001",
	});
	throwsCode(
		() =>
			s.pim.setChannelSkuMapping(TENANT, {
				productId: "prod-2",
				channel: "shopee",
				channelSku: "SP-001",
			}),
		"CHANNEL_SKU_TAKEN",
	);
	// The same product re-setting its own mapping updates in place.
	const updated = s.pim.setChannelSkuMapping(TENANT, {
		productId: "prod-1",
		channel: "shopee",
		channelSku: "SP-002",
		externalSku: "EXT-9",
	});
	assert.equal(updated.channelSku, "SP-002");
	assert.equal(s.pim.listChannelSkuMappings(TENANT).total, 1);
});

test("PIM-04: resolution picks the branch/time/priority winner; overlaps conflict before save", () => {
	const s = makeStack();
	const t0 = 1_700_000_000_000;
	s.pim.createPriceList(TENANT, {
		name: "Base",
		priority: 0,
		entries: [{ sku: "SKU-P", unitPrice: 100_000 }],
	});
	s.pim.createPriceList(TENANT, {
		name: "Branch A promo",
		scope: { branchId: "branch-a" },
		priority: 5,
		effectiveFrom: t0,
		effectiveTo: t0 + 3_600_000,
		entries: [{ sku: "SKU-P", unitPrice: 90_000 }],
	});
	const atPromo = s.pim.resolvePrice(TENANT, {
		sku: "SKU-P",
		branchId: "branch-a",
		at: t0 + 60_000,
	});
	assert.equal(atPromo.unitPrice, 90_000);
	assert.equal(atPromo.priceListName, "Branch A promo");
	const atBranchB = s.pim.resolvePrice(TENANT, {
		sku: "SKU-P",
		branchId: "branch-b",
		at: t0 + 60_000,
	});
	assert.equal(atBranchB.unitPrice, 100_000, "branch B keeps the base price");
	const afterPromo = s.pim.resolvePrice(TENANT, {
		sku: "SKU-P",
		branchId: "branch-a",
		at: t0 + 7_200_000,
	});
	assert.equal(afterPromo.unitPrice, 100_000, "the promo window has ended");
	throwsCode(
		() =>
			s.pim.createPriceList(TENANT, {
				name: "Clashing promo",
				scope: { branchId: "branch-a" },
				priority: 5,
				effectiveFrom: t0 + 1_800_000,
				effectiveTo: t0 + 5_400_000,
				entries: [{ sku: "SKU-P", unitPrice: 80_000 }],
			}),
		"PRICE_SCHEDULE_CONFLICT",
	);
	throwsCode(
		() => s.pim.resolvePrice(TENANT, { sku: "SKU-UNKNOWN" }),
		"PRICE_NOT_FOUND",
	);
});

function approvedProfile(
	s: ReturnType<typeof makeStack>,
	productId: string,
	overrides: { media?: boolean } = {},
) {
	const profile = s.pim.upsertProfile(
		TENANT,
		productId,
		{
			shortDescription: "Short",
			longDescription: "Long",
			media:
				overrides.media === false
					? []
					: [{ kind: "image", url: "https://cdn.example/x.png" }],
		},
		ACTOR,
	);
	s.pim.submitProfile(TENANT, profile.id, ACTOR);
	s.pim.approveProfile(TENANT, profile.id, ACTOR);
	return profile;
}

test("PIM-05/T1/T2: preview names exact field errors, publish sends valid only, re-send touches only the failed item", () => {
	const s = makeStack();
	// PIM-05.1: per-channel gates — shopee publishes on description +
	// media, tiktok additionally demands a channel title.
	s.pim.upsertChannelRuleSet(TENANT, "shopee", {
		requiredFields: ["shortDescription", "media"],
		minMedia: 1,
	});
	s.pim.upsertChannelRuleSet(TENANT, "tiktok", {
		requiredFields: ["title", "shortDescription", "media"],
		minMedia: 1,
	});
	approvedProfile(s, "prod-ok");
	const broken = approvedProfile(s, "prod-broken", { media: false });
	approvedProfile(s, "prod-ok2");
	s.pim.upsertChannelProfile(
		TENANT,
		broken.id,
		"shopee",
		{ title: "Broken on Shopee" },
		ACTOR,
	);
	const items = [
		{ productId: "prod-ok", sku: "SKU-OK", channel: "shopee" },
		{ productId: "prod-broken", sku: "SKU-BROKEN", channel: "shopee" },
		{ productId: "prod-broken", sku: "SKU-BROKEN", channel: "tiktok" },
		{ productId: "prod-ok2", sku: "SKU-OK2", channel: "shopee" },
	];
	// T1: the dry run names the exact SKU × channel × field failure.
	const preview = s.pim.previewPublish(TENANT, items);
	assert.equal(preview.validCount, 2);
	const brokenShopee = preview.items.find(
		(item) => item.productId === "prod-broken" && item.channel === "shopee",
	)!;
	assert.deepEqual(
		brokenShopee.errors.map((error) => error.field),
		["media"],
	);
	const brokenTiktok = preview.items.find(
		(item) => item.productId === "prod-broken" && item.channel === "tiktok",
	)!;
	assert.ok(
		brokenTiktok.errors.some((error) => error.field === "title"),
		"the tiktok layer has no title override and the master has none",
	);

	const batch = s.pim.createPublishBatch(TENANT, { items }, ACTOR);
	assert.equal(batch.number, "PUB-0001");
	const { run } = s.pim.publishBatch(TENANT, batch.id, ACTOR);
	assert.equal(run.publishedCount, 2);
	assert.equal(run.failedCount, 2);
	const afterPublish = s.pim.getPublishBatch(TENANT, batch.id);
	assert.equal(afterPublish.status, "partially-published");
	const okItem = afterPublish.items.find(
		(item) => item.productId === "prod-ok",
	)!;
	assert.equal(okItem.status, "published");
	assert.equal(okItem.externalId, "MOCK-SHOPEE-SKU-OK");
	const okRunId = okItem.runId;

	// Fix the broken product: media on the master, title everywhere.
	s.pim.reopenProfile(TENANT, broken.id, ACTOR);
	s.pim.updateProfile(
		TENANT,
		broken.id,
		{
			media: [{ kind: "image", url: "https://cdn.example/fixed.png" }],
		},
		ACTOR,
	);
	s.pim.upsertChannelProfile(
		TENANT,
		broken.id,
		"tiktok",
		{ title: "Fixed on TikTok" },
		ACTOR,
	);
	s.pim.submitProfile(TENANT, broken.id, ACTOR);
	s.pim.approveProfile(TENANT, broken.id, ACTOR);

	// T2: the re-send attempts exactly the two failed items.
	const { run: resend } = s.pim.resendPublishBatch(
		TENANT,
		batch.id,
		{},
		ACTOR,
	);
	assert.equal(resend.kind, "resend");
	assert.deepEqual([...resend.itemKeys].sort(), [
		"prod-broken::shopee",
		"prod-broken::tiktok",
	]);
	assert.equal(resend.publishedCount, 2);
	assert.equal(resend.skippedCount, 2);
	const finished = s.pim.getPublishBatch(TENANT, batch.id);
	assert.equal(finished.status, "published");
	const okAfter = finished.items.find(
		(item) => item.productId === "prod-ok",
	)!;
	assert.equal(okAfter.runId, okRunId, "published items keep their run id");
	assert.equal(okAfter.attempts, 1, "published items are never re-sent");
	const brokenAfter = finished.items.find(
		(item) => item.productId === "prod-broken" && item.channel === "shopee",
	)!;
	assert.equal(brokenAfter.externalId, "MOCK-SHOPEE-SKU-BROKEN");

	// A publish replay is a no-op for an all-published batch.
	const { run: replay } = s.pim.publishBatch(TENANT, batch.id, ACTOR);
	assert.equal(replay.publishedCount, 0);
	assert.equal(replay.skippedCount, 4);
	const events = s.outbox.list(TENANT, {
		type: "pim.bulk-publish-completed",
	});
	assert.equal(events.length, 3, "one completion event per run");
});

test("PIM-05/NC03: an unreachable channel fails only its own items", () => {
	const s = makeStack();
	s.pim.upsertChannelRuleSet(TENANT, "shopee", {
		requiredFields: ["shortDescription", "media"],
		minMedia: 1,
	});
	s.pim.upsertChannelRuleSet(TENANT, "broken", {
		requiredFields: ["shortDescription", "media"],
		minMedia: 1,
	});
	approvedProfile(s, "prod-x");
	const batch = s.pim.createPublishBatch(
		TENANT,
		{
			items: [
				{ productId: "prod-x", sku: "SKU-X", channel: "broken" },
				{ productId: "prod-x", sku: "SKU-X", channel: "shopee" },
			],
		},
		ACTOR,
	);
	const { run } = s.pim.publishBatch(TENANT, batch.id, ACTOR);
	assert.equal(run.publishedCount, 1);
	assert.equal(run.failedCount, 1);
	const items = s.pim.getPublishBatch(TENANT, batch.id).items;
	const brokenItem = items.find((item) => item.channel === "broken")!;
	assert.equal(brokenItem.status, "failed");
	assert.equal(brokenItem.errors[0]!.code, "CHANNEL_PUBLISH_FAILED");
	assert.equal(
		items.find((item) => item.channel === "shopee")!.status,
		"published",
	);
	throwsCode(
		() =>
			s.pim.createPublishBatch(
				TENANT,
				{
					items: [
						{
							productId: "prod-x",
							sku: "SKU-X",
							channel: "shopee",
						},
						{
							productId: "prod-x",
							sku: "SKU-X",
							channel: "shopee",
						},
					],
				},
				ACTOR,
			),
		"DUPLICATE_PUBLISH_ITEM",
	);
});

test("PIM-01: registry sequence restart skips barcodes already in catalog", async () => {
	const s = makeStack();
	const existing = await s.catalog.create(TENANT, {
		sku: "OLD-SEED",
		name: "Existing product",
		barcode: "2000000001180",
	});
	assert.equal(existing.barcode, "2000000001180");
	// Simulate the VPS partial-seed state: catalog rows persisted, but
	// the label registry snapshot/sequence restarted from zero, so its
	// sequence walks back into occupied internal codes.
	const freshLabels = new BarcodeLabelService(new InMemoryLabelStore(), {
		catalog: s.catalog,
	});
	s.catalog.setBarcodeRegistry({
		ensureCode: (tenantId, sku) =>
			freshLabels.ensureBarcode(tenantId, sku).barcode,
		registerCode: (tenantId, sku, code) => {
			freshLabels.registerBarcode(tenantId, sku, code);
		},
		replaceCode: (tenantId, sku, rejectedCode) =>
			freshLabels.replaceBarcode(tenantId, sku, rejectedCode).barcode,
		ownerOf: (tenantId, code) => freshLabels.findSkuByBarcode(tenantId, code),
	});
	let created;
	for (let index = 0; index < 130; index += 1) {
		created = await s.catalog.create(TENANT, {
			sku: `MER-REAL-TEST-${index}`,
			name: `Seed product ${index}`,
		});
		assert.notEqual(created.barcode, existing.barcode);
	}
	assert.ok(created?.barcode);
	const variant = await s.catalog.createVariant(TENANT, created.id, {
		sku: "MER-REAL-TEST-VARIANT",
		price: 100_000,
	});
	assert.ok(variant.barcode);
	assert.notEqual(variant.barcode, existing.barcode);
});
