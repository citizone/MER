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
import { FaqCategoriesService } from '@faqs-categories/categories.service';
import { CreateFaqCategoryDto } from '@faqs-categories/dto/create-faq-category.dto';
import { UpdateFaqCategoryDto } from '@faqs-categories/dto/update-faq-category.dto';
import { FaqCategoryDto } from '@faqs-categories/dto/faq-category.dto';
import { PaginatedFaqCategoryResponseDto } from '@faqs-categories/dto/paginated-faq-category-response.dto';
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

@ApiTags('faqs/categories')
@Controller('faqs/categories')
export class FaqCategoriesController {
	constructor(private readonly categoriesService: FaqCategoriesService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một danh mục FAQ mới' })
	@ApiBody({ type: CreateFaqCategoryDto })
	@ApiCreatedResponse({ description: 'Danh mục FAQ đã được tạo.', type: FaqCategoryDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug danh mục đã tồn tại.' })
	async create(@Body() createDto: CreateFaqCategoryDto): Promise<FaqCategoryDto> {
		return this.categoriesService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách danh mục FAQ' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1, description: 'Số trang, bắt đầu từ 1.' })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10, description: 'Số lượng mục trên mỗi trang. Tối đa 100.' })
	@ApiQuery({ name: 'search', required: false, type: String, description: 'Từ khóa tìm kiếm trong tên, slug, hoặc mô tả danh mục.' })
	@ApiOkResponse({ type: PaginatedFaqCategoryResponseDto })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Tham số `page` hoặc `limit` không hợp lệ.' })
	async findAll(
		@Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
		@Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
		@Query('search') search?: string,
	): Promise<PaginatedFaqCategoryResponseDto> {
		// Giới hạn cứng `limit` ở controller, service cũng sẽ sanitize lại.
		const effectiveLimit = Math.min(limit, 100);
		return this.categoriesService.findAll(page, effectiveLimit, search);
	}

	@Get(':idOrSlug')
	@ApiOperation({ summary: 'Lấy một danh mục FAQ bằng ID hoặc Slug' })
	@ApiParam({ name: 'idOrSlug', type: String })
	@ApiOkResponse({ type: FaqCategoryDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Danh mục FAQ không tìm thấy.' })
	async findOne(@Param('idOrSlug') idOrSlug: string): Promise<FaqCategoryDto> {
		return this.categoriesService.findOne(idOrSlug);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một danh mục FAQ' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateFaqCategoryDto })
	@ApiOkResponse({ type: FaqCategoryDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Danh mục FAQ không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug cập nhật đã tồn tại.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdateFaqCategoryDto,
	): Promise<FaqCategoryDto> {
		return this.categoriesService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một danh mục FAQ' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Danh mục FAQ đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Danh mục FAQ không tìm thấy.' })
	// @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Không thể xóa danh mục (ví dụ: có FAQ items).' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.categoriesService.remove(id);
	}
}
