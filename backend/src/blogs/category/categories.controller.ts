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
import { BlogCategoriesService } from '@blogs-categories/categories.service';
import { CreateBlogCategoryDto } from '@blogs-categories/dto/create-blog-category.dto';
import { UpdateBlogCategoryDto } from '@blogs-categories/dto/update-blog-category.dto';
import { BlogCategoryDto } from '@blogs-categories/dto/blog-category.dto';
import { PaginatedBlogCategoryResponseDto } from '@blogs-categories/dto/paginated-blog-category-response.dto';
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

@ApiTags('blogs/categories')
@Controller('blogs/categories')
export class BlogCategoriesController {
	constructor(private readonly categoriesService: BlogCategoriesService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một danh mục blog mới' })
	@ApiBody({ type: CreateBlogCategoryDto })
	@ApiCreatedResponse({ description: 'Danh mục blog đã được tạo.', type: BlogCategoryDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug danh mục đã tồn tại.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ.' })
	async create(@Body() createDto: CreateBlogCategoryDto): Promise<BlogCategoryDto> {
		return this.categoriesService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách danh mục blog' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'search', required: false, type: String })
	@ApiQuery({
		name: 'parentId',
		required: false,
		description: 'Lọc theo ID danh mục cha (gửi "null" để lấy danh mục gốc)',
		type: String,
	})
	@ApiOkResponse({ type: PaginatedBlogCategoryResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('search') search?: string,
		@Query('parentId') parentId?: string,
	): Promise<PaginatedBlogCategoryResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.categoriesService.findAll(page, safeLimit, search, parentId);
	}

	@Get(':idOrSlug')
	@ApiOperation({ summary: 'Lấy một danh mục blog bằng ID hoặc Slug' })
	@ApiParam({ name: 'idOrSlug', type: String })
	@ApiOkResponse({ type: BlogCategoryDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Danh mục không tìm thấy.' })
	async findOne(@Param('idOrSlug') idOrSlug: string): Promise<BlogCategoryDto> {
		return this.categoriesService.findOne(idOrSlug);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một danh mục blog' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateBlogCategoryDto })
	@ApiOkResponse({ type: BlogCategoryDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Danh mục không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug cập nhật đã tồn tại.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdateBlogCategoryDto,
	): Promise<BlogCategoryDto> {
		return this.categoriesService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một danh mục blog' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Danh mục đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Danh mục không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Không thể xóa danh mục (ví dụ: có danh mục con).' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.categoriesService.remove(id);
	}
}
