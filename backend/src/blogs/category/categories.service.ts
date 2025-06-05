import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateBlogCategoryDto } from '@blogs-categories/dto/create-blog-category.dto';
import { UpdateBlogCategoryDto } from '@blogs-categories/dto/update-blog-category.dto';
import { BlogCategoryDto } from '@blogs-categories/dto/blog-category.dto';
import { PaginatedBlogCategoryResponseDto } from '@blogs-categories/dto/paginated-blog-category-response.dto';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';

interface BlogCategory {
	id: string;
	name: string;
	slug: string;
	description?: string;
	parentCategoryId?: string | null;
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class BlogCategoriesService {
	private categories: BlogCategory[] = [];

	private generateSlug(name: string): string {
		return slugify(name, { lower: true, strict: true, trim: true, replacement: '-' });
	}

	async create(createDto: CreateBlogCategoryDto): Promise<BlogCategoryDto> {
		const { name, parentCategoryId } = createDto;
		const newCategoryId = uuidv4(); // Generate ID for the new category upfront

		let baseSlug = createDto.slug ? this.generateSlug(createDto.slug) : this.generateSlug(name);
		let slug = baseSlug;
		let counter = 1;
		while (this.categories.find(c => c.slug === slug)) {
			slug = `${baseSlug}-${counter}`;
			counter++;
		}

		if (this.categories.find(c => c.name.toLowerCase() === name.toLowerCase())) {
			throw new ConflictException(`Danh mục blog với tên "${name}" đã tồn tại.`);
		}

		if (parentCategoryId) {
			if (parentCategoryId === newCategoryId) { // Corrected self-parenting check
				throw new BadRequestException(`Danh mục không thể tự làm cha của chính nó.`);
			}
			const parentExists = this.categories.find(c => c.id === parentCategoryId);
			if (!parentExists) {
				throw new BadRequestException(`Danh mục cha với ID "${parentCategoryId}" không tồn tại.`);
			}
		}

		const newCategory: BlogCategory = {
			id: newCategoryId, // Use the pre-generated ID
			name,
			slug,
			description: createDto.description,
			parentCategoryId: parentCategoryId || null,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.categories.push(newCategory);
		return new BlogCategoryDto(newCategory);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		search?: string,
		parentId?: string | 'null',
	): Promise<PaginatedBlogCategoryResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
		let filtered = [...this.categories];

		if (search) {
			const searchTerm = search.toLowerCase();
			filtered = filtered.filter(cat =>
				cat.name.toLowerCase().includes(searchTerm) ||
				cat.slug.toLowerCase().includes(searchTerm) ||
				(cat.description && cat.description.toLowerCase().includes(searchTerm)),
			);
		}

		if (parentId !== undefined) {
			filtered = filtered.filter(cat =>
				parentId === 'null' ? !cat.parentCategoryId : cat.parentCategoryId === parentId,
			);
		}

		filtered.sort((a, b) => a.name.localeCompare(b.name));

		const total = filtered.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const data = filtered.slice(skip, skip + sanitizedLimit);

		return {
			data: data.map(cat => new BlogCategoryDto(cat)),
			meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
		};
	}

	async findOne(idOrSlug: string): Promise<BlogCategoryDto> {
		const category = this.categories.find(c => c.id === idOrSlug || c.slug === idOrSlug);
		if (!category) {
			throw new NotFoundException(`Danh mục blog với ID hoặc Slug "${idOrSlug}" không tìm thấy.`);
		}
		return new BlogCategoryDto(category);
	}

	async checkCategoryExists(id: string): Promise<boolean> {
		return !!this.categories.find(c => c.id === id);
	}

	async update(id: string, updateDto: UpdateBlogCategoryDto): Promise<BlogCategoryDto> {
		const index = this.categories.findIndex(c => c.id === id);
		if (index === -1) {
			throw new NotFoundException(`Danh mục blog với ID "${id}" không tìm thấy.`);
		}

		const categoryToUpdate = { ...this.categories[index] };

		if (updateDto.name && updateDto.name.toLowerCase() !== categoryToUpdate.name.toLowerCase()) {
			if (this.categories.find(c => c.name.toLowerCase() === updateDto.name!.toLowerCase() && c.id !== id)) {
				throw new ConflictException(`Danh mục blog với tên "${updateDto.name}" đã tồn tại.`);
			}
			categoryToUpdate.name = updateDto.name;
			if (!updateDto.slug) categoryToUpdate.slug = this.generateSlug(updateDto.name);
		}

		if (updateDto.slug && updateDto.slug !== categoryToUpdate.slug) {
			const newSlug = this.generateSlug(updateDto.slug);
			if (this.categories.find(c => c.slug === newSlug && c.id !== id)) {
				throw new ConflictException(`Danh mục blog với slug "${newSlug}" đã tồn tại.`);
			}
			categoryToUpdate.slug = newSlug;
		}

		if (updateDto.description !== undefined) categoryToUpdate.description = updateDto.description;

		if (updateDto.parentCategoryId !== undefined) {
			if (updateDto.parentCategoryId === id) {
				throw new BadRequestException('Danh mục không thể tự làm cha của chính nó.');
			}
			if (updateDto.parentCategoryId === null) {
				categoryToUpdate.parentCategoryId = null;
			} else {
				const parentExists = this.categories.find(c => c.id === updateDto.parentCategoryId);
				if (!parentExists) {
					throw new BadRequestException(`Danh mục cha với ID "${updateDto.parentCategoryId}" không tồn tại.`);
				}
				categoryToUpdate.parentCategoryId = updateDto.parentCategoryId;
			}
		}

		categoryToUpdate.updatedAt = new Date();
		this.categories[index] = categoryToUpdate;
		return new BlogCategoryDto(categoryToUpdate);
	}

	async remove(id: string): Promise<void> {
		const index = this.categories.findIndex(c => c.id === id);
		if (index === -1) {
			throw new NotFoundException(`Danh mục blog với ID "${id}" không tìm thấy.`);
		}
		const hasChildren = this.categories.some(c => c.parentCategoryId === id);
		if (hasChildren) {
			throw new BadRequestException(`Không thể xóa danh mục "${this.categories[index].name}" vì có danh mục con.`);
		}
		// (Nâng cao) Kiểm tra xem có bài viết nào đang sử dụng danh mục này không
		this.categories.splice(index, 1);
	}
}
