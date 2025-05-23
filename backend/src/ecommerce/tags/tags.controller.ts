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
import { TagsService } from '@ecommerce-tags/tags.service';
import { CreateTagDto } from '@ecommerce-tags/dto/create-tag.dto';
import { UpdateTagDto } from '@ecommerce-tags/dto/update-tag.dto';
import { TagDto } from '@ecommerce-tags/dto/tag.dto';
import { PaginatedTagResponseDto } from '@ecommerce-tags/dto/paginated-tag-response.dto';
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

@ApiTags('ecommerce/tags')
@Controller('ecommerce/tags')
export class TagsController {
	constructor(private readonly tagsService: TagsService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một thẻ mới' })
	@ApiBody({ type: CreateTagDto })
	@ApiCreatedResponse({ description: 'Thẻ đã được tạo.', type: TagDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug thẻ đã tồn tại.' })
	async create(@Body() createDto: CreateTagDto): Promise<TagDto> {
		return this.tagsService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách thẻ' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'search', required: false, type: String })
	@ApiOkResponse({ type: PaginatedTagResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('search') search?: string,
	): Promise<PaginatedTagResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.tagsService.findAll(page, safeLimit, search);
	}

	@Get(':idOrSlug')
	@ApiOperation({ summary: 'Lấy một thẻ bằng ID hoặc Slug' })
	@ApiParam({ name: 'idOrSlug', type: String })
	@ApiOkResponse({ type: TagDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Thẻ không tìm thấy.' })
	async findOne(@Param('idOrSlug') idOrSlug: string): Promise<TagDto> {
		return this.tagsService.findOne(idOrSlug);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một thẻ' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateTagDto })
	@ApiOkResponse({ type: TagDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Thẻ không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug cập nhật đã tồn tại.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdateTagDto,
	): Promise<TagDto> {
		return this.tagsService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một thẻ' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Thẻ đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Thẻ không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.tagsService.remove(id);
	}
}
