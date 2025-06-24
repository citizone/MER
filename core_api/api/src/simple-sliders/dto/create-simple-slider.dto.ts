// src/simple-sliders/dto/create-simple-slider.dto.ts
import { IsString, IsNotEmpty, IsBoolean, IsNumber, IsOptional, ValidateNested, IsArray } from 'class-validator';
import { Type } from 'class-transformer';

class CreateImageDto {
	@IsString()
	@IsNotEmpty()
	url: string;

	@IsString()
	@IsOptional()
	altText?: string;
}

class CreateSlideItemDto {
	@IsString()
	@IsNotEmpty()
	title: string;

	@IsString()
	@IsOptional()
	link?: string;

	@IsString()
	@IsOptional()
	description?: string;

	@IsNumber()
	@IsOptional()
	sortOrder?: number;

	@ValidateNested()
	@Type(() => CreateImageDto)
	image: CreateImageDto;

	@ValidateNested()
	@Type(() => CreateImageDto)
	@IsOptional()
	mobileImage?: CreateImageDto;

	@IsString()
	@IsOptional()
	location?: string;

	@IsBoolean()
	@IsOptional()
	status?: boolean;
}

export class CreateSimpleSliderDto {
	@IsString()
	@IsNotEmpty()
	name: string;

	@IsString()
	@IsNotEmpty()
	key: string;

	@IsNumber()
	@IsOptional()
	sortOrder?: number;

	@IsString()
	@IsOptional()
	description?: string;

	@IsBoolean()
	@IsOptional()
	status?: boolean;

	@IsArray()
	@ValidateNested({ each: true })
	@Type(() => CreateSlideItemDto)
	@IsOptional()
	slideItems?: CreateSlideItemDto[];

	@IsString()
	@IsOptional()
	metaTitle?: string;

	@IsString()
	@IsOptional()
	metaDescription?: string;

	@IsString()
	@IsOptional()
	metaKeywords?: string;
}