import { IsOptional, IsString, IsEnum, IsNotEmpty } from 'class-validator';
import { TopicStatus, TopicCategory } from '@common/constants/topic';

export class UpdateTopicDto {
	@IsOptional()
	@IsString()
	@IsNotEmpty()
	title?: string;

	@IsOptional()
	@IsString()
	@IsNotEmpty()
	description?: string;

	@IsOptional()
	@IsEnum(TopicCategory)
	category?: TopicCategory;

	@IsOptional()
	@IsEnum(TopicStatus)
	status?: TopicStatus;

	@IsOptional()
	@IsString()
	tags?: string;

	@IsOptional()
	@IsString()
	thumbnail?: string;
}