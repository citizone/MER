import { CreateEcommerceProductionLabelDto } from './dto/create-ecommerce-production-label.dto';
import { UpdateEcommerceProductionLabelDto } from './dto/update-ecommerce-production-label.dto';
export declare class EcommerceProductionLabelsService {
    create(createEcommerceProductionLabelDto: CreateEcommerceProductionLabelDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateEcommerceProductionLabelDto: UpdateEcommerceProductionLabelDto): string;
    remove(id: number): string;
}
