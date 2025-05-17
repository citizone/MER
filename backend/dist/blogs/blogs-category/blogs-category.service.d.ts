import { CreateBlogsCategoryDto } from './dto/create-blogs-category.dto';
import { UpdateBlogsCategoryDto } from './dto/update-blogs-category.dto';
export declare class BlogsCategoryService {
    create(createBlogsCategoryDto: CreateBlogsCategoryDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateBlogsCategoryDto: UpdateBlogsCategoryDto): string;
    remove(id: number): string;
}
