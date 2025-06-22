// create-ads-type.dto.ts
import { IsBoolean, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateAdsTypeDto {
	@IsString()
	@IsNotEmpty()
	name: string;

	@IsString()
	@IsNotEmpty()
	key: string;

	@IsNumber()
	@IsOptional()
	sortOrder?: number;

	@IsBoolean()
	@IsOptional()
	status?: boolean;
}