import { Injectable } from '@nestjs/common';
import { CreateBlogsPostDto } from './dto/create-blogs-post.dto';
import { UpdateBlogsPostDto } from './dto/update-blogs-post.dto';

@Injectable()
export class BlogsPostsService {
  create(createBlogsPostDto: CreateBlogsPostDto) {
    return 'This action adds a new blogsPost';
  }

  findAll() {
    return `This action returns all blogsPosts`;
  }

  findOne(id: number) {
    return `This action returns a #${id} blogsPost`;
  }

  update(id: number, updateBlogsPostDto: UpdateBlogsPostDto) {
    return `This action updates a #${id} blogsPost`;
  }

  remove(id: number) {
    return `This action removes a #${id} blogsPost`;
  }
}
