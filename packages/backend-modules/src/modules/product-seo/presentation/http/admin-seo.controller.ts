import { Body, Controller, Get, Inject, Param, ParseUUIDPipe, Post, Put, SetMetadata } from '@nestjs/common';
import { ProductSeoService } from '../../application/product-seo.service';
import { PRODUCT_SEO_MANAGE, PRODUCT_SEO_PERMISSION, PRODUCT_SEO_READ } from './permission';

/**
 * Admin SEO endpoints (SEO-04, SEO-10): publish/unpublish a product's
 * public profile, rename its slug (a 301 redirect from the old slug is
 * registered automatically) and read the tenant SEO audit report. Every
 * handler declares its permission via the shared metadata key; the
 * session guard enforces it.
 */
@Controller({ path: 'orgs/:orgId/product-seo', version: '1' })
export class AdminSeoController {
  constructor(@Inject(ProductSeoService) private readonly seo: ProductSeoService) {}

  @Post('products/:productId/publish')
  @SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_MANAGE)
  async publish(
    @Param('orgId', new ParseUUIDPipe()) orgId: string,
    @Param('productId') productId: string,
  ) {
    return { data: this.seo.publishProduct(orgId, productId) };
  }

  @Post('products/:productId/unpublish')
  @SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_MANAGE)
  async unpublish(
    @Param('orgId', new ParseUUIDPipe()) orgId: string,
    @Param('productId') productId: string,
  ) {
    return { data: this.seo.unpublishProduct(orgId, productId) };
  }

  @Put('products/:productId/slug')
  @SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_MANAGE)
  async renameSlug(
    @Param('orgId', new ParseUUIDPipe()) orgId: string,
    @Param('productId') productId: string,
    @Body() body: { slug: string },
  ) {
    return { data: this.seo.renameProductSlug(orgId, productId, body.slug) };
  }

  @Get('audit')
  @SetMetadata(PRODUCT_SEO_PERMISSION, PRODUCT_SEO_READ)
  async audit(@Param('orgId', new ParseUUIDPipe()) orgId: string) {
    return { data: this.seo.getAuditReport(orgId) };
  }
}
