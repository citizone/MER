import { Injectable } from '@nestjs/common';
import { CreateTopicsCategoryDto } from './dto/create-topics-category.dto';
import { UpdateTopicsCategoryDto } from './dto/update-topics-category.dto';

@Injectable()
export class TopicsCategoryService {
  create(createTopicsCategoryDto: CreateTopicsCategoryDto) {
    return 'This action adds a new topicsCategory';
  }

  findAll() {
    return `This action returns all topicsCategory`;
  }

  findOne(id: number) {
    return `This action returns a #${id} topicsCategory`;
  }

  update(id: number, updateTopicsCategoryDto: UpdateTopicsCategoryDto) {
    return `This action updates a #${id} topicsCategory`;
  }

  remove(id: number) {
    return `This action removes a #${id} topicsCategory`;
  }
}
