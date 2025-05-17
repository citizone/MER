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
exports.EcommerceProductionPricesController = void 0;
const common_1 = require("@nestjs/common");
const ecommerce_production_prices_service_1 = require("./ecommerce-production-prices.service");
const create_ecommerce_production_price_dto_1 = require("./dto/create-ecommerce-production-price.dto");
const update_ecommerce_production_price_dto_1 = require("./dto/update-ecommerce-production-price.dto");
let EcommerceProductionPricesController = class EcommerceProductionPricesController {
    ecommerceProductionPricesService;
    constructor(ecommerceProductionPricesService) {
        this.ecommerceProductionPricesService = ecommerceProductionPricesService;
    }
    create(createEcommerceProductionPriceDto) {
        return this.ecommerceProductionPricesService.create(createEcommerceProductionPriceDto);
    }
    findAll() {
        return this.ecommerceProductionPricesService.findAll();
    }
    findOne(id) {
        return this.ecommerceProductionPricesService.findOne(+id);
    }
    update(id, updateEcommerceProductionPriceDto) {
        return this.ecommerceProductionPricesService.update(+id, updateEcommerceProductionPriceDto);
    }
    remove(id) {
        return this.ecommerceProductionPricesService.remove(+id);
    }
};
exports.EcommerceProductionPricesController = EcommerceProductionPricesController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_ecommerce_production_price_dto_1.CreateEcommerceProductionPriceDto]),
    __metadata("design:returntype", void 0)
], EcommerceProductionPricesController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], EcommerceProductionPricesController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EcommerceProductionPricesController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_ecommerce_production_price_dto_1.UpdateEcommerceProductionPriceDto]),
    __metadata("design:returntype", void 0)
], EcommerceProductionPricesController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EcommerceProductionPricesController.prototype, "remove", null);
exports.EcommerceProductionPricesController = EcommerceProductionPricesController = __decorate([
    (0, common_1.Controller)('ecommerce-production-prices'),
    __metadata("design:paramtypes", [ecommerce_production_prices_service_1.EcommerceProductionPricesService])
], EcommerceProductionPricesController);
//# sourceMappingURL=ecommerce-production-prices.controller.js.map