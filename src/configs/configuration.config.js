"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.database_config = void 0;
var database_config = function () { return ({
    database: {
        host: process.env.DATABASE_HOST || '',
        port: parseInt(process.env.DATABASE_PORT || '27017', 10),
        uri: process.env.DATABASE_URI || '',
    },
}); };
exports.database_config = database_config;
