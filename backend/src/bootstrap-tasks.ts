import { INestApplication, Logger } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { UserSeeder } from '@src/user/seeders/user.seeder';
import { RolesSeederService } from '@users-mer/roles/seeders/roles.seeder';
import { ContactsSeederService } from '@contacts/seeders/contacts.seeder';
import { SettingsSeederService } from '@settings/seeders/settings.seeder';
import { ProductsSeederService } from '@ecommerce-production/seeders/products.seeder';
import { BlogCategoriesSeederService } from '@blogs-categories/seeders/blog-categories.seeder';
import { BlogTagsSeederService } from '@blogs-tags/seeders/blog-tags.seeder';
import { PostsSeederService } from '@blogs-posts/seeders/posts.seeder';
import * as process from 'node:process';
import { CategoriesSeederService } from '@ecommerce-category/seeders/categories.seeder';
import { AttributesSeederService } from '@ecommerce-attributes/seeders/attributes.seeder';
import { ProductOptionsSeederService } from '@ecommerce/product-options/seeders/product-options.seeder';
import { SEEDER_MESSAGES } from '@common/constants/seeder-messages';
import { FaqCategoriesSeederService } from '@faqs-categories/seeders/faq-categories.seeder';
import { FaqItemsSeederService } from '@faqs-items/seeders/faq-items.seeder';
import { CustomersSeederService } from '@ecommerce-customer/seeders/customers.seeder';
import { OrdersSeederService } from '@ecommerce-orders/seeders/orders.seeder';
import { InvoicesSeederService } from '@ecommerce-invoices/seeders/invoices.seeder';
import { ReviewsSeederService } from '@ecommerce-reviews/seeders/reviews.seeder';
import { TagsSeederService } from '@ecommerce-tags/seeders/tags.seeder';
import { DiscountsSeederService } from '@ecommerce-discounts/seeders/discounts.seeder';
import { InventorySeederService } from '@ecommerce-inventory/seeders/inventory.seeder';
import { PricesSeederService } from '@ecommerce-prices//seeders/prices.seeder';
import { LabelsSeederService } from '@ecommerce/labels/seeders/labels.seeder';
import { FlashSalesSeederService } from '@ecommerce-flash-sales/seeders/flash-sales.seeder';
import { BrandsSeederService } from '@ecommerce-brands/seeders/brands.seeder';
import { CollectionsSeederService } from '@ecommerce-collections/seeders/collections.seeder';
import { TopicCategoriesSeederService } from '@topics-topics-category/seeders/topic-categories.seeder';
import { TopicItemsSeederService } from '@topics-topics/seeders/topic-items.seeder';
import { TransactionsSeederService } from '@payments-transaction/seeders/transactions.seeder';
import { PaymentMethodsSeederService } from '@payments-method/seeders/payment-methods.seeder';
import { PaymentLogsSeederService } from '@payments-logs/seeders/payment-logs.seeder';
import { PermissionsSeederService } from '@users-mer/permission/seeders/permissions.seeder';

/**
 * Kiểm tra kết nối MongoDB.
 */
export async function checkDatabaseConnection(app: INestApplication, logger: Logger): Promise<void> {
	logger.debug(SEEDER_MESSAGES.DB_CONNECTION_CHECK_ATTEMPT);
	const mongooseConnection = app.get(getConnectionToken());
	if (mongooseConnection.readyState !== 1) {
		// logger.error(SEEDER_MESSAGES.DB_NOT_CONNECTED);
		throw new Error(SEEDER_MESSAGES.DB_NOT_CONNECTED);
	}
	logger.debug(SEEDER_MESSAGES.DB_CONNECTION_SUCCESS);
}

/**
 * Chạy các seeder nếu SEED_COUNT_STATUS === 'ON'.
 */
export async function runApplicationSeeders(app: INestApplication, logger: Logger): Promise<void> {
	if (process.env.SEED_COUNT_STATUS === 'ON') {
		logger.log(SEEDER_MESSAGES.SEEDING_PROCESS_START);

		const seedCount = process.env.SEED_COUNT ? parseInt(process.env.SEED_COUNT, 10) : 10;

		try {

			// Users
			logger.log(SEEDER_MESSAGES.USER_SEEDING_START);

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Users'));
			const usersSeeder = app.get(UserSeeder);
			await usersSeeder.clear();
			await usersSeeder.seed(seedCount);
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Users'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Roles'));
			const rolesSeeder = app.get(RolesSeederService);
			await rolesSeeder.clear();
			await rolesSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Roles'));


			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Permissions'));
			const PermissionsSeeder = app.get(PermissionsSeederService);
			await PermissionsSeeder.clear();
			await PermissionsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Permissions'));

			logger.log(SEEDER_MESSAGES.USER_SEEDING_SUCCESS);
			// Users

			// FAQ
			logger.log(SEEDER_MESSAGES.FAQ_SEEDING_START);
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('FAQ-Category'));
			const FaqCategoriesSeeder = app.get(FaqCategoriesSeederService);
			await FaqCategoriesSeeder.clear();
			await FaqCategoriesSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('FAQ-Category'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('FAQ-Items'));
			const FaqItemsSeeder = app.get(FaqItemsSeederService);
			await FaqItemsSeeder.clear();
			await FaqItemsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('FAQ-Items'));
			logger.log(SEEDER_MESSAGES.FAQ_SEEDING_SUCCESS);
			// FAQ

			// Blogs
			logger.log(SEEDER_MESSAGES.BLOGS_SEEDING_START);
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Blogs-Category'));
			const BlogCategoriesSeeder = app.get(BlogCategoriesSeederService);
			await BlogCategoriesSeeder.clear();
			await BlogCategoriesSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Blogs-Category'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Blog-Tags'));
			const blogTagsSeeder = app.get(BlogTagsSeederService);
			await blogTagsSeeder.clear();
			await blogTagsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Blog-Tags'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Blog-Posts'));
			const PostsSeeder = app.get(PostsSeederService);
			await PostsSeeder.clear();
			await PostsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Blog-Posts'));
			logger.log(SEEDER_MESSAGES.BLOGS_SEEDING_SUCCESS);
			// Blogs

			// Topics
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('TopicCategory'));
			const TopicCategoriesSeeder = app.get(TopicCategoriesSeederService);
			await TopicCategoriesSeeder.clear();
			await TopicCategoriesSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('TopicCategory'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Topic-Items'));
			const TopicItemsSeeder = app.get(TopicItemsSeederService);
			await TopicItemsSeeder.clear();
			await TopicItemsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Topic-Items'));
			// Topics

			// Orther
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Contacts'));
			const contactsSeeder = app.get(ContactsSeederService);
			await contactsSeeder.clear();
			await contactsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Contacts'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Settings'));
			const settingsSeeder = app.get(SettingsSeederService);
			await settingsSeeder.clear();
			await settingsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Settings'));
			// Orther

			logger.log(SEEDER_MESSAGES.ECOMMERCE_SEEDING_START);
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Customers'));
			const CustomersSeeder = app.get(CustomersSeederService);
			await CustomersSeeder.clear();
			await CustomersSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Customers'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Categories'));
			const categoriesSeeder = app.get(CategoriesSeederService);
			await categoriesSeeder.clear();
			await categoriesSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Categories'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Attributes'));
			const attributesSeeder = app.get(AttributesSeederService);
			await attributesSeeder.clear();
			await attributesSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Attributes'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Labels'));
			const LabelsSeeder = app.get(LabelsSeederService);
			await LabelsSeeder.clear();
			await LabelsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Labels'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('ProductOptions'));
			const productOptionsSeeder = app.get(ProductOptionsSeederService);
			await productOptionsSeeder.clear();
			await productOptionsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('ProductOptions'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Tags'));
			const TagsSeeder = app.get(TagsSeederService);
			await TagsSeeder.clear();
			await TagsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Tags'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Products'));
			const productsSeeder = app.get(ProductsSeederService);
			await productsSeeder.clear();
			await productsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Products'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Discounts'));
			const DiscountsSeeder = app.get(DiscountsSeederService);
			await DiscountsSeeder.clear();
			await DiscountsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Discounts'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Orders'));
			const OrdersSeeder = app.get(OrdersSeederService);
			await OrdersSeeder.clear();
			await OrdersSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Orders'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Inventory'));
			const InventorySeeder = app.get(InventorySeederService);
			await InventorySeeder.clear();
			await InventorySeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Inventory'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Prices'));
			const PricesSeeder = app.get(PricesSeederService);
			await PricesSeeder.clear();
			await PricesSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Prices'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START(' FlashSales'));
			const FlashSalesSeeder = app.get(FlashSalesSeederService);
			await FlashSalesSeeder.clear();
			await FlashSalesSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS(' FlashSales'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START(' Brands'));
			const BrandsSeeder = app.get(BrandsSeederService);
			await BrandsSeeder.clear();
			await BrandsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS(' Brands'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START(' Collections'));
			const CollectionsSeeder = app.get(CollectionsSeederService);
			await CollectionsSeeder.clear();
			await CollectionsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS(' Collections'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Invoices'));
			const InvoicesSeeder = app.get(InvoicesSeederService);
			await InvoicesSeeder.clear();
			await InvoicesSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Invoices'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Reviews'));
			const ReviewsSeeder = app.get(ReviewsSeederService);
			await ReviewsSeeder.clear();
			await ReviewsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Reviews'));

			logger.log(SEEDER_MESSAGES.ECOMMERCE_SEEDING_SUCCESS);

			// PAYMENTS
			logger.log(SEEDER_MESSAGES.PAYMENTS_SEEDING_START);

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Transactions'));
			const TransactionsSeeder = app.get(TransactionsSeederService);
			await TransactionsSeeder.clear();
			await TransactionsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Transactions'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Payment-Methods'));
			const PaymentMethodsSeeder = app.get(PaymentMethodsSeederService);
			await PaymentMethodsSeeder.clear();
			await PaymentMethodsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Payment-Methods'));

			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START('Payment-Logs'));
			const PaymentLogsSeeder = app.get(PaymentLogsSeederService);
			await PaymentLogsSeeder.clear();
			await PaymentLogsSeeder.seed();
			logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS('Payment-Logs'));

			logger.log(SEEDER_MESSAGES.PAYMENTS_SEEDING_SUCCESS);
			// PAYMENTS

			logger.log(SEEDER_MESSAGES.ALL_SEEDERS_COMPLETE);

		} catch (error) {
			logger.error(SEEDER_MESSAGES.SEEDING_ERROR, error.stack);
		}
	} else {
		logger.log(SEEDER_MESSAGES.SEEDING_PROCESS_SKIPPED);
	}
}
