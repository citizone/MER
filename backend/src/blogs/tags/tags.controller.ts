import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { TagsService } from './tags.service';
import { CreateBlogsTagDto } from './dto/create-blogs-tag.dto';
import { UpdateBlogsTagDto } from './dto/update-blogs-tag.dto';

@Controller('blogs-tags')
export class TagsController {
  constructor(private readonly blogsTagsService: TagsService) {}

  @Post()
  create(@Body() createBlogsTagDto: CreateBlogsTagDto) {
    return this.blogsTagsService.create(createBlogsTagDto);
  }

  @Get()
  findAll() {
    return this.blogsTagsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.blogsTagsService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBlogsTagDto: UpdateBlogsTagDto) {
    return this.blogsTagsService.update(+id, updateBlogsTagDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.blogsTagsService.remove(+id);
  }
}
