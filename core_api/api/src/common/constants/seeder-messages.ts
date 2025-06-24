export const SEEDER_MESSAGES = {
	// General
	SEEDING_PROCESS_START: '🚀 SEED_COUNT_STATUS is ON. Starting seeding process...',
	SEEDING_PROCESS_SKIPPED: 'Seeding is turned OFF (SEED_COUNT_STATUS is not "ON"). Skipping seeders.',
	ALL_SEEDERS_COMPLETE: '🚀 All seeders completed successfully.',
	SEEDING_ERROR: 'An error occurred during the seeding process:',

	// Database Check
	DB_CONNECTION_CHECK_ATTEMPT: 'Attempting to check MongoDB connection...',
	DB_NOT_CONNECTED: 'MongoDB is not connected!',
	DB_CONNECTION_SUCCESS: '✅ MongoDB connection established successfully',

	// Individual Seeders - Generic Structure
	SEEDING_MODULE_START: (moduleName: string) => `🚀 Seeding ${moduleName}`,
	SEEDING_MODULE_SUCCESS: (moduleName: string) => `✅ Successfully ${moduleName}.`,

	// Specific for UserSeeder (as it has clear() and seed(count))
	USERS_SEEDING_START: 'Seeding Users', // Giữ lại nếu bạn muốn log riêng
	USERS_CLEARED: 'Users cleared.', // Ví dụ thêm
	USERS_SEED_SUCCESS: '✅ Successfully Users.', // Giữ lại nếu bạn muốn log riêng

	// Ecommerce Specific
	ECOMMERCE_SEEDING_START: '✅ start seeded (Ecommerce).',
	ECOMMERCE_SEEDING_SUCCESS: '✅ Successfully (Ecommerce).',

	// Blogs Specific
	BLOGS_SEEDING_START: '✅ start seeded (Blogs).',
	BLOGS_SEEDING_SUCCESS: '✅ Successfully (Blogs).',

	// ADS Specific
	ADS_SEEDING_START: '✅ start seeded (ADS).',
	ADS_SEEDING_SUCCESS: '✅ Successfully (ADS).',

	// SimpleSliders Specific
	SIMPLESLIDERS_SEEDING_START: '✅ start seeded (SimpleSliders).',
	SIMPLESLIDERS_SEEDING_SUCCESS: '✅ Successfully (SimpleSliders).',

	// 	Payments Specific
	PAYMENTS_SEEDING_START: '✅ start seeded (Payments).',
	PAYMENTS_SEEDING_SUCCESS: '✅ Successfully (Payments).',

	// Users Specific
	USER_SEEDING_START: '✅ start seeded (Users).',
	USER_SEEDING_SUCCESS: '✅ Successfully (Users).',

	// FAQ Specific
	FAQ_SEEDING_START: '✅ start seeded (Users).',
	FAQ_SEEDING_SUCCESS: '✅ Successfully (Users).',
};
