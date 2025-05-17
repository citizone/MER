import { BlogsPostsService } from './blogs-posts.service';
import { CreateBlogsPostDto } from './dto/create-blogs-post.dto';
import { UpdateBlogsPostDto } from './dto/update-blogs-post.dto';
export declare class BlogsPostsController {
    private readonly blogsPostsService;
    constructor(blogsPostsService: BlogsPostsService);
    create(createBlogsPostDto: CreateBlogsPostDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateBlogsPostDto: UpdateBlogsPostDto): string;
    remove(id: string): string;
}
