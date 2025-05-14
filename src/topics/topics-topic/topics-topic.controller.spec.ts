import { Test, TestingModule } from '@nestjs/testing';
import { TopicsTopicController } from './topics-topic.controller';
import { TopicsTopicService } from './topics-topic.service';

describe('TopicsTopicController', () => {
  let controller: TopicsTopicController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TopicsTopicController],
      providers: [TopicsTopicService],
    }).compile();

    controller = module.get<TopicsTopicController>(TopicsTopicController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
