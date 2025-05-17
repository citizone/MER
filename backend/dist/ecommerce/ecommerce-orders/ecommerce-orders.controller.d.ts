import { EcommerceOrdersService } from './ecommerce-orders.service';
import { CreateEcommerceOrderDto } from './dto/create-ecommerce-order.dto';
import { UpdateEcommerceOrderDto } from './dto/update-ecommerce-order.dto';
export declare class EcommerceOrdersController {
    private readonly ecommerceOrdersService;
    constructor(ecommerceOrdersService: EcommerceOrdersService);
    create(createEcommerceOrderDto: CreateEcommerceOrderDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateEcommerceOrderDto: UpdateEcommerceOrderDto): string;
    remove(id: string): string;
}
