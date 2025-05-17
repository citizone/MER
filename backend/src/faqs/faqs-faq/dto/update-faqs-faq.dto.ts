import { PartialType } from '@nestjs/mapped-types';
import { CreateFaqsFaqDto } from './create-faqs-faq.dto';

export class UpdateFaqsFaqDto extends PartialType(CreateFaqsFaqDto) {}
