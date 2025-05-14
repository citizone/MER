import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { TopicsCategoryService } from './topics-category.service';
import { CreateTopicsCategoryDto } from './dto/create-topics-category.dto';
import { UpdateTopicsCategoryDto } from './dto/update-topics-category.dto';

@Controller('topics-category')
export class TopicsCategoryController {
  constructor(private readonly topicsCategoryService: TopicsCategoryService) {}

  @Post()
  create(@Body() createTopicsCategoryDto: CreateTopicsCategoryDto) {
    return this.topicsCategoryService.create(createTopicsCategoryDto);
  }

  @Get()
  findAll() {
    return this.topicsCategoryService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.topicsCategoryService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateTopicsCategoryDto: UpdateTopicsCategoryDto) {
    return this.topicsCategoryService.update(+id, updateTopicsCategoryDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.topicsCategoryService.remove(+id);
  }
}
