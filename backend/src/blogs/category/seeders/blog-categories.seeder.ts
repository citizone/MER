import { Injectable, Logger } from '@nestjs/common';
import { BlogCategoriesService } from '@blogs-categories/categories.service';
import { defaultBlogCategoriesData } from '@blogs-categories/data/default-blog-categories.data';
import { CreateBlogCategoryDto } from '@blogs-categories/dto/create-blog-category.dto';

@Injectable()
export class BlogCategoriesSeederService {
	private readonly logger = new Logger(BlogCategoriesSeederService.name);
	private createdCategoriesMap = new Map<string, string>(); // name -> id

	constructor(private readonly categoriesService: BlogCategoriesService) {
	}

	private async seedCategory(categoryData: CreateBlogCategoryDto, parentId?: string | null) {
		const dataToCreate: CreateBlogCategoryDto = { ...categoryData };
		if (parentId) {
			dataToCreate.parentCategoryId = parentId;
		}

		try {
			const existingCategory = await this.categoriesService.findOne(dataToCreate.slug || this.categoriesService['generateSlug'](dataToCreate.name))
				.catch(() => null);
			if (existingCategory) {
				this.logger.log(`Danh mục blog "${dataToCreate.name}" (slug: ${existingCategory.slug}) đã tồn tại. Bỏ qua.`);
				this.createdCategoriesMap.set(dataToCreate.name, existingCategory.id);
			} else {
				const created = await this.categoriesService.create(dataToCreate);
				this.logger.log(`Đã seed thành công danh mục blog: ${created.name} (ID: ${created.id})`);
				this.createdCategoriesMap.set(created.name, created.id);
			}
		} catch (error) {
			this.logger.error(`Lỗi khi seeding danh mục blog "${dataToCreate.name}": ${error.message}`, error.stack);
		}
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding danh mục blog...');
		this.createdCategoriesMap.clear();

		// Seed danh mục gốc trước (không có parentCategoryId hoặc parentCategoryId là null)
		const rootCategories = defaultBlogCategoriesData.filter(c => !c.parentCategoryId);
		for (const categoryData of rootCategories) {
			await this.seedCategory(categoryData);
		}

		// Seed danh mục con (nếu có parentCategoryId được định nghĩa bằng tên - cần logic map tên sang ID)
		// Ví dụ: Nếu bạn muốn 'NestJS Tutorials' là con của 'Tutorials'
		const nestJsTutorialsData = defaultBlogCategoriesData.find(c => c.slug === 'nestjs-tutorials');
		if (nestJsTutorialsData) {
			const parentTutorialsId = this.createdCategoriesMap.get('Tutorials');
			if (parentTutorialsId) {
				await this.seedCategory(nestJsTutorialsData, parentTutorialsId);
			} else {
				this.logger.warn('Không tìm thấy danh mục cha "Tutorials" để seed "NestJS Tutorials". Seeding như danh mục gốc.');
				await this.seedCategory(nestJsTutorialsData); // Seed như gốc nếu không tìm thấy cha
			}
		}


		this.logger.log('Quá trình seeding danh mục blog đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả danh mục blog...');
		const result = await this.categoriesService.findAll(1, 10000); // Lấy nhiều để xóa
		// Ưu tiên xóa danh mục con trước để tránh lỗi ràng buộc (nếu có)
		const allCategories = result.data.sort((a, b) => (a.parentCategoryId ? 1 : -1) - (b.parentCategoryId ? 1 : -1));

		for (const category of allCategories) {
			try {
				await this.categoriesService.remove(category.id);
				this.logger.log(`Đã xóa danh mục blog "${category.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa danh mục blog ID "${category.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả danh mục blog.');
	}
}
