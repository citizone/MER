import { Injectable, Logger } from '@nestjs/common';
import { ProductsService } from '@ecommerce-production/ecommerce-production.service';
import { defaultProductsData } from '@ecommerce-production/data/default-products.data';

@Injectable()
export class ProductsSeederService {
	private readonly logger = new Logger(ProductsSeederService.name);

	constructor(private readonly productsService: ProductsService) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding sản phẩm...');
		for (const productData of defaultProductsData) {
			try {
				// Kiểm tra sản phẩm bằng SKU để tránh trùng lặp
				const existingProduct = await this.productsService.findOneBySku(productData.sku);
				if (existingProduct) {
					this.logger.log(`Sản phẩm với SKU "${productData.sku}" đã tồn tại. Bỏ qua.`);
				} else {
					await this.productsService.create(productData);
					this.logger.log(`Đã seed thành công sản phẩm: ${productData.name} (SKU: ${productData.sku}).`);
				}
			} catch (error) {
				this.logger.error(`Lỗi khi seeding sản phẩm "${productData.name}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding sản phẩm đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả sản phẩm...');
		const products = (await this.productsService.findAll()).data;
		for (const product of products) {
			try {
				await this.productsService.remove(product.id);
				this.logger.log(`Đã xóa sản phẩm "${product.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa sản phẩm ID "${product.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả sản phẩm.');
	}
}
