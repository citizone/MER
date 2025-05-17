"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EcommerceProductionService = void 0;
const common_1 = require("@nestjs/common");
let EcommerceProductionService = class EcommerceProductionService {
    create(createEcommerceProductionDto) {
        return 'This action adds a new ecommerceProduction';
    }
    findAll() {
        return `This action returns all ecommerceProduction`;
    }
    findOne(id) {
        return `This action returns a #${id} ecommerceProduction`;
    }
    update(id, updateEcommerceProductionDto) {
        return `This action updates a #${id} ecommerceProduction`;
    }
    remove(id) {
        return `This action removes a #${id} ecommerceProduction`;
    }
};
exports.EcommerceProductionService = EcommerceProductionService;
exports.EcommerceProductionService = EcommerceProductionService = __decorate([
    (0, common_1.Injectable)()
], EcommerceProductionService);
//# sourceMappingURL=ecommerce-production.service.js.map