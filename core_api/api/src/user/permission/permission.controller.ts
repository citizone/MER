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
import { PermissionsService } from '@users-mer/permission/permission.service';
import { CreatePermissionDto } from '@users-mer/permission/dto/create-permission.dto';
import { UpdatePermissionDto } from '@users-mer/permission/dto/update-permission.dto';
import { PermissionDto } from '@users-mer/permission/dto/permission.dto';
import { PaginatedPermissionResponseDto } from '@users-mer/permission/dto/paginated-permission-response.dto';
import { FindAllPermissionsDto } from '@users-mer/permission/dto/find-all-permissions.dto';

// --- Constants for pagination ---
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;
const DEFAULT_SORT_BY = 'createdAt';
const DEFAULT_SORT_ORDER = 'desc';

@ApiTags('permissions')
@Controller('permissions')
export class PermissionsController {
	constructor(private readonly permissionsService: PermissionsService) {}

	@Post()
	@ApiOperation({ summary: 'Create a new permission' })
	@ApiBody({ type: CreatePermissionDto })
	@ApiCreatedResponse({ description: 'Permission has been successfully created.', type: PermissionDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Key or permission name already exists.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid input data.' })
	create(@Body() createDto: CreatePermissionDto): Promise<PermissionDto> {
		return this.permissionsService.create(createDto);
	}

	@Get()
	@ApiOperation({ summary: 'Get a paginated list of permissions' })
	@ApiQuery({ name: 'page', required: false, type: Number, description: `Page number, default: ${DEFAULT_PAGE}` })
	@ApiQuery({ name: 'limit', required: false, type: Number, description: `Items per page, default: ${DEFAULT_LIMIT}, max: ${MAX_LIMIT}` })
	@ApiQuery({ name: 'search', required: false, type: String, description: 'Search by name, key, or description' })
	@ApiQuery({ name: 'group', required: false, type: String, description: 'Filter by permission group' })
	@ApiQuery({ name: 'sortBy', required: false, type: String, description: `Sort by field. Default: ${DEFAULT_SORT_BY}` })
	@ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'], description: `Sort order. Default: ${DEFAULT_SORT_ORDER}` })
	@ApiOkResponse({
		description: 'A paginated list of permissions.',
		type: PaginatedPermissionResponseDto,
	})
	async findAll(
		@Query('page', new DefaultValuePipe(DEFAULT_PAGE), ParseIntPipe) page: number,
		@Query('limit', new DefaultValuePipe(DEFAULT_LIMIT), ParseIntPipe) limit: number,
		@Query('search') search?: string,
		@Query('group') group?: string,
		@Query('sortBy', new DefaultValuePipe(DEFAULT_SORT_BY)) sortBy?: string,
		@Query('sortOrder', new DefaultValuePipe(DEFAULT_SORT_ORDER)) sortOrderInput?: 'asc' | 'desc',
	): Promise<PaginatedPermissionResponseDto> {
		// OPTIMIZATION: Validate and sanitize input at the controller level.
		const safeLimit = Math.min(Math.max(limit, 1), MAX_LIMIT);
		const sortOrder = sortOrderInput?.toLowerCase() === 'asc' ? 'asc' : 'desc';

		// OPTIMIZATION: Group parameters into a single DTO for the service layer.
		// This creates a clear contract between the controller and the service.
		const options: FindAllPermissionsDto = {
			page,
			limit: safeLimit,
			search,
			group,
			sortBy,
			sortOrder,
		};
		let serviceResult: Awaited<{
			data: PermissionDto[];
			meta: { totalItems: number; page: number; limit: number; totalPages: number; status: string | number }
		}>;
		[serviceResult] = await Promise.all([this.permissionsService.findAll(options)]);

		// OPTIMIZATION: Map the service result to the API response DTO.
		// This decouples the API response structure from the internal service structure.
		return {
			data: serviceResult.data,
			meta: {
				totalItems: serviceResult.meta.totalItems,
				itemCount: serviceResult.data.length, // Number of items in the current page
				itemsPerPage: serviceResult.meta.limit,
				totalPages: serviceResult.meta.totalPages,
				currentPage: serviceResult.meta.page,
				status: '200'
			},
		};
	}

	@Get(':idOrKey')
	@ApiOperation({ summary: 'Get a single permission by its ID or key' })
	@ApiParam({ name: 'idOrKey', type: String, description: 'The ID (UUID) or unique key of the permission' })
	@ApiOkResponse({ type: PermissionDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Permission not found.' })
	findOne(@Param('idOrKey') idOrKey: string): Promise<PermissionDto> {
		return this.permissionsService.findOne(idOrKey);
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Update a permission by ID' })
	@ApiParam({ name: 'id', type: String, format: 'uuid', description: 'The ID of the permission to update' })
	@ApiBody({ type: UpdatePermissionDto })
	@ApiOkResponse({ type: PermissionDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Permission not found.' })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Updated permission name or key already exists.' })
	@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid input data.' })
	update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() updateDto: UpdatePermissionDto,
	): Promise<PermissionDto> {
		return this.permissionsService.update(id, updateDto);
	}

	@Delete(':id')
	@HttpCode(HttpStatus.NO_CONTENT)
	@ApiOperation({ summary: 'Delete a permission by ID' })
	@ApiParam({ name: 'id', type: String, format: 'uuid', description: 'The ID of the permission to delete' })
	@ApiNoContentResponse({ description: 'Permission has been successfully deleted.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Permission not found.' })
	remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
		return this.permissionsService.remove(id);
	}
}