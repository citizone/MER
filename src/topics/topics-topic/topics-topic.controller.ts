import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { TopicsTopicService } from './topics-topic.service';
import { CreateTopicsTopicDto } from './dto/create-topics-topic.dto';
import { UpdateTopicsTopicDto } from './dto/update-topics-topic.dto';

@Controller('topics-topic')
export class TopicsTopicController {
  constructor(private readonly topicsTopicService: TopicsTopicService) {}

  @Post()
  create(@Body() createTopicsTopicDto: CreateTopicsTopicDto) {
    return this.topicsTopicService.create(createTopicsTopicDto);
  }

  @Get()
  findAll() {
    return this.topicsTopicService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.topicsTopicService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateTopicsTopicDto: UpdateTopicsTopicDto) {
    return this.topicsTopicService.update(+id, updateTopicsTopicDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.topicsTopicService.remove(+id);
  }
}
