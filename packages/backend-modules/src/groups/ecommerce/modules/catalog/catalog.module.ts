import { Module } from "@nestjs/common";
import {
	AuditStore,
	DATABASE,
	createDatabase,
	registerPersistentStore,
} from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { ProductSeoService } from "../product-seo/application/product-seo.service";
import {
	InMemoryCategoryStore,
	type Category,
} from "../product-seo/domain/category";
import { InMemoryTagStore, type Tag } from "../product-seo/domain/tag";
import { ProductSeoModule } from "../product-seo/product-seo.module";
import { ListProducts } from "./application/list-products";
import { ManageProducts } from "./application/manage-products";
import { productReader } from "./infrastructure/persistence/product-reader";
import { productRepository } from "./infrastructure/persistence/product-repository";
import { ProductsController } from "./presentation/http/products.controller";

/**
 * Catalog module. CATALOG-FIX-2012: imports product-seo to wire the
 * taxonomy sync + SEO projection ports into ManageProducts — the
 * catalog registry is the one source of truth for categories/tags/
 * brands and for publishing; product-seo holds synced projections
 * (same deterministic ids) for its SEO pages/feeds. product-seo
 * never imports catalog, so there is no cycle.
 */
@Module({
	imports: [AuditActivityModule, ProductSeoModule],
	controllers: [ProductsController],
	providers: [
		{
			provide: ListProducts,
			inject: [DATABASE],
			useFactory: (db: ReturnType<typeof createDatabase>) =>
				new ListProducts(productReader(db)),
		},
		{
			provide: ManageProducts,
			inject: [
				DATABASE,
				InMemoryCategoryStore,
				InMemoryTagStore,
				ProductSeoService,
				AuditStore,
			],
			// Registered for its SKU rule/sequence + taxonomy registry
			// maps; products themselves live in catalog_products.
			useFactory: (
				db: ReturnType<typeof createDatabase>,
				categories: InMemoryCategoryStore,
				tags: InMemoryTagStore,
				seo: ProductSeoService,
				audit: AuditStore,
			) => {
				const manage = registerPersistentStore(
					"catalog:ManageProductsState",
					new ManageProducts(productRepository(db)),
				);
				manage.setAuditStore(audit);
				manage.setTaxonomySync({
					upsertCategory(tenantId, item) {
						const existing = categories.getById(tenantId, item.id);
						const now = Date.now();
						const row: Category = {
							id: item.id,
							tenantId,
							parentId: item.parentId,
							slug: item.slug,
							name: item.name,
							description: item.description,
							seoTitle: item.seoTitle,
							seoDescription: item.seoDescription,
							createdAt: existing?.createdAt ?? item.createdAt ?? now,
							updatedAt: now,
						};
						categories.upsert(row);
					},
					upsertTag(tenantId, item) {
						const existing = tags.getById(tenantId, item.id);
						const now = Date.now();
						const row: Tag = {
							id: item.id,
							tenantId,
							slug: item.slug,
							name: item.name,
							description: item.description,
							seoTitle: item.seoTitle,
							seoDescription: item.seoDescription,
							createdAt: existing?.createdAt ?? item.createdAt ?? now,
							updatedAt: now,
						};
						tags.upsert(row);
					},
					deleteCategory(tenantId, itemId) {
						categories.delete(tenantId, itemId);
					},
					deleteTag(tenantId, itemId) {
						tags.delete(tenantId, itemId);
					},
					categoryById(tenantId, id) {
						return categories.getById(tenantId, id);
					},
					tagById(tenantId, id) {
						return tags.getById(tenantId, id);
					},
					listCategories(tenantId) {
						return categories.listByTenant(tenantId);
					},
					listTags(tenantId) {
						return tags.listByTenant(tenantId);
					},
				});
				manage.setSeoProjection({
					syncProduct(tenantId, input, catalogProductId) {
						seo.syncCatalogProjection(
							tenantId,
							input
								? {
										catalogProductId: input.catalogProductId,
										slug: input.slug,
										name: input.name,
										description: input.description,
										seoTitle: input.seoTitle,
										seoDescription: input.seoDescription,
										images: input.images,
										brand: input.brand,
									gtin: input.gtin,
										sku: input.sku,
										price: { amount: input.priceVnd, currency: "VND" },
										availability: input.availability,
										categoryIds: input.categoryIds,
										tagIds: input.tagIds,
										rating: input.rating,
									}
								: null,
							catalogProductId,
						);
					},
				});
				return manage;
			},
		},
	],
	// GAP-13: inventory reads SKU condition data through ManageProducts.
	exports: [ManageProducts],
})
export class CatalogModule {}
