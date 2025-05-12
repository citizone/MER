"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.USER_ERRORS = void 0;
exports.USER_ERRORS = {
    EMAIL_EXISTS: function (email) { return "User with email ".concat(email, " already exists"); },
    NOT_FOUND: function (id) { return "User with id ".concat(id, " not found"); },
    INVALID_ID: 'Invalid UUID format for user ID',
    EMAIL_OR_ID_EXISTS: function (email, id) {
        return "User with ".concat(email ? "email ".concat(email) : '').concat(email && id ? ' or ' : '').concat(id ? "id ".concat(id) : '', " already exists");
    },
};
