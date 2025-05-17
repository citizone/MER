import { Test, TestingModule } from '@nestjs/testing';
import { BlogsPostsController } from './blogs-posts.controller';
import { BlogsPostsService } from './blogs-posts.service';

describe('BlogsPostsController', () => {
  let controller: BlogsPostsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BlogsPostsController],
      providers: [BlogsPostsService],
    }).compile();

    controller = module.get<BlogsPostsController>(BlogsPostsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
