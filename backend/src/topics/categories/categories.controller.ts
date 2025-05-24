import {
	Controller, Get, Post, Body, Patch, Param, Delete, HttpCode,
	HttpStatus, Query, DefaultValuePipe, ParseIntPipe, ParseUUIDPipe,
} from '@nestjs/common';
import { TopicCategoriesService } from '@topics-topics-category/categories.service';
import { CreateTopicCategoryDto } from '@topics-topics-category/dto/create-topic-category.dto';
import { UpdateTopicCategoryDto } from '@topics-topics-category/dto/update-topic-category.dto';
import { TopicCategoryDto } from '@topics-topics-category/dto/topic-category.dto';
import { PaginatedTopicCategoryResponseDto } from '@topics-topics-category/dto/paginated-topic-category-response.dto';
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

@ApiTags('topics/categories')
@Controller('topics/categories')
export class TopicCategoriesController {
	constructor(private readonly categoriesService: TopicCategoriesService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một danh mục chủ đề mới' })
	@ApiBody({ type: CreateTopicCategoryDto })
	@ApiCreatedResponse({ description: 'Danh mục chủ đề đã được tạo.', type: TopicCategoryDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug danh mục đã tồn tại.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ.' })
	async create(@Body() createDto: CreateTopicCategoryDto): Promise<TopicCategoryDto> {
		return this.categoriesService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách danh mục chủ đề' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'search', required: false, type: String })
	@ApiQuery({
		name: 'parentId',
		required: false,
		description: 'Lọc theo ID danh mục cha (gửi "null" để lấy danh mục gốc)',
		type: String,
	})
	@ApiOkResponse({ type: PaginatedTopicCategoryResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('search') search?: string,
		@Query('parentId') parentId?: string,
	): Promise<PaginatedTopicCategoryResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.categoriesService.findAll(page, safeLimit, search, parentId);
	}

	@Get(':idOrSlug')
	@ApiOperation({ summary: 'Lấy một danh mục chủ đề bằng ID hoặc Slug' })
	@ApiParam({ name: 'idOrSlug', type: String })
	@ApiOkResponse({ type: TopicCategoryDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Danh mục chủ đề không tìm thấy.' })
	async findOne(@Param('idOrSlug') idOrSlug: string): Promise<TopicCategoryDto> {
		return this.categoriesService.findOne(idOrSlug);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một danh mục chủ đề' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateTopicCategoryDto })
	@ApiOkResponse({ type: TopicCategoryDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Danh mục chủ đề không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug cập nhật đã tồn tại.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdateTopicCategoryDto,
	): Promise<TopicCategoryDto> {
		return this.categoriesService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một danh mục chủ đề' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Danh mục chủ đề đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Danh mục chủ đề không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Không thể xóa danh mục (ví dụ: có danh mục con).' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.categoriesService.remove(id);
	}
}
