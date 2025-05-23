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
import { ReviewsService } from '@ecommerce-reviews/reviews.service';
import { CreateReviewDto, ReviewStatus } from '@ecommerce-reviews/dto/create-review.dto';
import { UpdateReviewDto } from '@ecommerce-reviews/dto/update-review.dto';
import { ReviewDto } from '@ecommerce-reviews/dto/review.dto';
import { PaginatedReviewResponseDto } from '@ecommerce-reviews/dto/paginated-review-response.dto';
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

@ApiTags('ecommerce/reviews')
@Controller('ecommerce/reviews')
export class ReviewsController {
	constructor(private readonly reviewsService: ReviewsService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một đánh giá mới cho sản phẩm' })
	@ApiBody({ type: CreateReviewDto })
	@ApiCreatedResponse({ description: 'Đánh giá đã được tạo thành công.', type: ReviewDto })
	@ApiResponse({
		status: HttpStatus.BAD_REQUEST,
		description: 'Dữ liệu không hợp lệ (ví dụ: productId không tồn tại).',
	})
	@ApiResponse({
		status: HttpStatus.CONFLICT,
		description: 'Người dùng đã đánh giá sản phẩm này rồi (nếu có logic đó).',
	})
	async create(@Body() createDto: CreateReviewDto): Promise<ReviewDto> {
		return this.reviewsService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách đánh giá' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'productId', required: false, type: String, format: 'uuid', description: 'Lọc theo ID sản phẩm' })
	@ApiQuery({ name: 'userId', required: false, type: String, format: 'uuid', description: 'Lọc theo ID người dùng' })
	@ApiQuery({ name: 'status', required: false, enum: ReviewStatus, description: 'Lọc theo trạng thái đánh giá' })
	@ApiQuery({
		name: 'minRating',
		required: false,
		type: Number,
		description: 'Lọc theo điểm đánh giá tối thiểu (1-5)',
	})
	@ApiOkResponse({ type: PaginatedReviewResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('productId') productId?: string,
		@Query('userId') userId?: string,
		@Query('status') status?: ReviewStatus,
		@Query('minRating', new ParseIntPipe({ optional: true })) minRating?: number,
	): Promise<PaginatedReviewResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.reviewsService.findAll(page, safeLimit, productId, userId, status, minRating);
	}

	@Get(':id')
	@ApiOperation({ summary: 'Lấy một đánh giá bằng ID' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiOkResponse({ type: ReviewDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Đánh giá không tìm thấy.' })
	async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ReviewDto> {
		return this.reviewsService.findOne(id);
	}

	@Patch(':id')
	// (Nâng cao) Thêm Guard để chỉ Admin hoặc chủ sở hữu đánh giá mới được update
	@ApiOperation({ summary: 'Cập nhật một đánh giá (thường do Admin hoặc chủ sở hữu)' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateReviewDto })
	@ApiOkResponse({ type: ReviewDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Đánh giá không tìm thấy.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdateReviewDto,
	): Promise<ReviewDto> {
		return this.reviewsService.update(id, updateDto);
	}

	@Delete(':id')
	// (Nâng cao) Thêm Guard để chỉ Admin hoặc chủ sở hữu đánh giá mới được xóa
	@ApiOperation({ summary: 'Xóa một đánh giá (thường do Admin hoặc chủ sở hữu)' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Đánh giá đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Đánh giá không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.reviewsService.remove(id);
	}
}
