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
exports.PaymentTransactionsController = void 0;
const common_1 = require("@nestjs/common");
const payment_transactions_service_1 = require("./payment-transactions.service");
const create_payment_transaction_dto_1 = require("./dto/create-payment-transaction.dto");
const update_payment_transaction_dto_1 = require("./dto/update-payment-transaction.dto");
let PaymentTransactionsController = class PaymentTransactionsController {
    paymentTransactionsService;
    constructor(paymentTransactionsService) {
        this.paymentTransactionsService = paymentTransactionsService;
    }
    create(createPaymentTransactionDto) {
        return this.paymentTransactionsService.create(createPaymentTransactionDto);
    }
    findAll() {
        return this.paymentTransactionsService.findAll();
    }
    findOne(id) {
        return this.paymentTransactionsService.findOne(+id);
    }
    update(id, updatePaymentTransactionDto) {
        return this.paymentTransactionsService.update(+id, updatePaymentTransactionDto);
    }
    remove(id) {
        return this.paymentTransactionsService.remove(+id);
    }
};
exports.PaymentTransactionsController = PaymentTransactionsController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_payment_transaction_dto_1.CreatePaymentTransactionDto]),
    __metadata("design:returntype", void 0)
], PaymentTransactionsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], PaymentTransactionsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PaymentTransactionsController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_payment_transaction_dto_1.UpdatePaymentTransactionDto]),
    __metadata("design:returntype", void 0)
], PaymentTransactionsController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PaymentTransactionsController.prototype, "remove", null);
exports.PaymentTransactionsController = PaymentTransactionsController = __decorate([
    (0, common_1.Controller)('payment-transactions'),
    __metadata("design:paramtypes", [payment_transactions_service_1.PaymentTransactionsService])
], PaymentTransactionsController);
//# sourceMappingURL=payment-transactions.controller.js.map