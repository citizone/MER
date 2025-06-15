import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsPhoneNumber, IsString, Length } from 'class-validator';

export class CreateContactDto {
	@ApiProperty({ example: 'John', description: 'First name of the contact' })
	@IsString()
	@IsNotEmpty()
	@Length(1, 50)
	firstName: string;

	@ApiProperty({ example: 'Doe', description: 'Last name of the contact' })
	@IsString()
	@IsNotEmpty()
	@Length(1, 50)
	lastName: string;

	@ApiProperty({ example: 'john.doe@example.com', description: 'Email address of the contact' })
	@IsEmail()
	@IsNotEmpty()
	email: string;

	@ApiPropertyOptional({ example: '+84901234567', description: 'Phone number of the contact' })
	@IsOptional()
	@IsPhoneNumber(undefined) // Sử dụng undefined để cho phép mọi định dạng vùng, hoặc chỉ định vùng cụ thể ví dụ 'VN'
	phone?: string;

	@ApiPropertyOptional({ example: 'Google', description: 'Company the contact works for' })
	@IsString()
	@IsOptional()
	@Length(1, 100)
	company?: string;

	@ApiPropertyOptional({ example: 'Software Engineer', description: 'Job title of the contact' })
	@IsString()
	@IsOptional()
	@Length(1, 100)
	jobTitle?: string;

	@ApiPropertyOptional({ example: '123 Main St, Anytown, USA', description: 'Address of the contact' })
	@IsString()
	@IsOptional()
	address?: string;

	@ApiPropertyOptional({ example: 'Met at a conference.', description: 'Additional notes about the contact' })
	@IsString()
	@IsOptional()
	notes?: string;
}