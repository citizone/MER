import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { BlogsCategoryService } from './blogs-category.service';
import { CreateBlogsCategoryDto } from './dto/create-blogs-category.dto';
import { UpdateBlogsCategoryDto } from './dto/update-blogs-category.dto';

@Controller('blogs-category')
export class BlogsCategoryController {
  constructor(private readonly blogsCategoryService: BlogsCategoryService) {}

  @Post()
  create(@Body() createBlogsCategoryDto: CreateBlogsCategoryDto) {
    return this.blogsCategoryService.create(createBlogsCategoryDto);
  }

  @Get()
  findAll() {
    return this.blogsCategoryService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.blogsCategoryService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBlogsCategoryDto: UpdateBlogsCategoryDto) {
    return this.blogsCategoryService.update(+id, updateBlogsCategoryDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.blogsCategoryService.remove(+id);
  }
}
