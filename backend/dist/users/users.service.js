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
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsersService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const uuid_1 = require("uuid");
const bcryptjs = require("bcryptjs");
const uuid_2 = require("uuid");
const user_schema_1 = require("./schemas/user.schema");
const error_constants_1 = require("../common/errors/error.constants");
let UsersService = class UsersService {
    userModel;
    constructor(userModel) {
        this.userModel = userModel;
    }
    async checkUserExists(criteria) {
        if (!criteria.email && !criteria.id)
            return true;
        const query = { $or: [...(criteria.email ? [{ email: criteria.email }] : []), ...(criteria.id ? [{ id: criteria.id }] : [])] };
        const user = await this.userModel.findOne(query).lean();
        return !user;
    }
    async checkEmailAvailability(email, excludeId) {
        const user = await this.userModel.findOne({ email, id: { $ne: excludeId } }).lean();
        if (user)
            throw new common_1.ConflictException(error_constants_1.USER_ERRORS.EMAIL_EXISTS(email));
    }
    async create(createUserDto) {
        try {
            const [isAvailable, hashedPassword] = await Promise.all([
                this.checkUserExists({ email: createUserDto.email }),
                bcryptjs.hash(createUserDto.password, 10),
            ]);
            if (!isAvailable)
                throw new common_1.ConflictException(error_constants_1.USER_ERRORS.EMAIL_EXISTS(createUserDto.email));
            const newUser = new this.userModel({
                ...createUserDto,
                id: (0, uuid_2.v4)(),
                password: hashedPassword,
                createdAt: new Date(),
                updatedAt: new Date(),
            });
            return await newUser.save();
        }
        catch (error) {
            if (error.name === 'ValidationError') {
                throw new common_1.BadRequestException({
                    status: 'error',
                    error: {
                        code: 400,
                        message: 'Validation failed',
                        details: Object.values(error.errors).map((err) => ({
                            property: err.path,
                            message: err.message,
                        })),
                    },
                });
            }
            throw error;
        }
    }
    async getAll() {
        const [users, total] = await Promise.all([
            this.userModel.find().lean().select('-__v -password'),
            this.userModel.countDocuments(),
        ]);
        return { data: users, meta: { total } };
    }
    async getUserPageLimit(page = 1, limit = 10, condition) {
        const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
        const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
        const filter = condition ? {
            $or: [{ name: { $regex: condition, $options: 'i' } }, {
                    email: {
                        $regex: condition,
                        $options: 'i',
                    },
                }],
        } : {};
        const skip = (sanitizedPage - 1) * sanitizedLimit;
        const [users, total] = await Promise.all([
            this.userModel.find(filter).skip(skip).limit(sanitizedLimit).lean().select('-__v -password'),
            this.userModel.countDocuments(filter),
        ]);
        return {
            data: users,
            meta: {
                total,
                page: sanitizedPage,
                limit: sanitizedLimit,
                totalPages: Math.ceil(total / sanitizedLimit),
            },
        };
    }
    async searchUsers(query) {
        const { name, email, sortBy, sortOrder = 'asc', page = 1, limit = 10 } = query;
        const filter = {};
        if (name)
            filter.name = { $regex: name, $options: 'i' };
        if (email)
            filter.email = { $regex: email, $options: 'i' };
        const validSortFields = ['name', 'email'];
        const sortField = validSortFields.includes(sortBy ?? '') ? sortBy : 'name';
        const sortDirection = sortOrder === 'desc' ? 'desc' : 'asc';
        const [users, total] = await Promise.all([
            this.userModel
                .find(filter)
                .sort([[sortField, sortDirection]])
                .skip((page - 1) * limit)
                .limit(limit)
                .lean()
                .select('-__v'),
            this.userModel.countDocuments(filter),
        ]);
        return {
            data: users,
            meta: { total, page, limit },
        };
    }
    async findOne(id) {
        if (!(0, uuid_1.validate)(id))
            throw new common_1.NotFoundException(error_constants_1.USER_ERRORS.INVALID_ID);
        const user = await this.userModel.findOne({ id }).lean();
        if (!user)
            throw new common_1.NotFoundException(error_constants_1.USER_ERRORS.NOT_FOUND(id));
        return user;
    }
    async findByNameAndPassword(email, password) {
        const [user] = await Promise.all([this.userModel.findOne({ email: new RegExp(`^${email.trim()}$`, 'i') })]);
        if (!user || !(await bcryptjs.compare(password.trim(), user.password))) {
            throw new common_1.NotFoundException(`Invalid credentials for user "${email}".`);
        }
        return user;
    }
    async update(id, updateUserDto) {
        if (!(0, uuid_1.validate)(id))
            throw new common_1.NotFoundException(error_constants_1.USER_ERRORS.INVALID_ID);
        if (await this.checkUserExists({ id }))
            throw new common_1.NotFoundException(error_constants_1.USER_ERRORS.NOT_FOUND(id));
        if (updateUserDto.email)
            await this.checkEmailAvailability(updateUserDto.email, id);
        const updatedUser = await this.userModel
            .findOneAndUpdate({ id }, updateUserDto, { new: true })
            .select('-__v');
        if (!updatedUser)
            throw new common_1.NotFoundException(error_constants_1.USER_ERRORS.NOT_FOUND(id));
        return updatedUser;
    }
    async remove(id) {
        if (!(0, uuid_1.validate)(id))
            throw new common_1.NotFoundException(error_constants_1.USER_ERRORS.INVALID_ID);
        const deletedUser = await this.userModel.findOneAndDelete({ id }).select('-__v');
        if (!deletedUser)
            throw new common_1.NotFoundException(error_constants_1.USER_ERRORS.NOT_FOUND(id));
        return deletedUser;
    }
};
exports.UsersService = UsersService;
exports.UsersService = UsersService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object])
], UsersService);
//# sourceMappingURL=users.service.js.map