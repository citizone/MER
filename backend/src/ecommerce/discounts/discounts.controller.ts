import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseBoolPipe,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { DiscountsService } from '@ecommerce-discounts/discounts.service';
import { CreateDiscountDto, DiscountType } from '@ecommerce-discounts/dto/create-discount.dto';
import { UpdateDiscountDto } from '@ecommerce-discounts/dto/update-discount.dto';
import { DiscountDto } from '@ecommerce-discounts/dto/discount.dto';
import { PaginatedDiscountResponseDto } from '@ecommerce-discounts/dto/paginated-discount-response.dto';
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

@ApiTags('ecommerce/discounts')
@Controller('ecommerce/discounts')
export class DiscountsController {
	constructor(private readonly discountsService: DiscountsService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một chương trình giảm giá mới' })
	@ApiBody({ type: CreateDiscountDto })
	@ApiCreatedResponse({ description: 'Chương trình giảm giá đã được tạo.', type: DiscountDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Mã giảm giá đã tồn tại.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ.' })
	async create(@Body() createDto: CreateDiscountDto): Promise<DiscountDto> {
		return this.discountsService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách chương trình giảm giá' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'isActive', required: false, type: Boolean, description: 'Lọc theo trạng thái kích hoạt' })
	@ApiQuery({ name: 'code', required: false, type: String, description: 'Tìm kiếm theo mã giảm giá' })
	@ApiQuery({ name: 'type', required: false, enum: DiscountType, description: 'Lọc theo loại giảm giá' })
	@ApiOkResponse({ type: PaginatedDiscountResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('isActive', new ParseBoolPipe({ optional: true })) isActive?: boolean,
		@Query('code') code?: string,
		@Query('type') type?: DiscountType,
	): Promise<PaginatedDiscountResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.discountsService.findAll(page, safeLimit, isActive, code, type);
	}

	@Get('code/:code')
	@ApiOperation({ summary: 'Lấy thông tin giảm giá bằng mã code' })
	@ApiParam({ name: 'code', type: String, description: 'Mã giảm giá' })
	@ApiOkResponse({ type: DiscountDto, description: 'Thông tin giảm giá hợp lệ.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Mã giảm giá không hợp lệ hoặc đã hết hạn/hết lượt.' })
	async findByCode(@Param('code') code: string): Promise<DiscountDto> {
		const discount = await this.discountsService.findByCode(code);
		if (!discount) {
			throw new NotFoundException(`Mã giảm giá "${code}" không hợp lệ hoặc không thể áp dụng.`);
		}
		return discount;
	}

	@Get(':id')
	@ApiOperation({ summary: 'Lấy một chương trình giảm giá bằng ID' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiOkResponse({ type: DiscountDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Chương trình giảm giá không tìm thấy.' })
	async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<DiscountDto> {
		return this.discountsService.findOne(id);
	}

	@Patch(':id')
	// (Nâng cao) Thêm Guard để chỉ Admin mới được update
	@ApiOperation({ summary: 'Cập nhật một chương trình giảm giá' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateDiscountDto })
	@ApiOkResponse({ type: DiscountDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Chương trình giảm giá không tìm thấy.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdateDiscountDto,
	): Promise<DiscountDto> {
		return this.discountsService.update(id, updateDto);
	}

	@Post(':id/increment-usage') // Endpoint ví dụ để tăng số lần sử dụng
	@ApiOperation({ summary: 'Tăng số lần sử dụng của một mã giảm giá (thường gọi nội bộ sau khi áp dụng thành công)' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiOkResponse({ description: 'Số lần sử dụng đã được tăng.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Mã giảm giá không tìm thấy.' })
	async incrementUsage(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.discountsService.incrementUsage(id);
	}

	@Delete(':id')
	// (Nâng cao) Thêm Guard để chỉ Admin mới được xóa
	@ApiOperation({ summary: 'Xóa một chương trình giảm giá' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Chương trình giảm giá đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Chương trình giảm giá không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.discountsService.remove(id);
	}
}
