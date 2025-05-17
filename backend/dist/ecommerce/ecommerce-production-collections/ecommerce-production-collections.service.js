"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EcommerceProductionCollectionsService = void 0;
const common_1 = require("@nestjs/common");
let EcommerceProductionCollectionsService = class EcommerceProductionCollectionsService {
    create(createEcommerceProductionCollectionDto) {
        return 'This action adds a new ecommerceProductionCollection';
    }
    findAll() {
        return `This action returns all ecommerceProductionCollections`;
    }
    findOne(id) {
        return `This action returns a #${id} ecommerceProductionCollection`;
    }
    update(id, updateEcommerceProductionCollectionDto) {
        return `This action updates a #${id} ecommerceProductionCollection`;
    }
    remove(id) {
        return `This action removes a #${id} ecommerceProductionCollection`;
    }
};
exports.EcommerceProductionCollectionsService = EcommerceProductionCollectionsService;
exports.EcommerceProductionCollectionsService = EcommerceProductionCollectionsService = __decorate([
    (0, common_1.Injectable)()
], EcommerceProductionCollectionsService);
//# sourceMappingURL=ecommerce-production-collections.service.js.map