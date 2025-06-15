import { forwardRef, Module } from '@nestjs/common';
import { CollectionsService } from '@ecommerce-collections/collections.service';
import { CollectionsController } from '@ecommerce-collections/collections.controller';
import { ProductsModule } from '@ecommerce-production/production.module';
import { CollectionsSeederService } from './seeders/collections.seeder'; // Thêm import

@Module({
  imports: [
    forwardRef(() => ProductsModule),
  ],
  controllers: [CollectionsController],
  providers: [
    CollectionsService,
    CollectionsSeederService, // Thêm vào providers
  ],
  exports: [
    CollectionsService,
    CollectionsSeederService, // Thêm vào exports
  ],
})
export class CollectionsModule {}
