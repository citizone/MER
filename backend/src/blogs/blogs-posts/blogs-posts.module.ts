import { Module } from '@nestjs/common';
import { BlogsPostsService } from './blogs-posts.service';
import { BlogsPostsController } from './blogs-posts.controller';

@Module({
  controllers: [BlogsPostsController],
  providers: [BlogsPostsService],
})
export class BlogsPostsModule {}
