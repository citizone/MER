"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EcommerceProductionPricesService = void 0;
const common_1 = require("@nestjs/common");
let EcommerceProductionPricesService = class EcommerceProductionPricesService {
    create(createEcommerceProductionPriceDto) {
        return 'This action adds a new ecommerceProductionPrice';
    }
    findAll() {
        return `This action returns all ecommerceProductionPrices`;
    }
    findOne(id) {
        return `This action returns a #${id} ecommerceProductionPrice`;
    }
    update(id, updateEcommerceProductionPriceDto) {
        return `This action updates a #${id} ecommerceProductionPrice`;
    }
    remove(id) {
        return `This action removes a #${id} ecommerceProductionPrice`;
    }
};
exports.EcommerceProductionPricesService = EcommerceProductionPricesService;
exports.EcommerceProductionPricesService = EcommerceProductionPricesService = __decorate([
    (0, common_1.Injectable)()
], EcommerceProductionPricesService);
//# sourceMappingURL=ecommerce-production-prices.service.js.map