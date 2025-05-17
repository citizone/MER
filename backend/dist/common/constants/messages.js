"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.jwtConstants = exports.ERROR_MESSAGES = exports.SEEDER_MESSAGES = exports.APP_MESSAGES = void 0;
exports.APP_MESSAGES = {
    BOOTSTRAP_SUCCESS: (port) => `Application started successfully on port ${port}`,
    BOOTSTRAP_FAILED: 'Failed to start application',
    DATABASE_CONFIG_LOG: 'Database config',
    SERVER_PORT_LOG: (port) => `Server running on port: ${port}`,
};
exports.SEEDER_MESSAGES = {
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
exports.ERROR_MESSAGES = {
    MONGO_CONNECTION_FAILED: 'MongoDB connection failed',
};
exports.jwtConstants = {
    secret: 'DO NOT USE THIS VALUE. INSTEAD, CREATE A COMPLEX SECRET AND KEEP IT SAFE OUTSIDE OF THE SOURCE CODE.',
};
//# sourceMappingURL=messages.js.map