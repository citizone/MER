import { ApiProperty } from '@nestjs/swagger';
import { Gender, UserStatus, UserRole } from '@common/constants/user';

export class UserResponseDto {
	@ApiProperty({ description: 'Unique identifier of the user', example: '550e8400-e29b-41d4-a716-446655440000' })
	id: string;

	@ApiProperty({ description: 'Full name of the user', example: 'Phuc Pham' })
	name: string;

	@ApiProperty({ description: 'First name of the user', example: 'Phuc' })
	firstName: string;

	@ApiProperty({ description: 'Last name of the user', example: 'Pham' })
	lastName: string;

	@ApiProperty({ description: 'Email address of the user', example: 'phuc.pham.dev@gmail.com' })
	email: string;

	@ApiProperty({ description: 'Mobile phone number', example: '0987654321' })
	mobilePhone: string;

	@ApiProperty({ description: 'Year of birth', example: 1990, required: false })
	birthYear?: number;

	@ApiProperty({ description: 'Gender of the user', enum: Gender, example: Gender.male })
	gender: Gender;

	@ApiProperty({ description: 'Status of the user', enum: UserStatus, example: UserStatus.active })
	status: UserStatus;

	@ApiProperty({ description: 'Role of the user', enum: Object.keys(UserRole), example: UserRole.admin })
	role: keyof typeof UserRole;

	@ApiProperty({ description: 'Job title of the user', example: 'Software Developer', required: false })
	jobTitle?: string;

	@ApiProperty({ description: 'Telephone number', example: '0123456789', required: false })
	telephone?: string;

	@ApiProperty({ description: 'License number', example: 'ABC1234567', required: false })
	licenseNumber?: string;

	@ApiProperty({ description: 'License state', example: 'CA', required: false })
	licenseState?: string;

	@ApiProperty({ description: 'Zoc code', example: 'ZOC12345', required: false })
	zocCode?: string;

	@ApiProperty({ description: 'Stripe customer ID', example: 'cus_123456789', required: false })
	stripeCustomerId?: string;

	@ApiProperty({ description: 'Avatar URL', example: 'https://example.com/avatar.jpg', required: false })
	avatar?: string;

	@ApiProperty({ description: 'Whether the user is verified', example: true })
	verified: boolean;

	@ApiProperty({ description: 'Creation timestamp', example: '2025-05-16T08:08:00.000Z' })
	createdAt: Date;

	@ApiProperty({ description: 'Last update timestamp', example: '2025-05-16T08:08:00.000Z' })
	updatedAt: Date;
}