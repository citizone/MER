import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { INestApplication, Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { DatabaseConfig } from '@configs/configuration.config';
import { AllExceptionsFilter } from '@common/filters/all-exceptions.filter';
import { setupSwagger } from './swagger.module';
import { APP_MESSAGES } from '@common/constants/messages';
import { UserSeeder } from '@seeders/user.seeder';
import { SettingsSeederService } from '@settings/seeders/settings.seeder';
import { getConnectionToken } from '@nestjs/mongoose';
import { JwtAuthGuard } from '@auth/jwt-auth.guard';
import { Reflector } from '@nestjs/core';
import * as process from 'node:process';
import { JwtService } from '@nestjs/jwt';
import { RolesSeederService } from '@roles/seeders/roles.seeder';
import { ContactsSeederService } from '@contacts/seeders/contacts.seeder';

async function bootstrap() {
	const logger = new Logger('Bootstrap');
	let app: INestApplication<any>;

	try {
		app = await NestFactory.create(AppModule);
		const configService = app.get(ConfigService);
		const port = configService.get<number>('PORT') ?? 3000;

		// ✅ Use global exception filter
		app.useGlobalFilters(new AllExceptionsFilter());

		// ✅ Enable Swagger
		setupSwagger(app, configService);

		const reflector = app.get(Reflector);
		const jwtService = app.get(JwtService);

		app.useGlobalGuards(new JwtAuthGuard(reflector, jwtService));

		// ✅ Kiểm tra MongoDB
		const mongooseConnection = app.get(getConnectionToken());
		if (mongooseConnection.readyState !== 1) {
			throw new Error('MongoDB is not connected!');
		}
		logger.debug('✅ MongoDB connection established successfully');

		// ✅ Seeder cho môi trường dev
		if (process.env.SEED_COUNT_STATUS === 'ON') {

			console.log('🚀 Starting seeding process usersSeeder ...');
			const usersSeeder = app.get(UserSeeder);
			await usersSeeder.clear();
			await usersSeeder.seed(process.env.SEED_COUNT ? parseInt(process.env.SEED_COUNT) : 10);
			console.log('🚀 Successfully seeded users.');

			console.log('🚀 Starting seeding process RolesSeeder ...');
			const RoleSeeder = app.get(RolesSeederService);
			await RoleSeeder.clear();
			await RoleSeeder.seed();
			console.log('🚀 Successfully seeded RolesSeeder.');

			console.log('🚀 Starting seeding process ContactsSeeder ...');
			const ContactSeeder = app.get(ContactsSeederService);
			await ContactSeeder.clear();
			await ContactSeeder.seed();
			console.log('🚀 Successfully seeded ContactsSeeder.');

			console.log('🚀 Starting seeding process settingsSeeder ...');
			const settingsSeeder = app.get(SettingsSeederService);
			await settingsSeeder.clear();
			await settingsSeeder.seed();
			console.log('🚀 Successfully seeded users.');
		}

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
