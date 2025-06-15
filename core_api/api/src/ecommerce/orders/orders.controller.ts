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
import { OrdersService } from '@ecommerce-orders/orders.service';
import { CreateOrderDto } from '@ecommerce-orders/dto/create-order.dto';
import { UpdateOrderDto } from '@ecommerce-orders/dto/update-order.dto';
import { OrderDto } from '@ecommerce-orders/dto/order.dto';
import { PaginatedOrderResponseDto } from '@ecommerce-orders/dto/paginated-order-response.dto';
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

@ApiTags('ecommerce/orders')
@Controller('ecommerce/orders')
export class OrdersController {
	constructor(private readonly ordersService: OrdersService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một đơn hàng mới' })
	@ApiBody({ type: CreateOrderDto })
	@ApiCreatedResponse({ description: 'Đơn hàng đã được tạo.', type: OrderDto })
	@ApiResponse({
		status: HttpStatus.BAD_REQUEST,
		description: 'Dữ liệu không hợp lệ.',
	})
	async create(@Body() createDto: CreateOrderDto): Promise<OrderDto> {
		return this.ordersService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách đơn hàng' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'search', required: false, type: String, description: 'Tìm kiếm theo customerId' })
	@ApiOkResponse({ type: PaginatedOrderResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('search') search?: string,
	): Promise<PaginatedOrderResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.ordersService.findAll(page, safeLimit, search);
	}

	@Get(':id')
	@ApiOperation({ summary: 'Lấy một đơn hàng bằng ID' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiOkResponse({ type: OrderDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Đơn hàng không tìm thấy.' })
	async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<OrderDto> {
		return this.ordersService.findOne(id);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một đơn hàng' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateOrderDto })
	@ApiOkResponse({ type: OrderDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Đơn hàng không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdateOrderDto,
	): Promise<OrderDto> {
		return this.ordersService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một đơn hàng' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Đơn hàng đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Đơn hàng không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.ordersService.remove(id);
	}
}