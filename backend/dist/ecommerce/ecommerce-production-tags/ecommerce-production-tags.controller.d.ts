import { EcommerceProductionTagsService } from './ecommerce-production-tags.service';
import { CreateEcommerceProductionTagDto } from './dto/create-ecommerce-production-tag.dto';
import { UpdateEcommerceProductionTagDto } from './dto/update-ecommerce-production-tag.dto';
export declare class EcommerceProductionTagsController {
    private readonly ecommerceProductionTagsService;
    constructor(ecommerceProductionTagsService: EcommerceProductionTagsService);
    create(createEcommerceProductionTagDto: CreateEcommerceProductionTagDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateEcommerceProductionTagDto: UpdateEcommerceProductionTagDto): string;
    remove(id: string): string;
}
