import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateInvoiceDto } from '@ecommerce-invoices/dto/create-invoice.dto';
import { UpdateInvoiceDto } from '@ecommerce-invoices/dto/update-invoice.dto';
import { InvoiceDto } from '@ecommerce-invoices/dto/invoice.dto';
import { PaginatedInvoiceResponseDto } from '@ecommerce-invoices/dto/paginated-invoice-response.dto';
import { v4 as uuidv4 } from 'uuid';

interface Invoice {
	id: string;
	customerId: string;
	totalAmount: number;
	invoiceDate: Date;
	status?: string;
}

@Injectable()
export class InvoiceService {
	private invoices: Invoice[] = [];

	async create(createInvoiceDto: CreateInvoiceDto): Promise<InvoiceDto> {
		const invoice: Invoice = {
			id: uuidv4(),
			...createInvoiceDto,
		};
		this.invoices.push(invoice);
		return invoice;
	}

	async findAll(page: number, limit: number, search?: string): Promise<PaginatedInvoiceResponseDto> {
		let filteredInvoices = this.invoices;
		if (search) {
			filteredInvoices = this.invoices.filter((i) =>
				i.customerId.toLowerCase().includes(search.toLowerCase()) ||
				(i.status && i.status.toLowerCase().includes(search.toLowerCase())),
			);
		}
		const start = (page - 1) * limit;
		const end = start + limit;
		return {
			data: filteredInvoices.slice(start, end),
			total: filteredInvoices.length,
			page,
			limit,
		};
	}

	async findOne(id: string): Promise<InvoiceDto> {
		const invoice = this.invoices.find((i) => i.id === id);
		if (!invoice) {
			throw new NotFoundException(`Invoice with ID ${id} not found`);
		}
		return invoice;
	}

	async update(id: string, updateInvoiceDto: UpdateInvoiceDto): Promise<InvoiceDto> {
		const invoice = await this.findOne(id);
		Object.assign(invoice, updateInvoiceDto);
		return invoice;
	}

	async remove(id: string): Promise<void> {
		const index = this.invoices.findIndex((i) => i.id === id);
		if (index === -1) {
			throw new NotFoundException(`Invoice with ID ${id} not found`);
		}
		this.invoices.splice(index, 1);
	}
}