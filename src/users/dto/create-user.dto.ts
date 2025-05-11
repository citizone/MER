import { IsString, IsNotEmpty, IsEmail, IsOptional, IsUUID } from 'class-validator';

export class CreateUserDto {
	@IsOptional()
	@IsUUID()
	id?: string;

	@IsString()
	@IsNotEmpty()
	name: string;

	@IsEmail()
	email: string;

	@IsString()
	@IsNotEmpty()
	password: string;
}
