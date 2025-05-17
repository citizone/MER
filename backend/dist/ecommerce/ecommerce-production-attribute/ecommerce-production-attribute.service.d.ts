import { CreateEcommerceProductionAttributeDto } from './dto/create-ecommerce-production-attribute.dto';
import { UpdateEcommerceProductionAttributeDto } from './dto/update-ecommerce-production-attribute.dto';
export declare class EcommerceProductionAttributeService {
    create(createEcommerceProductionAttributeDto: CreateEcommerceProductionAttributeDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateEcommerceProductionAttributeDto: UpdateEcommerceProductionAttributeDto): string;
    remove(id: number): string;
}
