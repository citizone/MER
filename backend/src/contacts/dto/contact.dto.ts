import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ContactDto {
	@ApiProperty({ description: 'Unique identifier for the contact', example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef' })
	id: string;

	@ApiProperty()
	firstName: string;

	@ApiProperty()
	lastName: string;

	@ApiProperty()
	email: string;

	@ApiPropertyOptional()
	phone?: string;

	@ApiPropertyOptional()
	company?: string;

	@ApiPropertyOptional()
	jobTitle?: string;

	@ApiPropertyOptional()
	address?: string;

	@ApiPropertyOptional()
	notes?: string;

	@ApiProperty({ description: 'Date and time when the contact was created' })
	createdAt: Date;

	@ApiProperty({ description: 'Date and time when the contact was last updated' })
	updatedAt: Date;

	constructor(partial: Partial<ContactDto>) {
		Object.assign(this, partial);
	}
}