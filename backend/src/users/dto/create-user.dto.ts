import { IsString, IsEmail, IsNotEmpty, IsEnum, IsOptional, IsUUID, IsBoolean, IsArray } from 'class-validator';
import { Gender, UserStatus, UserRole } from '@common/constants/user';

export class CreateUserDto {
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

	@IsArray()
	@IsString({ each: true }) // Mỗi phần tử trong mảng phải là string
	@IsOptional() // Hoặc @ArrayNotEmpty() nếu bắt buộc phải có ít nhất 1 role
	roles?: string[]; // Mảng các role keys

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