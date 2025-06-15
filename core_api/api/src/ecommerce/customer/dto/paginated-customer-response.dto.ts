import { CustomerDto } from '@ecommerce-customer/dto/customer.dto';

export class PaginatedCustomerResponseDto {
	data: CustomerDto[];
	total: number;
	page: number;
	limit: number;
}