import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class CredentialsDto {
	@ApiProperty({
		example: 'admin2@example.com',
		description: 'Địa chỉ email của người dùng',
		required: true,
	})
	@IsEmail({}, { message: 'Email không đúng định dạng.' })
	@IsNotEmpty({ message: 'Email không được để trống.' })
	email: string;

	@ApiProperty({
		example: 'password123',
		description: 'Mật khẩu của người dùng',
		required: true,
	})
	@IsString({ message: 'Mật khẩu phải là chuỗi.' })
	@IsNotEmpty({ message: 'Mật khẩu không được để trống.' })
	password: string;
}