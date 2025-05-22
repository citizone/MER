import { Test, TestingModule } from '@nestjs/testing';
import { CustomerController } from '@ecommerce-customer/customer.controller';
import { CustomerService } from '@ecommerce-customer/customer.service';
import { CreateCustomerDto } from '@ecommerce-customer/dto/create-customer.dto';
import { UpdateCustomerDto } from '@ecommerce-customer/dto/update-customer.dto';
import { CustomerDto } from '@ecommerce-customer/dto/customer.dto';
import { PaginatedCustomerResponseDto } from '@ecommerce-customer/dto/paginated-customer-response.dto';
import { NotFoundException } from '@nestjs/common';

describe('CustomerController', () => {
	let controller: CustomerController;
	let service: CustomerService;

	const mockCustomerService = {
		create: jest.fn(),
		findAll: jest.fn(),
		findOne: jest.fn(),
		update: jest.fn(),
		remove: jest.fn(),
	};

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [CustomerController],
			providers: [
				{
					provide: CustomerService,
					useValue: mockCustomerService,
				},
			],
		}).compile();

		controller = module.get<CustomerController>(CustomerController);
		service = module.get<CustomerService>(CustomerService);
	});

	afterEach(() => {
		jest.clearAllMocks();
	});

	describe('create', () => {
		it('should create a new customer', async () => {
			const createCustomerDto: CreateCustomerDto = {
				name: 'John Doe',
				email: 'john@example.com',
				phone: '1234567890',
				address: '123 Main St',
			};
			const customer: CustomerDto = {
				id: 'mocked-uuid',
				...createCustomerDto,
				createdAt: new Date(),
			};

			mockCustomerService.create.mockResolvedValue(customer);

			const result = await controller.create(createCustomerDto);
			expect(result).toEqual(customer);
			expect(service.create).toHaveBeenCalledWith(createCustomerDto);
		});
	});

	describe('findAll', () => {
		it('should return paginated customers', async () => {
			const paginatedResponse: PaginatedCustomerResponseDto = {
				data: [
					{
						id: 'mocked-uuid',
						name: 'John Doe',
						email: 'john@example.com',
						phone: '1234567890',
						address: '123 Main St',
						createdAt: new Date(),
					},
				],
				total: 1,
				page: 1,
				limit: 10,
			};

			mockCustomerService.findAll.mockResolvedValue(paginatedResponse);

			const result = await controller.findAll(1, 10, 'john');
			expect(result).toEqual(paginatedResponse);
			expect(service.findAll).toHaveBeenCalledWith(1, 10, 'john');
		});
	});

	describe('findOne', () => {
		it('should return a customer by ID', async () => {
			const customer: CustomerDto = {
				id: 'mocked-uuid',
				name: 'John Doe',
				email: 'john@example.com',
				phone: '1234567890',
				address: '123 Main St',
				createdAt: new Date(),
			};

			mockCustomerService.findOne.mockResolvedValue(customer);

			const result = await controller.findOne('mocked-uuid');
			expect(result).toEqual(customer);
			expect(service.findOne).toHaveBeenCalledWith('mocked-uuid');
		});

		it('should throw NotFoundException if customer not found', async () => {
			mockCustomerService.findOne.mockRejectedValue(new NotFoundException('Customer with ID non-existent-id not found'));

			await expect(controller.findOne('non-existent-id')).rejects.toThrow(
				new NotFoundException('Customer with ID non-existent-id not found'),
			);
		});
	});

	describe('update', () => {
		it('should update a customer', async () => {
			const updateCustomerDto: UpdateCustomerDto = { name: 'John Smith' };
			const updatedCustomer: CustomerDto = {
				id: 'mocked-uuid',
				name: 'John Smith',
				email: 'john@example.com',
				phone: '1234567890',
				address: '123 Main St',
				createdAt: new Date(),
			};

			mockCustomerService.update.mockResolvedValue(updatedCustomer);

			const result = await controller.update('mocked-uuid', updateCustomerDto);
			expect(result).toEqual(updatedCustomer);
			expect(service.update).toHaveBeenCalledWith('mocked-uuid', updateCustomerDto);
		});

		it('should throw NotFoundException if customer not found', async () => {
			mockCustomerService.update.mockRejectedValue(new NotFoundException('Customer with ID non-existent-id not found'));

			await expect(controller.update('non-existent-id', {})).rejects.toThrow(
				new NotFoundException('Customer with ID non-existent-id not found'),
			);
		});
	});

	describe('remove', () => {
		it('should remove a customer', async () => {
			mockCustomerService.remove.mockResolvedValue(undefined);

			await controller.remove('mocked-uuid');
			expect(service.remove).toHaveBeenCalledWith('mocked-uuid');
		});

		it('should throw NotFoundException if customer not found', async () => {
			mockCustomerService.remove.mockRejectedValue(new NotFoundException('Customer with ID non-existent-id not found'));

			await expect(controller.remove('non-existent-id')).rejects.toThrow(
				new NotFoundException('Customer with ID non-existent-id not found'),
			);
		});
	});
});