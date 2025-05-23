import { forwardRef, Inject, Injectable, Logger } from '@nestjs/common';
import { PostsService } from '@blogs-posts/posts.service';
import { defaultPostsData } from '@blogs-posts/data/default-posts.data';
import { BlogCategoriesService } from '@blogs-categories/categories.service';
import { BlogTagsService } from '@blogs-tags/tags.service';

// import { UsersService } from '../../../users/users.service'; // Nếu có

@Injectable()
export class PostsSeederService {
	private readonly logger = new Logger(PostsSeederService.name);

	constructor(
		private readonly postsService: PostsService,
		@Inject(forwardRef(() => BlogCategoriesService))
		private readonly categoriesService: BlogCategoriesService,
		@Inject(forwardRef(() => BlogTagsService))
		private readonly tagsService: BlogTagsService,
		// @Inject(forwardRef(() => UsersService))
		// private readonly usersService: UsersService,
	) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding bài viết blog...');
		if (!this.categoriesService || !this.tagsService) {
			this.logger.error('CategoriesService hoặc BlogTagsService chưa được inject đúng cách. Bỏ qua seeding bài viết.');
			return;
		}

		for (const postData of defaultPostsData) {
			try {
				// Tìm bài viết bằng slug để tránh trùng lặp
				const existingPost = await this.postsService.findOne(postData.slug || this.postsService['generateSlug'](postData.title))
					.catch(() => null);
				if (existingPost) {
					this.logger.log(`Bài viết "${postData.title}" (slug: ${existingPost.slug}) đã tồn tại. Bỏ qua.`);
					continue;
				}

				let actualCategoryId: string | undefined = undefined;
				if (postData.categoryId) { // categoryId trong data là slug
					try {
						const category = await this.categoriesService.findOne(postData.categoryId);
						if (category) actualCategoryId = category.id;
						else this.logger.warn(`Không tìm thấy danh mục với slug "${postData.categoryId}" cho bài viết "${postData.title}".`);
					} catch (e) {
						this.logger.warn(`Lỗi tìm danh mục slug "${postData.categoryId}": ${e.message}`);
					}
				}

				let actualTagIds: string[] = [];
				if (postData.tagIds && postData.tagIds.length > 0) {
					try {
						const foundTags = await this.tagsService.findManyByNamesOrSlugs(postData.tagIds); // Tìm tags bằng slug hoặc name
						actualTagIds = foundTags.map(tag => tag.id);
						if (actualTagIds.length !== new Set(postData.tagIds).size) {
							this.logger.warn(`Một vài tags không tìm thấy cho bài viết "${postData.title}". Chỉ các tags tìm thấy sẽ được gán.`);
						}
					} catch (e) {
						this.logger.warn(`Lỗi tìm tags cho bài viết "${postData.title}": ${e.message}`);
					}
				}

				// (Nâng cao) Tìm authorId thực tế nếu có UsersService
				// let actualAuthorId = postData.authorId; // Giữ placeholder nếu không có UsersService

				const postToCreate = {
					...postData,
					categoryId: actualCategoryId,
					tagIds: actualTagIds,
					// authorId: actualAuthorId,
				};

				await this.postsService.create(postToCreate);
				this.logger.log(`Đã seed thành công bài viết: ${postToCreate.title}`);

			} catch (error) {
				this.logger.error(`Lỗi khi seeding bài viết "${postData.title}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding bài viết blog đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả bài viết blog...');
		const result = await this.postsService.findAll(1, 10000);
		for (const post of result.data) {
			try {
				await this.postsService.remove(post.id);
				this.logger.log(`Đã xóa bài viết "${post.title}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa bài viết ID "${post.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả bài viết blog.');
	}
}
