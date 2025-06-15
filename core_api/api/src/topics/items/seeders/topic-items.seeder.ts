import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { TopicItemsService } from '@topics-topics/items.service';
import { defaultTopicItemsData } from '@topics-topics/data/default-topic-items.data';
import { TopicCategoriesService } from '@topics-topics-category/categories.service';
// import { UsersService } from '../../../users/users.service'; // Nếu có
import { CreateTopicItemDto } from '@topics-topics/dto/create-topic-item.dto';

@Injectable()
export class TopicItemsSeederService {
	private readonly logger = new Logger(TopicItemsSeederService.name);

	constructor(
		private readonly itemsService: TopicItemsService,
		@Inject(forwardRef(() => TopicCategoriesService))
		private readonly categoriesService: TopicCategoriesService,
		// @Inject(forwardRef(() => UsersService))
		// private readonly usersService: UsersService,
	) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding mục chủ đề...');
		if (!this.categoriesService) {
			this.logger.error('TopicCategoriesService chưa được inject. Bỏ qua seeding mục chủ đề.');
			return;
		}

		for (const itemData of defaultTopicItemsData) {
			try {
				const slugToFind = itemData.slug || this.itemsService['generateSlug'](itemData.title);
				const existingItem = await this.itemsService.findOne(slugToFind).catch(() => null);
				if (existingItem) {
					this.logger.log(`Mục chủ đề "${itemData.title}" (slug: ${existingItem.slug}) đã tồn tại. Bỏ qua.`);
					continue;
				}

				let actualCategoryId: string | undefined = undefined;
				if (itemData.topicCategoryId) { // topicCategoryId trong data là slug
					try {
						const category = await this.categoriesService.findOne(itemData.topicCategoryId);
						if (category) actualCategoryId = category.id;
						else this.logger.warn(`Không tìm thấy danh mục chủ đề với slug "${itemData.topicCategoryId}" cho mục "${itemData.title}".`);
					} catch (e) {
						this.logger.warn(`Lỗi tìm danh mục chủ đề slug "${itemData.topicCategoryId}": ${e.message}`);
					}
				}

				if (!actualCategoryId) { // Nếu category là bắt buộc
					this.logger.error(`Không thể tạo mục "${itemData.title}" do không có topicCategoryId hợp lệ.`);
					continue;
				}

				// (Nâng cao) Tìm authorId thực tế nếu có UsersService
				// let actualAuthorId = itemData.authorId;

				const itemToCreate: CreateTopicItemDto = {
					...itemData,
					topicCategoryId: actualCategoryId,
					// authorId: actualAuthorId,
				};

				await this.itemsService.create(itemToCreate);
				this.logger.log(`Đã seed thành công mục chủ đề: ${itemToCreate.title}`);

			} catch (error) {
				this.logger.error(`Lỗi khi seeding mục chủ đề "${itemData.title}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding mục chủ đề đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả mục chủ đề...');
		const result = await this.itemsService.findAll(1, 10000);
		for (const item of result.data) {
			try {
				await this.itemsService.remove(item.id);
				this.logger.log(`Đã xóa mục chủ đề "${item.title}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa mục chủ đề ID "${item.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả mục chủ đề.');
	}
}
