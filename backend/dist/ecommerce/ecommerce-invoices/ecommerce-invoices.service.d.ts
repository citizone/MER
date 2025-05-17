import { CreateEcommerceInvoiceDto } from './dto/create-ecommerce-invoice.dto';
import { UpdateEcommerceInvoiceDto } from './dto/update-ecommerce-invoice.dto';
export declare class EcommerceInvoicesService {
    create(createEcommerceInvoiceDto: CreateEcommerceInvoiceDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateEcommerceInvoiceDto: UpdateEcommerceInvoiceDto): string;
    remove(id: number): string;
}
