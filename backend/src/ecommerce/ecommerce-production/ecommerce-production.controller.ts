import {
	Controller,
	Get,
	Post,
	Body,
	Patch,
	Param,
	Delete,
	HttpCode,
	HttpStatus,
	ParseUUIDPipe,
	Query, DefaultValuePipe, ParseIntPipe, // Để hỗ trợ query parameters sau này
} from '@nestjs/common';
import { ProductsService } from '@ecommerce-production/ecommerce-production.service';
import { UpdateProductDto } from '@ecommerce-production/dto/update-ecommerce-production.dto';
import { CreateProductDto } from '@ecommerce-production/dto/create-ecommerce-production.dto';
import { ProductDto } from '@ecommerce-production/dto/ecommerce-product.dto';
import {
	ApiTags,
	ApiOperation,
	ApiResponse,
	ApiParam,
	ApiBody,
	ApiCreatedResponse,
	ApiOkResponse,
	ApiNoContentResponse,
	ApiQuery, // Để mô tả query parameters trên Swagger
} from '@nestjs/swagger';
import { PaginatedProductResponseDto } from '@ecommerce-production/dto/paginated-product-response.dto';

@ApiTags('ecommerce/products') // Phân nhóm API trên Swagger
@Controller('ecommerce/products') // Đường dẫn cơ sở cho controller
export class ProductsController {
	constructor(private readonly productsService: ProductsService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một sản phẩm mới' })
	@ApiBody({ type: CreateProductDto })
	@ApiCreatedResponse({ description: 'Sản phẩm đã được tạo thành công.', type: ProductDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'SKU sản phẩm đã tồn tại.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu đầu vào không hợp lệ.' })
	async create(@Body() createProductDto: CreateProductDto): Promise<ProductDto> {
		return this.productsService.create(createProductDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách sản phẩm với phân trang và tìm kiếm' })
	@ApiQuery({ name: 'page', required: false, type: Number })
	@ApiQuery({ name: 'limit', required: false, type: Number })
	@ApiQuery({ name: 'search', required: false, type: String })
	@ApiQuery({ name: 'category', required: false, type: String })
	@ApiOkResponse({ description: 'Danh sách sản phẩm đã phân trang.', type: PaginatedProductResponseDto }) // <-- Swagger sử dụng DTO này
	async findAll(
		@Body('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
		@Body('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
		@Body('search') search?: string,
		@Body('category') category?: string,
	): Promise<PaginatedProductResponseDto> { // <-- Kiểu trả về của phương thức
		const safeLimit = Math.min(limit, 100);
		return this.productsService.findAll(page, safeLimit, search, category); // <-- Gọi service
	}


	@Get(':id')
	@ApiOperation({ summary: 'Lấy thông tin chi tiết một sản phẩm bằng ID' })
	@ApiParam({ name: 'id', description: 'ID của sản phẩm (định dạng UUID)', type: String, format: 'uuid' })
	@ApiOkResponse({ description: 'Thông tin sản phẩm tìm thấy.', type: ProductDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Sản phẩm không tìm thấy.' })
	async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ProductDto> {
		return this.productsService.findOne(id);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật thông tin một sản phẩm hiện có' })
	@ApiParam({
		name: 'id',
		description: 'ID của sản phẩm cần cập nhật (định dạng UUID)',
		type: String,
		format: 'uuid',
	})
	@ApiBody({ type: UpdateProductDto })
	@ApiOkResponse({ description: 'Sản phẩm đã được cập nhật thành công.', type: ProductDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Sản phẩm không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'SKU được cập nhật đã tồn tại ở sản phẩm khác.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu đầu vào không hợp lệ.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateProductDto: UpdateProductDto,
	): Promise<ProductDto> {
		const updatedProduct = await this.productsService.update(id, updateProductDto);
		return new ProductDto(updatedProduct);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một sản phẩm' })
	@ApiParam({ name: 'id', description: 'ID của sản phẩm cần xóa (định dạng UUID)', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Sản phẩm đã được xóa thành công.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Sản phẩm không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.productsService.remove(id);
	}
}
