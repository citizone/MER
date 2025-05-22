import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { FaqItemsService } from '@faqs-items/items.service';
import { defaultFaqItemsData } from '@faqs-items/data/default-faq-items.data';
import { FaqCategoriesService } from '@faqs-categories/categories.service';

@Injectable()
export class FaqItemsSeederService {
	private readonly logger = new Logger(FaqItemsSeederService.name);

	constructor(
		private readonly faqItemsService: FaqItemsService,
		@Inject(forwardRef(() => FaqCategoriesService))
		private readonly categoriesService: FaqCategoriesService,
	) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding FAQ items...');
		if (!this.categoriesService) {
			this.logger.error('FaqCategoriesService not injected. Skipping FAQ items seed.');
			return;
		}

		for (const itemData of defaultFaqItemsData) {
			try {
				// (Tùy chọn) Kiểm tra trùng lặp câu hỏi
				// const existingItem = await this.faqItemsService.find... (cần phương thức tìm theo question và categoryId)
				// if (existingItem) {
				//    this.logger.log(`FAQ item "${itemData.question}" đã tồn tại. Bỏ qua.`);
				//    continue;
				// }

				let actualCategoryId: string | undefined = undefined;
				if (itemData.faqCategoryId) { // faqCategoryId trong data là slug
					try {
						const category = await this.categoriesService.findOne(itemData.faqCategoryId);
						if (category) actualCategoryId = category.id;
						else this.logger.warn(`Không tìm thấy danh mục FAQ với slug "${itemData.faqCategoryId}" cho câu hỏi "${itemData.question}".`);
					} catch (e) {
						this.logger.warn(`Lỗi tìm danh mục FAQ slug "${itemData.faqCategoryId}": ${e.message}`);
					}
				}

				if (!actualCategoryId) {
					this.logger.error(`Không thể tạo FAQ item "${itemData.question}" do không có categoryId hợp lệ.`);
					continue;
				}

				const itemToCreate = {
					...itemData,
					faqCategoryId: actualCategoryId,
				};

				await this.faqItemsService.create(itemToCreate);
				this.logger.log(`Đã seed thành công FAQ item: "${itemToCreate.question.substring(0, 50)}..."`);

			} catch (error) {
				this.logger.error(`Lỗi khi seeding FAQ item "${itemData.question}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding FAQ items đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả FAQ items...');
		const result = await this.faqItemsService.findAll(1, 10000);
		for (const item of result.data) {
			try {
				await this.faqItemsService.remove(item.id);
				this.logger.log(`Đã xóa FAQ item "${item.question.substring(0, 50)}...".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa FAQ item ID "${item.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả FAQ items.');
	}
}
