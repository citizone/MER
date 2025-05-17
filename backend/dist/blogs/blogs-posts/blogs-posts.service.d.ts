import { CreateBlogsPostDto } from './dto/create-blogs-post.dto';
import { UpdateBlogsPostDto } from './dto/update-blogs-post.dto';
export declare class BlogsPostsService {
    create(createBlogsPostDto: CreateBlogsPostDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateBlogsPostDto: UpdateBlogsPostDto): string;
    remove(id: number): string;
}
