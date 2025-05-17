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
exports.EcommerceProductionTagsController = void 0;
const common_1 = require("@nestjs/common");
const ecommerce_production_tags_service_1 = require("./ecommerce-production-tags.service");
const create_ecommerce_production_tag_dto_1 = require("./dto/create-ecommerce-production-tag.dto");
const update_ecommerce_production_tag_dto_1 = require("./dto/update-ecommerce-production-tag.dto");
let EcommerceProductionTagsController = class EcommerceProductionTagsController {
    ecommerceProductionTagsService;
    constructor(ecommerceProductionTagsService) {
        this.ecommerceProductionTagsService = ecommerceProductionTagsService;
    }
    create(createEcommerceProductionTagDto) {
        return this.ecommerceProductionTagsService.create(createEcommerceProductionTagDto);
    }
    findAll() {
        return this.ecommerceProductionTagsService.findAll();
    }
    findOne(id) {
        return this.ecommerceProductionTagsService.findOne(+id);
    }
    update(id, updateEcommerceProductionTagDto) {
        return this.ecommerceProductionTagsService.update(+id, updateEcommerceProductionTagDto);
    }
    remove(id) {
        return this.ecommerceProductionTagsService.remove(+id);
    }
};
exports.EcommerceProductionTagsController = EcommerceProductionTagsController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_ecommerce_production_tag_dto_1.CreateEcommerceProductionTagDto]),
    __metadata("design:returntype", void 0)
], EcommerceProductionTagsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], EcommerceProductionTagsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EcommerceProductionTagsController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_ecommerce_production_tag_dto_1.UpdateEcommerceProductionTagDto]),
    __metadata("design:returntype", void 0)
], EcommerceProductionTagsController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EcommerceProductionTagsController.prototype, "remove", null);
exports.EcommerceProductionTagsController = EcommerceProductionTagsController = __decorate([
    (0, common_1.Controller)('ecommerce-production-tags'),
    __metadata("design:paramtypes", [ecommerce_production_tags_service_1.EcommerceProductionTagsService])
], EcommerceProductionTagsController);
//# sourceMappingURL=ecommerce-production-tags.controller.js.map