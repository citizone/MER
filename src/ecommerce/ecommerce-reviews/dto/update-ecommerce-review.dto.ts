import { PartialType } from '@nestjs/mapped-types';
import { CreateEcommerceReviewDto } from './create-ecommerce-review.dto';

export class UpdateEcommerceReviewDto extends PartialType(CreateEcommerceReviewDto) {}
