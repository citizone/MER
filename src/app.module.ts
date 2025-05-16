import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { database_config } from '@configs/configuration.config';
import * as Joi from 'joi';
import { MongooseModule } from '@nestjs/mongoose';
import { UsersModule } from '@users/users.module';
import { SeedCommand } from './seeders/seed.command';
import { SeedModule } from './seeders/seed.module';
import { RolesModule } from '@src/roles/roles.module';
import { BlogsCategoryModule } from '@blogs/blogs-category/blogs-category.module';
import { BlogsPostsModule } from '@blogs/blogs-posts/blogs-posts.module';
import { BlogsTagsModule } from '@blogs/blogs-tags/blogs-tags.module';
import { ContactsModule } from '@src/contacts/contacts.module';
import { FaqsCategoryModule } from '@faqs/faqs-category/faqs-category.module';
import { FaqsFaqModule } from '@faqs/faqs-faq/faqs-faq.module';
import { PaymentLogsModule } from '@payments/payment-logs/payment-logs.module';
import { PaymentMethodsModule } from '@payments/payment-methods/payment-methods.module';
import { PaymentTransactionsModule } from '@payments/payment-transactions/payment-transactions.module';
import { SettingsModule } from '@settings/settings.module';
import { permissionType } from '@constants/api-key';
import { PermissionModule } from '@permission/permission.module';
import { EcommerceBrandsModule } from '@ecommerce/ecommerce-brands/ecommerce-brands.module';
import { EcommerceCustomersModule } from '@ecommerce/ecommerce-customers/ecommerce-customers.module';
import { EcommerceDiscountsModule } from '@ecommerce/ecommerce-discounts/ecommerce-discounts.module';
import { EcommerceFlashSalesModule } from '@ecommerce/ecommerce-flash-sales/ecommerce-flash-sales.module';
import { EcommerceInvoicesModule } from '@ecommerce/ecommerce-invoices/ecommerce-invoices.module';
import { EcommerceOrdersModule } from '@ecommerce/ecommerce-orders/ecommerce-orders.module';
import { EcommerceProductionModule } from '@ecommerce/ecommerce-production/ecommerce-production.module';
import {
	EcommerceProductionAttributeModule,
} from '@ecommerce/ecommerce-production-attribute/ecommerce-production-attribute.module';
import {
	EcommerceProductionCategoryModule,
} from '@ecommerce/ecommerce-production-category/ecommerce-production-category.module';
import {
	EcommerceProductionCollectionsModule,
} from '@ecommerce/ecommerce-production-collections/ecommerce-production-collections.module';
import {
	EcommerceProductionInventoryModule,
} from '@ecommerce/ecommerce-production-inventory/ecommerce-production-inventory.module';
import {
	EcommerceProductionLabelsModule,
} from '@ecommerce/ecommerce-production-labels/ecommerce-production-labels.module';
import {
	EcommerceProductionOptionsModule,
} from '@ecommerce/ecommerce-production-options/ecommerce-production-options.module';
import {
	EcommerceProductionPricesModule,
} from '@ecommerce/ecommerce-production-prices/ecommerce-production-prices.module';
import { EcommerceProductionTagsModule } from '@ecommerce/ecommerce-production-tags/ecommerce-production-tags.module';
import { EcommerceReviewsModule } from '@ecommerce/ecommerce-reviews/ecommerce-reviews.module';
import { TopicsCategoryModule } from '@topics/topics-category/topics-category.module';
import { TopicsTopicModule } from '@topics/topics-topic/topics-topic.module';
import { AuthModule } from '@auth/auth.module';
import { JwtStrategy } from '@auth//jwt.strategy';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';

@Module({
	imports: [
		ConfigModule.forRoot({
			validationSchema: Joi.object({
				NODE_ENV: Joi.string()
					.valid('development', 'production', 'test', 'provision', 'staging').default('development'),
				PORT: Joi.number().default(3000),
			}),
			validationOptions: {
				abortEarly: false,
			},
			isGlobal: true,
			envFilePath: process.env.NODE_ENV === 'development' ? '.env.dev' : '.env',
			load: [database_config],
			cache: true,
			expandVariables: true,
		}),
		MongooseModule.forRoot(
			`mongodb://${process.env.DATABASE_USERNAME}:${process.env.DATABASE_PASSWORD}@${process.env.DATABASE_HOST}:${process.env.DATABASE_PORT}/${process.env.DATABASE_NAME}?authSource=admin`,
		),
		JwtModule.register({
			secret: 'secret-key', // hoặc dùng ConfigService
			signOptions: { expiresIn: '1h' },
		}),
		UsersModule,
		PassportModule,
		AuthModule,
		SeedModule,
		RolesModule,
		BlogsCategoryModule,
		BlogsPostsModule,
		BlogsTagsModule,
		ContactsModule,
		FaqsCategoryModule,
		FaqsFaqModule,
		PaymentLogsModule,
		PaymentMethodsModule,
		PaymentTransactionsModule,
		SettingsModule,
		PermissionModule,
		EcommerceBrandsModule,
		EcommerceCustomersModule,
		EcommerceDiscountsModule,
		EcommerceFlashSalesModule,
		EcommerceInvoicesModule,
		EcommerceOrdersModule,
		EcommerceProductionModule,
		EcommerceProductionAttributeModule,
		EcommerceProductionCategoryModule,
		EcommerceProductionCollectionsModule,
		EcommerceProductionInventoryModule,
		EcommerceProductionLabelsModule,
		EcommerceProductionOptionsModule,
		EcommerceProductionPricesModule,
		EcommerceProductionTagsModule,
		EcommerceReviewsModule,
		TopicsCategoryModule,
		TopicsTopicModule,

	],
	controllers: [AppController],
	providers: [AppService, SeedCommand, JwtStrategy],
})
export class AppModule {
}