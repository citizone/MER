import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsPhoneNumber, IsString, Length } from 'class-validator';

export class UpdateContactDto {
	@ApiPropertyOptional({ example: 'Jonathan', description: 'Updated first name' })
	@IsString()
	@IsOptional()
	@Length(1, 50)
	firstName?: string;

	@ApiPropertyOptional({ example: 'Doer', description: 'Updated last name' })
	@IsString()
	@IsOptional()
	@Length(1, 50)
	lastName?: string;

	@ApiPropertyOptional({ example: 'jonathan.doer@example.com', description: 'Updated email address' })
	@IsEmail()
	@IsOptional()
	email?: string;

	@ApiPropertyOptional({ example: '+84907654321', description: 'Updated phone number' })
	@IsOptional()
	@IsPhoneNumber()
	phone?: string;

	@ApiPropertyOptional({ example: 'Alphabet Inc.', description: 'Updated company' })
	@IsString()
	@IsOptional()
	@Length(1, 100)
	company?: string;

	@ApiPropertyOptional({ example: 'Senior Software Engineer', description: 'Updated job title' })
	@IsString()
	@IsOptional()
	@Length(1, 100)
	jobTitle?: string;

	@ApiPropertyOptional({ example: '456 Oak Ave, Anytown, USA', description: 'Updated address' })
	@IsString()
	@IsOptional()
	address?: string;

	@ApiPropertyOptional({ example: 'Follow up next week.', description: 'Updated notes' })
	@IsString()
	@IsOptional()
	notes?: string;
}