import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateBlogTagDto } from '@blogs-tags/dto/create-blog-tag.dto';
import { UpdateBlogTagDto } from '@blogs-tags/dto/update-blog-tag.dto';
import { BlogTagDto } from '@blogs-tags/dto/blog-tag.dto';
import { PaginatedBlogTagResponseDto } from '@blogs-tags/dto/paginated-blog-tag-response.dto';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';

interface BlogTag {
	id: string;
	name: string;
	slug: string;
	description?: string;
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class BlogTagsService {
	private tags: BlogTag[] = [];

	private generateSlug(name: string): string {
		return slugify(name, { lower: true, strict: true, trim: true, replacement: '-' });
	}

	async create(createDto: CreateBlogTagDto): Promise<BlogTagDto> {
		const { name, description } = createDto;

		// 1. Kiểm tra xung đột tên trước
		if (this.tags.some(tag => tag.name.toLowerCase() === name.toLowerCase())) {
			throw new ConflictException(`Thẻ blog với tên "${name}" đã tồn tại.`);
		}

		let slugToUse: string;

		if (createDto.slug) {
			// Người dùng cung cấp slug
			slugToUse = this.generateSlug(createDto.slug);
			if (this.tags.some(tag => tag.slug === slugToUse)) {
				throw new ConflictException(`Thẻ blog với slug "${slugToUse}" đã tồn tại.`);
			}
		} else {
			// Tạo slug từ tên và đảm bảo tính duy nhất
			slugToUse = this.generateSlug(name);
			const baseSlugFromName = slugToUse;
			let attempt = 0;
			const MAX_SLUG_ATTEMPTS = 10; // Giới hạn số lần thử để tránh vòng lặp vô hạn
			while (this.tags.some(tag => tag.slug === slugToUse) && attempt < MAX_SLUG_ATTEMPTS) {
				slugToUse = `${baseSlugFromName}-${Math.random().toString(36).substring(2, 7)}`;
				attempt++;
			}
			if (this.tags.some(tag => tag.slug === slugToUse)) {
				throw new ConflictException(
					`Không thể tạo slug duy nhất từ tên "${name}". Vui lòng thử cung cấp một slug tùy chỉnh hoặc thử lại.`,
				);
			}
		}

		const newTag: BlogTag = {
			id: uuidv4(),
			name,
			slug: slugToUse,
			description,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.tags.push(newTag);
		return new BlogTagDto(newTag);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		search?: string,
	): Promise<PaginatedBlogTagResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
		let filtered = [...this.tags];

		if (search) {
			const searchTerm = search.toLowerCase();
			filtered = filtered.filter(tag =>
				tag.name.toLowerCase().includes(searchTerm) ||
				tag.slug.toLowerCase().includes(searchTerm) ||
				(tag.description && tag.description.toLowerCase().includes(searchTerm)),
			);
		}

		filtered.sort((a, b) => a.name.localeCompare(b.name));

		const total = filtered.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const data = filtered.slice(skip, skip + sanitizedLimit);

		return {
			data: data.map(tag => new BlogTagDto(tag)),
			meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
		};
	}

	async findOne(idOrSlug: string): Promise<BlogTagDto> {
		const tag = this.tags.find(t => t.id === idOrSlug || t.slug === idOrSlug);
		if (!tag) {
			throw new NotFoundException(`Thẻ blog với ID hoặc Slug "${idOrSlug}" không tìm thấy.`);
		}
		return new BlogTagDto(tag);
	}

	async findManyByIds(ids: string[]): Promise<BlogTagDto[]> {
		if (!ids || ids.length === 0) return [];
		return this.tags
			.filter(tag => ids.includes(tag.id))
			.map(tag => new BlogTagDto(tag));
	}

	async findManyByNamesOrSlugs(namesOrSlugs: string[]): Promise<BlogTagDto[]> {
		if (!namesOrSlugs || namesOrSlugs.length === 0) return [];
		const lowerNamesOrSlugs = namesOrSlugs.map(n => n.toLowerCase());
		return this.tags
			.filter(tag => lowerNamesOrSlugs.includes(tag.name.toLowerCase()) || lowerNamesOrSlugs.includes(tag.slug.toLowerCase()))
			.map(tag => new BlogTagDto(tag));
	}


	async update(id: string, updateDto: UpdateBlogTagDto): Promise<BlogTagDto> {
		const tagIndex = this.tags.findIndex(t => t.id === id);
		if (tagIndex === -1) {
			throw new NotFoundException(`Thẻ blog với ID "${id}" không tìm thấy.`);
		}

		const currentTag = this.tags[tagIndex];
		const newTagData = { ...currentTag }; // Tạo một bản sao để thay đổi

		// Xử lý cập nhật tên
		if (updateDto.name && updateDto.name.toLowerCase() !== currentTag.name.toLowerCase()) {
			const newName = updateDto.name;
			if (this.tags.some(tag => tag.id !== id && tag.name.toLowerCase() === newName.toLowerCase())) {
				throw new ConflictException(`Thẻ blog với tên "${updateDto.name}" đã tồn tại.`);
			}
			newTagData.name = newName;
		}

		// Xử lý cập nhật slug
		let potentialNewSlug: string | null = null;
		if (updateDto.slug) { // Ưu tiên slug do người dùng cung cấp
			potentialNewSlug = this.generateSlug(updateDto.slug);
		} else if (newTagData.name !== currentTag.name) { // Nếu tên thay đổi và không có slug nào được cung cấp
			potentialNewSlug = this.generateSlug(newTagData.name);
		}

		if (potentialNewSlug !== null && potentialNewSlug !== currentTag.slug) {
			if (this.tags.some(tag => tag.id !== id && tag.slug === potentialNewSlug)) {
				throw new ConflictException(`Thẻ blog với slug "${potentialNewSlug}" đã tồn tại.`);
			}
			newTagData.slug = potentialNewSlug;
		}

		if (updateDto.description !== undefined) newTagData.description = updateDto.description;

		newTagData.updatedAt = new Date();
		this.tags[tagIndex] = newTagData;
		return new BlogTagDto(newTagData);
	}

	async remove(id: string): Promise<void> {
		const index = this.tags.findIndex(t => t.id === id);
		if (index === -1) {
			throw new NotFoundException(`Thẻ blog với ID "${id}" không tìm thấy.`);
		}
		// (Nâng cao) Kiểm tra xem có bài viết nào đang sử dụng thẻ này không
		this.tags.splice(index, 1);
	}
}
