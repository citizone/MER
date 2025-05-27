import { Body, Controller, Get, HttpCode, HttpStatus, Post, Request, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@auth/auth.guard';
import { AuthService } from '@auth/auth.service';
import { Public } from '@users-mer/users/users.controller';

// Import DTO mới và các decorators cho Swagger
import { LoginRequestDto } from '@auth/dto/login-request.dto'; // Điều chỉnh đường dẫn đến DTO của bạn
import { ApiBody, ApiOkResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('Authentication') // Giúp nhóm các API trong Swagger UI
@Controller('auth')
export class AuthController {
	constructor(private authService: AuthService) {
	}

	@Public()
	@HttpCode(HttpStatus.OK)
	@Post('login')
	@ApiBody({
		description: 'Body request để đăng nhập người dùng',
		type: LoginRequestDto, // Sử dụng DTO đã định nghĩa
		examples: { // Ví dụ cho Swagger UI
			a: {
				summary: 'Ví dụ đăng nhập',
				value: {
					data: {
						email: "admin2@example.com",
						password: "password123"
					}
				} as LoginRequestDto // Ép kiểu để đảm bảo đúng cấu trúc
			}
		}
	})
	@ApiOkResponse({ description: 'Đăng nhập thành công, trả về JWT token.' })
	signIn(@Body() loginRequestDto: LoginRequestDto) {
		// Truy cập email và password từ loginRequestDto.data
		return this.authService.signIn(loginRequestDto.data.email, loginRequestDto.data.password);
	}

	@Public() // Lưu ý: @Public và @UseGuards(AuthGuard) cùng lúc có thể cần xem lại logic của AuthGuard
	@UseGuards(AuthGuard)
	@Get('profile')
	getProfile(@Request() req) {
		return req.user;
	}
}