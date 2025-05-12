"use strict";
var __esDecorate = (this && this.__esDecorate) || function (ctor, descriptorIn, decorators, contextIn, initializers, extraInitializers) {
    function accept(f) { if (f !== void 0 && typeof f !== "function") throw new TypeError("Function expected"); return f; }
    var kind = contextIn.kind, key = kind === "getter" ? "get" : kind === "setter" ? "set" : "value";
    var target = !descriptorIn && ctor ? contextIn["static"] ? ctor : ctor.prototype : null;
    var descriptor = descriptorIn || (target ? Object.getOwnPropertyDescriptor(target, contextIn.name) : {});
    var _, done = false;
    for (var i = decorators.length - 1; i >= 0; i--) {
        var context = {};
        for (var p in contextIn) context[p] = p === "access" ? {} : contextIn[p];
        for (var p in contextIn.access) context.access[p] = contextIn.access[p];
        context.addInitializer = function (f) { if (done) throw new TypeError("Cannot add initializers after decoration has completed"); extraInitializers.push(accept(f || null)); };
        var result = (0, decorators[i])(kind === "accessor" ? { get: descriptor.get, set: descriptor.set } : descriptor[key], context);
        if (kind === "accessor") {
            if (result === void 0) continue;
            if (result === null || typeof result !== "object") throw new TypeError("Object expected");
            if (_ = accept(result.get)) descriptor.get = _;
            if (_ = accept(result.set)) descriptor.set = _;
            if (_ = accept(result.init)) initializers.unshift(_);
        }
        else if (_ = accept(result)) {
            if (kind === "field") initializers.unshift(_);
            else descriptor[key] = _;
        }
    }
    if (target) Object.defineProperty(target, contextIn.name, descriptor);
    done = true;
};
var __runInitializers = (this && this.__runInitializers) || function (thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
        value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
var __setFunctionName = (this && this.__setFunctionName) || function (f, name, prefix) {
    if (typeof name === "symbol") name = name.description ? "[".concat(name.description, "]") : "";
    return Object.defineProperty(f, "name", { configurable: true, value: prefix ? "".concat(prefix, " ", name) : name });
};
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsersService = void 0;
var common_1 = require("@nestjs/common");
var uuid_1 = require("uuid");
var error_constants_1 = require("@common/errors/error.constants");
/**
 * Service for handling user-related operations.
 */
var UsersService = function () {
    var _classDecorators = [(0, common_1.Injectable)()];
    var _classDescriptor;
    var _classExtraInitializers = [];
    var _classThis;
    var UsersService = _classThis = /** @class */ (function () {
        function UsersService_1(userModel) {
            this.userModel = userModel;
        }
        /**
         * Checks if a user exists by email or ID.
         * @param criteria - Search criteria (email or id).
         * @throws NotFoundException if user not found (for ID).
         * @throws ConflictException if user exists (for email).
         */
        UsersService_1.prototype.checkUserExists = function (criteria) {
            return __awaiter(this, void 0, void 0, function () {
                var email, id, query, user;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            email = criteria.email, id = criteria.id;
                            if (!email && !id) {
                                return [2 /*return*/, true]; // No criteria provided, consider it available
                            }
                            query = {
                                $or: __spreadArray(__spreadArray([], (email ? [{ email: email }] : []), true), (id ? [{ id: id }] : []), true),
                            };
                            return [4 /*yield*/, this.userModel.findOne(query).lean().exec()];
                        case 1:
                            user = _a.sent();
                            return [2 /*return*/, !user];
                    }
                });
            });
        };
        /**
         * Checks if the email is available for a user other than the one with the given ID.
         * @param email - Email to check.
         * @param excludeId - ID of the user to exclude from the check.
         * @throws ConflictException if email is used by another user.
         */
        UsersService_1.prototype.checkEmailAvailability = function (email, excludeId) {
            return __awaiter(this, void 0, void 0, function () {
                var user;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0: return [4 /*yield*/, this.userModel.findOne({ email: email, id: { $ne: excludeId } }).lean().exec()];
                        case 1:
                            user = _a.sent();
                            if (user) {
                                throw new common_1.ConflictException(error_constants_1.USER_ERRORS.EMAIL_EXISTS(email));
                            }
                            return [2 /*return*/];
                    }
                });
            });
        };
        /**
         * Creates a new user.
         * @param createUserDto - Data to create a user.
         * @returns Created user.
         */
        UsersService_1.prototype.create = function (createUserDto) {
            return __awaiter(this, void 0, void 0, function () {
                var isAvailable, newUser;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0: return [4 /*yield*/, this.checkUserExists({
                                email: createUserDto.email,
                                id: createUserDto.id,
                            })];
                        case 1:
                            isAvailable = _a.sent();
                            if (!isAvailable) {
                                throw new common_1.ConflictException(error_constants_1.USER_ERRORS.EMAIL_OR_ID_EXISTS(createUserDto.email, createUserDto.id));
                            }
                            newUser = new this.userModel(createUserDto);
                            return [2 /*return*/, newUser.save()];
                    }
                });
            });
        };
        /**
         * Retrieves all users with pagination metadata.
         * @returns List of users and metadata.
         */
        UsersService_1.prototype.findAll = function () {
            return __awaiter(this, arguments, void 0, function (page, limit) {
                var skip, _a, users, total;
                if (page === void 0) { page = 1; }
                if (limit === void 0) { limit = 10; }
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            skip = (page - 1) * limit;
                            return [4 /*yield*/, Promise.all([
                                    this.userModel.find().skip(skip).limit(limit).lean().select('-__v').exec(),
                                    this.userModel.countDocuments().exec(),
                                ])];
                        case 1:
                            _a = _b.sent(), users = _a[0], total = _a[1];
                            return [2 /*return*/, {
                                    data: users,
                                    meta: { total: total, page: page, limit: limit },
                                }];
                    }
                });
            });
        };
        /**
         * Advanced search for users by name and/or email with sorting and pagination.
         * @param query - Search criteria (name, email, sortBy, sortOrder, page, limit).
         * @returns List of matching users and metadata.
         */
        UsersService_1.prototype.searchUsers = function (query) {
            return __awaiter(this, void 0, void 0, function () {
                var name, email, sortBy, _a, sortOrder, _b, page, _c, limit, filter, validSortFields, sortField, sortDirection, sortOptions, skip, _d, users, total;
                return __generator(this, function (_e) {
                    switch (_e.label) {
                        case 0:
                            name = query.name, email = query.email, sortBy = query.sortBy, _a = query.sortOrder, sortOrder = _a === void 0 ? 'asc' : _a, _b = query.page, page = _b === void 0 ? 1 : _b, _c = query.limit, limit = _c === void 0 ? 10 : _c;
                            filter = {};
                            if (name)
                                filter.name = { $regex: name, $options: 'i' };
                            if (email)
                                filter.email = { $regex: email, $options: 'i' };
                            validSortFields = ['name', 'email'];
                            sortField = validSortFields.includes(sortBy !== null && sortBy !== void 0 ? sortBy : '') ? sortBy : 'name';
                            sortDirection = sortOrder === 'desc' ? -1 : 1;
                            sortOptions = [[sortField, sortDirection === -1 ? 'desc' : 'asc']];
                            skip = (page - 1) * limit;
                            return [4 /*yield*/, Promise.all([
                                    this.userModel
                                        .find(filter)
                                        .sort(sortOptions)
                                        .skip(skip)
                                        .limit(limit)
                                        .lean()
                                        .select('-__v')
                                        .exec(),
                                    this.userModel.countDocuments(filter).exec(),
                                ])];
                        case 1:
                            _d = _e.sent(), users = _d[0], total = _d[1];
                            return [2 /*return*/, {
                                    data: users,
                                    meta: { total: total, page: page, limit: limit },
                                }];
                    }
                });
            });
        };
        /**
         * Retrieves a user by ID.
         * @param id - User ID.
         * @returns Found user.
         * @throws NotFoundException if user not found.
         */
        UsersService_1.prototype.findOne = function (id) {
            return __awaiter(this, void 0, void 0, function () {
                var user;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            if (!(0, uuid_1.validate)(id)) {
                                throw new common_1.NotFoundException(error_constants_1.USER_ERRORS.INVALID_ID);
                            }
                            return [4 /*yield*/, this.userModel.findOne({ id: id }).lean().exec()];
                        case 1:
                            user = _a.sent();
                            if (!user) {
                                throw new common_1.NotFoundException(error_constants_1.USER_ERRORS.NOT_FOUND(id));
                            }
                            return [2 /*return*/, user];
                    }
                });
            });
        };
        /**
         * Updates a user by ID.
         * @param id - User ID.
         * @param updateUserDto - Data to update.
         * @returns Updated user.
         * @throws NotFoundException if user not found.
         * @throws ConflictException if email is used by another user.
         */
        UsersService_1.prototype.update = function (id, updateUserDto) {
            return __awaiter(this, void 0, void 0, function () {
                var isIdAvailable, updatedUser;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            if (!(0, uuid_1.validate)(id)) {
                                throw new common_1.NotFoundException(error_constants_1.USER_ERRORS.INVALID_ID);
                            }
                            return [4 /*yield*/, this.checkUserExists({ id: id })];
                        case 1:
                            isIdAvailable = _a.sent();
                            if (isIdAvailable) {
                                throw new common_1.NotFoundException(error_constants_1.USER_ERRORS.NOT_FOUND(id));
                            }
                            if (!updateUserDto.email) return [3 /*break*/, 3];
                            return [4 /*yield*/, this.checkEmailAvailability(updateUserDto.email, id)];
                        case 2:
                            _a.sent();
                            _a.label = 3;
                        case 3: return [4 /*yield*/, this.userModel
                                .findOneAndUpdate({ id: id }, updateUserDto, { new: true })
                                .select('-__v')
                                .exec()];
                        case 4:
                            updatedUser = _a.sent();
                            if (!updatedUser) {
                                throw new common_1.NotFoundException(error_constants_1.USER_ERRORS.NOT_FOUND(id));
                            }
                            return [2 /*return*/, updatedUser];
                    }
                });
            });
        };
        /**
         * Deletes a user by ID.
         * @param id - User ID.
         * @returns Deleted user.
         * @throws NotFoundException if user not found.
         */
        UsersService_1.prototype.remove = function (id) {
            return __awaiter(this, void 0, void 0, function () {
                var deletedUser;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            if (!(0, uuid_1.validate)(id)) {
                                throw new common_1.NotFoundException(error_constants_1.USER_ERRORS.INVALID_ID);
                            }
                            return [4 /*yield*/, this.checkUserExists({ id: id })];
                        case 1:
                            _a.sent();
                            return [4 /*yield*/, this.userModel.findOneAndDelete({ id: id }).select('-__v').exec()];
                        case 2:
                            deletedUser = _a.sent();
                            if (!deletedUser) {
                                throw new common_1.NotFoundException(error_constants_1.USER_ERRORS.NOT_FOUND(id));
                            }
                            return [2 /*return*/, deletedUser];
                    }
                });
            });
        };
        return UsersService_1;
    }());
    __setFunctionName(_classThis, "UsersService");
    (function () {
        var _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
        __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
        UsersService = _classThis = _classDescriptor.value;
        if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        __runInitializers(_classThis, _classExtraInitializers);
    })();
    return UsersService = _classThis;
}();
exports.UsersService = UsersService;
