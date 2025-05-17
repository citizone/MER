import { EcommerceCustomersService } from './ecommerce-customers.service';
import { CreateEcommerceCustomerDto } from './dto/create-ecommerce-customer.dto';
import { UpdateEcommerceCustomerDto } from './dto/update-ecommerce-customer.dto';
export declare class EcommerceCustomersController {
    private readonly ecommerceCustomersService;
    constructor(ecommerceCustomersService: EcommerceCustomersService);
    create(createEcommerceCustomerDto: CreateEcommerceCustomerDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateEcommerceCustomerDto: UpdateEcommerceCustomerDto): string;
    remove(id: string): string;
}
