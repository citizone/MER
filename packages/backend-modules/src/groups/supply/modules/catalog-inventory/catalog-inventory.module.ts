import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { SharedOutboxModule } from "../../../../shared/shared-outbox.module";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { CatalogModule } from "../../../ecommerce/modules/catalog/catalog.module";
import { ManageProducts } from "../../../ecommerce/modules/catalog/application/manage-products";
import { BarcodeLabelService } from "./application/barcode-label.service";
import { CatalogInventoryService } from "./application/catalog-inventory.service";
import { InMemoryInventoryStore } from "./application/inventory-store";
import { InMemoryLabelStore } from "./application/label-store";
import { BarcodeLabelController } from "./presentation/http/barcode-label.controller";
import { CatalogInventoryController } from "./presentation/http/catalog-inventory.controller";

/**
 * Imports AuditActivityModule so stock movements are written into the
 * same AuditStore instance the audit-log endpoints query. Domain events
 * are emitted when callers construct the service with an OutboxStore
 * (see the POS checkout orchestration); the REST surface itself only
 * needs the audit dep. GAP-13 also imports the catalog module so the
 * new/used stock split can resolve SKU conditions through
 * ManageProducts. GAP-15 closes the loop in the other direction: this
 * module wires its balance view into ManageProducts as the faceted
 * search stock lookup (the catalog module cannot import this one —
 * that would be a cycle — so the wiring provider lives here).
 * Phase-2 Batch 10 adds the INV-EXPIRY-01 lot/expiry surface on the
 * inventory service itself and the INV-BARCODE-01 label slice as a
 * second controller + service over the same catalog lookup.
 * Phase-2 Batch 11 (PIM-01) closes the loop once more: this module
 * wires the barcode registry and the movement-ledger transaction
 * lookup into ManageProducts — the registry stays the one barcode
 * assignment authority behind the catalog master record's barcode
 * field, and a SKU that appears on any stock movement is locked
 * against renaming in the catalog.
 */
@Module({
	imports: [SharedOutboxModule, AuditActivityModule, CatalogModule],
	controllers: [CatalogInventoryController, BarcodeLabelController],
	providers: [
		{
			provide: InMemoryInventoryStore,
			useFactory: () =>
				registerPersistentStore(
					"catalog-inventory:InMemoryInventoryStore",
					new InMemoryInventoryStore(),
				),
		},
		{
			provide: InMemoryLabelStore,
			useFactory: () =>
				registerPersistentStore(
					"catalog-inventory:InMemoryLabelStore",
					new InMemoryLabelStore(),
				),
		},
		{
			provide: BarcodeLabelService,
			inject: [InMemoryLabelStore, AuditStore, ManageProducts],
			useFactory: (
				store: InMemoryLabelStore,
				audit: AuditStore,
				catalog: ManageProducts,
			) => new BarcodeLabelService(store, { audit, catalog }),
		},
		{
			provide: CatalogInventoryService,
			inject: [
				InMemoryInventoryStore,
				AuditStore,
				ManageProducts,
				OutboxStore,
			],
			useFactory: (
				store: InMemoryInventoryStore,
				audit: AuditStore,
				catalog: ManageProducts,
				outbox: OutboxStore,
			) => new CatalogInventoryService(store, { audit, catalog, outbox }),
		},
		{
			provide: "CATALOG_FACET_STOCK_LOOKUP_WIRING",
			inject: [ManageProducts, CatalogInventoryService],
			useFactory: (
				catalog: ManageProducts,
				inventory: CatalogInventoryService,
			) => {
				catalog.setStockLookup({
					async availableQuantity(tenantId, sku) {
						const page = inventory.listBalances(
							tenantId,
							{ sku },
							{ page: 1, pageSize: 200 },
						);
						if (page.total === 0) return undefined;
						return page.items.reduce(
							(sum, balance) => sum + balance.available,
							0,
						);
					},
					// CATALOG-FIX-2012 batch: one balances pass for many
					// SKUs (public catalog N+1 removal).
					async availableQuantities(tenantId, skus) {
						const wanted = new Set(skus);
						const result = new Map<string, number>();
						let pageNo = 1;
						for (;;) {
							const page = inventory.listBalances(
								tenantId,
								{},
								{ page: pageNo, pageSize: 200 },
							);
							for (const balance of page.items) {
								if (!wanted.has(balance.sku)) continue;
								result.set(
									balance.sku,
									(result.get(balance.sku) ?? 0) + balance.available,
								);
							}
							if (page.items.length === 0 || pageNo >= page.totalPages) break;
							pageNo += 1;
						}
						return result;
					},
				});
				return true;
			},
		},
		{
			provide: "CATALOG_PIM_COMPLETION_WIRING",
			inject: [
				ManageProducts,
				CatalogInventoryService,
				BarcodeLabelService,
			],
			useFactory: (
				catalog: ManageProducts,
				inventory: CatalogInventoryService,
				labels: BarcodeLabelService,
			) => {
				catalog.setBarcodeRegistry({
					ensureCode: (tenantId, sku) =>
						labels.ensureBarcode(tenantId, sku).barcode,
					registerCode: (tenantId, sku, code) => {
						labels.registerBarcode(tenantId, sku, code);
					},
					replaceCode: (tenantId, sku, rejectedCode) =>
						labels.replaceBarcode(tenantId, sku, rejectedCode)
							.barcode,
					ownerOf: (tenantId, code) =>
						labels.findSkuByBarcode(tenantId, code),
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
				return true;
			},
		},
	],
	exports: [
		CatalogInventoryService,
		InMemoryInventoryStore,
		BarcodeLabelService,
		InMemoryLabelStore,
	],
})
export class CatalogInventoryModule {}
