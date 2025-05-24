import { Injectable, Logger } from '@nestjs/common';
import { TopicCategoriesService } from '@topics-topics-category/categories.service';
import { defaultTopicCategoriesData } from '@topics-topics-category/data/default-topic-categories.data';
import { CreateTopicCategoryDto } from '@topics-topics-category/dto/create-topic-category.dto';

@Injectable()
export class TopicCategoriesSeederService {
	private readonly logger = new Logger(TopicCategoriesSeederService.name);
	private createdCategoriesMap = new Map<string, string>(); // slug -> id

	constructor(private readonly categoriesService: TopicCategoriesService) {
	}

	private async seedCategory(categoryData: CreateTopicCategoryDto, parentId?: string | null) {
		const dataToCreate: CreateTopicCategoryDto = { ...categoryData };
		if (parentId) {
			dataToCreate.parentCategoryId = parentId;
		}

		try {
			const slugToFind = dataToCreate.slug || this.categoriesService['generateSlug'](dataToCreate.name);
			const existingCategory = await this.categoriesService.findOne(slugToFind)
				.catch(() => null);
			if (existingCategory) {
				this.logger.log(`Danh mục chủ đề "${dataToCreate.name}" (slug: ${existingCategory.slug}) đã tồn tại. Bỏ qua.`);
				this.createdCategoriesMap.set(existingCategory.slug, existingCategory.id); // Lưu cả slug đã chuẩn hóa
			} else {
				const created = await this.categoriesService.create(dataToCreate);
				this.logger.log(`Đã seed thành công danh mục chủ đề: ${created.name} (ID: ${created.id}, Slug: ${created.slug})`);
				this.createdCategoriesMap.set(created.slug, created.id);
			}
		} catch (error) {
			this.logger.error(`Lỗi khi seeding danh mục chủ đề "${dataToCreate.name}": ${error.message}`, error.stack);
		}
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding danh mục chủ đề...');
		this.createdCategoriesMap.clear();

		// Seed danh mục gốc trước
		const rootCategories = defaultTopicCategoriesData.filter(c => !c.parentCategoryId); // Hoặc c.parentSlug không được định nghĩa
		for (const categoryData of rootCategories) {
			await this.seedCategory(categoryData);
		}

		// Seed danh mục con
		const aiCategoryData = defaultTopicCategoriesData.find(c => c.slug === 'tri-tue-nhan-tao-ai');
		if (aiCategoryData) {
			const parentTechSlug = 'cong-nghe-doi-moi'; // Slug của danh mục cha
			const parentId = this.createdCategoriesMap.get(parentTechSlug);
			if (parentId) {
				await this.seedCategory(aiCategoryData, parentId);
			} else {
				this.logger.warn(`Không tìm thấy danh mục cha với slug "${parentTechSlug}" để seed "${aiCategoryData.name}". Seeding như danh mục gốc.`);
				await this.seedCategory(aiCategoryData);
			}
		}
		// Thêm logic tương tự cho các danh mục con khác nếu có

		this.logger.log('Quá trình seeding danh mục chủ đề đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả danh mục chủ đề...');
		const result = await this.categoriesService.findAll(1, 10000);
		const allCategories = result.data.sort((a, b) => (a.parentCategoryId ? 1 : -1) - (b.parentCategoryId ? 1 : -1));

		for (const category of allCategories) {
			try {
				await this.categoriesService.remove(category.id);
				this.logger.log(`Đã xóa danh mục chủ đề "${category.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa danh mục chủ đề ID "${category.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả danh mục chủ đề.');
	}
}
