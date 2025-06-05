import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateFaqCategoryDto } from '@faqs-categories/dto/create-faq-category.dto';
import { UpdateFaqCategoryDto } from '@faqs-categories/dto/update-faq-category.dto';
import { FaqCategoryDto } from '@faqs-categories/dto/faq-category.dto';
import { PaginatedFaqCategoryResponseDto } from '@faqs-categories/dto/paginated-faq-category-response.dto';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';

interface FaqCategory {
	id: string;
	name: string;
	slug: string;
	description?: string;
	sortOrder?: number;
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class FaqCategoriesService {
	private categories: FaqCategory[] = [];

	private generateSlug(name: string): string {
		return slugify(name, { lower: true, strict: true, trim: true, replacement: '-' });
	}

	async create(createDto: CreateFaqCategoryDto): Promise<FaqCategoryDto> {
		const { name } = createDto;
		let slug = createDto.slug ? this.generateSlug(createDto.slug) : this.generateSlug(name);

		if (this.categories.find(c => c.slug === slug)) {
			slug = `${slug}-${Math.random().toString(36).substring(2, 7)}`;
		}
		if (this.categories.find(c => c.name.toLowerCase() === name.toLowerCase())) {
			throw new ConflictException(`Danh mục FAQ với tên "${name}" đã tồn tại.`);
		}

		const newCategory: FaqCategory = { // FaqCategory là interface nội bộ của service
			id: uuidv4(),
			name: createDto.name,
			slug: slug, // Sử dụng slug đã được xử lý (có thể đã được làm duy nhất)
			description: createDto.description,
			sortOrder: createDto.sortOrder ?? 0,
			createdAt: new Date(), // <<< Gán createdAt ở đây
			updatedAt: new Date(), // <<< Gán updatedAt ở đây
		};
		this.categories.push(newCategory);
		return new FaqCategoryDto(newCategory);

	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		search?: string,
	): Promise<PaginatedFaqCategoryResponseDto> {
		// page và limit đã được ParseIntPipe ở controller đảm bảo là số.
		// DefaultValuePipe cũng đã xử lý giá trị mặc định.
		const sanitizedPage = Math.max(1, Math.floor(page));
		// Controller đã giới hạn limit <= 100, service đảm bảo limit >= 1 và có thể giới hạn lại <= 100 để tăng tính độc lập.
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(limit)));
		let filtered = [...this.categories];

		if (search) {
			const searchTerm = search.toLowerCase();
			filtered = filtered.filter(cat =>
				cat.name.toLowerCase().includes(searchTerm) ||
				cat.slug.toLowerCase().includes(searchTerm) ||
				(cat.description && cat.description.toLowerCase().includes(searchTerm)),
			);
		}

		filtered.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));

		const total = filtered.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const data = filtered.slice(skip, skip + sanitizedLimit);

		return {
			data: data.map(cat => new FaqCategoryDto(cat)),
			meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
		};
	}

	async findOne(idOrSlug: string): Promise<FaqCategoryDto> {
		const category = this.categories.find(c => c.id === idOrSlug || c.slug === idOrSlug);
		if (!category) {
			throw new NotFoundException(`Danh mục FAQ với ID hoặc Slug "${idOrSlug}" không tìm thấy.`);
		}
		return new FaqCategoryDto(category);
	}

	async checkCategoryExists(id: string): Promise<boolean> {
		return !!this.categories.find(c => c.id === id);
	}

	async update(id: string, updateDto: UpdateFaqCategoryDto): Promise<FaqCategoryDto> {
		const index = this.categories.findIndex(c => c.id === id);
		if (index === -1) {
			throw new NotFoundException(`Danh mục FAQ với ID "${id}" không tìm thấy.`);
		}

		const categoryToUpdate = { ...this.categories[index] };

		if (updateDto.name && updateDto.name.toLowerCase() !== categoryToUpdate.name.toLowerCase()) {
			if (this.categories.find(c => c.name.toLowerCase() === updateDto.name!.toLowerCase() && c.id !== id)) {
				throw new ConflictException(`Danh mục FAQ với tên "${updateDto.name}" đã tồn tại.`);
			}
			categoryToUpdate.name = updateDto.name;
			if (!updateDto.slug) categoryToUpdate.slug = this.generateSlug(updateDto.name);
		}

		if (updateDto.slug && updateDto.slug !== categoryToUpdate.slug) {
			const newSlug = this.generateSlug(updateDto.slug);
			if (this.categories.find(c => c.slug === newSlug && c.id !== id)) {
				throw new ConflictException(`Danh mục FAQ với slug "${newSlug}" đã tồn tại.`);
			}
			categoryToUpdate.slug = newSlug;
		}

		if (updateDto.description !== undefined) categoryToUpdate.description = updateDto.description;
		if (updateDto.sortOrder !== undefined) categoryToUpdate.sortOrder = updateDto.sortOrder;

		categoryToUpdate.updatedAt = new Date();
		this.categories[index] = categoryToUpdate;
		return new FaqCategoryDto(categoryToUpdate);
	}

	async remove(id: string): Promise<void> {
		const index = this.categories.findIndex(c => c.id === id);
		if (index === -1) {
			throw new NotFoundException(`Danh mục FAQ với ID "${id}" không tìm thấy.`);
		}
		// (Nâng cao) Kiểm tra xem có FAQ items nào đang sử dụng danh mục này không trước khi xóa.
		// Ví dụ: const itemsInCategory = await this.faqItemsService.countItemsByCategoryId(id);
		// if (itemsInCategory > 0) {
		// throw new BadRequestException(`Không thể xóa danh mục vì có câu hỏi FAQ đang sử dụng.`);
		// }
		this.categories.splice(index, 1);
	}
}
