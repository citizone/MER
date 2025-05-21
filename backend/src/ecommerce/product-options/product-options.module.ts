import { Module, forwardRef } from '@nestjs/common';
import { ProductOptionsService } from '@ecommerce-product-options/product-options.service'; // Corrected from ProductOptionsServiceSpec
import { ProductOptionsController } from '@ecommerce-product-options/product-options.controller';
import { AttributesModule } from '@ecommerce-attributes/attributes.module'; // Important for dependency injection
import { ProductOptionsSeederService } from '@ecommerce-product-options/seeders/product-options.seeder'; // Assuming this seeder exists

@Module({
  imports: [
    forwardRef(() => AttributesModule), // For ProductOptionsService to inject AttributesService
  ],
  controllers: [ProductOptionsController],
  providers: [
    ProductOptionsService, // Use the actual service
    ProductOptionsSeederService, // Provide the seeder service
  ],
  exports: [
    ProductOptionsService, // Export service for other modules (e.g., ProductsModule)
    ProductOptionsSeederService, // Export seeder service for the main seeder script
  ],
})
export class ProductOptionsModule {}
