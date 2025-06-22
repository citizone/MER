// src/user/roles/dto/role-paginated.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { PaginatedDto } from '@common/dto/pagination.dto';
import { RoleDto } from './role.dto';

/**
 * Defines the paginated response structure for RoleDto.
 * This provides a concrete class that Swagger can use to generate
 * API documentation for paginated role lists.
 */
export class RolePaginatedDto extends PaginatedDto {
	@ApiProperty({
		isArray: true,
		type: RoleDto,
		description: 'The list of roles for the current page.',
	})
	data: RoleDto[];
}