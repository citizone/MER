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
		const { name } = createDto;
		let slug = createDto.slug ? this.generateSlug(createDto.slug) : this.generateSlug(name);

		if (this.tags.find(tag => tag.slug === slug)) {
			slug = `${slug}-${Math.random().toString(36).substring(2, 7)}`;
		}
		if (this.tags.find(tag => tag.name.toLowerCase() === name.toLowerCase())) {
			throw new ConflictException(`Thẻ blog với tên "${name}" đã tồn tại.`);
		}

		const newTag: BlogTag = {
			id: uuidv4(),
			name,
			slug,
			description: createDto.description,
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
		const index = this.tags.findIndex(t => t.id === id);
		if (index === -1) {
			throw new NotFoundException(`Thẻ blog với ID "${id}" không tìm thấy.`);
		}

		const tagToUpdate = { ...this.tags[index] };

		if (updateDto.name && updateDto.name.toLowerCase() !== tagToUpdate.name.toLowerCase()) {
			if (this.tags.find(t => t.name.toLowerCase() === updateDto.name!.toLowerCase() && t.id !== id)) {
				throw new ConflictException(`Thẻ blog với tên "${updateDto.name}" đã tồn tại.`);
			}
			tagToUpdate.name = updateDto.name;
			if (!updateDto.slug) tagToUpdate.slug = this.generateSlug(updateDto.name);
		}

		if (updateDto.slug && updateDto.slug !== tagToUpdate.slug) {
			const newSlug = this.generateSlug(updateDto.slug);
			if (this.tags.find(t => t.slug === newSlug && t.id !== id)) {
				throw new ConflictException(`Thẻ blog với slug "${newSlug}" đã tồn tại.`);
			}
			tagToUpdate.slug = newSlug;
		}

		if (updateDto.description !== undefined) tagToUpdate.description = updateDto.description;

		tagToUpdate.updatedAt = new Date();
		this.tags[index] = tagToUpdate;
		return new BlogTagDto(tagToUpdate);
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
