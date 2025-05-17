import { Test, TestingModule } from '@nestjs/testing';
import { BlogsTagsService } from './blogs-tags.service';

describe('BlogsTagsService', () => {
  let service: BlogsTagsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [BlogsTagsService],
    }).compile();

    service = module.get<BlogsTagsService>(BlogsTagsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
