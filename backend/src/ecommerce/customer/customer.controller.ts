import {
	Body,
	Controller,
	DefaultValuePipe,
	Delete,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	ParseIntPipe,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
} from '@nestjs/common';
import { CustomerService } from '@ecommerce-customer/customer.service';
import { CreateCustomerDto } from '@ecommerce-customer/dto/create-customer.dto';
import { UpdateCustomerDto } from '@ecommerce-customer/dto/update-customer.dto';
import { CustomerDto } from '@ecommerce-customer/dto/customer.dto';
import { PaginatedCustomerResponseDto } from '@ecommerce-customer/dto/paginated-customer-response.dto';
import {
	ApiBody,
	ApiCreatedResponse,
	ApiNoContentResponse,
	ApiOkResponse,
	ApiOperation,
	ApiParam,
	ApiQuery,
	ApiResponse,
	ApiTags,
} from '@nestjs/swagger';

@ApiTags('ecommerce/customers')
@Controller('ecommerce/customers')
export class CustomerController {
	constructor(private readonly customerService: CustomerService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một khách hàng mới' })
	@ApiBody({ type: CreateCustomerDto })
	@ApiCreatedResponse({ description: 'Khách hàng đã được tạo.', type: CustomerDto })
	@ApiResponse({
		status: HttpStatus.BAD_REQUEST,
		description: 'Dữ liệu không hợp lệ.',
	})
	async create(@Body() createDto: CreateCustomerDto): Promise<CustomerDto> {
		return this.customerService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách khách hàng' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'search', required: false, type: String, description: 'Tìm kiếm theo tên hoặc email' })
	@ApiOkResponse({ type: PaginatedCustomerResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('search') search?: string,
	): Promise<PaginatedCustomerResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.customerService.findAll(page, safeLimit, search);
	}

	@Get(':id')
	@ApiOperation({ summary: 'Lấy một khách hàng bằng ID' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiOkResponse({ type: CustomerDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Khách hàng không tìm thấy.' })
	async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<CustomerDto> {
		return this.customerService.findOne(id);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một khách hàng' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateCustomerDto })
	@ApiOkResponse({ type: CustomerDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Khách hàng không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdateCustomerDto,
	): Promise<CustomerDto> {
		return this.customerService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một khách hàng' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Khách hàng đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Khách hàng không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.customerService.remove(id);
	}
}