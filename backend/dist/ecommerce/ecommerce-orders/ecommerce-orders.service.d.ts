import { CreateEcommerceOrderDto } from './dto/create-ecommerce-order.dto';
import { UpdateEcommerceOrderDto } from './dto/update-ecommerce-order.dto';
export declare class EcommerceOrdersService {
    create(createEcommerceOrderDto: CreateEcommerceOrderDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateEcommerceOrderDto: UpdateEcommerceOrderDto): string;
    remove(id: number): string;
}
