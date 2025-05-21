import { Injectable, Logger } from '@nestjs/common';
import { CategoriesService } from '@ecommerce-category/categories.service';
import { defaultCategoriesData } from '@ecommerce-category/data/default-categories.data';

@Injectable()
export class CategoriesSeederService {
	private readonly logger = new Logger(CategoriesSeederService.name);

	constructor(private readonly categoriesService: CategoriesService) {}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding danh mục...');
		const createdCategoryMap = new Map<string, string>(); // Để lưu map tên danh mục -> ID đã tạo

		// Seed danh mục gốc trước (nếu có parentCategoryId là null hoặc không có)
		for (const categoryData of defaultCategoriesData.filter(c => !c.parentCategoryId)) {
			try {
				const existingCategory = await this.categoriesService.findOne(categoryData.slug!)
					.catch(() => null);
				if (existingCategory) {
					this.logger.log(`Danh mục với slug "${categoryData.slug}" đã tồn tại. Bỏ qua.`);
					createdCategoryMap.set(categoryData.name, existingCategory.id);
				} else {
					const created = await this.categoriesService.create(categoryData);
					this.logger.log(`Đã seed thành công danh mục: ${created.name} (ID: ${created.id})`);
					createdCategoryMap.set(created.name, created.id);
				}
			} catch (error) {
				this.logger.error(`Lỗi khi seeding danh mục "${categoryData.name}": ${error.message}`, error.stack);
			}
		}

		// (Tùy chọn) Seed danh mục con nếu bạn có logic map parentCategoryId bằng tên hoặc một cách khác
		// Ví dụ, nếu defaultCategoriesData có trường parentName:
		// for (const categoryData of defaultCategoriesData.filter(c => c.parentName)) {
		//     const parentId = createdCategoryMap.get(categoryData.parentName);
		//     if (parentId) {
		//         // Tạo categoryData mới với parentId đã tìm được
		//         // ... rồi gọi this.categoriesService.create(...)
		//     } else {
		//         this.logger.warn(`Không tìm thấy danh mục cha "${categoryData.parentName}" cho "${categoryData.name}"`);
		//     }
		// }


		this.logger.log('Quá trình seeding danh mục đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả danh mục...');
		const categories = await this.categoriesService.findAll(1, 1000); // Lấy nhiều để xóa hết
		for (const category of categories.data) {
			try {
				// Cần xóa danh mục con trước hoặc có logic xử lý khi xóa cha
				// Để đơn giản, ở đây chỉ xóa, có thể lỗi nếu có ràng buộc FK hoặc logic nghiệp vụ
				await this.categoriesService.remove(category.id);
				this.logger.log(`Đã xóa danh mục "${category.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa danh mục ID "${category.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả danh mục.');
	}
}
