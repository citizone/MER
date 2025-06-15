import {
	Controller, Get, Post, Body, Patch, Param, Delete, HttpCode,
	HttpStatus, Query, DefaultValuePipe, ParseIntPipe, ParseUUIDPipe, ParseBoolPipe,
} from '@nestjs/common';
import { TopicItemsService } from '@topics-topics/items.service';
import { CreateTopicItemDto, TopicItemStatus } from '@topics-topics/dto/create-topic-item.dto';
import { UpdateTopicItemDto } from '@topics-topics/dto/update-topic-item.dto';
import { TopicItemDto } from '@topics-topics/dto/topic-item.dto';
import { PaginatedTopicItemResponseDto } from '@topics-topics/dto/paginated-topic-item-response.dto';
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

@ApiTags('topics/items')
@Controller('topics/items')
export class TopicItemsController {
	constructor(private readonly itemsService: TopicItemsService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một mục chủ đề/bài viết mới' })
	@ApiBody({ type: CreateTopicItemDto })
	@ApiCreatedResponse({ description: 'Mục chủ đề đã được tạo.', type: TopicItemDto })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ.' })
	async create(@Body() createDto: CreateTopicItemDto): Promise<TopicItemDto> {
		return this.itemsService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách mục chủ đề' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'search', required: false, type: String })
	@ApiQuery({
		name: 'topicCategoryId',
		required: false,
		type: String,
		format: 'uuid',
		description: 'Lọc theo ID danh mục chủ đề',
	})
	@ApiQuery({ name: 'authorId', required: false, type: String, format: 'uuid', description: 'Lọc theo ID tác giả' })
	@ApiQuery({ name: 'status', required: false, enum: TopicItemStatus, description: 'Lọc theo trạng thái' })
	@ApiQuery({ name: 'isFeatured', required: false, type: Boolean, description: 'Lọc các mục nổi bật' })
	@ApiQuery({
		name: 'sortBy',
		required: false,
		type: String,
		example: 'createdAt',
		description: 'Sắp xếp theo trường',
	})
	@ApiQuery({
		name: 'sortOrder',
		required: false,
		enum: ['asc', 'desc'],
		example: 'desc',
		description: 'Thứ tự sắp xếp',
	})
	@ApiOkResponse({ type: PaginatedTopicItemResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('search') search?: string,
		@Query('topicCategoryId') topicCategoryId?: string,
		@Query('authorId') authorId?: string,
		@Query('status') status?: TopicItemStatus,
		@Query('isFeatured', new ParseBoolPipe({ optional: true })) isFeatured?: boolean,
		@Query('sortBy', new DefaultValuePipe('createdAt')) sortBy?: string,
		@Query('sortOrder', new DefaultValuePipe('desc')) sortOrder?: 'asc' | 'desc',
	): Promise<PaginatedTopicItemResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.itemsService.findAll(page, safeLimit, search, topicCategoryId, authorId, status, isFeatured, sortBy, sortOrder);
	}

	@Get(':idOrSlug')
	@ApiOperation({ summary: 'Lấy một mục chủ đề bằng ID hoặc Slug' })
	@ApiParam({ name: 'idOrSlug', type: String })
	@ApiOkResponse({ type: TopicItemDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Mục chủ đề không tìm thấy.' })
	async findOne(@Param('idOrSlug') idOrSlug: string): Promise<TopicItemDto> {
		return this.itemsService.findOne(idOrSlug);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một mục chủ đề' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateTopicItemDto })
	@ApiOkResponse({ type: TopicItemDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Mục chủ đề không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Slug cập nhật đã tồn tại.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdateTopicItemDto,
	): Promise<TopicItemDto> {
		return this.itemsService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một mục chủ đề' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Mục chủ đề đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Mục chủ đề không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.itemsService.remove(id);
	}
}
