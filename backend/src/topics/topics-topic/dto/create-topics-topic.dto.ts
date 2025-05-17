import { IsString, IsNotEmpty, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { TopicStatus, TopicCategory } from '@common/constants/topic';

export class CreateTopicDto {
	@IsString()
	@IsNotEmpty()
	title: string;

	@IsString()
	@IsNotEmpty()
	description: string;

	@IsEnum(TopicCategory)
	@IsNotEmpty()
	category: TopicCategory;

	@IsEnum(TopicStatus)
	@IsNotEmpty()
	status: TopicStatus;

	@IsUUID()
	@IsNotEmpty()
	createdBy: string;

	@IsOptional()
	@IsString()
	tags?: string;

	@IsOptional()
	@IsString()
	thumbnail?: string;
}