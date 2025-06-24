import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { database_config } from '@configs/configuration.config';
import * as Joi from 'joi';
import { MongooseModule } from '@nestjs/mongoose';
import { UsersModule } from '@users-mer/users/users.module';
import { SeedModule } from '@src/user/seeders/seed.module';
import { RolesModule } from '@users-mer/roles/roles.module';
import { BlogCategoriesModule } from '@blogs-categories/categories.module';
import { PostsModule } from '@blogs-posts/posts.module';
import { BlogTagsModule } from '@blogs-tags/tags.module';
import { ContactsModule } from '@src/contacts/contacts.module';
import { FaqCategoriesModule } from '@faqs-categories/categories.module';
import { FaqItemsModule } from '@faqs-items/items.module';
import { PaymentLogsModule } from '@payments-logs/payment-logs.module';
import { PaymentMethodsModule } from '@payments-method/payment-methods.module';
import { TransactionsModule } from '@payments-transaction/transactions.module';
import { SettingsModule } from '@settings/settings.module';
import { PermissionsModule } from '@users-mer/permission/permission.module';
import { BrandsModule } from '@ecommerce-brands/brands.module';
import { CustomerModule } from '@ecommerce-customer/customer.module';
import { DiscountsModule } from '@ecommerce-discounts/discounts.module';
import { FlashSalesModule } from '@ecommerce-flash-sales/flash-sales.module';
import { InvoiceModule } from '@ecommerce-invoices/invoice.module';
import { OrdersModule } from '@ecommerce-orders/orders.module';
import { ProductsModule } from '@ecommerce-production/production.module';
import { AttributesModule } from '@ecommerce/attribute/attributes.module';
import { CategoriesModule } from '@ecommerce-category/categories.module';
import { TagsModule } from '@ecommerce-tags/tags.module';
import { ReviewsModule } from '@ecommerce-reviews/reviews.module';
import { TopicCategoriesModule } from '@topics-topics-category/categories.module';
import { TopicItemsModule } from '@topics-topics/items.module';
import { CollectionsModule } from '@ecommerce-collections/collections.module';
import { InventoryModule } from '@ecommerce-inventory/inventory.module';
import { LabelsModule } from '@ecommerce-labels/labels.module';
import { ProductOptionsModule } from '@ecommerce-product-options/product-options.module';
import { PricesModule } from '@ecommerce-prices/prices.module';
import { AuthModule } from '@auth/auth.module';
import { JwtStrategy } from '@auth/jwt.strategy';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { AdsModule } from '@src/ads/ads/ads.module';
import { AdsTypeModule } from '@src/ads/ads-type/ads-type.module';
import { SimpleSlidersModule } from '@src/simple-sliders/simple-sliders.module';

@Module({
	imports: [
		ConfigModule.forRoot({
			validationSchema: Joi.object({
				NODE_ENV: Joi.string()
					.valid('development', 'production', 'test', 'provision', 'staging').default('development'),
				PORT: Joi.number().default(3000),
				// Thêm các biến môi trường cho database và JWT
				DATABASE_HOST: Joi.string().required(),
				DATABASE_PORT: Joi.number().required(),
				DATABASE_NAME: Joi.string().required(),
				DATABASE_USERNAME: Joi.string().allow('').optional(), // Cho phép rỗng nếu không có username/password
				DATABASE_PASSWORD: Joi.string().allow('').optional(),
				JWT_SECRET: Joi.string().required(),
				JWT_EXPIRATION_TIME: Joi.string().default('1d'),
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
		MongooseModule.forRootAsync({
			imports: [ConfigModule],
			useFactory: async (configService: ConfigService) => {
				const user = configService.get<string>('DATABASE_USERNAME');
				const pass = configService.get<string>('DATABASE_PASSWORD');
				const authString = (user && pass) ? `${user}:${pass}@` : '';
				return {
					uri: `mongodb://${authString}${configService.get<string>('DATABASE_HOST')}:${configService.get<number>('DATABASE_PORT')}/${configService.get<string>('DATABASE_NAME')}?authSource=admin`,
					// Các Mongoose options khác nếu cần
					// useNewUrlParser: true,
					// useUnifiedTopology: true,
				};
			},
			inject: [ConfigService],
		}),
		JwtModule.registerAsync({
			imports: [ConfigModule],
			useFactory: async (configService: ConfigService) => ({
				secret: configService.get<string>('JWT_SECRET'),
				signOptions: { expiresIn: configService.get<string>('JWT_EXPIRATION_TIME') },
			}),
			inject: [ConfigService],
		}),
		// Các module khác
		SeedModule,
		UsersModule,
		AuthModule,
		PassportModule,
		RolesModule,
		BlogCategoriesModule,
		PostsModule,
		BlogTagsModule,
		ContactsModule,
		FaqCategoriesModule,
		FaqItemsModule,
		PaymentLogsModule,
		PaymentMethodsModule,
		TransactionsModule,
		SettingsModule,
		PermissionsModule,
		BrandsModule,
		CustomerModule,
		DiscountsModule,
		FlashSalesModule,
		OrdersModule,
		InvoiceModule,
		ProductsModule,
		AttributesModule,
		CategoriesModule,
		CollectionsModule,
		InventoryModule,
		LabelsModule,
		ProductOptionsModule,
		PricesModule,
		TagsModule,
		ReviewsModule,
		TopicCategoriesModule,
		TopicItemsModule,
		AdsModule,
		AdsTypeModule,
		SimpleSlidersModule

	],
	controllers: [AppController],
	providers: [
		AppService,
		// JwtStrategy nên được cung cấp bởi AuthModule.
		// Nếu AuthModule đã export JwtStrategy hoặc service sử dụng nó, bạn có thể bỏ dòng này.
		JwtStrategy,
	],
})
export class AppModule {}