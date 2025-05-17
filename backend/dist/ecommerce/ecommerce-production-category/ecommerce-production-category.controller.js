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
exports.EcommerceProductionCategoryController = void 0;
const common_1 = require("@nestjs/common");
const ecommerce_production_category_service_1 = require("./ecommerce-production-category.service");
const create_ecommerce_production_category_dto_1 = require("./dto/create-ecommerce-production-category.dto");
const update_ecommerce_production_category_dto_1 = require("./dto/update-ecommerce-production-category.dto");
let EcommerceProductionCategoryController = class EcommerceProductionCategoryController {
    ecommerceProductionCategoryService;
    constructor(ecommerceProductionCategoryService) {
        this.ecommerceProductionCategoryService = ecommerceProductionCategoryService;
    }
    create(createEcommerceProductionCategoryDto) {
        return this.ecommerceProductionCategoryService.create(createEcommerceProductionCategoryDto);
    }
    findAll() {
        return this.ecommerceProductionCategoryService.findAll();
    }
    findOne(id) {
        return this.ecommerceProductionCategoryService.findOne(+id);
    }
    update(id, updateEcommerceProductionCategoryDto) {
        return this.ecommerceProductionCategoryService.update(+id, updateEcommerceProductionCategoryDto);
    }
    remove(id) {
        return this.ecommerceProductionCategoryService.remove(+id);
    }
};
exports.EcommerceProductionCategoryController = EcommerceProductionCategoryController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_ecommerce_production_category_dto_1.CreateEcommerceProductionCategoryDto]),
    __metadata("design:returntype", void 0)
], EcommerceProductionCategoryController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], EcommerceProductionCategoryController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EcommerceProductionCategoryController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_ecommerce_production_category_dto_1.UpdateEcommerceProductionCategoryDto]),
    __metadata("design:returntype", void 0)
], EcommerceProductionCategoryController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EcommerceProductionCategoryController.prototype, "remove", null);
exports.EcommerceProductionCategoryController = EcommerceProductionCategoryController = __decorate([
    (0, common_1.Controller)('ecommerce-production-category'),
    __metadata("design:paramtypes", [ecommerce_production_category_service_1.EcommerceProductionCategoryService])
], EcommerceProductionCategoryController);
//# sourceMappingURL=ecommerce-production-category.controller.js.map