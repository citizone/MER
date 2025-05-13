import { IsInt, Min, Max, IsString, IsOptional } from 'class-validator';

export class GetUserPageLimitDto {
	@IsInt()
	@Min(1)
	page: number;

	@IsInt()
	@Min(1)
	@Max(100)
	limit: number;

	@IsOptional()
	@IsString()
	condition?: string;
}