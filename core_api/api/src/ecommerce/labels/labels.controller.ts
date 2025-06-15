import {
	Controller, Get, Post, Body, Patch, Param, Delete, HttpCode,
	HttpStatus, Query, DefaultValuePipe, ParseIntPipe, ParseUUIDPipe, ParseBoolPipe,
} from '@nestjs/common';
import { LabelsService } from '@ecommerce-labels/labels.service';
import { CreateLabelDto } from '@ecommerce-labels/dto/create-label.dto';
import { UpdateLabelDto } from '@ecommerce-labels/dto/update-label.dto';
import { LabelDto } from '@ecommerce-labels/dto/label.dto';
import { PaginatedLabelResponseDto } from '@ecommerce-labels/dto/paginated-label-response.dto';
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

@ApiTags('ecommerce/labels')
@Controller('ecommerce/labels')
export class LabelsController {
	constructor(private readonly labelsService: LabelsService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một nhãn sản phẩm mới' })
	@ApiBody({ type: CreateLabelDto })
	@ApiCreatedResponse({ description: 'Nhãn đã được tạo.', type: LabelDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug nhãn đã tồn tại.' })
	async create(@Body() createDto: CreateLabelDto): Promise<LabelDto> {
		return this.labelsService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách nhãn sản phẩm' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'search', required: false, type: String })
	@ApiQuery({ name: 'isActive', required: false, type: Boolean })
	@ApiOkResponse({ type: PaginatedLabelResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('search') search?: string,
		@Query('isActive', new ParseBoolPipe({ optional: true })) isActive?: boolean,
	): Promise<PaginatedLabelResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.labelsService.findAll(page, safeLimit, search, isActive);
	}

	@Get(':idOrSlug')
	@ApiOperation({ summary: 'Lấy một nhãn bằng ID hoặc Slug' })
	@ApiParam({ name: 'idOrSlug', type: String })
	@ApiOkResponse({ type: LabelDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Nhãn không tìm thấy.' })
	async findOne(@Param('idOrSlug') idOrSlug: string): Promise<LabelDto> {
		return this.labelsService.findOne(idOrSlug);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một nhãn' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateLabelDto })
	@ApiOkResponse({ type: LabelDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Nhãn không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc slug cập nhật đã tồn tại.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdateLabelDto,
	): Promise<LabelDto> {
		return this.labelsService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một nhãn' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Nhãn đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Nhãn không tìm thấy.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.labelsService.remove(id);
	}
}
