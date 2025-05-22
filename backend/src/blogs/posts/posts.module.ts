import { Module, forwardRef } from '@nestjs/common';
import { PostsService } from '@blogs-posts/posts.service';
import { PostsController } from '@blogs-posts/posts.controller';
import { BlogCategoriesModule } from '@blogs-categories/categories.module';
import { BlogTagsModule } from '@blogs-tags/tags.module';
// import { UsersModule } from '../../users/users.module';
import { PostsSeederService } from '@blogs-posts/seeders/posts.seeder'; // Thêm import

@Module({
  imports: [
    forwardRef(() => BlogCategoriesModule),
    forwardRef(() => BlogTagsModule),
    // forwardRef(() => UsersModule),
  ],
  controllers: [PostsController],
  providers: [
    PostsService,
    PostsSeederService, // Thêm vào providers
  ],
  exports: [
    PostsService,
    PostsSeederService, // Thêm vào exports
  ],
})
export class PostsModule {}
