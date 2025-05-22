import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { PostsService } from './posts.service';
import { CreateBlogsPostDto } from './dto/create-blogs-post.dto';
import { UpdateBlogsPostDto } from './dto/update-blogs-post.dto';

@Controller('blogs-posts')
export class PostsController {
  constructor(private readonly blogsPostsService: PostsService) {}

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
