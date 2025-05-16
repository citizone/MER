import { Module } from '@nestjs/common';
import { AuthService } from '@auth/auth.service';
import { AuthController } from '@auth/auth.controller';
import { UsersModule } from '@users/users.module';
import { jwtConstants } from '@common/constants/messages';
import { JwtModule } from '@nestjs/jwt';
import { TopicsModule } from '@topics-topic/topics-topic.module';

@Module({
	imports: [
		UsersModule,
		TopicsModule,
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