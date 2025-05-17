import { CreateFaqsCategoryDto } from './dto/create-faqs-category.dto';
import { UpdateFaqsCategoryDto } from './dto/update-faqs-category.dto';
export declare class FaqsCategoryService {
    create(createFaqsCategoryDto: CreateFaqsCategoryDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateFaqsCategoryDto: UpdateFaqsCategoryDto): string;
    remove(id: number): string;
}
