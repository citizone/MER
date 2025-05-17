import { CreateEcommerceProductionCategoryDto } from './dto/create-ecommerce-production-category.dto';
import { UpdateEcommerceProductionCategoryDto } from './dto/update-ecommerce-production-category.dto';
export declare class EcommerceProductionCategoryService {
    create(createEcommerceProductionCategoryDto: CreateEcommerceProductionCategoryDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateEcommerceProductionCategoryDto: UpdateEcommerceProductionCategoryDto): string;
    remove(id: number): string;
}
