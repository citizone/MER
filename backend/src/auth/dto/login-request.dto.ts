import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';
import { CredentialsDto } from '@auth/dto/credentials.dto';

export class LoginRequestDto {
	@ApiProperty({
		type: () => CredentialsDto,
		description: 'Dữ liệu đăng nhập của người dùng',
		required: true,
	})
	@ValidateNested() // Đảm bảo object lồng nhau cũng được validate
	@Type(() => CredentialsDto) // Quan trọng cho class-transformer để biết cách chuyển đổi
	data: CredentialsDto;
}