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
Object.defineProperty(exports, "__esModule", { value: true });
exports.TopicsCategoryController = void 0;
const common_1 = require("@nestjs/common");
const topics_category_service_1 = require("./topics-category.service");
const create_topics_category_dto_1 = require("./dto/create-topics-category.dto");
const update_topics_category_dto_1 = require("./dto/update-topics-category.dto");
let TopicsCategoryController = class TopicsCategoryController {
    topicsCategoryService;
    constructor(topicsCategoryService) {
        this.topicsCategoryService = topicsCategoryService;
    }
    create(createTopicsCategoryDto) {
        return this.topicsCategoryService.create(createTopicsCategoryDto);
    }
    findAll() {
        return this.topicsCategoryService.findAll();
    }
    findOne(id) {
        return this.topicsCategoryService.findOne(+id);
    }
    update(id, updateTopicsCategoryDto) {
        return this.topicsCategoryService.update(+id, updateTopicsCategoryDto);
    }
    remove(id) {
        return this.topicsCategoryService.remove(+id);
    }
};
exports.TopicsCategoryController = TopicsCategoryController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_topics_category_dto_1.CreateTopicsCategoryDto]),
    __metadata("design:returntype", void 0)
], TopicsCategoryController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], TopicsCategoryController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], TopicsCategoryController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_topics_category_dto_1.UpdateTopicsCategoryDto]),
    __metadata("design:returntype", void 0)
], TopicsCategoryController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], TopicsCategoryController.prototype, "remove", null);
exports.TopicsCategoryController = TopicsCategoryController = __decorate([
    (0, common_1.Controller)('topics-category'),
    __metadata("design:paramtypes", [topics_category_service_1.TopicsCategoryService])
], TopicsCategoryController);
//# sourceMappingURL=topics-category.controller.js.map