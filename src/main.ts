import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { INestApplication, Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { DatabaseConfig } from '@configs/configuration.config';
import { AllExceptionsFilter } from '@common/filters/all-exceptions.filter';
import { setupSwagger } from './swagger.module';
import { APP_MESSAGES } from '@common/constants/messages';

async function bootstrap() {
	const logger = new Logger('Bootstrap');
	let app: INestApplication<any>;

	try {
		// Initialize NestJS application
		app = await NestFactory.create(AppModule);

		// Get ConfigService
		const configService = app.get(ConfigService);

		// Load port configuration
		const port = configService.get<number>('PORT') ?? 3000;

		// Setup Swagger
		setupSwagger(app, configService);

		// Apply global filters
		app.useGlobalFilters(new AllExceptionsFilter());

		// Log configuration details
		const databaseEnv = configService.get('database') as DatabaseConfig;
		logger.debug(`${APP_MESSAGES.DATABASE_CONFIG_LOG}: ${JSON.stringify(databaseEnv)}`);
		logger.debug(APP_MESSAGES.SERVER_PORT_LOG(port));

		// Run seeder in development mode
		// const nodeEnv = configService.get<string>('NODE_ENV');
		// if (nodeEnv === 'development') {
		// 	console.log("🚀 Starting seeding process...");
		// 	const usersSeeder = app.get(UsersSeeder);
		// 	await usersSeeder.seed();
		// 	console.log("🚀 Successfully seeded users.");
		// }

		// Start the server
		await app.listen(port);
		logger.log(APP_MESSAGES.BOOTSTRAP_SUCCESS(port));
	} catch (error) {
		logger.error(`${APP_MESSAGES.BOOTSTRAP_FAILED}: ${error.message}`, error.stack);
		process.exit(1);
	}
}

bootstrap();