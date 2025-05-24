import { forwardRef, Module } from '@nestjs/common';
import { DiscountsService } from '@ecommerce-discounts/discounts.service';
import { DiscountsController } from '@ecommerce-discounts/discounts.controller';
import { ProductsModule } from '@ecommerce-production/production.module';
import { CategoriesModule as EcommerceCategoriesModule } from '@ecommerce-category/categories.module';
import { DiscountsSeederService } from '@ecommerce-discounts/seeders/discounts.seeder'; // Thêm import

@Module({
  imports: [
    forwardRef(() => ProductsModule),
    forwardRef(() => EcommerceCategoriesModule),
  ],
  controllers: [DiscountsController],
  providers: [
    DiscountsService,
    DiscountsSeederService, // Thêm vào providers
  ],
  exports: [
    DiscountsService,
    DiscountsSeederService, // Thêm vào exports
  ],
})
export class DiscountsModule {}
