import {
	Controller,
	Get,
	Post,
	Body,
	Patch,
	Param,
	Delete,
	HttpCode,
	HttpStatus,
	Query,
	DefaultValuePipe,
	ParseIntPipe,
	ParseUUIDPipe,
} from '@nestjs/common';
import { AttributesService } from './attributes.service';
import { CreateAttributeDto } from './dto/create-attribute.dto';
import { UpdateAttributeDto } from './dto/update-attribute.dto';
import { AttributeDto } from './dto/attribute.dto';
import { PaginatedAttributeResponseDto } from './dto/paginated-attribute-response.dto';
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

@ApiTags('ecommerce/attributes')
@Controller('ecommerce/attributes')
export class AttributesController {
	constructor(private readonly attributesService: AttributesService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một định nghĩa thuộc tính mới' })
	@ApiBody({ type: CreateAttributeDto })
	@ApiCreatedResponse({ description: 'Thuộc tính đã được tạo thành công.', type: AttributeDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên hoặc khóa (key) thuộc tính đã tồn tại.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu đầu vào không hợp lệ.' })
	async create(@Body() createAttributeDto: CreateAttributeDto): Promise<AttributeDto> {
		return this.attributesService.create(createAttributeDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách tất cả định nghĩa thuộc tính' })
	@ApiQuery({ name: 'page', required: false, description: 'Số trang (mặc định: 1)', type: Number, example: 1 })
	@ApiQuery({
		name: 'limit',
		required: false,
		description: 'Số lượng thuộc tính mỗi trang (mặc định: 10, tối đa: 100)',
		type: Number,
		example: 10,
	})
	@ApiQuery({
		name: 'search',
		required: false,
		description: 'Từ khóa tìm kiếm (trong tên, khóa, mô tả)',
		type: String,
	})
	@ApiOkResponse({ description: 'Danh sách thuộc tính đã phân trang.', type: PaginatedAttributeResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({
			errorHttpStatusCode: HttpStatus.BAD_REQUEST,
			optional: true,
		})) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({
			errorHttpStatusCode: HttpStatus.BAD_REQUEST,
			optional: true,
		})) limit: number,
		@Query('search') search?: string,
	): Promise<PaginatedAttributeResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.attributesService.findAll(page, safeLimit, search);
	}

	@Get(':idOrKey')
	@ApiOperation({ summary: 'Lấy thông tin chi tiết một thuộc tính bằng ID hoặc Khóa (Key)' })
	@ApiParam({ name: 'idOrKey', description: 'ID (UUID) hoặc Khóa (key) của thuộc tính', type: String })
	@ApiOkResponse({ description: 'Thông tin thuộc tính tìm thấy.', type: AttributeDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Thuộc tính không tìm thấy.' })
	async findOne(@Param('idOrKey') idOrKey: string): Promise<AttributeDto> {
		return this.attributesService.findOne(idOrKey);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật thông tin một thuộc tính hiện có (chỉ cho phép cập nhật tên, mô tả)' })
	@ApiParam({ name: 'id', description: 'ID của thuộc tính cần cập nhật (UUID)', type: String, format: 'uuid' })
	@ApiBody({ type: UpdateAttributeDto })
	@ApiOkResponse({ description: 'Thuộc tính đã được cập nhật thành công.', type: AttributeDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Thuộc tính không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên thuộc tính được cập nhật đã tồn tại.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu đầu vào không hợp lệ.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateAttributeDto: UpdateAttributeDto,
	): Promise<AttributeDto> {
		return this.attributesService.update(id, updateAttributeDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một định nghĩa thuộc tính' })
	@ApiParam({ name: 'id', description: 'ID của thuộc tính cần xóa (UUID)', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Thuộc tính đã được xóa thành công.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Thuộc tính không tìm thấy.' })
	// @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Không thể xóa thuộc tính (ví dụ: đang được sản phẩm sử dụng).' }) // Sẽ thêm nếu có logic kiểm tra
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.attributesService.remove(id);
	}
}
