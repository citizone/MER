import { CreateEcommerceDiscountDto } from './dto/create-ecommerce-discount.dto';
import { UpdateEcommerceDiscountDto } from './dto/update-ecommerce-discount.dto';
export declare class EcommerceDiscountsService {
    create(createEcommerceDiscountDto: CreateEcommerceDiscountDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateEcommerceDiscountDto: UpdateEcommerceDiscountDto): string;
    remove(id: number): string;
}
