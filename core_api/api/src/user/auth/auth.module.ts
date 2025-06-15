import { Module } from '@nestjs/common';
import { AuthService } from '@auth/auth.service';
import { AuthController } from '@auth/auth.controller';
import { UsersModule } from '@users-mer/users/users.module';
import { JwtModule } from '@nestjs/jwt';

@Module({
	imports: [
		UsersModule,
		JwtModule.register({
			global: true,
			secret: process.env.JWT_SECRET || 'yourSecretKey',
			signOptions: { expiresIn: process.env.JWT_EXPIRES_IN || "1d" },
		}),
	],
	providers: [AuthService],
	controllers: [AuthController],
	exports: [AuthService],
})
export class AuthModule {}

