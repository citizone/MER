import { Injectable, Logger } from '@nestjs/common';
import { FaqCategoriesService } from '@faqs-categories/categories.service';
import { defaultFaqCategoriesData } from '@faqs-categories/data/default-faq-categories.data';

@Injectable()
export class FaqCategoriesSeederService {
	private readonly logger = new Logger(FaqCategoriesSeederService.name);

	constructor(private readonly categoriesService: FaqCategoriesService) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding danh mục FAQ...');
		for (const categoryData of defaultFaqCategoriesData) {
			try {
				let existingCategory: any = null;
				try {
					existingCategory = await this.categoriesService.findOne(categoryData.slug || this.categoriesService['generateSlug'](categoryData.name));
				} catch {
					existingCategory = null;
				}
				if (existingCategory) {
					this.logger.log(`Danh mục FAQ "${categoryData.name}" (slug: ${existingCategory.slug}) đã tồn tại. Bỏ qua.`);
				} else {
					const created = await this.categoriesService.create(categoryData);
					this.logger.log(`Đã seed thành công danh mục FAQ: ${created.name} (ID: ${created.id})`);
				}
			} catch (error) {
				this.logger.error(`Lỗi khi seeding danh mục FAQ "${categoryData.name}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding danh mục FAQ đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả danh mục FAQ...');
		const result = await this.categoriesService.findAll(1, 10000);
		for (const category of result.data) {
			try {
				await this.categoriesService.remove(category.id);
				this.logger.log(`Đã xóa danh mục FAQ "${category.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa danh mục FAQ ID "${category.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả danh mục FAQ.');
	}
}
