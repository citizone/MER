import { EcommerceProductionService } from './ecommerce-production.service';
import { CreateEcommerceProductionDto } from './dto/create-ecommerce-production.dto';
import { UpdateEcommerceProductionDto } from './dto/update-ecommerce-production.dto';
export declare class EcommerceProductionController {
    private readonly ecommerceProductionService;
    constructor(ecommerceProductionService: EcommerceProductionService);
    create(createEcommerceProductionDto: CreateEcommerceProductionDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateEcommerceProductionDto: UpdateEcommerceProductionDto): string;
    remove(id: string): string;
}
