import { Injectable, Logger } from '@nestjs/common';
import { TagsService } from '@ecommerce-tags/tags.service';
import { defaultEcommerceTagsData } from '@ecommerce-tags/data/default-tags.data';

@Injectable()
export class TagsSeederService {
	private readonly logger = new Logger(TagsSeederService.name);

	constructor(private readonly tagsService: TagsService) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding thẻ (ecommerce)...');
		for (const tagData of defaultEcommerceTagsData) {
			try {
				const existingTag = await this.tagsService.findOne(tagData.slug || this.tagsService['generateSlug'](tagData.name))
					.catch(() => null);
				if (existingTag) {
					this.logger.log(`Thẻ (ecommerce) "${tagData.name}" (slug: ${existingTag.slug}) đã tồn tại. Bỏ qua.`);
				} else {
					const created = await this.tagsService.create(tagData);
					this.logger.log(`Đã seed thành công thẻ (ecommerce): ${created.name} (ID: ${created.id})`);
				}
			} catch (error) {
				this.logger.error(`Lỗi khi seeding thẻ (ecommerce) "${tagData.name}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding thẻ (ecommerce) đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả thẻ (ecommerce)...');
		const result = await this.tagsService.findAll(1, 10000);
		for (const tag of result.data) {
			try {
				await this.tagsService.remove(tag.id);
				this.logger.log(`Đã xóa thẻ (ecommerce) "${tag.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa thẻ (ecommerce) ID "${tag.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả thẻ (ecommerce).');
	}
}
