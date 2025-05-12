import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { INestApplication, Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { DatabaseConfig } from '@configs/configuration.config';
import { AllExceptionsFilter } from '@common/filters/all-exceptions.filter';
import { setupSwagger } from './swagger.module';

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
		logger.debug(`Database config: ${JSON.stringify(databaseEnv)}`);
		logger.debug(`Server running on port: ${port}`);

		// Start the server
		await app.listen(port);
		logger.log(`Application started successfully on port ${port}`);

	} catch (error) {
		logger.error(`Failed to start application: ${error.message}`, error.stack);
		process.exit(1);
	}
}

bootstrap();