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
exports.EcommerceFlashSalesController = void 0;
const common_1 = require("@nestjs/common");
const ecommerce_flash_sales_service_1 = require("./ecommerce-flash-sales.service");
const create_ecommerce_flash_sale_dto_1 = require("./dto/create-ecommerce-flash-sale.dto");
const update_ecommerce_flash_sale_dto_1 = require("./dto/update-ecommerce-flash-sale.dto");
let EcommerceFlashSalesController = class EcommerceFlashSalesController {
    ecommerceFlashSalesService;
    constructor(ecommerceFlashSalesService) {
        this.ecommerceFlashSalesService = ecommerceFlashSalesService;
    }
    create(createEcommerceFlashSaleDto) {
        return this.ecommerceFlashSalesService.create(createEcommerceFlashSaleDto);
    }
    findAll() {
        return this.ecommerceFlashSalesService.findAll();
    }
    findOne(id) {
        return this.ecommerceFlashSalesService.findOne(+id);
    }
    update(id, updateEcommerceFlashSaleDto) {
        return this.ecommerceFlashSalesService.update(+id, updateEcommerceFlashSaleDto);
    }
    remove(id) {
        return this.ecommerceFlashSalesService.remove(+id);
    }
};
exports.EcommerceFlashSalesController = EcommerceFlashSalesController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_ecommerce_flash_sale_dto_1.CreateEcommerceFlashSaleDto]),
    __metadata("design:returntype", void 0)
], EcommerceFlashSalesController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], EcommerceFlashSalesController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EcommerceFlashSalesController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_ecommerce_flash_sale_dto_1.UpdateEcommerceFlashSaleDto]),
    __metadata("design:returntype", void 0)
], EcommerceFlashSalesController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EcommerceFlashSalesController.prototype, "remove", null);
exports.EcommerceFlashSalesController = EcommerceFlashSalesController = __decorate([
    (0, common_1.Controller)('ecommerce-flash-sales'),
    __metadata("design:paramtypes", [ecommerce_flash_sales_service_1.EcommerceFlashSalesService])
], EcommerceFlashSalesController);
//# sourceMappingURL=ecommerce-flash-sales.controller.js.map