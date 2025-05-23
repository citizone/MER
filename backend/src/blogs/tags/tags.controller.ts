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
import { BlogTagsService } from '@blogs-tags/tags.service';
import { CreateBlogTagDto } from '@blogs-tags/dto/create-blog-tag.dto';
import { UpdateBlogTagDto } from '@blogs-tags/dto/update-blog-tag.dto';
import { BlogTagDto } from '@blogs-tags/dto/blog-tag.dto';
import { PaginatedBlogTagResponseDto } from '@blogs-tags/dto/paginated-blog-tag-response.dto';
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

@ApiTags('blogs/tags')
@Controller('blogs/tags')
export class BlogTagsController {
	constructor(private readonly tagsService: BlogTagsService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một thẻ blog mới' })
	@ApiBody({ type: CreateBlogTagDto })
	@ApiCreatedResponse({ description: 'Thẻ blog đã được tạo.', type: BlogTagDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug thẻ đã tồn tại.' })
	async create(@Body() createDto: CreateBlogTagDto): Promise<BlogTagDto> {
		return this.tagsService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách thẻ blog' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'search', required: false, type: String })
	@ApiOkResponse({ type: PaginatedBlogTagResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('search') search?: string,
	): Promise<PaginatedBlogTagResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.tagsService.findAll(page, safeLimit, search);
	}

	@Get(':idOrSlug')
	@ApiOperation({ summary: 'Lấy một thẻ blog bằng ID hoặc Slug' })
	@ApiParam({ name: 'idOrSlug', type: String })
	@ApiOkResponse({ type: BlogTagDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Thẻ không tìm thấy.' })
	async findOne(@Param('idOrSlug') idOrSlug: string): Promise<BlogTagDto> {
		return this.tagsService.findOne(idOrSlug);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một thẻ blog' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateBlogTagDto })
	@ApiOkResponse({ type: BlogTagDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Thẻ không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug cập nhật đã tồn tại.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdateBlogTagDto,
	): Promise<BlogTagDto> {
		return this.tagsService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một thẻ blog' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Thẻ đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Thẻ không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.tagsService.remove(id);
	}
}
