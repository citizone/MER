import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { INestApplication, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { DatabaseConfig } from '@configs/configuration.config';
import { AllExceptionsFilter } from '@common/filters/all-exceptions.filter';

// Interface for app configuration
interface AppConfig {
	appName: string;
	appDescription: string;
	port: number;
}

/**
 * Removes specified schemas from Swagger document and replaces references with generic types.
 * @param document - The Swagger document to modify.
 * @param schemasToHide - Array of schema names to hide.
 */
function hideSwaggerSchemas(document: any, schemasToHide: string[]): void {
	if (!document.components?.schemas) return;

	// Remove specified schemas
	schemasToHide.forEach((schemaName) => {
		delete document.components.schemas[schemaName];
	});

	// Replace references to hidden schemas in responses and request bodies
	Object.entries(document.paths).forEach(([path, methods]) => {
		Object.entries(methods as Record<string, any>).forEach(([method, operation]: [string, any]) => {
			// Handle responses
			if (operation.responses) {
				Object.entries(operation.responses).forEach(([status, response]: [string, any]) => {
					const schema = response.content?.['application/json']?.schema;
					if (schema?.$ref && schemasToHide.includes(schema.$ref.split('/').pop())) {
						response.content['application/json'].schema = { type: 'object' };
					} else if (schema?.items?.$ref && schemasToHide.includes(schema.items.$ref.split('/').pop())) {
						response.content['application/json'].schema = { type: 'array', items: { type: 'object' } };
					}
				});
			}
			// Handle request bodies
			const requestSchema = operation.requestBody?.content?.['application/json']?.schema;
			if (requestSchema?.$ref && schemasToHide.includes(requestSchema.$ref.split('/').pop())) {
				operation.requestBody.content['application/json'].schema = { type: 'object' };
			}
		});
	});
}

async function bootstrap() {
	const logger = new Logger('Bootstrap');
	let app: INestApplication<any>;

	try {
		// Initialize NestJS application
		app = await NestFactory.create(AppModule);

		// Get ConfigService
		const configService = app.get(ConfigService);

		// Load app configuration
		const appConfig: AppConfig = {
			appName: configService.get<string>('APP_NAME') ?? 'MER',
			appDescription: configService.get<string>('APP_DESCRIPTION') ?? 'The MER API description',
			port: configService.get<number>('PORT') ?? 3000,
		};

		// Configure Swagger
		const swaggerConfig = new DocumentBuilder()
			.setTitle(`${appConfig.appName} API`)
			.setDescription(appConfig.appDescription)
			.setVersion('1.0')
			.build();
		const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);

		// Hide specific schemas in Swagger
		const schemasToHide = ['User', 'CreateUserDto', 'UpdateUserDto', 'SearchUserDto'];
		hideSwaggerSchemas(swaggerDocument, schemasToHide);

		SwaggerModule.setup('api', app, swaggerDocument);

		// Apply global filters
		app.useGlobalFilters(new AllExceptionsFilter());

		// Log configuration details
		const databaseEnv = configService.get('database') as DatabaseConfig;
		logger.debug(`Database config: ${JSON.stringify(databaseEnv)}`);
		logger.debug(`Server running on port: ${appConfig.port}`);

		// Start the server
		await app.listen(appConfig.port);
		logger.log(`Application started successfully on port ${appConfig.port}`);
	} catch (error) {
		logger.error(`Failed to start application: ${error.message}`, error.stack);
		process.exit(1);
	}
}

bootstrap();