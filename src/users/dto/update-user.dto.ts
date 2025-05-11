import { IsOptional, IsString, IsEmail, IsUUID, MinLength } from 'class-validator';

export class UpdateUserDto {
	@IsOptional()
	@IsUUID()
	id?: string;

	@IsOptional()
	@IsString()
	name?: string;

	@IsOptional()
	@IsEmail()
	email?: string;

	@IsOptional()
	@IsString()
	@MinLength(6)
	password?: string;
}
