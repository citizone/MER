import { forwardRef, Inject, Injectable, Logger } from '@nestjs/common';
import { PricesService } from '@ecommerce-prices/prices.service';
import { defaultPricesData } from '@ecommerce-prices/data/default-prices.data';
import { ProductsService } from '@ecommerce-production/production.service';
import { CreatePriceDto } from '@ecommerce-prices/dto/create-price.dto';

@Injectable()
export class PricesSeederService {
	private readonly logger = new Logger(PricesSeederService.name);

	constructor(
		private readonly pricesService: PricesService,
		@Inject(forwardRef(() => ProductsService))
		private readonly productsService: ProductsService,
	) {}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding giá sản phẩm...');
		if (!this.productsService) {
			this.logger.error('ProductsService chưa được inject. Bỏ qua seeding giá.');
			return;
		}

		for (const priceSeed of defaultPricesData) {
			try {
				let actualProductId: string | undefined = undefined;
				if (priceSeed.productSku) {
					try {
						const product = await this.productsService.findOneBySku(priceSeed.productSku);
						if (product) actualProductId = product.id;
						else this.logger.warn(`Không tìm thấy sản phẩm với SKU "${priceSeed.productSku}" cho bản ghi giá "${priceSeed.priceListName}".`);
					} catch (e) { this.logger.warn(`Lỗi tìm sản phẩm SKU "${priceSeed.productSku}": ${e.message}`); }
				}

				if (!actualProductId) {
					this.logger.error(`Không thể tạo bản ghi giá "${priceSeed.priceListName}" do không tìm thấy sản phẩm với SKU "${priceSeed.productSku}".`);
					continue;
				}

				// (Tùy chọn) Kiểm tra xem bản ghi giá tương tự đã tồn tại chưa
				// const existingPrice = await this.pricesService.findAll(1,1, actualProductId, priceSeed.priceListName, true);
				// if(existingPrice.data.length > 0 && existingPrice.data[0].price === priceSeed.price) {
				//    this.logger.log(`Giá "${priceSeed.priceListName}" cho sản phẩm SKU "${priceSeed.productSku}" đã tồn tại. Bỏ qua.`);
				//    continue;
				// }

				const priceToCreate: CreatePriceDto = {
					productId: actualProductId,
					priceListName: priceSeed.priceListName,
					price: priceSeed.price,
					currency: priceSeed.currency,
					startDate: priceSeed.startDate,
					endDate: priceSeed.endDate,
					priority: priceSeed.priority,
					isActive: priceSeed.isActive,
					// Thêm các trường khác từ priceSeed nếu CreatePriceDto có
				};

				await this.pricesService.create(priceToCreate);
				this.logger.log(`Đã seed thành công giá "${priceToCreate.priceListName}" cho sản phẩm SKU "${priceSeed.productSku}".`);

			} catch (error) {
				this.logger.error(`Lỗi khi seeding giá "${priceSeed.priceListName}" cho SKU "${priceSeed.productSku}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding giá sản phẩm đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả bản ghi giá...');
		const result = await this.pricesService.findAll(1, 10000);
		for (const priceEntry of result.data) {
			try {
				await this.pricesService.remove(priceEntry.id);
				this.logger.log(`Đã xóa bản ghi giá "${priceEntry.priceListName}" (ID: ${priceEntry.id}).`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa bản ghi giá ID "${priceEntry.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả bản ghi giá.');
	}
}
