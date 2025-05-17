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
exports.EcommerceProductionCollectionsController = void 0;
const common_1 = require("@nestjs/common");
const ecommerce_production_collections_service_1 = require("./ecommerce-production-collections.service");
const create_ecommerce_production_collection_dto_1 = require("./dto/create-ecommerce-production-collection.dto");
const update_ecommerce_production_collection_dto_1 = require("./dto/update-ecommerce-production-collection.dto");
let EcommerceProductionCollectionsController = class EcommerceProductionCollectionsController {
    ecommerceProductionCollectionsService;
    constructor(ecommerceProductionCollectionsService) {
        this.ecommerceProductionCollectionsService = ecommerceProductionCollectionsService;
    }
    create(createEcommerceProductionCollectionDto) {
        return this.ecommerceProductionCollectionsService.create(createEcommerceProductionCollectionDto);
    }
    findAll() {
        return this.ecommerceProductionCollectionsService.findAll();
    }
    findOne(id) {
        return this.ecommerceProductionCollectionsService.findOne(+id);
    }
    update(id, updateEcommerceProductionCollectionDto) {
        return this.ecommerceProductionCollectionsService.update(+id, updateEcommerceProductionCollectionDto);
    }
    remove(id) {
        return this.ecommerceProductionCollectionsService.remove(+id);
    }
};
exports.EcommerceProductionCollectionsController = EcommerceProductionCollectionsController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_ecommerce_production_collection_dto_1.CreateEcommerceProductionCollectionDto]),
    __metadata("design:returntype", void 0)
], EcommerceProductionCollectionsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], EcommerceProductionCollectionsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EcommerceProductionCollectionsController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_ecommerce_production_collection_dto_1.UpdateEcommerceProductionCollectionDto]),
    __metadata("design:returntype", void 0)
], EcommerceProductionCollectionsController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EcommerceProductionCollectionsController.prototype, "remove", null);
exports.EcommerceProductionCollectionsController = EcommerceProductionCollectionsController = __decorate([
    (0, common_1.Controller)('ecommerce-production-collections'),
    __metadata("design:paramtypes", [ecommerce_production_collections_service_1.EcommerceProductionCollectionsService])
], EcommerceProductionCollectionsController);
//# sourceMappingURL=ecommerce-production-collections.controller.js.map