import { EcommerceFlashSalesService } from './ecommerce-flash-sales.service';
import { CreateEcommerceFlashSaleDto } from './dto/create-ecommerce-flash-sale.dto';
import { UpdateEcommerceFlashSaleDto } from './dto/update-ecommerce-flash-sale.dto';
export declare class EcommerceFlashSalesController {
    private readonly ecommerceFlashSalesService;
    constructor(ecommerceFlashSalesService: EcommerceFlashSalesService);
    create(createEcommerceFlashSaleDto: CreateEcommerceFlashSaleDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateEcommerceFlashSaleDto: UpdateEcommerceFlashSaleDto): string;
    remove(id: string): string;
}
