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
Object.defineProperty(exports, "__esModule", { value: true });
exports.TopicSchema = exports.Topic = void 0;
const mongoose_1 = require("@nestjs/mongoose");
const topic_1 = require("../../../common/constants/topic");
let Topic = class Topic {
    id;
    title;
    description;
    category;
    status;
    createdBy;
    tags;
    thumbnail;
};
exports.Topic = Topic;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], Topic.prototype, "id", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Topic.prototype, "title", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Topic.prototype, "description", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: Object.values(topic_1.TopicCategory), required: true }),
    __metadata("design:type", String)
], Topic.prototype, "category", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: Object.values(topic_1.TopicStatus), required: true }),
    __metadata("design:type", String)
], Topic.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Topic.prototype, "createdBy", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], Topic.prototype, "tags", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], Topic.prototype, "thumbnail", void 0);
exports.Topic = Topic = __decorate([
    (0, mongoose_1.Schema)({ timestamps: true })
], Topic);
exports.TopicSchema = mongoose_1.SchemaFactory.createForClass(Topic);
//# sourceMappingURL=topics.schema.js.map