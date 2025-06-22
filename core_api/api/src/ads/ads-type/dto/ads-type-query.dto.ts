// ads-type-query.dto.ts (cho tìm kiếm và phân trang)
import { IsBooleanString, IsNumberString, IsOptional, IsString } from 'class-validator';

export class AdsTypeQueryDto {
	@IsOptional()
	@IsString()
	name?: string;

	@IsOptional()
	@IsString()
	key?: string;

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