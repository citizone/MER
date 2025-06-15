import { NestFactory, Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { INestApplication, Logger } from '@nestjs/common'; // Thêm ValidationPipe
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
	let app: INestApplication<any>;

	try {
		app = await NestFactory.create(AppModule);
  		app.setGlobalPrefix('v1/api');
		const configService = app.get(ConfigService);
		const port = configService.get<number>('PORT') ?? 3000;

		// ✅ Use global exception filter
		app.useGlobalFilters(new AllExceptionsFilter());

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
		const databaseEnv = configService.get('database') as DatabaseConfig;
		logger.debug(`${APP_MESSAGES.DATABASE_CONFIG_LOG}: ${JSON.stringify(databaseEnv)}`);
		logger.debug(APP_MESSAGES.SERVER_PORT_LOG(port));

		await app.listen(port);
		logger.log(APP_MESSAGES.BOOTSTRAP_SUCCESS(port));
	} catch (error) {
		logger.error(`${APP_MESSAGES.BOOTSTRAP_FAILED}: ${error.message}`, error.stack);
		process.exit(1);
	}
}

bootstrap();
