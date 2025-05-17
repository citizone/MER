"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EcommerceFlashSalesService = void 0;
const common_1 = require("@nestjs/common");
let EcommerceFlashSalesService = class EcommerceFlashSalesService {
    create(createEcommerceFlashSaleDto) {
        return 'This action adds a new ecommerceFlashSale';
    }
    findAll() {
        return `This action returns all ecommerceFlashSales`;
    }
    findOne(id) {
        return `This action returns a #${id} ecommerceFlashSale`;
    }
    update(id, updateEcommerceFlashSaleDto) {
        return `This action updates a #${id} ecommerceFlashSale`;
    }
    remove(id) {
        return `This action removes a #${id} ecommerceFlashSale`;
    }
};
exports.EcommerceFlashSalesService = EcommerceFlashSalesService;
exports.EcommerceFlashSalesService = EcommerceFlashSalesService = __decorate([
    (0, common_1.Injectable)()
], EcommerceFlashSalesService);
//# sourceMappingURL=ecommerce-flash-sales.service.js.map