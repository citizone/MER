import { CreateBlogsTagDto } from './dto/create-blogs-tag.dto';
import { UpdateBlogsTagDto } from './dto/update-blogs-tag.dto';
export declare class BlogsTagsService {
    create(createBlogsTagDto: CreateBlogsTagDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateBlogsTagDto: UpdateBlogsTagDto): string;
    remove(id: number): string;
}
