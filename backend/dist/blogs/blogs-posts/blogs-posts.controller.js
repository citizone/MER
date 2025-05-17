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
exports.BlogsPostsController = void 0;
const common_1 = require("@nestjs/common");
const blogs_posts_service_1 = require("./blogs-posts.service");
const create_blogs_post_dto_1 = require("./dto/create-blogs-post.dto");
const update_blogs_post_dto_1 = require("./dto/update-blogs-post.dto");
let BlogsPostsController = class BlogsPostsController {
    blogsPostsService;
    constructor(blogsPostsService) {
        this.blogsPostsService = blogsPostsService;
    }
    create(createBlogsPostDto) {
        return this.blogsPostsService.create(createBlogsPostDto);
    }
    findAll() {
        return this.blogsPostsService.findAll();
    }
    findOne(id) {
        return this.blogsPostsService.findOne(+id);
    }
    update(id, updateBlogsPostDto) {
        return this.blogsPostsService.update(+id, updateBlogsPostDto);
    }
    remove(id) {
        return this.blogsPostsService.remove(+id);
    }
};
exports.BlogsPostsController = BlogsPostsController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_blogs_post_dto_1.CreateBlogsPostDto]),
    __metadata("design:returntype", void 0)
], BlogsPostsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], BlogsPostsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], BlogsPostsController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_blogs_post_dto_1.UpdateBlogsPostDto]),
    __metadata("design:returntype", void 0)
], BlogsPostsController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], BlogsPostsController.prototype, "remove", null);
exports.BlogsPostsController = BlogsPostsController = __decorate([
    (0, common_1.Controller)('blogs-posts'),
    __metadata("design:paramtypes", [blogs_posts_service_1.BlogsPostsService])
], BlogsPostsController);
//# sourceMappingURL=blogs-posts.controller.js.map