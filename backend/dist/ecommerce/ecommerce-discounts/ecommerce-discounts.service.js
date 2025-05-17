"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EcommerceDiscountsService = void 0;
const common_1 = require("@nestjs/common");
let EcommerceDiscountsService = class EcommerceDiscountsService {
    create(createEcommerceDiscountDto) {
        return 'This action adds a new ecommerceDiscount';
    }
    findAll() {
        return `This action returns all ecommerceDiscounts`;
    }
    findOne(id) {
        return `This action returns a #${id} ecommerceDiscount`;
    }
    update(id, updateEcommerceDiscountDto) {
        return `This action updates a #${id} ecommerceDiscount`;
    }
    remove(id) {
        return `This action removes a #${id} ecommerceDiscount`;
    }
};
exports.EcommerceDiscountsService = EcommerceDiscountsService;
exports.EcommerceDiscountsService = EcommerceDiscountsService = __decorate([
    (0, common_1.Injectable)()
], EcommerceDiscountsService);
//# sourceMappingURL=ecommerce-discounts.service.js.map