import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  HttpStatus,
  Param,
  ParseBoolPipe,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { InventoryService } from '@ecommerce-inventory/inventory.service';
import { CreateInventoryDto } from '@ecommerce-inventory/dto/create-inventory.dto';
import { AdjustStockDto, UpdateInventoryDetailsDto } from '@ecommerce-inventory/dto/update-inventory.dto';
import { InventoryDto } from '@ecommerce-inventory/dto/inventory.dto';
import { PaginatedInventoryResponseDto } from '@ecommerce-inventory/dto/paginated-inventory-response.dto';
import { ApiBody, ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('ecommerce/inventory')
@Controller('ecommerce/inventory')
export class InventoryController {
	constructor(private readonly inventoryService: InventoryService) {
	}

	// Endpoint này có thể không cần thiết nếu inventory được tạo tự động cùng sản phẩm
	@Post()
	@ApiOperation({ summary: 'Tạo một bản ghi tồn kho mới cho sản phẩm (thường dùng nội bộ hoặc khi thêm sản phẩm mới có tồn kho ban đầu)' })
	@ApiBody({ type: CreateInventoryDto })
	@ApiResponse({ status: HttpStatus.CREATED, description: 'Bản ghi tồn kho đã được tạo.', type: InventoryDto })
	@ApiResponse({
		status: HttpStatus.BAD_REQUEST,
		description: 'Dữ liệu không hợp lệ (ví dụ: productId không tồn tại).',
	})
	@ApiResponse({
		status: HttpStatus.CONFLICT,
		description: 'Bản ghi tồn kho cho sản phẩm tại vị trí này đã tồn tại.',
	})
	async createInitialInventory(@Body() createInventoryDto: CreateInventoryDto): Promise<InventoryDto> {
		return this.inventoryService.createInitialInventory(
			createInventoryDto.productId,
			createInventoryDto.stockQuantity,
			createInventoryDto.location,
		);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách tất cả bản ghi tồn kho (hỗ trợ phân trang, lọc)' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'productId', required: false, type: String, format: 'uuid', description: 'Lọc theo ID sản phẩm' })
	@ApiQuery({ name: 'location', required: false, type: String, description: 'Lọc theo vị trí kho' })
	@ApiQuery({
		name: 'lowStock',
		required: false,
		type: Boolean,
		description: 'Lọc các sản phẩm sắp hết hàng (stock <= safetyStock)',
	})
	@ApiOkResponse({ type: PaginatedInventoryResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('productId') productId?: string,
		@Query('location') location?: string,
		@Query('lowStock', new DefaultValuePipe(false), new ParseBoolPipe({ optional: true })) lowStock?: boolean,
	): Promise<PaginatedInventoryResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.inventoryService.findAll(page, safeLimit, productId, location, lowStock);
	}

	@Get('product/:productId')
	@ApiOperation({ summary: 'Lấy thông tin tồn kho cho một sản phẩm cụ thể' })
	@ApiParam({ name: 'productId', type: String, format: 'uuid', description: 'ID của sản phẩm' })
	@ApiQuery({ name: 'location', required: false, type: String, description: 'Vị trí kho cụ thể (nếu có)' })
	@ApiOkResponse({
		type: InventoryDto,
		description: 'Thông tin tồn kho của sản phẩm. Trả về null nếu không tìm thấy.',
	})
	async getInventoryForProduct(
		@Param('productId', ParseUUIDPipe) productId: string,
		@Query('location') location?: string,
	): Promise<InventoryDto | null> { // Service trả về null nếu không tìm thấy
		const inventory = await this.inventoryService.getInventoryForProduct(productId, location);
		if (!inventory) {
			// Trả về 200 với body null thay vì 404 để client dễ xử lý
			return null;
		}
		return inventory;
	}

	@Patch('product/:productId/adjust-stock')
	@ApiOperation({ summary: 'Điều chỉnh số lượng tồn kho cho sản phẩm' })
	@ApiParam({ name: 'productId', type: String, format: 'uuid', description: 'ID của sản phẩm' })
	@ApiQuery({ name: 'location', required: false, type: String, description: 'Vị trí kho cụ thể (nếu có)' })
	@ApiBody({ type: AdjustStockDto })
	@ApiOkResponse({ type: InventoryDto, description: 'Tồn kho đã được cập nhật.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Không tìm thấy sản phẩm hoặc bản ghi tồn kho.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Không đủ tồn kho để giảm hoặc dữ liệu không hợp lệ.' })
	async adjustStock(
		@Param('productId', ParseUUIDPipe) productId: string,
		@Body() adjustStockDto: AdjustStockDto,
		@Query('location') location?: string,
	): Promise<InventoryDto> {
		return this.inventoryService.adjustStock(productId, adjustStockDto, location);
	}

	@Patch('product/:productId/details')
	@ApiOperation({ summary: 'Cập nhật chi tiết tồn kho (ví dụ: safetyStock, location)' })
	@ApiParam({ name: 'productId', type: String, format: 'uuid', description: 'ID của sản phẩm' })
	@ApiQuery({
		name: 'location',
		required: false,
		type: String,
		description: 'Vị trí kho hiện tại (nếu có, để xác định bản ghi cần cập nhật)',
	})
	@ApiBody({ type: UpdateInventoryDetailsDto })
	@ApiOkResponse({ type: InventoryDto, description: 'Chi tiết tồn kho đã được cập nhật.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Không tìm thấy bản ghi tồn kho.' })
	async updateInventoryDetails(
		@Param('productId', ParseUUIDPipe) productId: string,
		@Body() updateDetailsDto: UpdateInventoryDetailsDto,
		@Query('location') location?: string,
	): Promise<InventoryDto> {
		return this.inventoryService.updateInventoryDetails(productId, updateDetailsDto, location);
	}
}
