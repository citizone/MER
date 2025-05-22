import { PartialType } from '@nestjs/mapped-types';
import { CreateBlogsTagDto } from './create-blogs-tag.dto';

export class UpdateBlogsTagDto extends PartialType(CreateBlogsTagDto) {}
