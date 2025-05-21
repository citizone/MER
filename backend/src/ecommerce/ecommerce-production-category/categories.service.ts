import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CategoryDto } from './dto/category.dto';
import { PaginatedCategoryResponseDto } from './dto/paginated-category-response.dto';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify'; // npm install slugify

interface Category {
	id: string;
	name: string;
	slug: string;
	description?: string;
	imageUrl?: string;
	parentCategoryId?: string | null;
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class CategoriesService {
	private categories: Category[] = []; // Store categories trong bộ nhớ

	private generateSlug(name: string): string {
		return slugify(name, { lower: true, strict: true, trim: true });
	}

	async create(createCategoryDto: CreateCategoryDto): Promise<CategoryDto> {
		const { name, parentCategoryId } = createCategoryDto;
		let slug = createCategoryDto.slug ? this.generateSlug(createCategoryDto.slug) : this.generateSlug(name);

		if (this.categories.find(c => c.slug === slug)) {
			// Nếu slug đã tồn tại, thử thêm một hậu tố ngẫu nhiên nhỏ để tránh trùng
			slug = `${slug}-${Math.random().toString(36).substring(2, 7)}`;
			// Trong thực tế, bạn có thể muốn một cơ chế tạo slug duy nhất phức tạp hơn
		}
		if (this.categories.find(c => c.name.toLowerCase() === name.toLowerCase())) {
			throw new ConflictException(`Danh mục với tên "${name}" đã tồn tại.`);
		}

		if (parentCategoryId) {
			const parentExists = this.categories.find(c => c.id === parentCategoryId);
			if (!parentExists) {
				throw new BadRequestException(`Danh mục cha với ID "${parentCategoryId}" không tồn tại.`);
			}
		}

		const newCategory: Category = {
			id: uuidv4(),
			name,
			slug,
			description: createCategoryDto.description,
			imageUrl: createCategoryDto.imageUrl,
			parentCategoryId: parentCategoryId || null,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.categories.push(newCategory);
		return new CategoryDto(newCategory);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		search?: string,
		parentId?: string | 'null', // 'null' để tìm danh mục gốc
	): Promise<PaginatedCategoryResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));

		let filteredCategories = [...this.categories];

		if (search) {
			const searchTerm = search.toLowerCase();
			filteredCategories = filteredCategories.filter(category =>
				category.name.toLowerCase().includes(searchTerm) ||
				category.slug.toLowerCase().includes(searchTerm) ||
				(category.description && category.description.toLowerCase().includes(searchTerm)),
			);
		}

		if (parentId !== undefined) {
			if (parentId === 'null') { // Tìm danh mục gốc
				filteredCategories = filteredCategories.filter(category => !category.parentCategoryId);
			} else { // Tìm danh mục con của một parentId cụ thể
				filteredCategories = filteredCategories.filter(category => category.parentCategoryId === parentId);
			}
		}

		// Sắp xếp (ví dụ theo tên)
		filteredCategories.sort((a, b) => a.name.localeCompare(b.name));


		const total = filteredCategories.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;

		const paginatedData = filteredCategories.slice(skip, skip + sanitizedLimit);

		return {
			data: paginatedData.map(c => new CategoryDto(c)),
			meta: {
				total,
				page: sanitizedPage,
				limit: sanitizedLimit,
				totalPages,
			},
		};
	}

	async findOne(idOrSlug: string): Promise<CategoryDto> {
		const category = this.categories.find(c => c.id === idOrSlug || c.slug === idOrSlug);
		if (!category) {
			throw new NotFoundException(`Danh mục với ID hoặc Slug "${idOrSlug}" không tìm thấy.`);
		}
		return new CategoryDto(category);
	}

	// Dùng cho ProductService để kiểm tra category tồn tại
	async checkCategoryExists(id: string): Promise<boolean> {
		return !!this.categories.find(c => c.id === id);
	}


	async update(id: string, updateCategoryDto: UpdateCategoryDto): Promise<CategoryDto> {
		const categoryIndex = this.categories.findIndex(c => c.id === id);
		if (categoryIndex === -1) {
			throw new NotFoundException(`Danh mục với ID "${id}" không tìm thấy.`);
		}

		const categoryToUpdate = { ...this.categories[categoryIndex] };

		if (updateCategoryDto.name && updateCategoryDto.name.toLowerCase() !== categoryToUpdate.name.toLowerCase()) {
			if (this.categories.find(c => c.name.toLowerCase() === updateCategoryDto.name!.toLowerCase() && c.id !== id)) {
				throw new ConflictException(`Danh mục với tên "${updateCategoryDto.name}" đã tồn tại.`);
			}
			categoryToUpdate.name = updateCategoryDto.name;
			// Cập nhật slug nếu tên thay đổi và slug không được cung cấp riêng
			if (!updateCategoryDto.slug) {
				categoryToUpdate.slug = this.generateSlug(updateCategoryDto.name);
			}
		}

		if (updateCategoryDto.slug && updateCategoryDto.slug !== categoryToUpdate.slug) {
			const newSlug = this.generateSlug(updateCategoryDto.slug);
			if (this.categories.find(c => c.slug === newSlug && c.id !== id)) {
				throw new ConflictException(`Danh mục với slug "${newSlug}" đã tồn tại.`);
			}
			categoryToUpdate.slug = newSlug;
		}

		if (updateCategoryDto.description !== undefined) {
			categoryToUpdate.description = updateCategoryDto.description;
		}
		if (updateCategoryDto.imageUrl !== undefined) {
			categoryToUpdate.imageUrl = updateCategoryDto.imageUrl;
		}
		if (updateCategoryDto.parentCategoryId !== undefined) {
			if (updateCategoryDto.parentCategoryId === id) {
				throw new BadRequestException('Danh mục không thể tự làm cha của chính nó.');
			}
			if (updateCategoryDto.parentCategoryId === null) {
				categoryToUpdate.parentCategoryId = null;
			} else {
				const parentExists = this.categories.find(c => c.id === updateCategoryDto.parentCategoryId);
				if (!parentExists) {
					throw new BadRequestException(`Danh mục cha với ID "${updateCategoryDto.parentCategoryId}" không tồn tại.`);
				}
				// (Nâng cao) Kiểm tra vòng lặp cha-con nếu cần
				categoryToUpdate.parentCategoryId = updateCategoryDto.parentCategoryId;
			}
		}

		categoryToUpdate.updatedAt = new Date();
		this.categories[categoryIndex] = categoryToUpdate;
		return new CategoryDto(categoryToUpdate);
	}

	async remove(id: string): Promise<void> {
		const categoryIndex = this.categories.findIndex(c => c.id === id);
		if (categoryIndex === -1) {
			throw new NotFoundException(`Danh mục với ID "${id}" không tìm thấy.`);
		}
		// (Nâng cao) Kiểm tra xem có danh mục con hoặc sản phẩm nào đang sử dụng danh mục này không trước khi xóa
		const hasChildren = this.categories.some(c => c.parentCategoryId === id);
		if (hasChildren) {
			throw new BadRequestException(`Không thể xóa danh mục "${this.categories[categoryIndex].name}" vì nó có chứa danh mục con. Vui lòng xóa hoặc di chuyển các danh mục con trước.`);
		}
		// Tương tự, kiểm tra với sản phẩm
		// const productsUsingCategory = await this.productsService.countProductsByCategoryId(id);
		// if (productsUsingCategory > 0) {
		//     throw new BadRequestException(`Không thể xóa danh mục vì có sản phẩm đang sử dụng.`);
		// }

		this.categories.splice(categoryIndex, 1);
	}
}
