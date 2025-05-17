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
exports.EcommerceReviewsController = void 0;
const common_1 = require("@nestjs/common");
const ecommerce_reviews_service_1 = require("./ecommerce-reviews.service");
const create_ecommerce_review_dto_1 = require("./dto/create-ecommerce-review.dto");
const update_ecommerce_review_dto_1 = require("./dto/update-ecommerce-review.dto");
let EcommerceReviewsController = class EcommerceReviewsController {
    ecommerceReviewsService;
    constructor(ecommerceReviewsService) {
        this.ecommerceReviewsService = ecommerceReviewsService;
    }
    create(createEcommerceReviewDto) {
        return this.ecommerceReviewsService.create(createEcommerceReviewDto);
    }
    findAll() {
        return this.ecommerceReviewsService.findAll();
    }
    findOne(id) {
        return this.ecommerceReviewsService.findOne(+id);
    }
    update(id, updateEcommerceReviewDto) {
        return this.ecommerceReviewsService.update(+id, updateEcommerceReviewDto);
    }
    remove(id) {
        return this.ecommerceReviewsService.remove(+id);
    }
};
exports.EcommerceReviewsController = EcommerceReviewsController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_ecommerce_review_dto_1.CreateEcommerceReviewDto]),
    __metadata("design:returntype", void 0)
], EcommerceReviewsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], EcommerceReviewsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EcommerceReviewsController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_ecommerce_review_dto_1.UpdateEcommerceReviewDto]),
    __metadata("design:returntype", void 0)
], EcommerceReviewsController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EcommerceReviewsController.prototype, "remove", null);
exports.EcommerceReviewsController = EcommerceReviewsController = __decorate([
    (0, common_1.Controller)('ecommerce-reviews'),
    __metadata("design:paramtypes", [ecommerce_reviews_service_1.EcommerceReviewsService])
], EcommerceReviewsController);
//# sourceMappingURL=ecommerce-reviews.controller.js.map