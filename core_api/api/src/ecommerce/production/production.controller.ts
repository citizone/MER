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
import { ProductsService } from '@ecommerce-production/production.service';
import { UpdateProductDto } from '@ecommerce-production/dto/update-production.dto';
import { CreateProductDto } from '@ecommerce-production/dto/create-production.dto';
import { ProductDto } from '@ecommerce-production/dto/product.dto';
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
	@ApiOperation({ summary: 'Lấy danh sách sản phẩm với phân trang, tìm kiếm và lọc theo danh mục' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'search', required: false, type: String })
	@ApiQuery({
		name: 'categoryId',
		required: false,
		description: 'Lọc sản phẩm theo ID danh mục (UUID)',
		type: String,
		format: 'uuid',
	})
	@ApiQuery({
		name: 'sortBy',
		required: false,
		description: 'Sắp xếp theo trường (ví dụ: "name", "price")',
		type: String,
	})
	@ApiQuery({
		name: 'sortOrder',
		required: false,
		description: 'Thứ tự sắp xếp ("asc" hoặc "desc")',
		enum: ['asc', 'desc'],
	})
	@ApiQuery({ name: 'labelId', required: false, description: 'Lọc sản phẩm theo ID của một nhãn (Label ID - UUID)', type: String, format: 'uuid' }) // <<< THÊM QUERY CHO LABELID
	@ApiOkResponse({ type: PaginatedProductResponseDto })
	async findAll(
		// ... các tham số @Query khác ...
		@Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
		@Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
		@Query('search') search?: string,
		@Query('categoryId') categoryId?: string,
		@Query('tagId') tagId?: string,
		@Query('labelId') labelId?: string, // <<< THÊM THAM SỐ LABELID
		@Query('sortBy') sortBy?: string,
		@Query('sortOrder', new DefaultValuePipe('desc')) sortOrder?: 'asc' | 'desc',
	): Promise<PaginatedProductResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.productsService.findAll({
			page: page,
			limit: safeLimit,
			search: search,
			categoryIdInput: categoryId,
			labelId: labelId,
			sortBy: sortBy,
			sortOrder: sortOrder
		}); // <<< TRUYỀN LABELID VÀO SERVICE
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
