import { CreateEcommerceProductionInventoryDto } from './dto/create-ecommerce-production-inventory.dto';
import { UpdateEcommerceProductionInventoryDto } from './dto/update-ecommerce-production-inventory.dto';
export declare class EcommerceProductionInventoryService {
    create(createEcommerceProductionInventoryDto: CreateEcommerceProductionInventoryDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateEcommerceProductionInventoryDto: UpdateEcommerceProductionInventoryDto): string;
    remove(id: number): string;
}
