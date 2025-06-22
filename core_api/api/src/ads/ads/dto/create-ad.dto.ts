import {
	ArrayMaxSize,
	IsArray,
	IsBoolean,
	IsDateString,
	IsEnum,
	IsNotEmpty,
	IsNumber,
	IsOptional,
	IsString,
	IsUrl,
	IsUUID,
} from 'class-validator';
import { AdsLocation } from '../schemas/ads.schema';

export class CreateAdDto {
	@IsString()
	@IsNotEmpty()
	name: string;

	@IsString()
	@IsNotEmpty()
	key: string;

	@IsNumber()
	@IsOptional()
	sortOrder?: number;

	@IsUUID()
	@IsNotEmpty()
	adsTypeId: string; // ID của loại quảng cáo

	@IsOptional()
	@IsUrl()
	urlLink?: string;

	@IsBoolean()
	@IsOptional()
	openNewTab?: boolean;

	@IsOptional()
	@IsUrl()
	image?: string;

	@IsOptional()
	@IsArray()
	@IsUrl({}, { each: true })
	@ArrayMaxSize(5) // Ví dụ: giới hạn 5 ảnh phụ
	tableImages?: string[];

	@IsOptional()
	@IsUrl()
	mobileImage?: string;

	@IsOptional()
	@IsEnum(AdsLocation)
	location?: AdsLocation;

	@IsOptional()
	@IsDateString()
	expiredAt?: Date;

	@IsBoolean()
	@IsOptional()
	status?: boolean;
}