import { Module } from "@nestjs/common";
import {
	DATABASE,
	createDatabase,
	registerPersistentStore,
} from "@mer/backend-platform";
import { ListProducts } from "./application/list-products";
import { ManageProducts } from "./application/manage-products";
import { productReader } from "./infrastructure/persistence/product-reader";
import { productRepository } from "./infrastructure/persistence/product-repository";
import { ProductsController } from "./presentation/http/products.controller";

@Module({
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
			inject: [DATABASE],
			// Registered for its SKU rule/sequence maps; products
			// themselves live in catalog_products (migration 001).
			useFactory: (db: ReturnType<typeof createDatabase>) =>
				registerPersistentStore(
					"catalog:ManageProductsState",
					new ManageProducts(productRepository(db)),
				),
		},
	],
	// GAP-13: inventory reads SKU condition data through ManageProducts.
	exports: [ManageProducts],
})
export class CatalogModule {}
