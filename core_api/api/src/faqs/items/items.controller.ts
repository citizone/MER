import {
	Controller, Get, Post, Body, Patch, Param, Delete, HttpCode,
	HttpStatus, Query, DefaultValuePipe, ParseIntPipe, ParseUUIDPipe, ParseBoolPipe,
} from '@nestjs/common';
import { FaqItemsService } from '@faqs-items/items.service';
import { CreateFaqItemDto } from '@faqs-items/dto/create-faq-item.dto';
import { UpdateFaqItemDto } from '@faqs-items/dto/update-faq-item.dto';
import { FaqItemDto } from '@faqs-items/dto/faq-item.dto';
import { PaginatedFaqItemResponseDto } from '@faqs-items/dto/paginated-faq-item-response.dto';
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

@ApiTags('faqs/items')
@Controller('faqs/items')
export class FaqItemsController {
	constructor(private readonly faqItemsService: FaqItemsService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một FAQ item mới' })
	@ApiBody({ type: CreateFaqItemDto })
	@ApiCreatedResponse({ description: 'FAQ item đã được tạo.', type: FaqItemDto })
	@ApiResponse({
		status: HttpStatus.BAD_REQUEST,
		description: 'Dữ liệu không hợp lệ (ví dụ: faqCategoryId không tồn tại).',
	})
	async create(@Body() createDto: CreateFaqItemDto): Promise<FaqItemDto> {
		return this.faqItemsService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách FAQ items' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'search', required: false, type: String, description: 'Tìm kiếm trong câu hỏi hoặc câu trả lời' })
	@ApiQuery({
		name: 'faqCategoryId',
		required: false,
		type: String,
		format: 'uuid',
		description: 'Lọc theo ID danh mục FAQ',
	})
	@ApiQuery({ name: 'isActive', required: false, type: Boolean, description: 'Lọc theo trạng thái hoạt động' })
	@ApiOkResponse({ type: PaginatedFaqItemResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('search') search?: string,
		@Query('faqCategoryId') faqCategoryId?: string,
		@Query('isActive', new ParseBoolPipe({ optional: true })) isActive?: boolean,
	): Promise<PaginatedFaqItemResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.faqItemsService.findAll(page, safeLimit, search, faqCategoryId, isActive);
	}

	@Get(':id')
	@ApiOperation({ summary: 'Lấy một FAQ item bằng ID' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiOkResponse({ type: FaqItemDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'FAQ item không tìm thấy.' })
	async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<FaqItemDto> {
		return this.faqItemsService.findOne(id);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một FAQ item' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateFaqItemDto })
	@ApiOkResponse({ type: FaqItemDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'FAQ item không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdateFaqItemDto,
	): Promise<FaqItemDto> {
		return this.faqItemsService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một FAQ item' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'FAQ item đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'FAQ item không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.faqItemsService.remove(id);
	}
}
