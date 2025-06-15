import { Test, TestingModule } from '@nestjs/testing';
import { InvoiceService } from '@ecommerce-invoices/invoice.service';
import { CreateInvoiceDto } from '@ecommerce-invoices/dto/create-invoice.dto';
import { UpdateInvoiceDto } from '@ecommerce-invoices/dto/update-invoice.dto';
import { InvoiceDto } from '@ecommerce-invoices/dto/invoice.dto';
import { PaginatedInvoiceResponseDto } from '@ecommerce-invoices/dto/paginated-invoice-response.dto';
import { NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

jest.mock('uuid', () => ({
	v4: jest.fn(() => 'mocked-uuid'),
}));

describe('InvoiceService', () => {
	let service: InvoiceService;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			providers: [InvoiceService],
		}).compile();

		service = module.get<InvoiceService>(InvoiceService);
		(service as any).invoices = [];
	});

	afterEach(() => {
		jest.clearAllMocks();
	});

	describe('create', () => {
		it('should create a new invoice', async () => {
			const createInvoiceDto: CreateInvoiceDto = {
				customerId: 'customer-1',
				totalAmount: 100,
				invoiceDate: new Date('2025-05-23'),
				status: 'pending',
			};

			const expectedInvoice: InvoiceDto = {
				id: 'mocked-uuid',
				customerId: 'customer-1',
				totalAmount: 100,
				invoiceDate: new Date('2025-05-23'),
				status: 'pending',
			};

			const result = await service.create(createInvoiceDto);
			expect(result).toEqual(expectedInvoice);
			expect(uuidv4).toHaveBeenCalled();
		});
	});

	describe('findAll', () => {
		it('should return paginated invoices', async () => {
			const invoice: InvoiceDto = {
				id: 'mocked-uuid',
				customerId: 'customer-1',
				totalAmount: 100,
				invoiceDate: new Date('2025-05-23'),
				status: 'pending',
			};
			await service.create({
				customerId: 'customer-1',
				totalAmount: 100,
				invoiceDate: new Date('2025-05-23'),
				status: 'pending',
			});

			const result: PaginatedInvoiceResponseDto = await service.findAll(1, 10);
			expect(result).toEqual({
				data: [invoice],
				total: 1,
				page: 1,
				limit: 10,
			});
		});

		it('should filter invoices by search term', async () => {
			await service.create({
				customerId: 'customer-1',
				totalAmount: 100,
				invoiceDate: new Date('2025-05-23'),
				status: 'pending',
			});
			await service.create({
				customerId: 'customer-2',
				totalAmount: 200,
				invoiceDate: new Date('2025-05-24'),
				status: 'paid',
			});

			const result: PaginatedInvoiceResponseDto = await service.findAll(1, 10, 'customer-1');
			expect(result.data).toHaveLength(1);
			expect(result.data[0].customerId).toBe('customer-1');
		});
	});

	describe('findOne', () => {
		it('should return an invoice by ID', async () => {
			const createInvoiceDto: CreateInvoiceDto = {
				customerId: 'customer-1',
				totalAmount: 100,
				invoiceDate: new Date('2025-05-23'),
				status: 'pending',
			};
			const invoice = await service.create(createInvoiceDto);

			const result = await service.findOne(invoice.id);
			expect(result).toEqual(invoice);
		});

		it('should throw NotFoundException if invoice not found', async () => {
			await expect(service.findOne('non-existent-id')).rejects.toThrow(
				new NotFoundException('Invoice with ID non-existent-id not found'),
			);
		});
	});

	describe('update', () => {
		it('should update an invoice', async () => {
			const createInvoiceDto: CreateInvoiceDto = {
				customerId: 'customer-1',
				totalAmount: 100,
				invoiceDate: new Date('2025-05-23'),
				status: 'pending',
			};
			const invoice = await service.create(createInvoiceDto);

			const updateInvoiceDto: UpdateInvoiceDto = {
				status: 'paid',
			};
			const updatedInvoice = await service.update(invoice.id, updateInvoiceDto);

			expect(updatedInvoice.status).toBe('paid');
			expect(updatedInvoice.customerId).toBe('customer-1');
		});

		it('should throw NotFoundException if invoice not found', async () => {
			const updateInvoiceDto: UpdateInvoiceDto = { status: 'paid' };
			await expect(service.update('non-existent-id', updateInvoiceDto)).rejects.toThrow(
				new NotFoundException('Invoice with ID non-existent-id not found'),
			);
		});
	});

	describe('remove', () => {
		it('should remove an invoice', async () => {
			const createInvoiceDto: CreateInvoiceDto = {
				customerId: 'customer-1',
				totalAmount: 100,
				invoiceDate: new Date('2025-05-23'),
				status: 'pending',
			};
			const invoice = await service.create(createInvoiceDto);

			await service.remove(invoice.id);
			await expect(service.findOne(invoice.id)).rejects.toThrow(
				new NotFoundException('Invoice with ID mocked-uuid not found'),
			);
		});

		it('should throw NotFoundException if invoice not found', async () => {
			await expect(service.remove('non-existent-id')).rejects.toThrow(
				new NotFoundException('Invoice with ID non-existent-id not found'),
			);
		});
	});
});