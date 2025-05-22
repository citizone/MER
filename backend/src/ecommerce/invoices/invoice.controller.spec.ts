import { Test, TestingModule } from '@nestjs/testing';
import { InvoiceController } from '@ecommerce-invoices/invoice.controller';
import { InvoiceService } from '@ecommerce-invoices/invoice.service';
import { CreateInvoiceDto } from '@ecommerce-invoices/dto/create-invoice.dto';
import { UpdateInvoiceDto } from '@ecommerce-invoices/dto/update-invoice.dto';
import { InvoiceDto } from '@ecommerce-invoices/dto/invoice.dto';
import { PaginatedInvoiceResponseDto } from '@ecommerce-invoices/dto/paginated-invoice-response.dto';
import { NotFoundException } from '@nestjs/common';

describe('InvoiceController', () => {
	let controller: InvoiceController;
	let service: InvoiceService;

	const mockInvoiceService = {
		create: jest.fn(),
		findAll: jest.fn(),
		findOne: jest.fn(),
		update: jest.fn(),
		remove: jest.fn(),
	};

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [InvoiceController],
			providers: [
				{
					provide: InvoiceService,
					useValue: mockInvoiceService,
				},
			],
		}).compile();

		controller = module.get<InvoiceController>(InvoiceController);
		service = module.get<InvoiceService>(InvoiceService);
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
			const invoice: InvoiceDto = {
				id: 'mocked-uuid',
				...createInvoiceDto,
			};

			mockInvoiceService.create.mockResolvedValue(invoice);

			const result = await controller.create(createInvoiceDto);
			expect(result).toEqual(invoice);
			expect(service.create).toHaveBeenCalledWith(createInvoiceDto);
		});
	});

	describe('findAll', () => {
		it('should return paginated invoices', async () => {
			const paginatedResponse: PaginatedInvoiceResponseDto = {
				data: [
					{
						id: 'mocked-uuid',
						customerId: 'customer-1',
						totalAmount: 100,
						invoiceDate: new Date('2025-05-23'),
						status: 'pending',
					},
				],
				total: 1,
				page: 1,
				limit: 10,
			};

			mockInvoiceService.findAll.mockResolvedValue(paginatedResponse);

			const result = await controller.findAll(1, 10, 'customer-1');
			expect(result).toEqual(paginatedResponse);
			expect(service.findAll).toHaveBeenCalledWith(1, 10, 'customer-1');
		});
	});

	describe('findOne', () => {
		it('should return an invoice by ID', async () => {
			const invoice: InvoiceDto = {
				id: 'mocked-uuid',
				customerId: 'customer-1',
				totalAmount: 100,
				invoiceDate: new Date('2025-05-23'),
				status: 'pending',
			};

			mockInvoiceService.findOne.mockResolvedValue(invoice);

			const result = await controller.findOne('mocked-uuid');
			expect(result).toEqual(invoice);
			expect(service.findOne).toHaveBeenCalledWith('mocked-uuid');
		});

		it('should throw NotFoundException if invoice not found', async () => {
			mockInvoiceService.findOne.mockRejectedValue(new NotFoundException('Invoice with ID non-existent-id not found'));

			await expect(controller.findOne('non-existent-id')).rejects.toThrow(
				new NotFoundException('Invoice with ID non-existent-id not found'),
			);
		});
	});

	describe('update', () => {
		it('should update an invoice', async () => {
			const updateInvoiceDto: UpdateInvoiceDto = { status: 'paid' };
			const updatedInvoice: InvoiceDto = {
				id: 'mocked-uuid',
				customerId: 'customer-1',
				totalAmount: 100,
				invoiceDate: new Date('2025-05-23'),
				status: 'paid',
			};

			mockInvoiceService.update.mockResolvedValue(updatedInvoice);

			const result = await controller.update('mocked-uuid', updateInvoiceDto);
			expect(result).toEqual(updatedInvoice);
			expect(service.update).toHaveBeenCalledWith('mocked-uuid', updateInvoiceDto);
		});

		it('should throw NotFoundException if invoice not found', async () => {
			mockInvoiceService.update.mockRejectedValue(new NotFoundException('Invoice with ID non-existent-id not found'));

			await expect(controller.update('non-existent-id', {})).rejects.toThrow(
				new NotFoundException('Invoice with ID non-existent-id not found'),
			);
		});
	});

	describe('remove', () => {
		it('should remove an invoice', async () => {
			mockInvoiceService.remove.mockResolvedValue(undefined);

			await controller.remove('mocked-uuid');
			expect(service.remove).toHaveBeenCalledWith('mocked-uuid');
		});

		it('should throw NotFoundException if invoice not found', async () => {
			mockInvoiceService.remove.mockRejectedValue(new NotFoundException('Invoice with ID non-existent-id not found'));

			await expect(controller.remove('non-existent-id')).rejects.toThrow(
				new NotFoundException('Invoice with ID non-existent-id not found'),
			);
		});
	});
});