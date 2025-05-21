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
	Query,
	DefaultValuePipe,
	ParseIntPipe,
	ParseUUIDPipe,
} from '@nestjs/common';
import { CategoriesService } from '@ecommerce-category/categories.service';
import { CreateCategoryDto } from '@ecommerce-category/dto/create-category.dto';
import { UpdateCategoryDto } from '@ecommerce-category/dto/update-category.dto';
import { CategoryDto } from '@ecommerce-category/dto/category.dto';
import { PaginatedCategoryResponseDto } from '@ecommerce-category/dto/paginated-category-response.dto';
import {
	ApiTags,
	ApiOperation,
	ApiResponse,
	ApiParam,
	ApiBody,
	ApiCreatedResponse,
	ApiOkResponse,
	ApiNoContentResponse,
	ApiQuery,
} from '@nestjs/swagger';

@ApiTags('ecommerce/categories')
@Controller('ecommerce/categories')
export class CategoriesController {
	constructor(private readonly categoriesService: CategoriesService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một danh mục mới' })
	@ApiBody({ type: CreateCategoryDto })
	@ApiCreatedResponse({ description: 'Danh mục đã được tạo thành công.', type: CategoryDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug danh mục đã tồn tại.' })
	@ApiResponse({
		status: HttpStatus.BAD_REQUEST,
		description: 'Dữ liệu đầu vào không hợp lệ (ví dụ: parentCategoryId không tồn tại).',
	})
	async create(@Body() createCategoryDto: CreateCategoryDto): Promise<CategoryDto> {
		return this.categoriesService.create(createCategoryDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách danh mục với phân trang và tìm kiếm' })
	@ApiQuery({ name: 'page', required: false, description: 'Số trang (mặc định: 1)', type: Number, example: 1 })
	@ApiQuery({
		name: 'limit',
		required: false,
		description: 'Số lượng danh mục mỗi trang (mặc định: 10, tối đa: 100)',
		type: Number,
		example: 10,
	})
	@ApiQuery({
		name: 'search',
		required: false,
		description: 'Từ khóa tìm kiếm (trong tên, slug, mô tả)',
		type: String,
	})
	@ApiQuery({
		name: 'parentId',
		required: false,
		description: 'Lọc theo ID danh mục cha (gửi "null" để lấy danh mục gốc)',
		type: String,
		example: 'uuid-cua-danh-muc-cha hoặc "null"',
	})
	@ApiOkResponse({ description: 'Danh sách danh mục đã phân trang.', type: PaginatedCategoryResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({
			errorHttpStatusCode: HttpStatus.BAD_REQUEST,
			optional: true,
		})) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({
			errorHttpStatusCode: HttpStatus.BAD_REQUEST,
			optional: true,
		})) limit: number,
		@Query('search') search?: string,
		@Query('parentId') parentId?: string, // 'null' sẽ được xử lý trong service
	): Promise<PaginatedCategoryResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.categoriesService.findAll(page, safeLimit, search, parentId);
	}

	@Get(':idOrSlug')
	@ApiOperation({ summary: 'Lấy thông tin chi tiết một danh mục bằng ID hoặc Slug' })
	@ApiParam({ name: 'idOrSlug', description: 'ID (UUID) hoặc Slug của danh mục', type: String })
	@ApiOkResponse({ description: 'Thông tin danh mục tìm thấy.', type: CategoryDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Danh mục không tìm thấy.' })
	async findOne(@Param('idOrSlug') idOrSlug: string): Promise<CategoryDto> {
		// ParseUUIDPipe có thể được dùng nếu bạn chỉ muốn chấp nhận UUID cho ID
		// Nếu chấp nhận cả slug, bạn không cần ParseUUIDPipe ở đây, service sẽ xử lý.
		return this.categoriesService.findOne(idOrSlug);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật thông tin một danh mục hiện có' })
	@ApiParam({ name: 'id', description: 'ID của danh mục cần cập nhật (UUID)', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateCategoryDto })
	@ApiOkResponse({ description: 'Danh mục đã được cập nhật thành công.', type: CategoryDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Danh mục không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug được cập nhật đã tồn tại.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu đầu vào không hợp lệ.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateCategoryDto: UpdateCategoryDto,
	): Promise<CategoryDto> {
		return this.categoriesService.update(id, updateCategoryDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một danh mục' })
	@ApiParam({ name: 'id', description: 'ID của danh mục cần xóa (UUID)', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Danh mục đã được xóa thành công.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Danh mục không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Không thể xóa danh mục (ví dụ: có danh mục con).' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.categoriesService.remove(id);
	}
}
