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
import { PostsService } from '@blogs-posts/posts.service';
import { CreatePostDto, PostStatus } from '@blogs-posts/dto/create-post.dto';
import { UpdatePostDto } from '@blogs-posts/dto/update-post.dto';
import { PostDto } from '@blogs-posts/dto/post.dto';
import { PaginatedPostResponseDto } from '@blogs-posts/dto/paginated-post-response.dto';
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

@ApiTags('blogs/posts')
@Controller('blogs/posts')
export class PostsController {
	constructor(private readonly postsService: PostsService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một bài viết blog mới' })
	@ApiBody({ type: CreatePostDto })
	@ApiCreatedResponse({ description: 'Bài viết đã được tạo.', type: PostDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Slug bài viết đã tồn tại.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ.' })
	async create(@Body() createDto: CreatePostDto): Promise<PostDto> {
		return this.postsService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách bài viết blog' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'search', required: false, type: String })
	@ApiQuery({
		name: 'categoryId',
		required: false,
		type: String,
		format: 'uuid',
		description: 'Lọc theo ID danh mục',
	})
	@ApiQuery({ name: 'tagId', required: false, type: String, format: 'uuid', description: 'Lọc theo ID thẻ' })
	@ApiQuery({ name: 'authorId', required: false, type: String, format: 'uuid', description: 'Lọc theo ID tác giả' })
	@ApiQuery({ name: 'status', required: false, enum: PostStatus, description: 'Lọc theo trạng thái bài viết' })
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
	@ApiOkResponse({ type: PaginatedPostResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
		@Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
		@Query('search') search?: string,
		@Query('categoryId', new ParseUUIDPipe({ optional: true, version: '4' })) categoryId?: string,
		@Query('tagId', new ParseUUIDPipe({ optional: true, version: '4' })) tagId?: string,
		@Query('authorId', new ParseUUIDPipe({ optional: true, version: '4' })) authorId?: string,
		@Query('status') status?: PostStatus,
		@Query('sortBy', new DefaultValuePipe('createdAt')) sortBy?: string, // Validated in service
		@Query('sortOrder', new DefaultValuePipe('desc')) sortOrder?: 'asc' | 'desc',
	): Promise<PaginatedPostResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.postsService.findAll(page, safeLimit, search, categoryId, tagId, authorId, status, sortBy, sortOrder);
	}

	@Get(':idOrSlug')
	@ApiOperation({ summary: 'Lấy một bài viết bằng ID hoặc Slug' })
	@ApiParam({ name: 'idOrSlug', type: String, description: 'ID (định dạng UUID) hoặc slug của bài viết' })
	@ApiOkResponse({ type: PostDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Bài viết không tìm thấy.' })
	async findOne(@Param('idOrSlug') idOrSlug: string): Promise<PostDto> {
		return this.postsService.findOne(idOrSlug);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một bài viết' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdatePostDto })
	@ApiOkResponse({ type: PostDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Bài viết không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Slug cập nhật đã tồn tại.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdatePostDto,
	): Promise<PostDto> {
		return this.postsService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một bài viết' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Bài viết đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Bài viết không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.postsService.remove(id);
	}
}
