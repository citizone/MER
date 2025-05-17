export declare const APP_MESSAGES: {
    BOOTSTRAP_SUCCESS: (port: number) => string;
    BOOTSTRAP_FAILED: string;
    DATABASE_CONFIG_LOG: string;
    SERVER_PORT_LOG: (port: number) => string;
};
export declare const SEEDER_MESSAGES: {
    USER_SEEDER: {
        CLEAR_START: string;
        CLEAR_SUCCESS: string;
        CLEAR_ERROR: string;
        SEED_START: string;
        SEED_SUCCESS: string;
        SEED_USER_CREATED: string;
        SEED_USER_EXISTS: string;
        MONGO_NOT_CONNECTED: string;
    };
};
export declare const ERROR_MESSAGES: {
    MONGO_CONNECTION_FAILED: string;
};
export declare const jwtConstants: {
    secret: string;
};
