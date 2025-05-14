import { PartialType } from '@nestjs/mapped-types';
import { CreateEcommerceBrandDto } from './create-ecommerce-brand.dto';

export class UpdateEcommerceBrandDto extends PartialType(CreateEcommerceBrandDto) {}
