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
import { PermissionsService } from '@users-mer/permission/permission.service';
import { CreatePermissionDto } from '@users-mer/permission/dto/create-permission.dto';
import { UpdatePermissionDto } from '@users-mer/permission/dto/update-permission.dto';
import { PermissionDto } from '@users-mer/permission/dto/permission.dto';
import { PaginatedPermissionResponseDto } from './dto/paginated-permission-response.dto';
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

@ApiTags('permissions')
@Controller('permissions')
export class PermissionsController {
	constructor(private readonly permissionsService: PermissionsService) {
	}

	@Post()
	@ApiOperation({ summary: 'Tạo một quyền mới' })
	@ApiBody({ type: CreatePermissionDto })
	@ApiCreatedResponse({ description: 'Quyền đã được tạo.', type: PermissionDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Khóa (key) hoặc tên quyền đã tồn tại.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dữ liệu không hợp lệ.' })
	async create(@Body() createDto: CreatePermissionDto): Promise<PermissionDto> {
		return this.permissionsService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Lấy danh sách quyền' })
	@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
	@ApiQuery({ name: 'search', required: false, type: String, description: 'Tìm kiếm theo tên, khóa, mô tả' })
	@ApiQuery({ name: 'group', required: false, type: String, description: 'Lọc theo nhóm quyền' })
	@ApiOkResponse({ type: PaginatedPermissionResponseDto })
	async findAll(
		@Query('page', new DefaultValuePipe(1), new ParseIntPipe({ optional: true })) page: number,
		@Query('limit', new DefaultValuePipe(10), new ParseIntPipe({ optional: true })) limit: number,
		@Query('search') search?: string,
		@Query('group') group?: string,
	): Promise<PaginatedPermissionResponseDto> {
		const safeLimit = Math.min(limit, 100);
		return this.permissionsService.findAll(page, safeLimit, search, group);
	}

	@Get(':idOrKey')
	@ApiOperation({ summary: 'Lấy một quyền bằng ID hoặc Khóa (Key)' })
	@ApiParam({ name: 'idOrKey', type: String, description: 'ID (UUID) hoặc Khóa (key) của quyền' })
	@ApiOkResponse({ type: PermissionDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Quyền không tìm thấy.' })
	async findOne(@Param('idOrKey') idOrKey: string): Promise<PermissionDto> {
		return this.permissionsService.findOne(idOrKey);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Cập nhật một quyền' })
	@ApiParam({ name: 'id', type: String, format: 'uuid', description: 'ID của quyền cần cập nhật' })
	@ApiBody({ type: UpdatePermissionDto })
	@ApiOkResponse({ type: PermissionDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Quyền không tìm thấy.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Tên quyền cập nhật đã tồn tại.' })
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdatePermissionDto,
	): Promise<PermissionDto> {
		return this.permissionsService.update(id, updateDto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Xóa một quyền' })
	@ApiParam({ name: 'id', type: String, format: 'uuid' })
	@ApiNoContentResponse({ description: 'Quyền đã được xóa.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Quyền không tìm thấy.' })
	// @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Không thể xóa quyền (ví dụ: đang được role sử dụng).' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.permissionsService.remove(id);
	}
}
