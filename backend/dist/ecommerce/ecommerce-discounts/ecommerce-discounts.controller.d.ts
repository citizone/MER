import { EcommerceDiscountsService } from './ecommerce-discounts.service';
import { CreateEcommerceDiscountDto } from './dto/create-ecommerce-discount.dto';
import { UpdateEcommerceDiscountDto } from './dto/update-ecommerce-discount.dto';
export declare class EcommerceDiscountsController {
    private readonly ecommerceDiscountsService;
    constructor(ecommerceDiscountsService: EcommerceDiscountsService);
    create(createEcommerceDiscountDto: CreateEcommerceDiscountDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateEcommerceDiscountDto: UpdateEcommerceDiscountDto): string;
    remove(id: string): string;
}
