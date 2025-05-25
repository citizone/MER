import {
	Injectable, NotFoundException, ConflictException, BadRequestException,
	Inject, forwardRef, Logger,
} from '@nestjs/common';
import { CreateTopicItemDto, TopicItemStatus } from '@topics-topics/dto/create-topic-item.dto';
import { UpdateTopicItemDto } from '@topics-topics/dto/update-topic-item.dto';
import { TopicItemDto } from '@topics-topics/dto/topic-item.dto';
import { PaginatedTopicItemResponseDto } from '@topics-topics/dto/paginated-topic-item-response.dto';
import { TopicCategoriesService } from '@topics-topics-category/categories.service';
import { TopicCategoryDto } from '@topics-topics-category/dto/topic-category.dto';
// import { UsersService } from '../../users/users.service'; // Nếu có
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';

interface TopicItemAuthorInfo {
	id: string;
	name: string;
}

interface TopicItem {
	id: string;
	title: string;
	slug: string;
	content: string;
	excerpt?: string;
	topicCategoryId: string;
	authorId?: string;
	featuredImageUrl?: string;
	status: TopicItemStatus;
	publishedAt?: Date;
	meta?: Record<string, any>;
	isFeatured?: boolean;
	sortOrder?: number;
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class TopicItemsService {
	private readonly logger = new Logger(TopicItemsService.name);
	private topicItems: TopicItem[] = [];

	constructor(
		@Inject(forwardRef(() => TopicCategoriesService))
		private readonly categoriesService: TopicCategoriesService,
		// @Inject(forwardRef(() => UsersService))
		// private readonly usersService: UsersService,
	) {
	}

	private generateSlug(title: string): string {
		return slugify(title, { lower: true, strict: true, trim: true, replacement: '-' });
	}

	private async mapTopicItemToDto(item: TopicItem): Promise<TopicItemDto> {
		let categoryDto: TopicCategoryDto | undefined = undefined;
		if (item.topicCategoryId) {
			try {
				categoryDto = await this.categoriesService.findOne(item.topicCategoryId);
			} catch (e) {
				this.logger.warn(`TopicCategory ID "${item.topicCategoryId}" not found for item "${item.id}".`);
			}
		}

		let authorDto: TopicItemAuthorInfo | undefined = undefined;
		if (item.authorId) {
			// Tạm thời, nếu có UsersService thì dùng
			// try {
			// const user = await this.usersService.findOne(item.authorId);
			// if (user) authorDto = { id: user.id, name: user.name };
			// } catch (e) { this.logger.warn(`Author ID "${item.authorId}" not found for item "${item.id}".`); }
			authorDto = { id: item.authorId, name: 'Tác giả Demo' };
		}

		return new TopicItemDto({
			...item,
			category: categoryDto,
			author: authorDto,
		});
	}

	async create(createDto: CreateTopicItemDto): Promise<TopicItemDto> {
		const { title, topicCategoryId, authorId } = createDto;
		let slug = createDto.slug ? this.generateSlug(createDto.slug) : this.generateSlug(title);

		if (this.topicItems.find(item => item.slug === slug)) {
			slug = `${slug}-${Date.now().toString().slice(-6)}`;
		}

		const categoryExists = await this.categoriesService.checkCategoryExists(topicCategoryId);
		if (!categoryExists) {
			throw new BadRequestException(`Danh mục chủ đề với ID "${topicCategoryId}" không tồn tại.`);
		}
		// (Nâng cao) Kiểm tra authorId nếu có UsersService

		const newItemInternal: TopicItem = {
			id: uuidv4(),
			title,
			slug,
			content: createDto.content,
			excerpt: createDto.excerpt,
			topicCategoryId,
			authorId,
			featuredImageUrl: createDto.featuredImageUrl,
			status: createDto.status || TopicItemStatus.DRAFT,
			publishedAt: createDto.publishedAt,
			meta: createDto.meta,
			isFeatured: createDto.isFeatured ?? false,
			sortOrder: createDto.sortOrder ?? 0,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.topicItems.push(newItemInternal);
		return this.mapTopicItemToDto(newItemInternal);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		search?: string,
		topicCategoryId?: string,
		authorId?: string,
		status?: TopicItemStatus,
		isFeatured?: boolean,
		sortBy: string = 'createdAt',
		sortOrder: 'asc' | 'desc' = 'desc',
	): Promise<PaginatedTopicItemResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
		let filtered = [...this.topicItems];

		if (search) {
			const searchTerm = search.toLowerCase();
			filtered = filtered.filter(item =>
				item.title.toLowerCase().includes(searchTerm) ||
				(item.excerpt && item.excerpt.toLowerCase().includes(searchTerm)) ||
				item.content.toLowerCase().includes(searchTerm),
			);
		}
		if (topicCategoryId) {
			filtered = filtered.filter(item => item.topicCategoryId === topicCategoryId);
		}
		if (authorId) {
			filtered = filtered.filter(item => item.authorId === authorId);
		}
		if (status) {
			filtered = filtered.filter(item => item.status === status);
		}
		if (isFeatured !== undefined) {
			filtered = filtered.filter(item => item.isFeatured === isFeatured);
		}

		filtered.sort((a, b) => {
			let valA = a[sortBy];
			let valB = b[sortBy];
			if (['createdAt', 'updatedAt', 'publishedAt'].includes(sortBy)) {
				valA = a[sortBy] ? new Date(a[sortBy]!).getTime() : (sortOrder === 'asc' ? Infinity : -Infinity);
				valB = b[sortBy] ? new Date(b[sortBy]!).getTime() : (sortOrder === 'asc' ? Infinity : -Infinity);
			} else if (typeof valA === 'string') {
				valA = valA.toLowerCase();
				valB = (valB as string)?.toLowerCase();
			} else if (typeof valA === 'number') {
				// ok
			} else if (typeof valA === 'boolean') {
				valA = valA ? 1 : 0;
				valB = valB ? 1 : 0;
			}


			if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
			if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
			return 0;
		});

		const total = filtered.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const dataInternal = filtered.slice(skip, skip + sanitizedLimit);
		const data = await Promise.all(dataInternal.map(item => this.mapTopicItemToDto(item)));

		return {
			data,
			meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
		};
	}

	async findOne(idOrSlug: string): Promise<TopicItemDto> {
		const itemInternal = this.topicItems.find(item => item.id === idOrSlug || item.slug === idOrSlug);
		if (!itemInternal) {
			throw new NotFoundException(`Mục chủ đề với ID hoặc Slug "${idOrSlug}" không tìm thấy.`);
		}
		return this.mapTopicItemToDto(itemInternal);
	}

	async update(id: string, updateDto: UpdateTopicItemDto): Promise<TopicItemDto> {
		const index = this.topicItems.findIndex(item => item.id === id);
		if (index === -1) {
			throw new NotFoundException(`Mục chủ đề với ID "${id}" không tìm thấy.`);
		}
		const itemToUpdate = { ...this.topicItems[index] };

		if (updateDto.title && updateDto.title !== itemToUpdate.title) {
			itemToUpdate.title = updateDto.title;
			if (!updateDto.slug) itemToUpdate.slug = this.generateSlug(updateDto.title);
		}
		if (updateDto.slug && updateDto.slug !== itemToUpdate.slug) {
			const newSlug = this.generateSlug(updateDto.slug);
			if (this.topicItems.find(item => item.slug === newSlug && item.id !== id)) {
				throw new ConflictException(`Mục chủ đề với slug "${newSlug}" đã tồn tại.`);
			}
			itemToUpdate.slug = newSlug;
		}
		if (updateDto.topicCategoryId !== undefined) {
			if (updateDto.topicCategoryId === null) itemToUpdate.topicCategoryId = undefined as any; // Hoặc xử lý khác
			else {
				if (!(await this.categoriesService.checkCategoryExists(updateDto.topicCategoryId))) {
					throw new BadRequestException(`Danh mục chủ đề ID "${updateDto.topicCategoryId}" không tồn tại.`);
				}
				itemToUpdate.topicCategoryId = updateDto.topicCategoryId;
			}
		}
		// Cập nhật các trường khác
		['content', 'excerpt', 'authorId', 'featuredImageUrl', 'status', 'publishedAt', 'meta', 'isFeatured', 'sortOrder']
			.forEach(key => {
				if (updateDto[key] !== undefined) itemToUpdate[key] = updateDto[key];
			});

		itemToUpdate.updatedAt = new Date();
		this.topicItems[index] = itemToUpdate;
		return this.mapTopicItemToDto(itemToUpdate);
	}

	async remove(id: string): Promise<void> {
		const index = this.topicItems.findIndex(item => item.id === id);
		if (index === -1) {
			throw new NotFoundException(`Mục chủ đề với ID "${id}" không tìm thấy.`);
		}
		this.topicItems.splice(index, 1);
	}
}
