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
import { PricesService } from '@ecommerce-prices/prices.service';
import { CreatePriceDto } from '@ecommerce-prices/dto/create-price.dto';
import { UpdatePriceDto } from '@ecommerce-prices/dto/update-price.dto';
import { PriceDto } from '@ecommerce-prices/dto/price.dto';
import { PaginatedPriceResponseDto } from '@ecommerce-prices/dto/paginated-price-response.dto';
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

@ApiTags('ecommerce/prices')
@Controller('ecommerce/prices')
export class PricesController {
  private productsService: any;
	constructor(private readonly pricesService: PricesService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một bản ghi giá mới cho sản phẩm' })
	@ApiBody({ type: CreatePriceDto })
	@ApiCreatedResponse({ description: 'Bản ghi giá đã được tạo.', type: PriceDto })
	@ApiResponse({
		status: HttpStatus.BAD_REQUEST,
		description: 'Dữ liệu không hợp lệ (ví dụ: productId không tồn tại, ngày không hợp lệ).',
	})
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Bản ghi giá tương tự đã tồn tại.' })
	async create(@Body() createDto: CreatePriceDto): Promise<PriceDto> {
		return this.pricesService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách các bản ghi giá' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'productId', required: false, type: String, format: 'uuid', description: 'Lọc theo ID sản phẩm' })
	@ApiQuery({ name: 'priceListName', required: false, type: String, description: 'Tìm kiếm theo tên bảng giá' })
	@ApiQuery({ name: 'isActive', required: false, type: Boolean, description: 'Lọc theo trạng thái kích hoạt' })
	@ApiOkResponse({ type: PaginatedPriceResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('productId') productId?: string,
		@Query('priceListName') priceListName?: string,
		@Query('isActive', new ParseBoolPipe({ optional: true })) isActive?: boolean,
	): Promise<PaginatedPriceResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.pricesService.findAll(page, safeLimit, productId, priceListName, isActive);
	}

	@Get('product/:productId/current')
	@ApiOperation({ summary: 'Lấy giá hiện tại có hiệu lực cho một sản phẩm' })
	@ApiParam({ name: 'productId', type: String, format: 'uuid', description: 'ID của sản phẩm' })
	@ApiOkResponse({
		type: PriceDto,
		description: 'Giá hiện tại có hiệu lực. Trả về null nếu không có giá đặc biệt nào hoặc sản phẩm không tồn tại.',
	})
	async getCurrentEffectivePriceForProduct(
		@Param('productId', ParseUUIDPipe) productId: string,
	): Promise<PriceDto | null> { // Service trả về PriceEntry | null, controller sẽ map sang PriceDto
		const priceEntry = await this.pricesService.getCurrentEffectivePrice(productId);
		if (!priceEntry) return null;
		// Cần map PriceEntry sang PriceDto nếu service trả về PriceEntry thô
		// Nếu PricesService.getCurrentEffectivePrice đã trả về PriceDto thì không cần map lại
		// Giả sử getCurrentEffectivePrice trả về PriceEntry, cần map:
		// return this.pricesService['mapPriceToDto'](priceEntry); // Gọi hàm private (không khuyến khích) hoặc tạo public mapper
		// Để đơn giản, nếu getCurrentEffectivePrice trả về PriceEntry, ta có thể tạo DTO ở đây
		// Hoặc tốt hơn là PricesService nên trả về PriceDto
		const product = await this.productsService.findOne(priceEntry.productId); // Cần inject ProductsService vào controller hoặc PricesService trả về DTO đã map
		return new PriceDto({
			...priceEntry,
			product: { id: product.id, name: product.name, sku: product.sku },
		});
	}


	@Get(':id')
	@ApiOperation({ summary: 'Lấy một bản ghi giá bằng ID' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiOkResponse({ type: PriceDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Bản ghi giá không tìm thấy.' })
	async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<PriceDto> {
		return this.pricesService.findOne(id);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một bản ghi giá' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdatePriceDto })
	@ApiOkResponse({ type: PriceDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Bản ghi giá không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdatePriceDto,
	): Promise<PriceDto> {
		return this.pricesService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một bản ghi giá' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Bản ghi giá đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Bản ghi giá không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.pricesService.remove(id);
	}
}
