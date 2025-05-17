import { CreateEcommerceProductionDto } from './dto/create-ecommerce-production.dto';
import { UpdateEcommerceProductionDto } from './dto/update-ecommerce-production.dto';
export declare class EcommerceProductionService {
    create(createEcommerceProductionDto: CreateEcommerceProductionDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateEcommerceProductionDto: UpdateEcommerceProductionDto): string;
    remove(id: number): string;
}
