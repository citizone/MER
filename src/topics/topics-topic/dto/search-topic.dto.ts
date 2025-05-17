import { IsString, IsOptional, IsIn, IsInt, Min, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SearchTopicDto {
	@ApiProperty({
		description: 'Partial or full title to search for (case-insensitive)',
		example: 'Technology',
		required: false,
	})
	@IsString()
	@IsOptional()
	title?: string;

	@ApiProperty({
		description: 'Category to filter by',
		example: 'tech',
		required: false,
	})
	@IsString()
	@IsOptional()
	category?: string;

	@ApiProperty({
		description: 'Field to sort by',
		example: 'title',
		enum: ['title', 'createdAt'],
		required: false,
	})
	@IsString()
	@IsOptional()
	@IsIn(['title', 'createdAt'])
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