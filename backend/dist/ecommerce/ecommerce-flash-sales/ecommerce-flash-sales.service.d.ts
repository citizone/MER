import { CreateEcommerceFlashSaleDto } from './dto/create-ecommerce-flash-sale.dto';
import { UpdateEcommerceFlashSaleDto } from './dto/update-ecommerce-flash-sale.dto';
export declare class EcommerceFlashSalesService {
    create(createEcommerceFlashSaleDto: CreateEcommerceFlashSaleDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateEcommerceFlashSaleDto: UpdateEcommerceFlashSaleDto): string;
    remove(id: number): string;
}
