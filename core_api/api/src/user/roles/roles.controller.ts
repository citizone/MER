import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { RolesService } from '@users-mer/roles/roles.service';
import { CreateRoleDto } from '@users-mer/roles/dto/create-role.dto';
import { UpdateRoleDto } from '@users-mer/roles/dto/update-role.dto';
import { RoleDto } from '@users-mer/roles/dto/role.dto';
import { ApiBody, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('roles')
@Controller('roles')
export class RolesController {
	constructor(private readonly rolesService: RolesService) {
	}

	@Post()
	@ApiOperation({ summary: 'Create a new role' })
	@ApiBody({ type: CreateRoleDto })
	@ApiResponse({ status: HttpStatus.CREATED, description: 'Role created.', type: RoleDto })
	@ApiResponse({ status: HttpStatus.CONFLICT, description: 'Role key already exists.' })
	async create(@Body() createRoleDto: CreateRoleDto): Promise<RoleDto> {
		return this.rolesService.create(createRoleDto);
	}

	@Get()
	@ApiOperation({ summary: 'Get all roles' })
	@ApiResponse({ status: HttpStatus.OK, description: 'List of roles.', type: [RoleDto] })
	async findAll(): Promise<RoleDto[]> {
		return this.rolesService.findAll();
	}

	@Get(':key')
	@ApiOperation({ summary: 'Get a role by key' })
	@ApiParam({ name: 'key', description: 'The key of the role', type: String })
	@ApiResponse({ status: HttpStatus.OK, description: 'Role found.', type: RoleDto })
	@ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Role not found.' })
	async findOne(@Param('key') key: string): Promise<RoleDto> {
		return this.rolesService.findOne(key);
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