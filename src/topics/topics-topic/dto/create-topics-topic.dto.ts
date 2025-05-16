import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateTopicDto {
	@ApiProperty({ description: 'Title of the topic' })
	@IsString()
	@IsNotEmpty()
	title: string;

	@ApiProperty({ description: 'Description of the topic' })
	@IsString()
	@IsNotEmpty()
	description: string;

	@ApiProperty({ description: 'Category of the topic' })
	@IsString()
	@IsNotEmpty()
	category: string;

	@ApiProperty({ description: 'Status of the topic' })
	@IsString()
	@IsNotEmpty()
	status: string;
}