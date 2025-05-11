import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { DatabaseConfig } from '@configs/configuration.config';
import { AllExceptionsFilter } from '@common/filters/all-exceptions.filter';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

async function bootstrap() {
    const app = await NestFactory.create(AppModule);

	const config = new DocumentBuilder()
		.setTitle('Users API')
		.setDescription('The Users API description')
		.setVersion('1.0')
		.build();
	const document = SwaggerModule.createDocument(app, config);
	SwaggerModule.setup('api', app, document);

    app.useGlobalFilters(new AllExceptionsFilter());
	const config_service = app.get(ConfigService);
	const logger = new Logger(bootstrap.name);
	const database_env = config_service.get<DatabaseConfig>('database');
	logger.debug(database_env);
	logger.debug(process.env.PORT);
	await app.listen(process.env.PORT ?? 3000);
}

bootstrap();