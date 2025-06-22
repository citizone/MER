import { NestFactory, Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { INestApplication, Logger, ValidationPipe } from '@nestjs/common'; // Thêm ValidationPipe
import { AppModule } from './app.module';
import { DatabaseConfig } from '@configs/configuration.config';
import { AllExceptionsFilter } from '@common/filters/all-exceptions.filter';
import { setupSwagger } from './swagger.module';
import { APP_MESSAGES } from '@common/constants/messages';
import { JwtAuthGuard } from '@auth/jwt-auth.guard';
import { JwtService } from '@nestjs/jwt';
import * as process from 'node:process';

// Import các hàm đã tách rời
import { checkDatabaseConnection, runApplicationSeeders } from './bootstrap-tasks';

async function bootstrap() {
	const logger = new Logger('Bootstrap');

	try {
		const app = await NestFactory.create(AppModule);
  		app.setGlobalPrefix('v1/api');
		const configService = app.get(ConfigService);
		const port = configService.get<number>('PORT') ?? 3000;

		// ✅ Use global exception filter
		app.useGlobalFilters(new AllExceptionsFilter());

		// ✅ Use global validation pipe
		app.useGlobalPipes(
			new ValidationPipe({
				whitelist: true, // Loại bỏ các thuộc tính không được định nghĩa trong DTO
				forbidNonWhitelisted: true, // Ném lỗi nếu có thuộc tính không được định nghĩa trong DTO
				transform: true, // Tự động chuyển đổi payload thành instance của DTO
				transformOptions: {
					enableImplicitConversion: true, // Cho phép chuyển đổi kiểu ngầm định (ví dụ: string sang number cho path params)
				},
			}),
		);

		// ✅ Enable Swagger
		setupSwagger(app, configService);

		// ✅ Áp dụng global JWT authentication guard
		const reflector = app.get(Reflector);
		const jwtService = app.get(JwtService);

		app.useGlobalGuards(new JwtAuthGuard(reflector, jwtService));

		// ✅ Kiểm tra kết nối MongoDB (sử dụng hàm đã tách)
		await checkDatabaseConnection(app, logger);

		// ✅ Chạy Seeder cho môi trường dev (sử dụng hàm đã tách)
		// Logic kiểm tra process.env.SEED_COUNT_STATUS đã nằm trong runApplicationSeeders
		await runApplicationSeeders(app, logger);

		// ✅ Log config & listen
		// Cân nhắc về việc log thông tin nhạy cảm từ databaseEnv
		const databaseEnv = configService.get<DatabaseConfig>('database');
		if (databaseEnv) {
			logger.debug(`${APP_MESSAGES.DATABASE_CONFIG_LOG}: ${JSON.stringify(databaseEnv)}`);
		} else {
			logger.warn(APP_MESSAGES.DATABASE_CONFIG_NOT_FOUND);
		}
		logger.debug(APP_MESSAGES.SERVER_PORT_LOG(port));

		await app.listen(port);
		logger.log(APP_MESSAGES.BOOTSTRAP_SUCCESS(port));
	} catch (error) {
		logger.error(`${APP_MESSAGES.BOOTSTRAP_FAILED}: ${error instanceof Error ? error.message : String(error)}`, error instanceof Error ? error.stack : undefined);
		process.exit(1);
	}
}

bootstrap();