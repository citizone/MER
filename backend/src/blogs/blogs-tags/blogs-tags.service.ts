import { Injectable } from '@nestjs/common';
import { CreateBlogsTagDto } from './dto/create-blogs-tag.dto';
import { UpdateBlogsTagDto } from './dto/update-blogs-tag.dto';

@Injectable()
export class BlogsTagsService {
  create(createBlogsTagDto: CreateBlogsTagDto) {
    return 'This action adds a new blogsTag';
  }

  findAll() {
    return `This action returns all blogsTags`;
  }

  findOne(id: number) {
    return `This action returns a #${id} blogsTag`;
  }

  update(id: number, updateBlogsTagDto: UpdateBlogsTagDto) {
    return `This action updates a #${id} blogsTag`;
  }

  remove(id: number) {
    return `This action removes a #${id} blogsTag`;
  }
}
