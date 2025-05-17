export const SEEDER = {
	USER: {
		DEFAULT_COUNT: 15,
		CUSTOM_USERS: [
			{
				name: 'Phuc',
				email: 'phuc.pham.dev@gmail.com',
				password: 'password123',
			},
			{
				name: 'Phuc2',
				email: 'phuc2@gmail.com',
				password: 'password123',
			},
		],
		MESSAGES: {
			MONGO_NOT_CONNECTED: 'MongoDB connection not established',
			CLEAR_START: 'Starting user data clearance...',
			CLEAR_SUCCESS: 'User data cleared successfully',
			CLEAR_ERROR: 'Failed to clear user data',
			SEED_START: 'Starting user seeding...',
			SEED_SUCCESS: 'User seeding completed successfully',
			SEED_USER_CREATED: 'User created: {{email}}',
			SEED_USER_EXISTS: 'User already exists: {{email}}',
			SEED_ERROR: 'Failed to seed users',
			DATABASE_NOT_CONNECTED: 'Database not connected',
			DUPLICATE_EMAIL_WARNING: 'Skipping duplicate email: {{email}}',
		},
		SEED: {
			SUCCESS: 'User seeding completed',
		},
		CLEAR: {
			SUCCESS: 'User seeding completed',
		},
	},
	COMMANDS: {
		USER: {
			SEED: {
				COMMAND: 'seed:users',
				DESCRIPTION: 'Seed users into the database',
				SUCCESS: 'User seeding completed',
			},
			CLEAR: {
				COMMAND: 'clear:users',
				DESCRIPTION: 'Clear all users from the database',
				SUCCESS: 'User data cleared successfully',
			},
		},
	},
	TOPIC: {
		DEFAULT_COUNT: 10,
		MESSAGES: {
			DATABASE_NOT_CONNECTED: 'Database connection failed for topic seeder',
			CLEAR_START: 'Clearing topic collection',
			CLEAR_SUCCESS: 'Topic collection cleared successfully',
			CLEAR_ERROR: 'Error clearing topic collection',
			SEED_START: 'Seeding topic collection',
			SEED_SUCCESS: 'Topics seeded successfully',
			SEED_ERROR: 'Error seeding topics',
			SEED_TOPIC_CREATED: 'Created topic: {{title}}',
		},
	},
	MESSAGES: {
		MONGO_NOT_CONNECTED: 'MongoDB connection not established',
		CLEAR_START: 'Starting user data clearance...',
		CLEAR_SUCCESS: 'User data cleared successfully',
		CLEAR_ERROR: 'Failed to clear user data',
		SEED_START: 'Starting user seeding...',
		SEED_SUCCESS: 'User seeding completed successfully',
		SEED_USER_CREATED: 'User created: {{email}}',
		SEED_USER_EXISTS: 'User already exists: {{email}}',
		SEED_ERROR: 'Failed to seed users',
		DATABASE_NOT_CONNECTED: 'Database not connected',
		DUPLICATE_EMAIL_WARNING: 'Skipping duplicate email: {{email}}',
		USER: {
			SEED: {
				COMMAND: 'seed:users',
				DESCRIPTION: 'Seed users into the database',
				SUCCESS: 'User seeding completed', // Đồng bộ với MESSAGES.SEEDING_COMPLETED
			},
			CLEAR: {
				COMMAND: 'clear:users',
				DESCRIPTION: 'Clear all users from the database',
				SUCCESS: 'User data cleared successfully', // Đồng bộ với MESSAGES.CLEAR_COMPLETED
			},
		},
	},
} as const;

// Type hỗ trợ
export type CustomUser = typeof SEEDER.USER.CUSTOM_USERS[number];