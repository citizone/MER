import { EcommerceProductionCategoryService } from './ecommerce-production-category.service';
import { CreateEcommerceProductionCategoryDto } from './dto/create-ecommerce-production-category.dto';
import { UpdateEcommerceProductionCategoryDto } from './dto/update-ecommerce-production-category.dto';
export declare class EcommerceProductionCategoryController {
    private readonly ecommerceProductionCategoryService;
    constructor(ecommerceProductionCategoryService: EcommerceProductionCategoryService);
    create(createEcommerceProductionCategoryDto: CreateEcommerceProductionCategoryDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateEcommerceProductionCategoryDto: UpdateEcommerceProductionCategoryDto): string;
    remove(id: string): string;
}
