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
exports.EcommerceOrdersController = void 0;
const common_1 = require("@nestjs/common");
const ecommerce_orders_service_1 = require("./ecommerce-orders.service");
const create_ecommerce_order_dto_1 = require("./dto/create-ecommerce-order.dto");
const update_ecommerce_order_dto_1 = require("./dto/update-ecommerce-order.dto");
let EcommerceOrdersController = class EcommerceOrdersController {
    ecommerceOrdersService;
    constructor(ecommerceOrdersService) {
        this.ecommerceOrdersService = ecommerceOrdersService;
    }
    create(createEcommerceOrderDto) {
        return this.ecommerceOrdersService.create(createEcommerceOrderDto);
    }
    findAll() {
        return this.ecommerceOrdersService.findAll();
    }
    findOne(id) {
        return this.ecommerceOrdersService.findOne(+id);
    }
    update(id, updateEcommerceOrderDto) {
        return this.ecommerceOrdersService.update(+id, updateEcommerceOrderDto);
    }
    remove(id) {
        return this.ecommerceOrdersService.remove(+id);
    }
};
exports.EcommerceOrdersController = EcommerceOrdersController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_ecommerce_order_dto_1.CreateEcommerceOrderDto]),
    __metadata("design:returntype", void 0)
], EcommerceOrdersController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], EcommerceOrdersController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EcommerceOrdersController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_ecommerce_order_dto_1.UpdateEcommerceOrderDto]),
    __metadata("design:returntype", void 0)
], EcommerceOrdersController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EcommerceOrdersController.prototype, "remove", null);
exports.EcommerceOrdersController = EcommerceOrdersController = __decorate([
    (0, common_1.Controller)('ecommerce-orders'),
    __metadata("design:paramtypes", [ecommerce_orders_service_1.EcommerceOrdersService])
], EcommerceOrdersController);
//# sourceMappingURL=ecommerce-orders.controller.js.map