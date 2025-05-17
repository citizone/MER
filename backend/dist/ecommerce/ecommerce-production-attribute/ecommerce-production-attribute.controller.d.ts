import { EcommerceProductionAttributeService } from './ecommerce-production-attribute.service';
import { CreateEcommerceProductionAttributeDto } from './dto/create-ecommerce-production-attribute.dto';
import { UpdateEcommerceProductionAttributeDto } from './dto/update-ecommerce-production-attribute.dto';
export declare class EcommerceProductionAttributeController {
    private readonly ecommerceProductionAttributeService;
    constructor(ecommerceProductionAttributeService: EcommerceProductionAttributeService);
    create(createEcommerceProductionAttributeDto: CreateEcommerceProductionAttributeDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateEcommerceProductionAttributeDto: UpdateEcommerceProductionAttributeDto): string;
    remove(id: string): string;
}
