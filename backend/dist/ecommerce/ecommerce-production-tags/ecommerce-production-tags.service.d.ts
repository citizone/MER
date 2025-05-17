import { CreateEcommerceProductionTagDto } from './dto/create-ecommerce-production-tag.dto';
import { UpdateEcommerceProductionTagDto } from './dto/update-ecommerce-production-tag.dto';
export declare class EcommerceProductionTagsService {
    create(createEcommerceProductionTagDto: CreateEcommerceProductionTagDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateEcommerceProductionTagDto: UpdateEcommerceProductionTagDto): string;
    remove(id: number): string;
}
