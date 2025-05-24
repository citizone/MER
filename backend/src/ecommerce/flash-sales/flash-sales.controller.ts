import {
	Body,
	Controller,
	DefaultValuePipe,
	Delete,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	ParseBoolPipe,
	ParseIntPipe,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
} from '@nestjs/common';
import { FlashSalesService } from '@ecommerce-flash-sales/flash-sales.service';
import { CreateFlashSaleDto } from '@ecommerce-flash-sales/dto/create-flash-sale.dto';
import { UpdateFlashSaleDto } from '@ecommerce-flash-sales/dto/update-flash-sale.dto';
import { FlashSaleDto } from '@ecommerce-flash-sales/dto/flash-sale.dto';
import { PaginatedFlashSaleResponseDto } from '@ecommerce-flash-sales/dto/paginated-flash-sale-response.dto';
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

@ApiTags('ecommerce/flash-sales')
@Controller('ecommerce/flash-sales')
export class FlashSalesController {
	constructor(private readonly flashSalesService: FlashSalesService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một sự kiện flash sale mới' })
	@ApiBody({ type: CreateFlashSaleDto })
	@ApiCreatedResponse({ description: 'Flash sale đã được tạo.', type: FlashSaleDto })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ.' })
	async create(@Body() createDto: CreateFlashSaleDto): Promise<FlashSaleDto> {
		return this.flashSalesService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách sự kiện flash sale' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({
		name: 'status',
		required: false,
		enum: ['upcoming', 'ongoing', 'expired', 'all'],
		description: 'Lọc theo trạng thái thời gian (upcoming, ongoing, expired, all)',
	})
	@ApiQuery({
		name: 'isActive',
		required: false,
		type: Boolean,
		description: 'Lọc theo trạng thái kích hoạt của admin',
	})
	@ApiOkResponse({ type: PaginatedFlashSaleResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('status') status?: 'upcoming' | 'ongoing' | 'expired' | 'all',
		@Query('isActive', new ParseBoolPipe({ optional: true })) isActive?: boolean,
	): Promise<PaginatedFlashSaleResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.flashSalesService.findAll(page, safeLimit, status, isActive);
	}

	@Get('active-public') // Endpoint cho client xem các flash sale đang hoạt động
	@ApiOperation({ summary: 'Lấy danh sách các flash sale đang diễn ra và được kích hoạt (cho public)' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiOkResponse({ type: PaginatedFlashSaleResponseDto })
	async findActivePublicFlashSales(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
	): Promise<PaginatedFlashSaleResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.flashSalesService.findAll(page, safeLimit, 'ongoing', true);
	}


	@Get(':id')
	@ApiOperation({ summary: 'Lấy một sự kiện flash sale bằng ID' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiOkResponse({ type: FlashSaleDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Flash sale không tìm thấy.' })
	async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<FlashSaleDto> {
		return this.flashSalesService.findOne(id);
	}

	@Patch(':id')
	// (Thêm Guard cho Admin)
	@ApiOperation({ summary: 'Cập nhật một sự kiện flash sale' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateFlashSaleDto })
	@ApiOkResponse({ type: FlashSaleDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Flash sale không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdateFlashSaleDto,
	): Promise<FlashSaleDto> {
		return this.flashSalesService.update(id, updateDto);
	}

	@Delete(':id')
	// (Thêm Guard cho Admin)
	@ApiOperation({ summary: 'Xóa một sự kiện flash sale' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Flash sale đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Flash sale không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.flashSalesService.remove(id);
	}

	// Các endpoint để quản lý sản phẩm trong flash sale (thêm/xóa/cập nhật số lượng)
	// có thể được thêm ở đây nếu cần, ví dụ:
	// @Post(':id/products')
	// @Patch(':id/products/:productId')
	// @Delete(':id/products/:productId')
}
