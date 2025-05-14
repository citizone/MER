import { Injectable } from '@nestjs/common';
import { CreateTopicsTopicDto } from './dto/create-topics-topic.dto';
import { UpdateTopicsTopicDto } from './dto/update-topics-topic.dto';

@Injectable()
export class TopicsTopicService {
  create(createTopicsTopicDto: CreateTopicsTopicDto) {
    return 'This action adds a new topicsTopic';
  }

  findAll() {
    return `This action returns all topicsTopic`;
  }

  findOne(id: number) {
    return `This action returns a #${id} topicsTopic`;
  }

  update(id: number, updateTopicsTopicDto: UpdateTopicsTopicDto) {
    return `This action updates a #${id} topicsTopic`;
  }

  remove(id: number) {
    return `This action removes a #${id} topicsTopic`;
  }
}
