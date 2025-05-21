import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { ProductOptionsService } from '@ecommerce-product-options/product-options.service';
import { defaultProductOptionsData } from '@ecommerce-product-options/data/default-product-options.data';
import { AttributesService } from '@ecommerce-attributes/attributes.service'; // Import AttributesService

@Injectable()
export class ProductOptionsSeederService {
	private readonly logger = new Logger(ProductOptionsSeederService.name);

	constructor(
		private readonly productOptionsService: ProductOptionsService,
		// Inject AttributesService để đảm bảo attributeKey tồn tại trước khi tạo option
		@Inject(forwardRef(() => AttributesService))
		private readonly attributesService: AttributesService,
	) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding tùy chọn sản phẩm...');
		if (!this.attributesService) {
			this.logger.error('AttributesService not injected into ProductOptionsSeederService. Skipping seed.');
			return;
		}

		for (const optionData of defaultProductOptionsData) {
			try {
				// 1. Kiểm tra xem attributeKey có tồn tại trong AttributesService không
				try {
					await this.attributesService.findOne(optionData.attributeKey); // Tìm bằng key
				} catch (error) {
					this.logger.warn(`Thuộc tính với khóa (key) "${optionData.attributeKey}" không tồn tại. Bỏ qua seeding tùy chọn "${optionData.value}" cho thuộc tính này.`);
					continue; // Bỏ qua tùy chọn này nếu thuộc tính cha không tồn tại
				}

				// 2. Kiểm tra xem tùy chọn đã tồn tại chưa (theo attributeKey và value)
				const existingOption = await this.productOptionsService.findOneByAttributeKeyValue(
					optionData.attributeKey,
					optionData.value,
				);

				if (existingOption) {
					this.logger.log(`Tùy chọn "${optionData.value}" cho thuộc tính "${optionData.attributeKey}" đã tồn tại. Bỏ qua.`);
				} else {
					await this.productOptionsService.create(optionData);
					this.logger.log(`Đã seed thành công tùy chọn: "${optionData.value}" cho thuộc tính "${optionData.attributeKey}".`);
				}
			} catch (error) {
				this.logger.error(`Lỗi khi seeding tùy chọn "${optionData.value}" cho thuộc tính "${optionData.attributeKey}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding tùy chọn sản phẩm đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả tùy chọn sản phẩm...');
		// Lấy nhiều để xóa hết, có thể cần phân trang nếu số lượng rất lớn
		const optionsResult = await this.productOptionsService.findAll(1, 10000);
		for (const option of optionsResult.data) {
			try {
				await this.productOptionsService.remove(option.id);
				this.logger.log(`Đã xóa tùy chọn "${option.value}" (thuộc tính: ${option.attributeKey}).`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa tùy chọn ID "${option.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả tùy chọn sản phẩm.');
	}
}
