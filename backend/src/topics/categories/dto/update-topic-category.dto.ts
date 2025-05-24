import { PartialType } from '@nestjs/mapped-types';
import { CreateTopicCategoryDto } from '@topics-topics-category/dto/create-topic-category.dto';

export class UpdateTopicCategoryDto extends PartialType(CreateTopicCategoryDto) {}
