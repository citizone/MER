import {
	BadRequestException,
	ConflictException,
	forwardRef,
	Inject,
	Injectable,
	NotFoundException,
} from '@nestjs/common';
import { CreatePostDto, PostStatus } from '@blogs-posts/dto/create-post.dto';
import { UpdatePostDto } from '@blogs-posts/dto/update-post.dto';
import { PostDto } from '@blogs-posts/dto/post.dto';
import { PaginatedPostResponseDto } from '@blogs-posts/dto/paginated-post-response.dto';
import { BlogCategoriesService } from '@blogs-categories/categories.service';
import { BlogTagsService } from '@blogs-tags/tags.service';
// import { UsersService } from '../../users/users.service'; // Nếu bạn có UsersService
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';
import { BlogCategoryDto } from '@blogs-categories/dto/blog-category.dto';
import { BlogTagDto } from '@blogs-tags/dto/blog-tag.dto';

// Giả sử bạn có UserDto cơ bản để lấy thông tin author
// Nếu không có User module, bạn có thể bỏ qua phần author hoặc dùng authorId là string
interface PostAuthorInfo {
	id: string;
	name: string;
} // Thay bằng UserDto thực tế nếu có

interface Post {
	id: string;
	title: string;
	slug: string;
	content: string;
	excerpt?: string;
	authorId?: string; // ID của User
	categoryId?: string; // ID của BlogCategory
	tagIds?: string[];   // Mảng các ID của BlogTag
	featuredImageUrl?: string;
	status: PostStatus;
	publishedAt?: Date;
	meta?: Record<string, any>;
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class PostsService {
	private posts: Post[] = [];

	constructor(
		@Inject(forwardRef(() => BlogCategoriesService))
		private readonly categoriesService: BlogCategoriesService,
		@Inject(forwardRef(() => BlogTagsService))
		private readonly tagsService: BlogTagsService,
		// @Inject(forwardRef(() => UsersService)) // Bỏ comment nếu có UsersService
		// private readonly usersService: UsersService,
	) {
	}

	private generateSlug(title: string): string {
		return slugify(title, { lower: true, strict: true, trim: true, replacement: '-' });
	}

	private async mapPostToDto(post: Post): Promise<PostDto> {
		let categoryDto: BlogCategoryDto | undefined = undefined;
		if (post.categoryId) {
			try {
				categoryDto = await this.categoriesService.findOne(post.categoryId);
			} catch (e) { /* Bỏ qua nếu không tìm thấy */
			}
		}

		let tagsDto: BlogTagDto[] | undefined = undefined;
		if (post.tagIds && post.tagIds.length > 0) {
			tagsDto = await this.tagsService.findManyByIds(post.tagIds);
		}

		let authorDto: PostAuthorInfo | undefined = undefined;
		if (post.authorId) {
			// try {
			//     const user = await this.usersService.findOne(post.authorId); // Giả sử UsersService có findOne
			//     if (user) authorDto = { id: user.id, name: user.name }; // Lấy thông tin cần thiết
			// } catch (e) { /* Bỏ qua */ }
			// Tạm thời hardcode nếu chưa có UsersService
			authorDto = { id: post.authorId, name: 'Tác giả ẩn danh' };
		}

		return new PostDto({
			...post,
			category: categoryDto,
			tags: tagsDto,
			author: authorDto,
		});
	}

	async create(createDto: CreatePostDto): Promise<PostDto> {
		const { title, categoryId, tagIds, authorId } = createDto;
		let slug = createDto.slug ? this.generateSlug(createDto.slug) : this.generateSlug(title);

		if (this.posts.find(p => p.slug === slug)) {
			slug = `${slug}-${Date.now().toString().slice(-5)}`; // Đảm bảo slug duy nhất
		}

		if (categoryId) {
			if (!(await this.categoriesService.checkCategoryExists(categoryId))) {
				throw new BadRequestException(`Danh mục blog với ID "${categoryId}" không tồn tại.`);
			}
		}

		if (tagIds && tagIds.length > 0) {
			const existingTags = await this.tagsService.findManyByIds(tagIds);
			if (existingTags.length !== new Set(tagIds).size) { // Kiểm tra tất cả tagIds đều hợp lệ
				throw new BadRequestException('Một hoặc nhiều tagId không hợp lệ.');
			}
		}
		// (Nâng cao) Kiểm tra authorId nếu có UsersService

		const newPostInternal: Post = {
			id: uuidv4(),
			title,
			slug,
			content: createDto.content,
			excerpt: createDto.excerpt,
			authorId: authorId,
			categoryId: categoryId,
			tagIds: tagIds || [],
			featuredImageUrl: createDto.featuredImageUrl,
			status: createDto.status || PostStatus.DRAFT,
			publishedAt: createDto.publishedAt,
			meta: createDto.meta,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.posts.push(newPostInternal);
		return this.mapPostToDto(newPostInternal);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		search?: string,
		categoryId?: string,
		tagId?: string, // Lọc theo một tagId cụ thể
		authorId?: string,
		status?: PostStatus,
		sortBy: string = 'createdAt',
		sortOrder: 'asc' | 'desc' = 'desc',
	): Promise<PaginatedPostResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
		let filtered = [...this.posts];

		if (search) {
			const searchTerm = search.toLowerCase();
			filtered = filtered.filter(p =>
				p.title.toLowerCase().includes(searchTerm) ||
				(p.excerpt && p.excerpt.toLowerCase().includes(searchTerm)) ||
				p.content.toLowerCase().includes(searchTerm),
			);
		}
		if (categoryId) {
			filtered = filtered.filter(p => p.categoryId === categoryId);
		}
		if (tagId) {
			filtered = filtered.filter(p => p.tagIds && p.tagIds.includes(tagId));
		}
		if (authorId) {
			filtered = filtered.filter(p => p.authorId === authorId);
		}
		if (status) {
			filtered = filtered.filter(p => p.status === status);
		}

		// Sắp xếp
		const allowedSortByFields: (keyof Post)[] = [
			'title',
			'createdAt',
			'updatedAt',
			'publishedAt',
			'status',
		];


		let effectiveSortBy = sortBy;
		if (!allowedSortByFields.includes(sortBy as keyof Post)) {
			effectiveSortBy = 'createdAt'; // Mặc định sắp xếp theo trường an toàn và hợp lý
		}

		filtered.sort((a, b) => {
			const fieldA = a[effectiveSortBy as keyof Post];
			const fieldB = b[effectiveSortBy as keyof Post];
			let comparison = 0;

			if (fieldA instanceof Date && fieldB instanceof Date) {
				comparison = fieldA.getTime() - fieldB.getTime();
			} else if (typeof fieldA === 'string' && typeof fieldB === 'string') {
				comparison = fieldA.toLowerCase().localeCompare(fieldB.toLowerCase());
			} else {
				// Xử lý trường hợp kiểu dữ liệu khác nhau hoặc một trong các trường là null/undefined
				// Cách xử lý cơ bản này sẽ đẩy các giá trị null/undefined về phía "lớn hơn"
				if (fieldA == null && fieldB != null) comparison = 1; // a là null, b không phải, a đứng sau
				else if (fieldA != null && fieldB == null) comparison = -1; // a không phải null, b là null, a đứng trước
				// Nếu cả hai đều là null/undefined hoặc kiểu dữ liệu không được xử lý và khác nhau, chúng được coi là bằng nhau
			}

			return sortOrder === 'asc' ? comparison : -comparison;
		});
		const total = filtered.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const dataInternal = filtered.slice(skip, skip + sanitizedLimit);
		const data = await Promise.all(dataInternal.map(p => this.mapPostToDto(p)));

		return {
			data,
			meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
		};
	}

	async findOne(idOrSlug: string): Promise<PostDto> {
		const postInternal = this.posts.find(p => p.id === idOrSlug || p.slug === idOrSlug);
		if (!postInternal) {
			throw new NotFoundException(`Bài viết với ID hoặc Slug "${idOrSlug}" không tìm thấy.`);
		}
		return this.mapPostToDto(postInternal);
	}

	async update(id: string, updateDto: UpdatePostDto): Promise<PostDto> {
		const index = this.posts.findIndex(p => p.id === id);
		if (index === -1) {
			throw new NotFoundException(`Bài viết với ID "${id}" không tìm thấy.`);
		}

		const postToUpdate = { ...this.posts[index] };

		if (updateDto.title && updateDto.title !== postToUpdate.title) {
			postToUpdate.title = updateDto.title;
			if (!updateDto.slug) postToUpdate.slug = this.generateSlug(updateDto.title);
		}
		if (updateDto.slug && updateDto.slug !== postToUpdate.slug) {
			const newSlug = this.generateSlug(updateDto.slug);
			if (this.posts.find(p => p.slug === newSlug && p.id !== id)) {
				throw new ConflictException(`Bài viết với slug "${newSlug}" đã tồn tại.`);
			}
			postToUpdate.slug = newSlug;
		}

		if (updateDto.categoryId !== undefined) {
			if (updateDto.categoryId === null) {
				postToUpdate.categoryId = undefined;
			} else {
				if (!(await this.categoriesService.checkCategoryExists(updateDto.categoryId))) {
					throw new BadRequestException(`Danh mục blog với ID "${updateDto.categoryId}" không tồn tại.`);
				}
				postToUpdate.categoryId = updateDto.categoryId;
			}
		}
		if (updateDto.tagIds !== undefined) {
			if (updateDto.tagIds.length > 0) {
				const existingTags = await this.tagsService.findManyByIds(updateDto.tagIds);
				if (existingTags.length !== new Set(updateDto.tagIds).size) {
					throw new BadRequestException('Một hoặc nhiều tagId không hợp lệ trong danh sách cập nhật.');
				}
			}
			postToUpdate.tagIds = updateDto.tagIds;
		}

		if (updateDto.content !== undefined) postToUpdate.content = updateDto.content;
		if (updateDto.excerpt !== undefined) postToUpdate.excerpt = updateDto.excerpt;
		if (updateDto.authorId !== undefined) postToUpdate.authorId = updateDto.authorId; // (Nâng cao) Validate authorId
		if (updateDto.featuredImageUrl !== undefined) postToUpdate.featuredImageUrl = updateDto.featuredImageUrl;
		if (updateDto.status !== undefined) postToUpdate.status = updateDto.status;
		if (updateDto.publishedAt !== undefined) postToUpdate.publishedAt = updateDto.publishedAt;
		if (updateDto.meta !== undefined) postToUpdate.meta = updateDto.meta;

		postToUpdate.updatedAt = new Date();
		this.posts[index] = postToUpdate;
		return this.mapPostToDto(postToUpdate);
	}

	async remove(id: string): Promise<void> {
		const index = this.posts.findIndex(p => p.id === id);
		if (index === -1) {
			throw new NotFoundException(`Bài viết với ID "${id}" không tìm thấy.`);
		}
		this.posts.splice(index, 1);
	}
}
