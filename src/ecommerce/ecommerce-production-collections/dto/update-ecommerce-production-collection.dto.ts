import { PartialType } from '@nestjs/mapped-types';
import { CreateEcommerceProductionCollectionDto } from './create-ecommerce-production-collection.dto';

export class UpdateEcommerceProductionCollectionDto extends PartialType(CreateEcommerceProductionCollectionDto) {}
