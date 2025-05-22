import { PartialType } from '@nestjs/mapped-types';
import { CreateBlogsPostDto } from './create-blogs-post.dto';

export class UpdateBlogsPostDto extends PartialType(CreateBlogsPostDto) {}
