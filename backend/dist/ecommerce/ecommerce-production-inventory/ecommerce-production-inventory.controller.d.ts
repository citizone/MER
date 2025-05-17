import { EcommerceProductionInventoryService } from './ecommerce-production-inventory.service';
import { CreateEcommerceProductionInventoryDto } from './dto/create-ecommerce-production-inventory.dto';
import { UpdateEcommerceProductionInventoryDto } from './dto/update-ecommerce-production-inventory.dto';
export declare class EcommerceProductionInventoryController {
    private readonly ecommerceProductionInventoryService;
    constructor(ecommerceProductionInventoryService: EcommerceProductionInventoryService);
    create(createEcommerceProductionInventoryDto: CreateEcommerceProductionInventoryDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateEcommerceProductionInventoryDto: UpdateEcommerceProductionInventoryDto): string;
    remove(id: string): string;
}
