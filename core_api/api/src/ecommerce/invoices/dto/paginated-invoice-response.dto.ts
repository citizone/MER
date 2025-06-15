import { InvoiceDto } from '@ecommerce-invoices/dto/invoice.dto';

export class PaginatedInvoiceResponseDto {
	data: InvoiceDto[];
	total: number;
	page: number;
	limit: number;
}