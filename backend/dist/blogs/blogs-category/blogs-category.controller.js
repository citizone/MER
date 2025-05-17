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
exports.BlogsCategoryController = void 0;
const common_1 = require("@nestjs/common");
const blogs_category_service_1 = require("./blogs-category.service");
const create_blogs_category_dto_1 = require("./dto/create-blogs-category.dto");
const update_blogs_category_dto_1 = require("./dto/update-blogs-category.dto");
let BlogsCategoryController = class BlogsCategoryController {
    blogsCategoryService;
    constructor(blogsCategoryService) {
        this.blogsCategoryService = blogsCategoryService;
    }
    create(createBlogsCategoryDto) {
        return this.blogsCategoryService.create(createBlogsCategoryDto);
    }
    findAll() {
        return this.blogsCategoryService.findAll();
    }
    findOne(id) {
        return this.blogsCategoryService.findOne(+id);
    }
    update(id, updateBlogsCategoryDto) {
        return this.blogsCategoryService.update(+id, updateBlogsCategoryDto);
    }
    remove(id) {
        return this.blogsCategoryService.remove(+id);
    }
};
exports.BlogsCategoryController = BlogsCategoryController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_blogs_category_dto_1.CreateBlogsCategoryDto]),
    __metadata("design:returntype", void 0)
], BlogsCategoryController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], BlogsCategoryController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], BlogsCategoryController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_blogs_category_dto_1.UpdateBlogsCategoryDto]),
    __metadata("design:returntype", void 0)
], BlogsCategoryController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], BlogsCategoryController.prototype, "remove", null);
exports.BlogsCategoryController = BlogsCategoryController = __decorate([
    (0, common_1.Controller)('blogs-category'),
    __metadata("design:paramtypes", [blogs_category_service_1.BlogsCategoryService])
], BlogsCategoryController);
//# sourceMappingURL=blogs-category.controller.js.map