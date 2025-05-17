import { EcommerceProductionPricesService } from './ecommerce-production-prices.service';
import { CreateEcommerceProductionPriceDto } from './dto/create-ecommerce-production-price.dto';
import { UpdateEcommerceProductionPriceDto } from './dto/update-ecommerce-production-price.dto';
export declare class EcommerceProductionPricesController {
    private readonly ecommerceProductionPricesService;
    constructor(ecommerceProductionPricesService: EcommerceProductionPricesService);
    create(createEcommerceProductionPriceDto: CreateEcommerceProductionPriceDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateEcommerceProductionPriceDto: UpdateEcommerceProductionPriceDto): string;
    remove(id: string): string;
}
