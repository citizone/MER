"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hideSwaggerSchemas = hideSwaggerSchemas;
exports.setupSwagger = setupSwagger;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
function hideSwaggerSchemas(document, schemasToHide) {
    if (!document.components?.schemas)
        return;
    schemasToHide.forEach((schemaName) => {
        delete document.components.schemas[schemaName];
    });
    Object.entries(document.paths).forEach(([path, methods]) => {
        Object.entries(methods).forEach(([method, operation]) => {
            if (operation.responses) {
                Object.entries(operation.responses).forEach(([status, response]) => {
                    const schema = response.content?.['application/json']?.schema;
                    if (schema?.$ref && schemasToHide.includes(schema.$ref.split('/').pop())) {
                        response.content['application/json'].schema = { type: 'object' };
                    }
                    else if (schema?.items?.$ref && schemasToHide.includes(schema.items.$ref.split('/').pop())) {
                        response.content['application/json'].schema = { type: 'array', items: { type: 'object' } };
                    }
                });
            }
            const requestSchema = operation.requestBody?.content?.['application/json']?.schema;
            if (requestSchema?.$ref && schemasToHide.includes(requestSchema.$ref.split('/').pop())) {
                operation.requestBody.content['application/json'].schema = { type: 'object' };
            }
        });
    });
}
function setupSwagger(app, configService) {
    const logger = new common_1.Logger('SwaggerSetup');
    try {
        const appConfig = {
            appName: configService.get('APP_NAME') ?? 'MER',
            appDescription: configService.get('APP_DESCRIPTION') ?? 'The MER API description',
        };
        const swaggerConfig = new swagger_1.DocumentBuilder()
            .setTitle(`${appConfig.appName} API`)
            .setDescription(appConfig.appDescription)
            .setVersion('1.0')
            .build();
        const swaggerDocument = swagger_1.SwaggerModule.createDocument(app, swaggerConfig);
        const schemasToHide = ['User', 'CreateUserDto', 'UpdateUserDto', 'SearchUserDto', 'GetUserPageLimitDto'];
        hideSwaggerSchemas(swaggerDocument, schemasToHide);
        swagger_1.SwaggerModule.setup('api', app, swaggerDocument);
        logger.log('Swagger setup completed successfully');
    }
    catch (error) {
        logger.error(`Failed to setup Swagger: ${error.message}`, error.stack);
        throw error;
    }
}
//# sourceMappingURL=swagger.module.js.map