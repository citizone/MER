"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const config_1 = require("@nestjs/config");
const common_1 = require("@nestjs/common");
const app_module_1 = require("./app.module");
const all_exceptions_filter_1 = require("./common/filters/all-exceptions.filter");
const swagger_module_1 = require("./swagger.module");
const messages_1 = require("./common/constants/messages");
const user_seeder_1 = require("./seeders/user.seeder");
const mongoose_1 = require("@nestjs/mongoose");
const jwt_auth_guard_1 = require("./auth/jwt-auth.guard");
const core_2 = require("@nestjs/core");
const process = require("node:process");
const jwt_1 = require("@nestjs/jwt");
async function bootstrap() {
    const logger = new common_1.Logger('Bootstrap');
    let app;
    try {
        app = await core_1.NestFactory.create(app_module_1.AppModule);
        const configService = app.get(config_1.ConfigService);
        const port = configService.get('PORT') ?? 3000;
        app.useGlobalFilters(new all_exceptions_filter_1.AllExceptionsFilter());
        (0, swagger_module_1.setupSwagger)(app, configService);
        const reflector = app.get(core_2.Reflector);
        const jwtService = app.get(jwt_1.JwtService);
        app.useGlobalGuards(new jwt_auth_guard_1.JwtAuthGuard(reflector, jwtService));
        const mongooseConnection = app.get((0, mongoose_1.getConnectionToken)());
        if (mongooseConnection.readyState !== 1) {
            throw new Error('MongoDB is not connected!');
        }
        logger.debug('✅ MongoDB connection established successfully');
        if (process.env.SEED_COUNT_STATUS === 'ON') {
            console.log('🚀 Starting seeding process...');
            const usersSeeder = app.get(user_seeder_1.UserSeeder);
            await usersSeeder.clear();
            await usersSeeder.seed(process.env.SEED_COUNT ? parseInt(process.env.SEED_COUNT) : 10);
            console.log('🚀 Successfully seeded users.');
        }
        const databaseEnv = configService.get('database');
        logger.debug(`${messages_1.APP_MESSAGES.DATABASE_CONFIG_LOG}: ${JSON.stringify(databaseEnv)}`);
        logger.debug(messages_1.APP_MESSAGES.SERVER_PORT_LOG(port));
        await app.listen(port);
        logger.log(messages_1.APP_MESSAGES.BOOTSTRAP_SUCCESS(port));
    }
    catch (error) {
        logger.error(`${messages_1.APP_MESSAGES.BOOTSTRAP_FAILED}: ${error.message}`, error.stack);
        process.exit(1);
    }
}
bootstrap();
//# sourceMappingURL=main.js.map