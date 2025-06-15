import { forwardRef, Module } from '@nestjs/common';
import { InventoryService } from '@ecommerce-inventory/inventory.service';
import { InventoryController } from '@ecommerce-inventory/inventory.controller';
import { ProductsModule } from '@ecommerce-production/production.module';
import { InventorySeederService } from '@ecommerce-inventory/seeders/inventory.seeder'; // Thêm import

@Module({
	imports: [
		forwardRef(() => ProductsModule),
	],
	controllers: [InventoryController],
	providers: [
		InventoryService,
		InventorySeederService, // Thêm vào providers
	],
	exports: [
		InventoryService,
		InventorySeederService, // Thêm vào exports
	],
})
export class InventoryModule {
}
