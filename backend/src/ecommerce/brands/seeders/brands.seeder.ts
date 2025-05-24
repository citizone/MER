import { Injectable, Logger } from '@nestjs/common';
import { BrandsService } from '@ecommerce-brands/brands.service';
import { defaultEcommerceBrandsData } from '@ecommerce-brands/data/default-brands.data';

@Injectable()
export class BrandsSeederService {
	private readonly logger = new Logger(BrandsSeederService.name);

	constructor(private readonly brandsService: BrandsService) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding thương hiệu (ecommerce)...');
		for (const brandData of defaultEcommerceBrandsData) {
			try {
				const existingBrand = await this.brandsService.findOne(brandData.slug || this.brandsService['generateSlug'](brandData.name))
					.catch(() => null);
				if (existingBrand) {
					this.logger.log(`Thương hiệu "${brandData.name}" (slug: ${existingBrand.slug}) đã tồn tại. Bỏ qua.`);
				} else {
					const created = await this.brandsService.create(brandData);
					this.logger.log(`Đã seed thành công thương hiệu: ${created.name} (ID: ${created.id})`);
				}
			} catch (error) {
				this.logger.error(`Lỗi khi seeding thương hiệu "${brandData.name}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding thương hiệu (ecommerce) đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả thương hiệu (ecommerce)...');
		const result = await this.brandsService.findAll(1, 10000);
		for (const brand of result.data) {
			try {
				await this.brandsService.remove(brand.id);
				this.logger.log(`Đã xóa thương hiệu "${brand.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa thương hiệu ID "${brand.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả thương hiệu (ecommerce).');
	}
}
