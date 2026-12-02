import { PRODUCT_LIST_PERMISSION } from './permission';
import { Controller, Get, Inject, SetMetadata, Param, ParseUUIDPipe } from '@nestjs/common';
import { ListProducts } from '../../application/list-products';

@Controller({ path: 'orgs/:orgId/products', version: '1' })
export class ProductsController {
  constructor(@Inject(ListProducts) private readonly products: ListProducts) {}
  @Get()
  @SetMetadata(PRODUCT_LIST_PERMISSION, 'catalog.product.read')
  async list(@Param('orgId', new ParseUUIDPipe()) orgId: string) {
    return { data: await this.products.execute(orgId) };
  }
}
