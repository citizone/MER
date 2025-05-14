import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { BlogsPostsService } from './blogs-posts.service';
import { CreateBlogsPostDto } from './dto/create-blogs-post.dto';
import { UpdateBlogsPostDto } from './dto/update-blogs-post.dto';

@Controller('blogs-posts')
export class BlogsPostsController {
  constructor(private readonly blogsPostsService: BlogsPostsService) {}

  @Post()
  create(@Body() createBlogsPostDto: CreateBlogsPostDto) {
    return this.blogsPostsService.create(createBlogsPostDto);
  }

  @Get()
  findAll() {
    return this.blogsPostsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.blogsPostsService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBlogsPostDto: UpdateBlogsPostDto) {
    return this.blogsPostsService.update(+id, updateBlogsPostDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.blogsPostsService.remove(+id);
  }
}
