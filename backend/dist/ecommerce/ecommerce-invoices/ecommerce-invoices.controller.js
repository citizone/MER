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
exports.EcommerceInvoicesController = void 0;
const common_1 = require("@nestjs/common");
const ecommerce_invoices_service_1 = require("./ecommerce-invoices.service");
const create_ecommerce_invoice_dto_1 = require("./dto/create-ecommerce-invoice.dto");
const update_ecommerce_invoice_dto_1 = require("./dto/update-ecommerce-invoice.dto");
let EcommerceInvoicesController = class EcommerceInvoicesController {
    ecommerceInvoicesService;
    constructor(ecommerceInvoicesService) {
        this.ecommerceInvoicesService = ecommerceInvoicesService;
    }
    create(createEcommerceInvoiceDto) {
        return this.ecommerceInvoicesService.create(createEcommerceInvoiceDto);
    }
    findAll() {
        return this.ecommerceInvoicesService.findAll();
    }
    findOne(id) {
        return this.ecommerceInvoicesService.findOne(+id);
    }
    update(id, updateEcommerceInvoiceDto) {
        return this.ecommerceInvoicesService.update(+id, updateEcommerceInvoiceDto);
    }
    remove(id) {
        return this.ecommerceInvoicesService.remove(+id);
    }
};
exports.EcommerceInvoicesController = EcommerceInvoicesController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_ecommerce_invoice_dto_1.CreateEcommerceInvoiceDto]),
    __metadata("design:returntype", void 0)
], EcommerceInvoicesController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], EcommerceInvoicesController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EcommerceInvoicesController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_ecommerce_invoice_dto_1.UpdateEcommerceInvoiceDto]),
    __metadata("design:returntype", void 0)
], EcommerceInvoicesController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], EcommerceInvoicesController.prototype, "remove", null);
exports.EcommerceInvoicesController = EcommerceInvoicesController = __decorate([
    (0, common_1.Controller)('ecommerce-invoices'),
    __metadata("design:paramtypes", [ecommerce_invoices_service_1.EcommerceInvoicesService])
], EcommerceInvoicesController);
//# sourceMappingURL=ecommerce-invoices.controller.js.map