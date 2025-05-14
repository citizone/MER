import { Test, TestingModule } from '@nestjs/testing';
import { BlogsPostsService } from './blogs-posts.service';

describe('BlogsPostsService', () => {
  let service: BlogsPostsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [BlogsPostsService],
    }).compile();

    service = module.get<BlogsPostsService>(BlogsPostsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
