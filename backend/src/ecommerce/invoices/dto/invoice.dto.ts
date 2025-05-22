export class InvoiceDto {
	id: string;
	customerId: string;
	totalAmount: number;
	invoiceDate: Date;
	status?: string;
}