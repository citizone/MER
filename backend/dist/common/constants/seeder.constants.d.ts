export declare const SEEDER: {
    readonly USER: {
        readonly DEFAULT_COUNT: 15;
        readonly CUSTOM_USERS: readonly [{
            readonly name: "Phuc";
            readonly email: "phuc.pham.dev@gmail.com";
            readonly password: "password123";
        }, {
            readonly name: "Phuc2";
            readonly email: "phuc2@gmail.com";
            readonly password: "password123";
        }];
        readonly MESSAGES: {
            readonly MONGO_NOT_CONNECTED: "MongoDB connection not established";
            readonly CLEAR_START: "Starting user data clearance...";
            readonly CLEAR_SUCCESS: "User data cleared successfully";
            readonly CLEAR_ERROR: "Failed to clear user data";
            readonly SEED_START: "Starting user seeding...";
            readonly SEED_SUCCESS: "User seeding completed successfully";
            readonly SEED_USER_CREATED: "User created: {{email}}";
            readonly SEED_USER_EXISTS: "User already exists: {{email}}";
            readonly SEED_ERROR: "Failed to seed users";
            readonly DATABASE_NOT_CONNECTED: "Database not connected";
            readonly DUPLICATE_EMAIL_WARNING: "Skipping duplicate email: {{email}}";
        };
        readonly SEED: {
            readonly SUCCESS: "User seeding completed";
        };
        readonly CLEAR: {
            readonly SUCCESS: "User seeding completed";
        };
    };
    readonly COMMANDS: {
        readonly USER: {
            readonly SEED: {
                readonly COMMAND: "seed:users";
                readonly DESCRIPTION: "Seed users into the database";
                readonly SUCCESS: "User seeding completed";
            };
            readonly CLEAR: {
                readonly COMMAND: "clear:users";
                readonly DESCRIPTION: "Clear all users from the database";
                readonly SUCCESS: "User data cleared successfully";
            };
        };
    };
    readonly TOPIC: {
        readonly DEFAULT_COUNT: 10;
        readonly MESSAGES: {
            readonly DATABASE_NOT_CONNECTED: "Database connection failed for topic seeder";
            readonly CLEAR_START: "Clearing topic collection";
            readonly CLEAR_SUCCESS: "Topic collection cleared successfully";
            readonly CLEAR_ERROR: "Error clearing topic collection";
            readonly SEED_START: "Seeding topic collection";
            readonly SEED_SUCCESS: "Topics seeded successfully";
            readonly SEED_ERROR: "Error seeding topics";
            readonly SEED_TOPIC_CREATED: "Created topic: {{title}}";
        };
    };
    readonly MESSAGES: {
        readonly MONGO_NOT_CONNECTED: "MongoDB connection not established";
        readonly CLEAR_START: "Starting user data clearance...";
        readonly CLEAR_SUCCESS: "User data cleared successfully";
        readonly CLEAR_ERROR: "Failed to clear user data";
        readonly SEED_START: "Starting user seeding...";
        readonly SEED_SUCCESS: "User seeding completed successfully";
        readonly SEED_USER_CREATED: "User created: {{email}}";
        readonly SEED_USER_EXISTS: "User already exists: {{email}}";
        readonly SEED_ERROR: "Failed to seed users";
        readonly DATABASE_NOT_CONNECTED: "Database not connected";
        readonly DUPLICATE_EMAIL_WARNING: "Skipping duplicate email: {{email}}";
        readonly USER: {
            readonly SEED: {
                readonly COMMAND: "seed:users";
                readonly DESCRIPTION: "Seed users into the database";
                readonly SUCCESS: "User seeding completed";
            };
            readonly CLEAR: {
                readonly COMMAND: "clear:users";
                readonly DESCRIPTION: "Clear all users from the database";
                readonly SUCCESS: "User data cleared successfully";
            };
        };
    };
};
export type CustomUser = typeof SEEDER.USER.CUSTOM_USERS[number];
