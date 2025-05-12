"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.APP_MESSAGES = void 0;
exports.APP_MESSAGES = {
    BOOTSTRAP_SUCCESS: function (port) { return "Application started successfully on port ".concat(port); },
    BOOTSTRAP_FAILED: 'Failed to start application',
    DATABASE_CONFIG_LOG: 'Database config',
    SERVER_PORT_LOG: function (port) { return "Server running on port: ".concat(port); },
};
