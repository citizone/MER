import { Injectable, Logger } from '@nestjs/common';
import { AttributesService } from '@ecommerce-attributes/attributes.service';
import { defaultAttributesData } from '@ecommerce-attributes/data/default-attributes.data';

@Injectable()
export class AttributesSeederService {
	private readonly logger = new Logger(AttributesSeederService.name);

	constructor(private readonly attributesService: AttributesService) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding định nghĩa thuộc tính...');
		for (const attributeData of defaultAttributesData) {
			try {
				// Kiểm tra thuộc tính bằng key để tránh trùng lặp
				const existingAttribute = await this.attributesService.findOne(attributeData.key)
					.catch(() => null);
				if (existingAttribute) {
					this.logger.log(`Thuộc tính với khóa (key) "${attributeData.key}" đã tồn tại. Bỏ qua.`);
				} else {
					await this.attributesService.create(attributeData);
					this.logger.log(`Đã seed thành công thuộc tính: ${attributeData.name} (Key: ${attributeData.key}).`);
				}
			} catch (error) {
				this.logger.error(`Lỗi khi seeding thuộc tính "${attributeData.name}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding định nghĩa thuộc tính đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả định nghĩa thuộc tính...');
		const attributesResult = await this.attributesService.findAll(1, 1000); // Lấy nhiều để xóa hết
		for (const attribute of attributesResult.data) {
			try {
				await this.attributesService.remove(attribute.id);
				this.logger.log(`Đã xóa thuộc tính "${attribute.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa thuộc tính ID "${attribute.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả định nghĩa thuộc tính.');
	}
}
