import { INestApplication, Logger } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { UserSeeder } from '@seeders/user.seeder';
import { RolesSeederService } from '@roles/seeders/roles.seeder';
import { ContactsSeederService } from '@contacts/seeders/contacts.seeder';
import { SettingsSeederService } from '@settings/seeders/settings.seeder';
import { ProductsSeederService } from '@ecommerce-production/seeders/products.seeder';
import * as process from 'node:process';
import { CategoriesSeederService } from '@ecommerce-category/seeders/categories.seeder';
import { AttributesSeederService } from '@ecommerce-attributes/seeders/attributes.seeder';
import { ProductOptionsSeederService } from '@ecommerce/product-options/seeders/product-options.seeder';

/**
 * Kiểm tra kết nối MongoDB.
 * Ném lỗi nếu không kết nối được.
 * @param app - Instance của INestApplication
 * @param logger - Instance của Logger
 */
export async function checkDatabaseConnection(app: INestApplication, logger: Logger): Promise<void> {
	logger.debug('Attempting to check MongoDB connection...');
	// Lấy connection từ MongooseModule đã được inject vào app context
	const mongooseConnection = app.get(getConnectionToken());
	if (mongooseConnection.readyState !== 1) { // 1 nghĩa là 'connected'
		logger.error('MongoDB is not connected!');
		throw new Error('MongoDB is not connected!');
	}
	logger.debug('✅ MongoDB connection established successfully');
}

/**
 * Chạy các seeder nếu SEED_COUNT_STATUS === 'ON'.
 * @param app - Instance của INestApplication
 * @param logger - Instance của Logger (có thể dùng logger riêng của seeder nếu muốn)
 */
export async function runApplicationSeeders(app: INestApplication, logger: Logger): Promise<void> {
	if (process.env.SEED_COUNT_STATUS === 'ON') {
		logger.log('🚀 SEED_COUNT_STATUS is ON. Starting seeding process...');

		const seedCount = process.env.SEED_COUNT ? parseInt(process.env.SEED_COUNT, 10) : 10;

		try {
			logger.log('Seeding Users');
			const usersSeeder = app.get(UserSeeder);
			await usersSeeder.clear();
			await usersSeeder.seed(seedCount);
			logger.log('✅ Successfully Users.');

			logger.log('Seeding Roles');
			const rolesSeeder = app.get(RolesSeederService);
			await rolesSeeder.clear();
			await rolesSeeder.seed();
			logger.log('✅ Successfully Roles.');

			logger.log('Seeding Contacts');
			const contactsSeeder = app.get(ContactsSeederService);
			await contactsSeeder.clear();
			await contactsSeeder.seed();
			logger.log('✅ Successfully Contacts.');

			logger.log('Seeding Settings');
			const settingsSeeder = app.get(SettingsSeederService);
			await settingsSeeder.clear();
			await settingsSeeder.seed();
			logger.log('✅ Successfully Settings.');

			logger.log('✅ start seeded (Ecommerce).');

			logger.log('Seeding categoriesSeeder');
			const categoriesSeeder = app.get(CategoriesSeederService);
			await categoriesSeeder.clear();
			await categoriesSeeder.seed();
			logger.log('✅ Successfully categoriesSeeder.');

			logger.log('Seeding AttributesSeeder');
			const AttributesSeeder = app.get(AttributesSeederService);
			await AttributesSeeder.clear();
			await AttributesSeeder.seed();
			logger.log('✅ Successfully AttributesSeeder.');

			logger.log('Seeding productsSeeder');
			const productsSeeder = app.get(ProductsSeederService);
			await productsSeeder.clear();
			await productsSeeder.seed();
			logger.log('✅ Successfully productsSeeder.');

			logger.log('Seeding ProductOptionsSeeder');
			const ProductOptionsSeeder = app.get(ProductOptionsSeederService);
			await ProductOptionsSeeder.clear();
			await ProductOptionsSeeder.seed();
			logger.log('✅ Successfully ProductOptionsSeeder.');

			logger.log('✅ Successfully (Ecommerce).');

			logger.log('🚀 All seeders completed successfully.');
		} catch (error) {
			logger.error('An error occurred during the seeding process:', error.stack);
		}
	} else {
		logger.log('Seeding is turned OFF (SEED_COUNT_STATUS is not "ON"). Skipping seeders.');
	}
}
