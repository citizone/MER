import { forwardRef, Inject, Injectable, Logger } from '@nestjs/common';
import { FlashSalesService } from '@ecommerce-flash-sales/flash-sales.service';
import { defaultFlashSalesData } from '@ecommerce-flash-sales/data/default-flash-sales.data';
import { ProductsService } from '@ecommerce-production/production.service';
import { CreateFlashSaleDto } from '@ecommerce-flash-sales/dto/create-flash-sale.dto';
import { FlashSaleProductInputDto } from '@ecommerce-flash-sales/dto/flash-sale-product.dto';

@Injectable()
export class FlashSalesSeederService {
	private readonly logger = new Logger(FlashSalesSeederService.name);

	constructor(
		private readonly flashSalesService: FlashSalesService,
		@Inject(forwardRef(() => ProductsService))
		private readonly productsService: ProductsService,
	) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding sự kiện flash sale...');
		if (!this.productsService) {
			this.logger.error('ProductsService chưa được inject. Bỏ qua seeding flash sale.');
			return;
		}

		for (const fsSeed of defaultFlashSalesData) {
			try {
				// (Tùy chọn) Kiểm tra xem flash sale với tên và khoảng thời gian tương tự đã tồn tại chưa
				// const existingFs = await this.flashSalesService.findAll(1,1, undefined, undefined, fsSeed.name /* (cần thêm filter theo name) */);
				// if (existingFs.data.some(fs => fs.name === fsSeed.name)) {
				//    this.logger.log(`Flash sale "${fsSeed.name}" có vẻ đã tồn tại. Bỏ qua.`);
				//    continue;
				// }

				const productsForSale: FlashSaleProductInputDto[] = [];
				for (const pInput of fsSeed.productsInput) {
					const product = await this.productsService.findOneBySku(pInput.productSku).catch(() => null);
					if (product) {
						productsForSale.push(<FlashSaleProductInputDto>{
							productId: product.id,
							discountType: pInput.discountType,
							discountValue: pInput.discountValue,
							flashSaleStock: pInput.flashSaleStock,
							maxQuantityPerUser: pInput.maxQuantityPerUser,
						});
					} else {
						this.logger.warn(`Không tìm thấy sản phẩm với SKU "${pInput.productSku}" cho flash sale "${fsSeed.name}". Bỏ qua sản phẩm này.`);
					}
				}

				if (productsForSale.length === 0) {
					this.logger.warn(`Flash sale "${fsSeed.name}" không có sản phẩm hợp lệ nào. Bỏ qua flash sale này.`);
					continue;
				}

				const flashSaleToCreate: CreateFlashSaleDto = {
					name: fsSeed.name,
					description: fsSeed.description,
					startDate: fsSeed.startDate,
					endDate: fsSeed.endDate,
					isActive: fsSeed.isActive,
					products: productsForSale,
				};

				await this.flashSalesService.create(flashSaleToCreate);
				this.logger.log(`Đã seed thành công flash sale: ${flashSaleToCreate.name}.`);

			} catch (error) {
				this.logger.error(`Lỗi khi seeding flash sale "${fsSeed.name}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding sự kiện flash sale đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả sự kiện flash sale...');
		const result = await this.flashSalesService.findAll(1, 10000, 'all');
		for (const fs of result.data) {
			try {
				await this.flashSalesService.remove(fs.id);
				this.logger.log(`Đã xóa flash sale "${fs.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa flash sale ID "${fs.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả sự kiện flash sale.');
	}
}
