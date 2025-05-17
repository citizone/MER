export declare const USER_ERRORS: {
    EMAIL_EXISTS: (email: string) => string;
    NOT_FOUND: (id: string) => string;
    NOT_EMAIL_FOUND: (email: string) => string;
    INVALID_ID: string;
    EMAIL_OR_ID_EXISTS: (email?: string, id?: string) => string;
};
export declare const TOPIC_ERRORS: {
    TITLE_EXISTS: (title: string) => string;
    NOT_FOUND: (id: string) => string;
    INVALID_ID: string;
};
