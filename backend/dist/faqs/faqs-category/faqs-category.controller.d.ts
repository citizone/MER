import { FaqsCategoryService } from './faqs-category.service';
import { CreateFaqsCategoryDto } from './dto/create-faqs-category.dto';
import { UpdateFaqsCategoryDto } from './dto/update-faqs-category.dto';
export declare class FaqsCategoryController {
    private readonly faqsCategoryService;
    constructor(faqsCategoryService: FaqsCategoryService);
    create(createFaqsCategoryDto: CreateFaqsCategoryDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateFaqsCategoryDto: UpdateFaqsCategoryDto): string;
    remove(id: string): string;
}
