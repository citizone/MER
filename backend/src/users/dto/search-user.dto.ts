import { IsEnum, IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SearchUserDto {
	@ApiProperty({
		description: 'Partial or full name to search for (case-insensitive)',
		example: 'John',
		required: false,
	})
	@IsString()
	@IsOptional()
	name?: string;

	@ApiProperty({
		description: 'Partial or full email to search for (case-insensitive)',
		example: 'example.com',
		required: false,
	})
	@IsString()
	@IsOptional()
	email?: string;

	@ApiProperty({
		description: 'Field to sort by',
		example: 'name',
		enum: ['name', 'email'],
		required: false,
	})
	@IsString()
	@IsOptional()
	@IsIn(['name', 'email'])
	sortBy?: string;

	@ApiProperty({
		description: 'Sort order (ascending or descending)',
		example: 'asc',
		enum: ['asc', 'desc'],
		required: false,
	})
	@IsEnum(['asc', 'desc'])
	@IsOptional()
	sortOrder?: 'asc' | 'desc';

	@ApiProperty({
		description: 'Page number for pagination',
		example: 1,
		required: false,
		minimum: 1,
	})
	@IsInt()
	@Min(1)
	@IsOptional()
	page?: number;

	@ApiProperty({
		description: 'Number of results per page',
		example: 10,
		required: false,
		minimum: 1,
	})
	@IsInt()
	@Min(1)
	@IsOptional()
	limit?: number;
}