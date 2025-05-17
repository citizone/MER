import { Module } from '@nestjs/common';
import { BlogsTagsService } from './blogs-tags.service';
import { BlogsTagsController } from './blogs-tags.controller';

@Module({
  controllers: [BlogsTagsController],
  providers: [BlogsTagsService],
})
export class BlogsTagsModule {}
