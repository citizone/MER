import { EcommerceInvoicesService } from './ecommerce-invoices.service';
import { CreateEcommerceInvoiceDto } from './dto/create-ecommerce-invoice.dto';
import { UpdateEcommerceInvoiceDto } from './dto/update-ecommerce-invoice.dto';
export declare class EcommerceInvoicesController {
    private readonly ecommerceInvoicesService;
    constructor(ecommerceInvoicesService: EcommerceInvoicesService);
    create(createEcommerceInvoiceDto: CreateEcommerceInvoiceDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateEcommerceInvoiceDto: UpdateEcommerceInvoiceDto): string;
    remove(id: string): string;
}
