import { CreateEcommerceCustomerDto } from './dto/create-ecommerce-customer.dto';
import { UpdateEcommerceCustomerDto } from './dto/update-ecommerce-customer.dto';
export declare class EcommerceCustomersService {
    create(createEcommerceCustomerDto: CreateEcommerceCustomerDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateEcommerceCustomerDto: UpdateEcommerceCustomerDto): string;
    remove(id: number): string;
}
