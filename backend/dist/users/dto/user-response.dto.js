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
var _a, _b;
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserResponseDto = void 0;
const swagger_1 = require("@nestjs/swagger");
const user_1 = require("../../common/constants/user");
class UserResponseDto {
    id;
    name;
    firstName;
    lastName;
    email;
    mobilePhone;
    birthYear;
    gender;
    status;
    role;
    jobTitle;
    telephone;
    licenseNumber;
    licenseState;
    zocCode;
    stripeCustomerId;
    avatar;
    verified;
    createdAt;
    updatedAt;
}
exports.UserResponseDto = UserResponseDto;
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Unique identifier of the user', example: '550e8400-e29b-41d4-a716-446655440000' }),
    __metadata("design:type", String)
], UserResponseDto.prototype, "id", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Full name of the user', example: 'Phuc Pham' }),
    __metadata("design:type", String)
], UserResponseDto.prototype, "name", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'First name of the user', example: 'Phuc' }),
    __metadata("design:type", String)
], UserResponseDto.prototype, "firstName", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Last name of the user', example: 'Pham' }),
    __metadata("design:type", String)
], UserResponseDto.prototype, "lastName", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Email address of the user', example: 'phuc.pham.dev@gmail.com' }),
    __metadata("design:type", String)
], UserResponseDto.prototype, "email", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Mobile phone number', example: '0987654321' }),
    __metadata("design:type", String)
], UserResponseDto.prototype, "mobilePhone", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Year of birth', example: 1990, required: false }),
    __metadata("design:type", Number)
], UserResponseDto.prototype, "birthYear", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Gender of the user', enum: user_1.Gender, example: user_1.Gender.male }),
    __metadata("design:type", String)
], UserResponseDto.prototype, "gender", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Status of the user', enum: user_1.UserStatus, example: user_1.UserStatus.active }),
    __metadata("design:type", String)
], UserResponseDto.prototype, "status", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Role of the user', enum: Object.keys(user_1.UserRole), example: user_1.UserRole.admin }),
    __metadata("design:type", Object)
], UserResponseDto.prototype, "role", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Job title of the user', example: 'Software Developer', required: false }),
    __metadata("design:type", String)
], UserResponseDto.prototype, "jobTitle", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Telephone number', example: '0123456789', required: false }),
    __metadata("design:type", String)
], UserResponseDto.prototype, "telephone", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'License number', example: 'ABC1234567', required: false }),
    __metadata("design:type", String)
], UserResponseDto.prototype, "licenseNumber", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'License state', example: 'CA', required: false }),
    __metadata("design:type", String)
], UserResponseDto.prototype, "licenseState", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Zoc code', example: 'ZOC12345', required: false }),
    __metadata("design:type", String)
], UserResponseDto.prototype, "zocCode", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Stripe customer ID', example: 'cus_123456789', required: false }),
    __metadata("design:type", String)
], UserResponseDto.prototype, "stripeCustomerId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Avatar URL', example: 'https://example.com/avatar.jpg', required: false }),
    __metadata("design:type", String)
], UserResponseDto.prototype, "avatar", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Whether the user is verified', example: true }),
    __metadata("design:type", Boolean)
], UserResponseDto.prototype, "verified", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Creation timestamp', example: '2025-05-16T08:08:00.000Z' }),
    __metadata("design:type", typeof (_a = typeof Date !== "undefined" && Date) === "function" ? _a : Object)
], UserResponseDto.prototype, "createdAt", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Last update timestamp', example: '2025-05-16T08:08:00.000Z' }),
    __metadata("design:type", typeof (_b = typeof Date !== "undefined" && Date) === "function" ? _b : Object)
], UserResponseDto.prototype, "updatedAt", void 0);
//# sourceMappingURL=user-response.dto.js.map