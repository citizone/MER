export const APP_MESSAGES = {
	DATABASE_CONFIG_NOT_FOUND: "DATABASE CONFIG NOT FOUND",
	BOOTSTRAP_SUCCESS: (port: number) => `Application started successfully on port ${port}`,
	BOOTSTRAP_FAILED: 'Failed to start application',
	DATABASE_CONFIG_LOG: 'Database config',
	SERVER_PORT_LOG: (port: number) => `Server running on port: ${port}`,
};

export const SEEDER_MESSAGES = {
	USER_SEEDER: {
		CLEAR_START: '🧹 Starting user data clearing process...',
		CLEAR_SUCCESS: '✅ All user data cleared successfully!',
		CLEAR_ERROR: '❌ Failed to clear user data',
		SEED_START: '🚀 Starting seeding process...',
		SEED_SUCCESS: '✅ Seeding completed successfully!',
		SEED_USER_CREATED: 'Created user: {{email}}',
		SEED_USER_EXISTS: 'User already exists: {{email}}',
		MONGO_NOT_CONNECTED: 'MongoDB is not connected!',
	},
};

export const ERROR_MESSAGES = {
	MONGO_CONNECTION_FAILED: 'MongoDB connection failed',
};

export const jwtConstants = {
	secret: 'DO NOT USE THIS VALUE. INSTEAD, CREATE A COMPLEX SECRET AND KEEP IT SAFE OUTSIDE OF THE SOURCE CODE.',
};
