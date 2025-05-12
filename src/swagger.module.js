"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hideSwaggerSchemas = hideSwaggerSchemas;
exports.setupSwagger = setupSwagger;
var common_1 = require("@nestjs/common");
var swagger_1 = require("@nestjs/swagger");
/**
 * Removes specified schemas from Swagger document and replaces references with generic types.
 * @param document - The Swagger document to modify.
 * @param schemasToHide - Array of schema names to hide.
 */
function hideSwaggerSchemas(document, schemasToHide) {
    var _a;
    if (!((_a = document.components) === null || _a === void 0 ? void 0 : _a.schemas))
        return;
    // Remove specified schemas
    schemasToHide.forEach(function (schemaName) {
        delete document.components.schemas[schemaName];
    });
    // Replace references to hidden schemas in responses and request bodies
    Object.entries(document.paths).forEach(function (_a) {
        var path = _a[0], methods = _a[1];
        Object.entries(methods).forEach(function (_a) {
            var _b, _c, _d;
            var method = _a[0], operation = _a[1];
            // Handle responses
            if (operation.responses) {
                Object.entries(operation.responses).forEach(function (_a) {
                    var _b, _c, _d;
                    var status = _a[0], response = _a[1];
                    var schema = (_c = (_b = response.content) === null || _b === void 0 ? void 0 : _b['application/json']) === null || _c === void 0 ? void 0 : _c.schema;
                    if ((schema === null || schema === void 0 ? void 0 : schema.$ref) && schemasToHide.includes(schema.$ref.split('/').pop())) {
                        response.content['application/json'].schema = { type: 'object' };
                    }
                    else if (((_d = schema === null || schema === void 0 ? void 0 : schema.items) === null || _d === void 0 ? void 0 : _d.$ref) && schemasToHide.includes(schema.items.$ref.split('/').pop())) {
                        response.content['application/json'].schema = { type: 'array', items: { type: 'object' } };
                    }
                });
            }
            // Handle request bodies
            var requestSchema = (_d = (_c = (_b = operation.requestBody) === null || _b === void 0 ? void 0 : _b.content) === null || _c === void 0 ? void 0 : _c['application/json']) === null || _d === void 0 ? void 0 : _d.schema;
            if ((requestSchema === null || requestSchema === void 0 ? void 0 : requestSchema.$ref) && schemasToHide.includes(requestSchema.$ref.split('/').pop())) {
                operation.requestBody.content['application/json'].schema = { type: 'object' };
            }
        });
    });
}
/**
 * Configures Swagger for the NestJS application.
 * @param app - The NestJS application instance.
 * @param configService - The ConfigService instance.
 */
function setupSwagger(app, configService) {
    var _a, _b;
    var logger = new common_1.Logger('SwaggerSetup');
    try {
        // Load app configuration
        var appConfig = {
            appName: (_a = configService.get('APP_NAME')) !== null && _a !== void 0 ? _a : 'MER',
            appDescription: (_b = configService.get('APP_DESCRIPTION')) !== null && _b !== void 0 ? _b : 'The MER API description',
        };
        // Configure Swagger
        var swaggerConfig = new swagger_1.DocumentBuilder()
            .setTitle("".concat(appConfig.appName, " API"))
            .setDescription(appConfig.appDescription)
            .setVersion('1.0')
            .build();
        var swaggerDocument = swagger_1.SwaggerModule.createDocument(app, swaggerConfig);
        // Hide specific schemas in Swagger
        var schemasToHide = ['User', 'CreateUserDto', 'UpdateUserDto', 'SearchUserDto'];
        hideSwaggerSchemas(swaggerDocument, schemasToHide);
        // Setup Swagger UI at /api
        swagger_1.SwaggerModule.setup('api', app, swaggerDocument);
        logger.log('Swagger setup completed successfully');
    }
    catch (error) {
        logger.error("Failed to setup Swagger: ".concat(error.message), error.stack);
        throw error;
    }
}
