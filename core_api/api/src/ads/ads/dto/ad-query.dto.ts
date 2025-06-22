// ad-query.dto.ts (cho tìm kiếm và phân trang)
import { IsBooleanString, IsEnum, IsNumberString, IsOptional, IsString, IsUUID } from 'class-validator';
import { AdsLocation } from '../schemas/ads.schema';

export class AdQueryDto {
	@IsOptional()
	@IsString()
	name?: string;

	@IsOptional()
	@IsString()
	key?: string;

	@IsOptional()
	@IsUUID()
	adsTypeId?: string;

	@IsOptional()
	@IsEnum(AdsLocation)
	location?: AdsLocation;

	@IsOptional()
	@IsBooleanString()
	status?: string;

	@IsOptional()
	@IsNumberString()
	page?: string;

	@IsOptional()
	@IsNumberString()
	limit?: string;
}