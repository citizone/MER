import { BlogsTagsService } from './blogs-tags.service';
import { CreateBlogsTagDto } from './dto/create-blogs-tag.dto';
import { UpdateBlogsTagDto } from './dto/update-blogs-tag.dto';
export declare class BlogsTagsController {
    private readonly blogsTagsService;
    constructor(blogsTagsService: BlogsTagsService);
    create(createBlogsTagDto: CreateBlogsTagDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateBlogsTagDto: UpdateBlogsTagDto): string;
    remove(id: string): string;
}
