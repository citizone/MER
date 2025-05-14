import { Test, TestingModule } from '@nestjs/testing';
import { TopicsCategoryController } from './topics-category.controller';
import { TopicsCategoryService } from './topics-category.service';

describe('TopicsCategoryController', () => {
  let controller: TopicsCategoryController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TopicsCategoryController],
      providers: [TopicsCategoryService],
    }).compile();

    controller = module.get<TopicsCategoryController>(TopicsCategoryController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
