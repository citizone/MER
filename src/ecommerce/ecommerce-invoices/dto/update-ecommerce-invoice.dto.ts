import { PartialType } from '@nestjs/mapped-types';
import { CreateEcommerceInvoiceDto } from './create-ecommerce-invoice.dto';

export class UpdateEcommerceInvoiceDto extends PartialType(CreateEcommerceInvoiceDto) {}
