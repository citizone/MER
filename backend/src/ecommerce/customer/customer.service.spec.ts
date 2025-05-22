import { Test, TestingModule } from '@nestjs/testing';
import { CustomerService } from '@ecommerce-customer/customer.service';
import { CreateCustomerDto } from '@ecommerce-customer/dto/create-customer.dto';
import { UpdateCustomerDto } from '@ecommerce-customer/dto/update-customer.dto';
import { CustomerDto } from '@ecommerce-customer/dto/customer.dto';
import { PaginatedCustomerResponseDto } from '@ecommerce-customer/dto/paginated-customer-response.dto';
import { NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

// Mock uuid để kiểm soát ID
jest.mock('uuid', () => ({
	v4: jest.fn(() => 'mocked-uuid'),
}));

describe('CustomerService', () => {
	let service: CustomerService;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			providers: [CustomerService],
		}).compile();

		service = module.get<CustomerService>(CustomerService);
		// Reset dữ liệu in-memory trước mỗi test
		(service as any).customers = [];
	});

	afterEach(() => {
		jest.clearAllMocks();
	});

	describe('create', () => {
		it('should create a new customer and return CustomerDto', async () => {
			const createCustomerDto: CreateCustomerDto = {
				name: 'John Doe',
				email: 'john@example.com',
				phone: '1234567890',
				address: '123 Main St',
			};

			const expectedCustomer: CustomerDto = {
				id: 'mocked-uuid',
				name: 'John Doe',
				email: 'john@example.com',
				phone: '1234567890',
				address: '123 Main St',
				createdAt: expect.any(Date),
			};

			const result = await service.create(createCustomerDto);
			expect(result).toEqual(expectedCustomer);
			expect(uuidv4).toHaveBeenCalled();
			expect((service as any).customers).toHaveLength(1);
		});
	});

	describe('findAll', () => {
		it('should return paginated customers', async () => {
			const createCustomerDto: CreateCustomerDto = {
				name: 'John Doe',
				email: 'john@example.com',
				phone: '1234567890',
				address: '123 Main St',
			};
			await service.create(createCustomerDto);

			const result: PaginatedCustomerResponseDto = await service.findAll(1, 10);
			expect(result).toEqual({
				data: [
					{
						id: 'mocked-uuid',
						name: 'John Doe',
						email: 'john@example.com',
						phone: '1234567890',
						address: '123 Main St',
						createdAt: expect.any(Date),
					},
				],
				total: 1,
				page: 1,
				limit: 10,
			});
		});

		it('should filter customers by search term', async () => {
			await service.create({
				name: 'John Doe',
				email: 'john@example.com',
				phone: '1234567890',
				address: '123 Main St',
			});
			await service.create({
				name: 'Jane Smith',
				email: 'jane@example.com',
				phone: '0987654321',
				address: '456 Oak St',
			});

			const result: PaginatedCustomerResponseDto = await service.findAll(1, 10, 'john');
			expect(result.data).toHaveLength(1);
			expect(result.data[0].email).toBe('john@example.com');
			expect(result.total).toBe(1);
		});

		it('should return empty data when no customers match search', async () => {
			await service.create({
				name: 'John Doe',
				email: 'john@example.com',
				phone: '1234567890',
				address: '123 Main St',
			});

			const result: PaginatedCustomerResponseDto = await service.findAll(1, 10, 'non-existent');
			expect(result.data).toHaveLength(0);
			expect(result.total).toBe(0);
		});
	});

	describe('findOne', () => {
		it('should return a customer by ID', async () => {
			const createCustomerDto: CreateCustomerDto = {
				name: 'John Doe',
				email: 'john@example.com',
				phone: '1234567890',
				address: '123 Main St',
			};
			const customer = await service.create(createCustomerDto);

			const result = await service.findOne('mocked-uuid');
			expect(result).toEqual({
				id: 'mocked-uuid',
				name: 'John Doe',
				email: 'john@example.com',
				phone: '1234567890',
				address: '123 Main St',
				createdAt: expect.any(Date),
			});
		});

		it('should throw NotFoundException if customer not found', async () => {
			await expect(service.findOne('non-existent-id')).rejects.toThrow(
				new NotFoundException('Customer with ID non-existent-id not found'),
			);
		});
	});

	describe('update', () => {
		it('should update a customer and return updated CustomerDto', async () => {
			const createCustomerDto: CreateCustomerDto = {
				name: 'John Doe',
				email: 'john@example.com',
				phone: '1234567890',
				address: '123 Main St',
			};
			await service.create(createCustomerDto);

			const updateCustomerDto: UpdateCustomerDto = {
				name: 'John Smith',
				email: 'john.smith@example.com',
			};
			const updatedCustomer = await service.update('mocked-uuid', updateCustomerDto);

			expect(updatedCustomer).toEqual({
				id: 'mocked-uuid',
				name: 'John Smith',
				email: 'john.smith@example.com',
				phone: '1234567890',
				address: '123 Main St',
				createdAt: expect.any(Date),
			});
		});

		it('should throw NotFoundException if customer not found', async () => {
			const updateCustomerDto: UpdateCustomerDto = { name: 'John Smith' };
			await expect(service.update('non-existent-id', updateCustomerDto)).rejects.toThrow(
				new NotFoundException('Customer with ID non-existent-id not found'),
			);
		});
	});

	describe('remove', () => {
		it('should remove a customer', async () => {
			const createCustomerDto: CreateCustomerDto = {
				name: 'John Doe',
				email: 'john@example.com',
				phone: '1234567890',
				address: '123 Main St',
			};
			await service.create(createCustomerDto);

			await service.remove('mocked-uuid');
			await expect(service.findOne('mocked-uuid')).rejects.toThrow(
				new NotFoundException('Customer with ID mocked-uuid not found'),
			);
			expect((service as any).customers).toHaveLength(0);
		});

		it('should throw NotFoundException if customer not found', async () => {
			await expect(service.remove('non-existent-id')).rejects.toThrow(
				new NotFoundException('Customer with ID non-existent-id not found'),
			);
		});
	});
});