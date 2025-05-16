import { IsString, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateTopicDto {
	@ApiProperty({ description: 'Title of the topic', required: false })
	@IsString()
	@IsOptional()
	title?: string;

	@ApiProperty({ description: 'Description of the topic', required: false })
	@IsString()
	@IsOptional()
	description?: string;

	@ApiProperty({ description: 'Category of the topic', required: false })
	@IsString()
	@IsOptional()
	category?: string;

	@ApiProperty({ description: 'Status of the topic', required: false })
	@IsString()
	@IsOptional()
	status?: string;
}