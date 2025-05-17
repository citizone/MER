"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const app_controller_1 = require("./app.controller");
const app_service_1 = require("./app.service");
const config_1 = require("@nestjs/config");
const configuration_config_1 = require("./configs/configuration.config");
const Joi = require("joi");
const mongoose_1 = require("@nestjs/mongoose");
const users_module_1 = require("./users/users.module");
const seed_module_1 = require("./seeders/seed.module");
const roles_module_1 = require("./roles/roles.module");
const blogs_category_module_1 = require("./blogs/blogs-category/blogs-category.module");
const blogs_posts_module_1 = require("./blogs/blogs-posts/blogs-posts.module");
const blogs_tags_module_1 = require("./blogs/blogs-tags/blogs-tags.module");
const contacts_module_1 = require("./contacts/contacts.module");
const faqs_category_module_1 = require("./faqs/faqs-category/faqs-category.module");
const faqs_faq_module_1 = require("./faqs/faqs-faq/faqs-faq.module");
const payment_logs_module_1 = require("./payments/payment-logs/payment-logs.module");
const payment_methods_module_1 = require("./payments/payment-methods/payment-methods.module");
const payment_transactions_module_1 = require("./payments/payment-transactions/payment-transactions.module");
const settings_module_1 = require("./settings/settings.module");
const permission_module_1 = require("./permission/permission.module");
const ecommerce_brands_module_1 = require("./ecommerce/ecommerce-brands/ecommerce-brands.module");
const ecommerce_customers_module_1 = require("./ecommerce/ecommerce-customers/ecommerce-customers.module");
const ecommerce_discounts_module_1 = require("./ecommerce/ecommerce-discounts/ecommerce-discounts.module");
const ecommerce_flash_sales_module_1 = require("./ecommerce/ecommerce-flash-sales/ecommerce-flash-sales.module");
const ecommerce_invoices_module_1 = require("./ecommerce/ecommerce-invoices/ecommerce-invoices.module");
const ecommerce_orders_module_1 = require("./ecommerce/ecommerce-orders/ecommerce-orders.module");
const ecommerce_production_module_1 = require("./ecommerce/ecommerce-production/ecommerce-production.module");
const ecommerce_production_attribute_module_1 = require("./ecommerce/ecommerce-production-attribute/ecommerce-production-attribute.module");
const ecommerce_production_category_module_1 = require("./ecommerce/ecommerce-production-category/ecommerce-production-category.module");
const ecommerce_production_collections_module_1 = require("./ecommerce/ecommerce-production-collections/ecommerce-production-collections.module");
const ecommerce_production_inventory_module_1 = require("./ecommerce/ecommerce-production-inventory/ecommerce-production-inventory.module");
const ecommerce_production_labels_module_1 = require("./ecommerce/ecommerce-production-labels/ecommerce-production-labels.module");
const ecommerce_production_options_module_1 = require("./ecommerce/ecommerce-production-options/ecommerce-production-options.module");
const ecommerce_production_prices_module_1 = require("./ecommerce/ecommerce-production-prices/ecommerce-production-prices.module");
const ecommerce_production_tags_module_1 = require("./ecommerce/ecommerce-production-tags/ecommerce-production-tags.module");
const ecommerce_reviews_module_1 = require("./ecommerce/ecommerce-reviews/ecommerce-reviews.module");
const topics_category_module_1 = require("./topics/topics-category/topics-category.module");
const topics_topic_module_1 = require("./topics/topics-topic/topics-topic.module");
const auth_module_1 = require("./auth/auth.module");
const jwt_strategy_1 = require("./auth/jwt.strategy");
const passport_1 = require("@nestjs/passport");
const jwt_1 = require("@nestjs/jwt");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forRoot({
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
                load: [configuration_config_1.database_config],
                cache: true,
                expandVariables: true,
            }),
            mongoose_1.MongooseModule.forRoot(`mongodb://${process.env.DATABASE_USERNAME}:${process.env.DATABASE_PASSWORD}@${process.env.DATABASE_HOST}:${process.env.DATABASE_PORT}/${process.env.DATABASE_NAME}?authSource=admin`),
            jwt_1.JwtModule.register({
                secret: 'secret-key',
                signOptions: { expiresIn: '1d' },
            }),
            seed_module_1.SeedModule,
            users_module_1.UsersModule,
            auth_module_1.AuthModule,
            passport_1.PassportModule,
            roles_module_1.RolesModule,
            blogs_category_module_1.BlogsCategoryModule,
            blogs_posts_module_1.BlogsPostsModule,
            blogs_tags_module_1.BlogsTagsModule,
            contacts_module_1.ContactsModule,
            faqs_category_module_1.FaqsCategoryModule,
            faqs_faq_module_1.FaqsFaqModule,
            payment_logs_module_1.PaymentLogsModule,
            payment_methods_module_1.PaymentMethodsModule,
            payment_transactions_module_1.PaymentTransactionsModule,
            settings_module_1.SettingsModule,
            permission_module_1.PermissionModule,
            ecommerce_brands_module_1.EcommerceBrandsModule,
            ecommerce_customers_module_1.EcommerceCustomersModule,
            ecommerce_discounts_module_1.EcommerceDiscountsModule,
            ecommerce_flash_sales_module_1.EcommerceFlashSalesModule,
            ecommerce_invoices_module_1.EcommerceInvoicesModule,
            ecommerce_orders_module_1.EcommerceOrdersModule,
            ecommerce_production_module_1.EcommerceProductionModule,
            ecommerce_production_attribute_module_1.EcommerceProductionAttributeModule,
            ecommerce_production_category_module_1.EcommerceProductionCategoryModule,
            ecommerce_production_collections_module_1.EcommerceProductionCollectionsModule,
            ecommerce_production_inventory_module_1.EcommerceProductionInventoryModule,
            ecommerce_production_labels_module_1.EcommerceProductionLabelsModule,
            ecommerce_production_options_module_1.EcommerceProductionOptionsModule,
            ecommerce_production_prices_module_1.EcommerceProductionPricesModule,
            ecommerce_production_tags_module_1.EcommerceProductionTagsModule,
            ecommerce_reviews_module_1.EcommerceReviewsModule,
            topics_category_module_1.TopicsCategoryModule,
            topics_topic_module_1.TopicsTopicModule,
        ],
        controllers: [app_controller_1.AppController],
        providers: [app_service_1.AppService, jwt_strategy_1.JwtStrategy],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map