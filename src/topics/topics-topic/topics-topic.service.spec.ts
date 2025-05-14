import { Test, TestingModule } from '@nestjs/testing';
import { TopicsTopicService } from './topics-topic.service';

describe('TopicsTopicService', () => {
  let service: TopicsTopicService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [TopicsTopicService],
    }).compile();

    service = module.get<TopicsTopicService>(TopicsTopicService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
