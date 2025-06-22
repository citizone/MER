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
	Patch,
	Post,
	Query,
} from '@nestjs/common';
import { RolesService } from '@users-mer/roles/roles.service';
import { CreateRoleDto } from '@users-mer/roles/dto/create-role.dto';
import { UpdateRoleDto } from '@users-mer/roles/dto/update-role.dto';
import { RoleDto } from '@users-mer/roles/dto/role.dto';
import { ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { RolePaginatedDto } from '@users-mer/roles/dto/role-paginated.dto';

@ApiTags('roles')
@Controller('roles')
export class RolesController {
	constructor(private readonly rolesService: RolesService) {}

	@Post()
	@ApiOperation({ summary: 'Create a new role' })
	@ApiBody({ type: CreateRoleDto })
	@ApiResponse({ status: HttpStatus.CREATED, description: 'Role created.', type: RoleDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Role key already exists.' })
	async create(@Body() createRoleDto: CreateRoleDto): Promise<RoleDto> {
		return this.rolesService.create(createRoleDto);
	}

	@Get()
	@ApiOperation({ summary: 'Get all roles with pagination' })
	@ApiQuery({ name: 'page', required: false, description: 'Page number', type: Number, example: 1 })
	@ApiQuery({ name: 'limit', required: false, description: 'Number of items per page', type: Number, example: 10 })
	@ApiResponse({
		status: HttpStatus.OK,
		description: 'List of roles with pagination.',
		type: RolePaginatedDto,
	})
	async findAll(
		@Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
		@Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
	): Promise<RolePaginatedDto> {
		const actualLimit = Math.min(limit, 100);
		return this.rolesService.findAll({ page, limit: actualLimit });
	}

	@Patch(':key')
	@ApiOperation({ summary: 'Update a role' })
	@ApiParam({ name: 'key', description: 'The key of the role to update', type: String })
	@ApiBody({ type: UpdateRoleDto })
	@ApiResponse({ status: HttpStatus.OK, description: 'Role updated.', type: RoleDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Role not found.' })
	async update(@Param('key') key: string, @Body() updateRoleDto: UpdateRoleDto): Promise<RoleDto> {
		return this.rolesService.update(key, updateRoleDto);
	}

	@Delete(':key')
	@ApiOperation({ summary: 'Delete a role' })
	@ApiParam({ name: 'key', description: 'The key of the role to delete', type: String })
	@ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Role deleted.' })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Role not found.' })
	@HttpCode(HttpStatus.NO_CONTENT)
	async remove(@Param('key') key: string): Promise<void> {
		return this.rolesService.remove(key);
	}
}