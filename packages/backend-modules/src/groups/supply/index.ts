/**
 * Supply group barrel (Notion group E — products & inventory).
 *
 * Modules in this group own physical stock: the catalog-inventory
 * ledger every sales channel draws from. See
 * packages/backend-modules/README.md for the group taxonomy.
 * NOTE: this barrel is not yet re-exported from
 * packages/backend-modules/src/public.ts — see the batch-1
 * registration checklist.
 */
export { CatalogInventoryModule } from './modules/catalog-inventory/catalog-inventory.module';
export { CATALOG_INVENTORY_PERMISSION } from './modules/catalog-inventory/presentation/http/permission';
export { CatalogInventoryService } from './modules/catalog-inventory/application/catalog-inventory.service';
export { InMemoryInventoryStore } from './modules/catalog-inventory/application/inventory-store';
