import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GetTopicPageLimitDto {
	@ApiProperty({ description: 'Page number for pagination', example: 1 })
	@IsInt()
	@Min(1)
	page: number;

	@ApiProperty({ description: 'Number of items per page', example: 10 })
	@IsInt()
	@Min(1)
	limit: number;

	@ApiProperty({ description: 'Search condition for filtering topics', required: false, example: 'Technology' })
	@IsOptional()
	@IsString()
	condition?: string;
}