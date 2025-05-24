import { forwardRef, Inject, Injectable, Logger } from '@nestjs/common';
import { InventoryService } from '@ecommerce-inventory/inventory.service';
import { ProductsService } from '@ecommerce-production/production.service';

// import { defaultInitialInventoryData } from '../data/default-inventory.data'; // Nếu có file data riêng

@Injectable()
export class InventorySeederService {
	private readonly logger = new Logger(InventorySeederService.name);

	constructor(
		private readonly inventoryService: InventoryService,
		@Inject(forwardRef(() => ProductsService))
		private readonly productsService: ProductsService,
	) {}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding tồn kho sản phẩm...');
		if (!this.productsService) {
			this.logger.error('ProductsService chưa được inject. Bỏ qua seeding tồn kho.');
			return;
		}

		// Lấy tất cả sản phẩm đã được seed
		const productsResult = await this.productsService.findAll({ page: 1, limit: 10000 }); // Lấy nhiều
		if (!productsResult || productsResult.data.length === 0) {
			this.logger.warn('Không có sản phẩm nào để tạo tồn kho. Đảm bảo ProductsSeeder đã chạy trước.');
			return;
		}

		for (const product of productsResult.data) {
			try {
				// Kiểm tra xem inventory đã tồn tại cho sản phẩm này chưa
				const existingInventory = await this.inventoryService.getInventoryForProduct(product.id);
				if (existingInventory) {
					this.logger.log(`Tồn kho cho sản phẩm "${product.name}" (ID: ${product.id}) đã tồn tại. Bỏ qua.`);
					continue;
				}

				// Tạo bản ghi tồn kho ban đầu (ví dụ: với stock = 0 hoặc một giá trị ngẫu nhiên/mặc định)
				const initialStock = product.stockQuantity !== undefined ? product.stockQuantity : Math.floor(Math.random() * 50) + 10; // Lấy từ product nếu có, hoặc random

				await this.inventoryService.createInitialInventory(product.id, initialStock);
				this.logger.log(`Đã tạo tồn kho ban đầu cho sản phẩm: ${product.name} (ID: ${product.id}) với số lượng: ${initialStock}.`);

			} catch (error) {
				this.logger.error(`Lỗi khi seeding tồn kho cho sản phẩm "${product.name}" (ID: ${product.id}): ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding tồn kho sản phẩm đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả bản ghi tồn kho...');
		const inventoryResult = await this.inventoryService.findAll(1, 10000);
		for (const invItem of inventoryResult.data) {
			try {
				// InventoryService không có hàm remove(id), mà là removeInventoryForProduct(productId)
				await this.inventoryService.removeInventoryForProduct(invItem.product.id, invItem.location);
				this.logger.log(`Đã xóa tồn kho cho sản phẩm ID "${invItem.product.id}" tại "${invItem.location || 'default'}".`);
			} catch (error) {
				// Có thể lỗi nếu sản phẩm đã bị xóa trước đó
				this.logger.warn(`Lỗi khi xóa tồn kho cho sản phẩm ID "${invItem.product.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả bản ghi tồn kho.');
	}
}
