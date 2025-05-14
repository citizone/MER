import { Module } from '@nestjs/common';
import { BlogsCategoryService } from './blogs-category.service';
import { BlogsCategoryController } from './blogs-category.controller';

@Module({
  controllers: [BlogsCategoryController],
  providers: [BlogsCategoryService],
})
export class BlogsCategoryModule {}
