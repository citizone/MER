import {
	IsOptional,
	IsString,
	IsEmail,
	IsUUID,
	MinLength,
	IsNotEmpty,
	IsDate,
	Length,
	Validate, IsMobilePhone,
} from 'class-validator';

export class UpdateUserDto {

	@IsString()
	@IsNotEmpty()
	name: string;

	@IsOptional()
	job_title: string;

	@IsOptional()
	mobile_phone: string;

	@IsOptional()
	telephone: string;

	@IsOptional()
	@IsDate()
	birth_year: Date;

	@IsEmail()
	email: string;

	@IsString()
	@IsNotEmpty()
	password: string;

	@IsNotEmpty()
	@Length(3, 200)
	firstName: string;

	@IsNotEmpty()
	@Length(3, 200)
	lastName: string;

	@IsNotEmpty()
	@Validate(IsMobilePhone)
	mobilePhone: string;
}
