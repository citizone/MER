import { Injectable, Logger } from '@nestjs/common';
import { BlogTagsService } from '@blogs-tags/tags.service';
import { defaultBlogTagsData } from '@blogs-tags/data/default-blog-tags.data';

@Injectable()
export class BlogTagsSeederService {
	private readonly logger = new Logger(BlogTagsSeederService.name);

	constructor(private readonly tagsService: BlogTagsService) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding thẻ blog...');
		for (const tagData of defaultBlogTagsData) {
			try {
				const existingTag = await this.tagsService.findOne(tagData.slug || this.tagsService['generateSlug'](tagData.name))
					.catch(() => null);
				if (existingTag) {
					this.logger.log(`Thẻ blog "${tagData.name}" (slug: ${existingTag.slug}) đã tồn tại. Bỏ qua.`);
				} else {
					const created = await this.tagsService.create(tagData);
					this.logger.log(`Đã seed thành công thẻ blog: ${created.name} (ID: ${created.id})`);
				}
			} catch (error) {
				this.logger.error(`Lỗi khi seeding thẻ blog "${tagData.name}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding thẻ blog đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả thẻ blog...');
		const result = await this.tagsService.findAll(1, 10000);
		for (const tag of result.data) {
			try {
				await this.tagsService.remove(tag.id);
				this.logger.log(`Đã xóa thẻ blog "${tag.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa thẻ blog ID "${tag.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả thẻ blog.');
	}
}
