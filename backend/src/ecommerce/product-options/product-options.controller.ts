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
	// Query, DefaultValuePipe, ParseIntPipe, // Sẽ không dùng Query cho findAll nữa
} from '@nestjs/common';
import { ProductOptionsService } from '@ecommerce-product-options/product-options.service';
import { CreateProductOptionDto } from '@ecommerce-product-options/dto/create-product-option.dto';
import { UpdateProductOptionDto } from '@ecommerce-product-options/dto/update-product-option.dto';
import { ProductOptionDto } from '@ecommerce-product-options/dto/product-option.dto';
import {
	PaginatedProductOptionResponseDto,
} from '@ecommerce-product-options/dto/paginated-product-option-response.dto';
import {
	FindAllProductsBodyDto,
} from '@ecommerce-production/dto/find-all-products-body.dto'; // DTO cho body của findAll
import {
	ApiTags,
	ApiOperation,
	ApiResponse,
	ApiParam,
	ApiBody,
	ApiCreatedResponse,
	ApiOkResponse,
	ApiNoContentResponse,
	// ApiQuery, // Không dùng ApiQuery cho findAll nữa
} from '@nestjs/swagger';

@ApiTags('ecommerce/product-options')
@Controller('ecommerce/product-options')
export class ProductOptionsController {
	constructor(private readonly productOptionsService: ProductOptionsService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một giá trị tùy chọn mới cho một thuộc tính' })
	@ApiBody({ type: CreateProductOptionDto })
	@ApiCreatedResponse({ description: 'Tùy chọn sản phẩm đã được tạo thành công.', type: ProductOptionDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Giá trị tùy chọn đã tồn tại cho thuộc tính này.' })
	@ApiResponse({
		status: HttpStatus.BAD_REQUEST,
		description: 'Dữ liệu đầu vào không hợp lệ (ví dụ: attributeKey không tồn tại).',
	})
	async create(@Body() createProductOptionDto: CreateProductOptionDto): Promise<ProductOptionDto> {
		return this.productOptionsService.create(createProductOptionDto);
	}

	@Get() // Vẫn là GET request, nhưng đọc tham số từ body
	@ApiOperation({ summary: 'Lấy danh sách tất cả giá trị tùy chọn sản phẩm (tham số qua body)' })
	@ApiBody({
		type: FindAllProductsBodyDto,
		required: false,
		description: 'Tùy chọn phân trang, lọc theo attributeKey và tìm kiếm giá trị. Nếu không gửi body, sẽ dùng giá trị mặc định.',
	})
	@ApiOkResponse({
		description: 'Danh sách tùy chọn sản phẩm đã phân trang.',
		type: PaginatedProductOptionResponseDto,
	})
	async findAll(
		@Body() findAllOptionsBodyDto?: FindAllProductsBodyDto,
	): Promise<PaginatedProductOptionResponseDto> {
		// Gán giá trị mặc định nếu body không được gửi hoặc các trường trong body là undefined
		const page = findAllOptionsBodyDto?.page ?? 1;
		const limit = findAllOptionsBodyDto?.limit ?? 10;
		const attributeKey = findAllOptionsBodyDto?.attributeKey;
		const searchValue = findAllOptionsBodyDto?.searchValue;

		// Giới hạn limit để tránh quá tải
		const safeLimit = Math.min(limit, 100);
		return this.productOptionsService.findAll(page, safeLimit, attributeKey, searchValue);
	}

	@Get(':id')
	@ApiOperation({ summary: 'Lấy thông tin chi tiết một tùy chọn sản phẩm bằng ID' })
	@ApiParam({ name: 'id', description: 'ID của tùy chọn sản phẩm (UUID)', type: String, format: 'uuid' })
	@ApiOkResponse({ description: 'Thông tin tùy chọn sản phẩm tìm thấy.', type: ProductOptionDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Tùy chọn sản phẩm không tìm thấy.' })
	async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ProductOptionDto> {
		return this.productOptionsService.findOne(id);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật thông tin một tùy chọn sản phẩm hiện có' })
	@ApiParam({ name: 'id', description: 'ID của tùy chọn sản phẩm cần cập nhật (UUID)', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateProductOptionDto })
	@ApiOkResponse({ description: 'Tùy chọn sản phẩm đã được cập nhật thành công.', type: ProductOptionDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Tùy chọn sản phẩm không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu đầu vào không hợp lệ.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateProductOptionDto: UpdateProductOptionDto,
	): Promise<ProductOptionDto> {
		return this.productOptionsService.update(id, updateProductOptionDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một tùy chọn sản phẩm' })
	@ApiParam({ name: 'id', description: 'ID của tùy chọn sản phẩm cần xóa (UUID)', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Tùy chọn sản phẩm đã được xóa thành công.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Tùy chọn sản phẩm không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.productOptionsService.remove(id);
	}
}
