"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TOPIC_ERRORS = exports.USER_ERRORS = void 0;
exports.USER_ERRORS = {
    EMAIL_EXISTS: (email) => `User with email ${email} already exists`,
    NOT_FOUND: (id) => `User with id ${id} not found`,
    NOT_EMAIL_FOUND: (email) => `User with email ${email} not found`,
    INVALID_ID: 'Invalid UUID format for user ID',
    EMAIL_OR_ID_EXISTS: (email, id) => `User with ${email ? `email ${email}` : ''}${email && id ? ' or ' : ''}${id ? `id ${id}` : ''} already exists`,
};
exports.TOPIC_ERRORS = {
    TITLE_EXISTS: (title) => `Topic with title ${title} already exists`,
    NOT_FOUND: (id) => `Topic with ID ${id} not found`,
    INVALID_ID: 'Invalid UUID format',
};
//# sourceMappingURL=error.constants.js.map