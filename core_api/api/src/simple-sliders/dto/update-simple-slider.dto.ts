import { PartialType } from '@nestjs/mapped-types';
import { CreateSimpleSliderDto } from './create-simple-slider.dto';

export class UpdateSimpleSliderDto extends PartialType(CreateSimpleSliderDto) {}