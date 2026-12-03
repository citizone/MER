import { Module } from '@nestjs/common';
import { DATABASE, createDatabase } from '@mer/backend-platform';
import { ListProducts } from './application/list-products';
import { productReader } from './infrastructure/persistence/product-reader';
import { ProductsController } from './presentation/http/products.controller';

@Module({ controllers: [ProductsController], providers: [{
  provide: ListProducts, inject: [DATABASE],
  useFactory: (db: ReturnType<typeof createDatabase>) => new ListProducts(productReader(db)),
}] })
export class CatalogModule {}
