import { Test, TestingModule } from '@nestjs/testing';
import { TopicsCategoryService } from './topics-category.service';

describe('TopicsCategoryService', () => {
  let service: TopicsCategoryService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [TopicsCategoryService],
    }).compile();

    service = module.get<TopicsCategoryService>(TopicsCategoryService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
