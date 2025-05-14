import { PartialType } from '@nestjs/mapped-types';
import { CreateTopicsTopicDto } from './create-topics-topic.dto';

export class UpdateTopicsTopicDto extends PartialType(CreateTopicsTopicDto) {}
