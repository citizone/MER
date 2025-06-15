import { Module } from '@nestjs/common';
import { BlogTagsService } from '@blogs-tags/tags.service';
import { BlogTagsController } from '@blogs-tags/tags.controller';
import { BlogTagsSeederService } from '@blogs-tags/seeders/blog-tags.seeder'; // Thêm import

@Module({
	controllers: [BlogTagsController],
	providers: [
		BlogTagsService,
		BlogTagsSeederService, // <<< PHẢI CÓ Ở ĐÂY
	],
	exports: [
		BlogTagsService,
		BlogTagsSeederService, // <<< VÀ Ở ĐÂY
	],
})
export class BlogTagsModule {
}