import { INestApplication, Logger, Type } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import * as process from 'node:process';

import { SEEDER_MESSAGES } from '@common/constants/seeder-messages';

// User Module Seeders
import { UserSeeder } from '@src/user/seeders/user.seeder';
import { RolesSeederService } from '@users-mer/roles/seeders/roles.seeder';
import { PermissionsSeederService } from '@users-mer/permission/seeders/permissions.seeder';

// Contact Module Seeders
import { ContactsSeederService } from '@contacts/seeders/contacts.seeder';

// Settings Module Seeders
import { SettingsSeederService } from '@settings/seeders/settings.seeder';

// Blog Module Seeders
import { BlogCategoriesSeederService } from '@blogs-categories/seeders/blog-categories.seeder';
import { BlogTagsSeederService } from '@blogs-tags/seeders/blog-tags.seeder';
import { PostsSeederService } from '@blogs-posts/seeders/posts.seeder';

// E-commerce Module Seeders
import { CategoriesSeederService } from '@ecommerce-category/seeders/categories.seeder';
import { AttributesSeederService } from '@ecommerce-attributes/seeders/attributes.seeder';
import { ProductOptionsSeederService } from '@ecommerce/product-options/seeders/product-options.seeder';
import { ProductsSeederService } from '@ecommerce-production/seeders/products.seeder';
import { CustomersSeederService } from '@ecommerce-customer/seeders/customers.seeder';
import { OrdersSeederService } from '@ecommerce-orders/seeders/orders.seeder';
import { InvoicesSeederService } from '@ecommerce-invoices/seeders/invoices.seeder';
import { ReviewsSeederService } from '@ecommerce-reviews/seeders/reviews.seeder';
import { TagsSeederService } from '@ecommerce-tags/seeders/tags.seeder';
import { DiscountsSeederService } from '@ecommerce-discounts/seeders/discounts.seeder';
import { InventorySeederService } from '@ecommerce-inventory/seeders/inventory.seeder';
import { PricesSeederService } from '@ecommerce-prices/seeders/prices.seeder';
import { LabelsSeederService } from '@ecommerce/labels/seeders/labels.seeder';
import { FlashSalesSeederService } from '@ecommerce-flash-sales/seeders/flash-sales.seeder';
import { BrandsSeederService } from '@ecommerce-brands/seeders/brands.seeder';
import { CollectionsSeederService } from '@ecommerce-collections/seeders/collections.seeder';

// FAQ Module Seeders
import { FaqCategoriesSeederService } from '@faqs-categories/seeders/faq-categories.seeder';
import { FaqItemsSeederService } from '@faqs-items/seeders/faq-items.seeder';

// Topics Module Seeders
import { TopicCategoriesSeederService } from '@topics-topics-category/seeders/topic-categories.seeder';
import { TopicItemsSeederService } from '@topics-topics/seeders/topic-items.seeder';

// Payment Module Seeders
import { TransactionsSeederService } from '@payments-transaction/seeders/transactions.seeder';
import { PaymentMethodsSeederService } from '@payments-method/seeders/payment-methods.seeder';
import { PaymentLogsSeederService } from '@payments-logs/seeders/payment-logs.seeder';

// Ads Module Seeders
import { AdsTypeSeederService } from '@src/ads/ads-type/seeders/ads-type.seeder';
import { AdsSeederService } from '@src/ads/ads/seeders/ads.seeder';

// SimpleSliders Module Seeders
import { SimpleSlidersSeederService } from '@src/simple-sliders/seeders/simple-sliders.seeder';

/**
 * Interface for all seeder services.
 * Each seeder must implement two methods: clear() and seed().
 */
interface ISeeder {
    clear: () => Promise<void>;
    seed: (count?: number) => Promise<void>;
}

/**
 * Defines the structure for a seeder.
 */
interface SeederDefinition {
    name: string; // Module name for logging, and to identify UserSeeder.
    service: Type<ISeeder>; // The seeder service class, implementing ISeeder.
}

/**
 * Defines the structure for a group of seeders.
 */
interface SeederGroup {
    groupName: string; // Group name for code organization.
    startLogMessage?: string; // Optional log message when the group starts.
    endLogMessage?: string; // Optional log message when the group ends.
    seeders: SeederDefinition[];
}

// List of seeder group configurations.
const seederGroups: SeederGroup[] = [
    {
        groupName: 'Users & Permissions',
        startLogMessage: SEEDER_MESSAGES.USER_SEEDING_START,
        endLogMessage: SEEDER_MESSAGES.USER_SEEDING_SUCCESS,
        seeders: [
            { name: 'Permissions', service: PermissionsSeederService },
            { name: 'Roles', service: RolesSeederService },
            { name: 'Users', service: UserSeeder },
        ],
    },
    {
        groupName: 'ADS',
        startLogMessage: SEEDER_MESSAGES.ADS_SEEDING_START,
        endLogMessage: SEEDER_MESSAGES.ADS_SEEDING_SUCCESS,
        seeders: [
            { name: 'Ads-Type', service: AdsTypeSeederService },
            { name: 'ADS', service: AdsSeederService },
        ],
    },
    {
        groupName: 'SimpleSliders',
        startLogMessage: SEEDER_MESSAGES.SIMPLESLIDERS_SEEDING_START,
        endLogMessage: SEEDER_MESSAGES.SIMPLESLIDERS_SEEDING_SUCCESS,
        seeders: [
            { name: 'Simple-Sliders', service: SimpleSlidersSeederService },
        ],
    },
    {
        groupName: 'Blogs',
        startLogMessage: SEEDER_MESSAGES.BLOGS_SEEDING_START,
        endLogMessage: SEEDER_MESSAGES.BLOGS_SEEDING_SUCCESS,
        seeders: [
            { name: 'Blogs-Category', service: BlogCategoriesSeederService },
            { name: 'Blog-Tags', service: BlogTagsSeederService },
            { name: 'Blog-Posts', service: PostsSeederService },
        ],
    },
    {
        groupName: 'FAQ',
        startLogMessage: SEEDER_MESSAGES.FAQ_SEEDING_START,
        endLogMessage: SEEDER_MESSAGES.FAQ_SEEDING_SUCCESS,
        seeders: [
            { name: 'FAQ-Category', service: FaqCategoriesSeederService },
            { name: 'FAQ-Items', service: FaqItemsSeederService },
        ],
    },
    {
        groupName: 'Topics',
        seeders: [
            { name: 'TopicCategory', service: TopicCategoriesSeederService },
            { name: 'Topic-Items', service: TopicItemsSeederService },
        ],
    },
    {
        groupName: 'Other Core Modules',
        seeders: [
            { name: 'Contacts', service: ContactsSeederService },
            { name: 'Settings', service: SettingsSeederService },
        ],
    },
    {
        groupName: 'E-commerce',
        startLogMessage: SEEDER_MESSAGES.ECOMMERCE_SEEDING_START,
        endLogMessage: SEEDER_MESSAGES.ECOMMERCE_SEEDING_SUCCESS,
        seeders: [
            { name: 'Categories', service: CategoriesSeederService },
            { name: 'Attributes', service: AttributesSeederService },
            { name: 'Labels', service: LabelsSeederService },
            { name: 'ProductOptions', service: ProductOptionsSeederService },
            { name: 'Tags', service: TagsSeederService },
            { name: 'Products', service: ProductsSeederService },
            { name: 'Brands', service: BrandsSeederService },
            { name: 'Collections', service: CollectionsSeederService },
            { name: 'Customers', service: CustomersSeederService },
            { name: 'Discounts', service: DiscountsSeederService },
            { name: 'FlashSales', service: FlashSalesSeederService },
            { name: 'Inventory', service: InventorySeederService },
            { name: 'Prices', service: PricesSeederService },
            { name: 'Orders', service: OrdersSeederService },
            { name: 'Invoices', service: InvoicesSeederService },
            { name: 'Reviews', service: ReviewsSeederService },
        ],
    },
    {
        groupName: 'Payments',
        startLogMessage: SEEDER_MESSAGES.PAYMENTS_SEEDING_START,
        endLogMessage: SEEDER_MESSAGES.PAYMENTS_SEEDING_SUCCESS,
        seeders: [
            { name: 'Payment-Methods', service: PaymentMethodsSeederService },
            { name: 'Transactions', service: TransactionsSeederService },
            { name: 'Payment-Logs', service: PaymentLogsSeederService },
        ],
    },
];

/**
 * Checks the MongoDB connection.
 */
export async function checkDatabaseConnection(app: INestApplication, logger: Logger): Promise<void> {
    logger.debug(SEEDER_MESSAGES.DB_CONNECTION_CHECK_ATTEMPT);
    const mongooseConnection = app.get(getConnectionToken());
    // Mongoose readyState: 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
    if (mongooseConnection.readyState !== 1) {
        throw new Error(SEEDER_MESSAGES.DB_NOT_CONNECTED);
    }
    logger.debug(SEEDER_MESSAGES.DB_CONNECTION_SUCCESS);
}

/**
 * Helper function to execute the logic for a specific seeder.
 */
async function executeSingleSeeder(
    app: INestApplication,
    logger: Logger,
    seederDef: SeederDefinition,
    seedCountForUsers?: number,
): Promise<void> {
    logger.log(SEEDER_MESSAGES.SEEDING_MODULE_START(seederDef.name));
    const seederInstance = app.get(seederDef.service);

    await seederInstance.clear(); // Always clear before seeding.

    // Pass seedCount only to UserSeeder; other seeders will receive undefined.
    const countToPass = seederDef.name === 'Users' ? seedCountForUsers : undefined;
    await seederInstance.seed(countToPass);

    logger.log(SEEDER_MESSAGES.SEEDING_MODULE_SUCCESS(seederDef.name));
}

/**
 * Runs the application seeders if SEED_COUNT_STATUS is 'ON'.
 * Seeders are executed in predefined groups and order to respect dependencies.
 */
export async function runApplicationSeeders(app: INestApplication, logger: Logger): Promise<void> {
    if (process.env.SEED_COUNT_STATUS !== 'ON') {
        logger.log(SEEDER_MESSAGES.SEEDING_PROCESS_SKIPPED);
        return;
    }

    logger.log(SEEDER_MESSAGES.SEEDING_PROCESS_START);
    const seedCount = process.env.SEED_COUNT ? parseInt(process.env.SEED_COUNT, 10) : 10;

    try {
        for (const group of seederGroups) {
            if (group.startLogMessage) {
                logger.log(group.startLogMessage);
            }

            for (const seederDef of group.seeders) {
                await executeSingleSeeder(app, logger, seederDef, seedCount);
            }

            if (group.endLogMessage) {
                logger.log(group.endLogMessage);
            }
        }
        logger.log(SEEDER_MESSAGES.ALL_SEEDERS_COMPLETE);
    } catch (error) {
        logger.error(SEEDER_MESSAGES.SEEDING_ERROR, error.stack);
        // Consider re-throwing the error if you want the bootstrap process to fail on seeder failure.
        // throw error;
    }
}