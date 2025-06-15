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

	private async _resolveCategoryId(postTitle: string, categorySlug?: string): Promise<string | undefined> {
		if (!categorySlug) return undefined;
		try {
			const category = await this.categoriesService.findOne(categorySlug);
			if (category) return category.id;
			this.logger.warn(`Không tìm thấy danh mục với slug "${categorySlug}" cho bài viết "${postTitle}".`);
		} catch (e) {
			this.logger.warn(`Lỗi tìm danh mục slug "${categorySlug}" cho bài viết "${postTitle}": ${e.message}`);
		}
		return undefined;
	}

	private async _resolveTagIds(postTitle: string, tagSlugsOrNames?: string[]): Promise<string[]> {
		if (!tagSlugsOrNames || tagSlugsOrNames.length === 0) return [];
		try {
			const foundTags = await this.tagsService.findManyByNamesOrSlugs(tagSlugsOrNames);
			const actualTagIds = foundTags.map(tag => tag.id);
			// So sánh số lượng tagユニーク được yêu cầu với số lượng tag tìm thấy
			if (actualTagIds.length !== new Set(tagSlugsOrNames).size) {
				this.logger.warn(`Một vài tags không tìm thấy hoặc có trùng lặp trong yêu cầu cho bài viết "${postTitle}". Chỉ các tags tìm thấy sẽ được gán.`);
			}
			return actualTagIds;
		} catch (e) {
			this.logger.warn(`Lỗi tìm tags cho bài viết "${postTitle}": ${e.message}`);
			return [];
		}
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding bài viết blog...');
		if (!this.categoriesService || !this.tagsService) {
			this.logger.error('CategoriesService hoặc BlogTagsService chưa được inject đúng cách. Bỏ qua seeding bài viết.');
			return;
		}

		// Hàm trợ giúp để tạo slug. Lý tưởng nhất, PostsService.create nên xử lý việc này
		// hoặc PostsService nên cung cấp một phương thức public để tạo slug.
		const generateSlugForPost = (title: string): string => {
			if (typeof (this.postsService as any).generateSlug === 'function') {
				return (this.postsService as any).generateSlug(title);
			}
			this.logger.warn(`PostsService.generateSlug không khả dụng. Sử dụng slug dự phòng cho tiêu đề: "${title}".`);
			// Fallback slug generation, nên đồng bộ với logic tạo slug thực tế của service.
			return title.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, '');
		};

		for (const postData of defaultPostsData) {
			try {
				// Xác định slug: ưu tiên slug từ postData, nếu không có thì tạo mới.
				const slug = postData.slug || generateSlugForPost(postData.title);

				if (!slug) { // Chỉ xảy ra nếu tiêu đề trống và không có slug được cung cấp
					this.logger.warn(`Không thể xác định slug cho bài viết với dữ liệu: ${JSON.stringify(postData)}. Bỏ qua.`);
					continue;
				}
				const slugToFind = slug; // Sử dụng slug đã xác định/tạo ra để tìm kiếm
				const existingPost = await this.postsService.findOne(slugToFind)
					.catch(() => null);

				if (existingPost) {
					this.logger.log(`Bài viết "${postData.title}" (slug: ${existingPost.slug}) đã tồn tại. Bỏ qua.`);
					continue;
				}

				const [actualCategoryId, actualTagIds] = await Promise.all([
					this._resolveCategoryId(postData.title, postData.categoryId),
					this._resolveTagIds(postData.title, postData.tagIds),
				]);

				// (Nâng cao) Tìm authorId thực tế nếu có UsersService
				// let actualAuthorId = postData.authorId; // Giữ placeholder nếu không có UsersService

				const postToCreate = {
					...postData,
					slug: slug, // Đảm bảo slug được gán cho đối tượng sẽ được tạo
					categoryId: actualCategoryId, // Sẽ là undefined nếu không tìm thấy hoặc không có
					tagIds: actualTagIds, // Sẽ là mảng rỗng nếu không tìm thấy hoặc không có
					// authorId: actualAuthorId,
				};

				await this.postsService.create(postToCreate);
				this.logger.log(`Đã seed: ${postToCreate.title}`);
			} catch (error) {
				this.logger.error(`Lỗi khi seeding bài viết "${postData.title}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding bài viết blog đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả bài viết blog...');
		let page = 1;
		const BATCH_SIZE = 50; // Xóa theo lô để tránh quá tải
		let totalDeletedCount = 0;
		let continueFetching = true;

		try {
			while (continueFetching) {
				const result = await this.postsService.findAll(page, BATCH_SIZE);
				const postsToDelete = result.data;

				if (postsToDelete.length === 0) {
					this.logger.log(page === 1 ? 'Không có bài viết nào để xóa.' : 'Đã xử lý tất cả các bài viết.');
					continueFetching = false; // Điều kiện thoát vòng lặp
					continue; // Bỏ qua phần còn lại của vòng lặp hiện tại
				}

				this.logger.log(`Đang xử lý xóa ${postsToDelete.length} bài viết (trang ${page})...`);

				// Xóa các bài viết trong lô hiện tại một cách đồng thời (concurrently)
				const deletePromises = postsToDelete.map(post =>
					this.postsService.remove(post.id)
						.then(() => {
							// Ghi log cho mỗi lần xóa thành công có thể quá chi tiết,
							// cân nhắc bỏ qua nếu không thực sự cần thiết.
							// this.logger.log(`Đã xóa bài viết "${post.title}" (ID: ${post.id}).`);
							return true; // Đánh dấu xóa thành công
						})
						.catch(error => {
							this.logger.error(`Lỗi khi xóa bài viết ID "${post.id}" (tiêu đề: "${post.title}"): ${error.message}`);
							return false; // Đánh dấu xóa thất bại
						}),
				);

				const results = await Promise.all(deletePromises);
				const successfulDeletesInBatch = results.filter(success => success).length;
				totalDeletedCount += successfulDeletesInBatch;
				this.logger.log(`Đã xóa ${successfulDeletesInBatch} bài viết từ trang ${page}. Tổng số đã xóa: ${totalDeletedCount}.`);

				if (postsToDelete.length < BATCH_SIZE) {
					this.logger.log('Đã xử lý trang cuối cùng của bài viết.');
					continueFetching = false; // Điều kiện thoát vòng lặp
				} else {
					page++;
				}
			}
			this.logger.log(`Hoàn tất xóa ${totalDeletedCount} bài viết blog.`);
		} catch (error) {
			this.logger.error(`Lỗi nghiêm trọng trong quá trình xóa hàng loạt bài viết: ${error.message}`, error.stack);
		}
	}
}
