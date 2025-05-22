import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateCustomerDto } from '@ecommerce-customer/dto/create-customer.dto';
import { UpdateCustomerDto } from '@ecommerce-customer/dto/update-customer.dto';
import { CustomerDto } from '@ecommerce-customer/dto/customer.dto';
import { PaginatedCustomerResponseDto } from '@ecommerce-customer/dto/paginated-customer-response.dto';
import { v4 as uuidv4 } from 'uuid';

interface Customer {
	id: string;
	name: string;
	email: string;
	phone?: string;
	address?: string;
	createdAt: Date;
}

@Injectable()
export class CustomerService {
	private customers: Customer[] = [];

	async create(createCustomerDto: CreateCustomerDto): Promise<CustomerDto> {
		const customer: Customer = {
			id: uuidv4(),
			...createCustomerDto,
			createdAt: new Date(),
		};
		this.customers.push(customer);
		return customer;
	}

	async findAll(page: number, limit: number, search?: string): Promise<PaginatedCustomerResponseDto> {
		let filteredCustomers = this.customers;
		if (search) {
			const searchLower = search.toLowerCase();
			filteredCustomers = this.customers.filter(
				(c) => c.name.toLowerCase().includes(searchLower) || c.email.toLowerCase().includes(searchLower),
			);
		}
		const start = (page - 1) * limit;
		const end = start + limit;
		return {
			data: filteredCustomers.slice(start, end),
			total: filteredCustomers.length,
			page,
			limit,
		};
	}

	async findOne(id: string): Promise<CustomerDto> {
		const customer = this.customers.find((c) => c.id === id);
		if (!customer) {
			throw new NotFoundException(`Customer with ID ${id} not found`);
		}
		return customer;
	}

	async update(id: string, updateCustomerDto: UpdateCustomerDto): Promise<CustomerDto> {
		const customer = await this.findOne(id);
		Object.assign(customer, updateCustomerDto);
		return customer;
	}

	async remove(id: string): Promise<void> {
		const index = this.customers.findIndex((c) => c.id === id);
		if (index === -1) {
			throw new NotFoundException(`Customer with ID ${id} not found`);
		}
		this.customers.splice(index, 1);
	}

	generateSlug(name: string): string {
		return name
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/(^-|-$)/g, '');
	}
}