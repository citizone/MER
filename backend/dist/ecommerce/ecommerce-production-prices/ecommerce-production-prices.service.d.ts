import { CreateEcommerceProductionPriceDto } from './dto/create-ecommerce-production-price.dto';
import { UpdateEcommerceProductionPriceDto } from './dto/update-ecommerce-production-price.dto';
export declare class EcommerceProductionPricesService {
    create(createEcommerceProductionPriceDto: CreateEcommerceProductionPriceDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateEcommerceProductionPriceDto: UpdateEcommerceProductionPriceDto): string;
    remove(id: number): string;
}
