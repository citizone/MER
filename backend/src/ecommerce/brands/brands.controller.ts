import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseBoolPipe,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { BrandsService } from '@ecommerce-brands/brands.service';
import { CreateBrandDto } from '@ecommerce-brands/dto/create-brand.dto';
import { UpdateBrandDto } from '@ecommerce-brands/dto/update-brand.dto';
import { BrandDto } from '@ecommerce-brands/dto/brand.dto';
import { PaginatedBrandResponseDto } from '@ecommerce-brands/dto/paginated-brand-response.dto';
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

@ApiTags('ecommerce/brands')
@Controller('ecommerce/brands')
export class BrandsController {
	constructor(private readonly brandsService: BrandsService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một thương hiệu mới' })
	@ApiBody({ type: CreateBrandDto })
	@ApiCreatedResponse({ description: 'Thương hiệu đã được tạo.', type: BrandDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug thương hiệu đã tồn tại.' })
	async create(@Body() createDto: CreateBrandDto): Promise<BrandDto> {
		return this.brandsService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách thương hiệu' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'search', required: false, type: String })
	@ApiQuery({ name: 'isActive', required: false, type: Boolean })
	@ApiOkResponse({ type: PaginatedBrandResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('search') search?: string,
		@Query('isActive', new ParseBoolPipe({ optional: true })) isActive?: boolean,
	): Promise<PaginatedBrandResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.brandsService.findAll(page, safeLimit, search, isActive);
	}

	@Get(':idOrSlug')
	@ApiOperation({ summary: 'Lấy một thương hiệu bằng ID hoặc Slug' })
	@ApiParam({ name: 'idOrSlug', type: String })
	@ApiOkResponse({ type: BrandDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Thương hiệu không tìm thấy.' })
	async findOne(@Param('idOrSlug') idOrSlug: string): Promise<BrandDto> {
		return this.brandsService.findOne(idOrSlug);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một thương hiệu' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateBrandDto })
	@ApiOkResponse({ type: BrandDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Thương hiệu không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug cập nhật đã tồn tại.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdateBrandDto,
	): Promise<BrandDto> {
		return this.brandsService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một thương hiệu' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Thương hiệu đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Thương hiệu không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.brandsService.remove(id);
	}
}
