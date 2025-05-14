import { Test, TestingModule } from '@nestjs/testing';
import { BlogsTagsController } from './blogs-tags.controller';
import { BlogsTagsService } from './blogs-tags.service';

describe('BlogsTagsController', () => {
  let controller: BlogsTagsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BlogsTagsController],
      providers: [BlogsTagsService],
    }).compile();

    controller = module.get<BlogsTagsController>(BlogsTagsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
