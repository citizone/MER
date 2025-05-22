import { CreateInvoiceDto } from '../dto/create-invoice.dto';

export const defaultInvoicesData: CreateInvoiceDto[] = [
	{
		customerId: 'customer-1',
		totalAmount: 150000,
		invoiceDate: new Date('2025-05-20'),
		status: 'pending',
	},
	{
		customerId: 'customer-2',
		totalAmount: 300000,
		invoiceDate: new Date('2025-05-21'),
		status: 'paid',
	},
	{
		customerId: 'customer-3',
		totalAmount: 200000,
		invoiceDate: new Date('2025-05-22'),
		status: 'pending',
	},
];