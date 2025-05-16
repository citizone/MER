import { IsString, IsEmail, IsNotEmpty, IsEnum, IsOptional, IsUUID, IsBoolean } from 'class-validator';
import { Gender, UserStatus, UserRole } from '@common/constants/user';

export class CreateUserDto {
	// @IsUUID()
	// @IsNotEmpty()
	// id: string;

	@IsString()
	@IsNotEmpty()
	name: string;

	@IsString()
	@IsNotEmpty()
	firstName: string;

	@IsString()
	@IsNotEmpty()
	lastName: string;

	@IsEmail()
	@IsNotEmpty()
	email: string;

	@IsString()
	@IsNotEmpty()
	password: string;

	@IsString()
	@IsNotEmpty()
	mobilePhone: string;

	@IsOptional()
	birthYear?: number;

	@IsEnum(Gender)
	@IsNotEmpty()
	gender: 'male' | 'female';

	@IsEnum(UserStatus)
	@IsNotEmpty()
	status: UserStatus;

	@IsString()
	@IsNotEmpty()
	role: string;

	@IsOptional()
	@IsString()
	jobTitle?: string;

	@IsOptional()
	@IsString()
	telephone?: string;

	@IsOptional()
	@IsString()
	licenseNumber?: string;

	@IsOptional()
	@IsString()
	licenseState?: string;

	@IsOptional()
	@IsString()
	zocCode?: string;

	@IsOptional()
	@IsString()
	stripeCustomerId?: string;

	@IsOptional()
	@IsString()
	avatar?: string;

	@IsOptional()
	@IsBoolean()
	verified: boolean;
}