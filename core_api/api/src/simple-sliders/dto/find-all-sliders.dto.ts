// src/simple-sliders/dto/find-all-sliders.dto.ts
import { IsOptional, IsNumberString, IsString, IsBooleanString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class FindAllSlidersDto {
	@ApiPropertyOptional({ description: 'Page number for pagination', type: Number, default: 1 })
	@IsOptional()
	@IsNumberString() // Query params are always strings, validate as string representation of a number
	page?: string = '1'; // Default value as string

	@ApiPropertyOptional({ description: 'Number of items per page', type: Number, default: 10 })
	@IsOptional()
	@IsNumberString()
	limit?: string = '10'; // Default value as string

	@ApiPropertyOptional({ description: 'Search term for name, key, description, or slide item title' })
	@IsOptional()
	@IsString()
	search?: string = '';

	@ApiPropertyOptional({ description: 'Filter by status (true or false as string)', type: Boolean })
	@IsOptional()
	@IsBooleanString() // Validate as string representation of a boolean
	status?: string; // 'true' or 'false'
}