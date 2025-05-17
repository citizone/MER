import { BlogsCategoryService } from './blogs-category.service';
import { CreateBlogsCategoryDto } from './dto/create-blogs-category.dto';
import { UpdateBlogsCategoryDto } from './dto/update-blogs-category.dto';
export declare class BlogsCategoryController {
    private readonly blogsCategoryService;
    constructor(blogsCategoryService: BlogsCategoryService);
    create(createBlogsCategoryDto: CreateBlogsCategoryDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateBlogsCategoryDto: UpdateBlogsCategoryDto): string;
    remove(id: string): string;
}
