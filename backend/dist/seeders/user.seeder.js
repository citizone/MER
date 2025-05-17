"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var UserSeeder_1;
var _a, _b;
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserSeeder = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const bcryptjs = require("bcryptjs");
const uuid_1 = require("uuid");
const faker_1 = require("@faker-js/faker");
const user_1 = require("../common/constants/user");
const seeder_constants_1 = require("../common/constants/seeder.constants");
const user_schema_1 = require("../users/schemas/user.schema");
let UserSeeder = UserSeeder_1 = class UserSeeder {
    userModel;
    connection;
    logger = new common_1.Logger(UserSeeder_1.name);
    config = {
        batchSize: 100,
        defaultCount: seeder_constants_1.SEEDER.USER.DEFAULT_COUNT || 10,
    };
    constructor(userModel, connection) {
        this.userModel = userModel;
        this.connection = connection;
    }
    ensureDatabaseConnection() {
        if (!this.connection.readyState) {
            this.logger.error(seeder_constants_1.SEEDER.USER.MESSAGES.DATABASE_NOT_CONNECTED);
            throw new Error('Database connection failed');
        }
    }
    async clear() {
        this.logger.log(seeder_constants_1.SEEDER.USER.MESSAGES.CLEAR_START);
        this.ensureDatabaseConnection();
        try {
            await this.userModel.deleteMany({});
            this.logger.log(seeder_constants_1.SEEDER.USER.MESSAGES.CLEAR_SUCCESS);
        }
        catch (error) {
            this.logger.error(`${seeder_constants_1.SEEDER.USER.MESSAGES.CLEAR_ERROR}: ${error.message}`, error.stack);
            throw error;
        }
    }
    generateRandomPhoneNumber() {
        return `0${faker_1.faker.string.numeric(9)}`;
    }
    generateUser(existingEmails, existingPhones) {
        let email;
        let mobilePhone;
        do {
            email = faker_1.faker.internet.email().toLowerCase();
            mobilePhone = this.generateRandomPhoneNumber();
        } while (existingEmails.has(email) || existingPhones.has(mobilePhone));
        existingEmails.add(email);
        existingPhones.add(mobilePhone);
        const firstName = faker_1.faker.person.firstName();
        const lastName = faker_1.faker.person.lastName();
        const hasLicense = faker_1.faker.datatype.boolean();
        const currentYear = new Date().getFullYear();
        return {
            id: (0, uuid_1.v4)(),
            name: `${firstName} ${lastName}`,
            firstName,
            lastName,
            mobilePhone,
            email,
            password: bcryptjs.hashSync(faker_1.faker.internet.password({ length: 12 }), 10),
            birthYear: currentYear - faker_1.faker.number.int({ min: 18, max: 65 }),
            gender: faker_1.faker.helpers.arrayElement(Object.values(user_1.Gender)).toLowerCase(),
            status: faker_1.faker.helpers.arrayElement(Object.values(user_1.UserStatus)),
            verified: faker_1.faker.datatype.boolean(),
            role: faker_1.faker.helpers.arrayElement(Object.keys(user_1.UserRole)),
            jobTitle: faker_1.faker.person.jobTitle(),
            telephone: faker_1.faker.datatype.boolean() ? this.generateRandomPhoneNumber() : undefined,
            licenseNumber: hasLicense ? faker_1.faker.string.alphanumeric(10).toUpperCase() : undefined,
            licenseState: hasLicense ? faker_1.faker.location.state({ abbreviated: true }) : undefined,
            zocCode: faker_1.faker.string.alphanumeric(8).toUpperCase(),
            stripeCustomerId: faker_1.faker.datatype.boolean() ? `cus_${faker_1.faker.string.alphanumeric(14)}` : undefined,
            avatar: faker_1.faker.image.avatar(),
        };
    }
    generateCustomUser(user) {
        const email = (user.email || faker_1.faker.internet.email()).toLowerCase();
        const mobilePhone = user.mobilePhone || this.generateRandomPhoneNumber();
        const firstName = user.firstName || faker_1.faker.person.firstName();
        const lastName = user.lastName || faker_1.faker.person.lastName();
        return {
            id: (0, uuid_1.v4)(),
            name: `${firstName} ${lastName}`,
            firstName,
            lastName,
            mobilePhone,
            email,
            password: bcryptjs.hashSync(user.password || faker_1.faker.internet.password({ length: 12 }), 10),
            birthYear: user.birthYear ? parseInt(user.birthYear, 10) || undefined : new Date().getFullYear() - 25,
            gender: user.gender && Object.values(user_1.Gender).includes(user.gender)
                ? user.gender.toLowerCase()
                : user_1.Gender.male,
            status: user.status && Object.values(user_1.UserStatus).includes(user.status)
                ? user.status.toLowerCase()
                : user_1.UserStatus.active,
            role: user.role && Object.keys(user_1.UserRole).includes(user.role)
                ? user.role
                : user_1.UserRole.customer,
            verified: user.verified ?? faker_1.faker.datatype.boolean(),
            jobTitle: user.jobTitle || faker_1.faker.person.jobTitle(),
            telephone: user.telephone || (faker_1.faker.datatype.boolean() ? this.generateRandomPhoneNumber() : undefined),
            licenseNumber: user.licenseNumber,
            licenseState: user.licenseState,
            zocCode: user.zocCode || faker_1.faker.string.alphanumeric(8).toUpperCase(),
            stripeCustomerId: user.stripeCustomerId,
            avatar: user.avatar || faker_1.faker.image.avatar(),
        };
    }
    async seed(count = this.config.defaultCount, customUsers = []) {
        this.logger.log(seeder_constants_1.SEEDER.USER.MESSAGES.SEED_START);
        this.ensureDatabaseConnection();
        if (count < 0) {
            throw new Error('Count must be non-negative');
        }
        const existingEmails = new Set(customUsers
            .map(u => u.email?.toLowerCase())
            .filter((email) => Boolean(email)));
        const existingPhones = new Set(customUsers
            .map(u => u.mobilePhone)
            .filter((phone) => Boolean(phone)));
        const users = [];
        const defaultCustomUsers = [
            {
                name: 'admin',
                firstName: 'admin',
                lastName: 'Phuc',
                email: 'admin@gmail.com',
                password: 'password123',
                mobilePhone: '0987654321',
                birthYear: '1995',
                gender: 'male',
                status: 'active',
                role: 'admin',
                jobTitle: 'Software Developer',
                telephone: '0218368921',
                zocCode: 'EFX4O867',
                avatar: 'https://cdn.jsdelivr.net/gh/faker-js/assets-person-portrait/female/512/9.jpg',
                verified: true,
            },
            {
                name: 'admin2',
                firstName: 'Admin2',
                lastName: 'Super',
                email: 'admin2@gmail.com',
                password: 'password123',
                mobilePhone: '0987654321',
                birthYear: '1995',
                gender: 'male',
                status: 'active',
                role: 'admin',
                jobTitle: 'Software Developer',
                telephone: '0218368921',
                zocCode: 'EFX4O867',
                avatar: 'https://cdn.jsdelivr.net/gh/faker-js/assets-person-portrait/female/512/9.jpg',
                verified: true,
            },
        ];
        for (const user of [...defaultCustomUsers, ...customUsers]) {
            users.push(this.generateCustomUser(user));
        }
        for (let i = 0; i < count; i++) {
            users.push(this.generateUser(existingEmails, existingPhones));
        }
        try {
            for (let i = 0; i < users.length; i += this.config.batchSize) {
                const batch = users.slice(i, i + this.config.batchSize);
                const existing = await this.userModel.find({ email: { $in: batch.map(u => u.email) } });
                const existingEmailsInDb = new Set(existing.map(u => u.email));
                const uniqueBatch = batch.filter(u => u.email && !existingEmailsInDb.has(u.email));
                if (uniqueBatch.length > 0) {
                    await this.userModel.insertMany(uniqueBatch);
                }
            }
            this.logger.log(seeder_constants_1.SEEDER.USER.MESSAGES.SEED_SUCCESS);
            users.forEach(user => {
                this.logger.log(seeder_constants_1.SEEDER.USER.MESSAGES.SEED_USER_CREATED.replace('{{email}}', user.email || 'unknown email'));
            });
        }
        catch (error) {
            this.logger.error(`${seeder_constants_1.SEEDER.USER.MESSAGES.SEED_ERROR}: ${error.message}`, error.stack);
            throw error;
        }
    }
};
exports.UserSeeder = UserSeeder;
exports.UserSeeder = UserSeeder = UserSeeder_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __param(1, (0, mongoose_1.InjectConnection)()),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Connection !== "undefined" && mongoose_2.Connection) === "function" ? _b : Object])
], UserSeeder);
//# sourceMappingURL=user.seeder.js.map