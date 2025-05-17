import { CreateEcommerceProductionOptionDto } from './dto/create-ecommerce-production-option.dto';
import { UpdateEcommerceProductionOptionDto } from './dto/update-ecommerce-production-option.dto';
export declare class EcommerceProductionOptionsService {
    create(createEcommerceProductionOptionDto: CreateEcommerceProductionOptionDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateEcommerceProductionOptionDto: UpdateEcommerceProductionOptionDto): string;
    remove(id: number): string;
}
