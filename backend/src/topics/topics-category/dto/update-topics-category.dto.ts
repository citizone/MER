import { PartialType } from '@nestjs/mapped-types';
import { CreateTopicsCategoryDto } from './create-topics-category.dto';

export class UpdateTopicsCategoryDto extends PartialType(CreateTopicsCategoryDto) {}
