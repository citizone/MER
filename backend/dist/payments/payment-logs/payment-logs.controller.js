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
exports.PaymentLogsController = void 0;
const common_1 = require("@nestjs/common");
const payment_logs_service_1 = require("./payment-logs.service");
const create_payment_log_dto_1 = require("./dto/create-payment-log.dto");
const update_payment_log_dto_1 = require("./dto/update-payment-log.dto");
let PaymentLogsController = class PaymentLogsController {
    paymentLogsService;
    constructor(paymentLogsService) {
        this.paymentLogsService = paymentLogsService;
    }
    create(createPaymentLogDto) {
        return this.paymentLogsService.create(createPaymentLogDto);
    }
    findAll() {
        return this.paymentLogsService.findAll();
    }
    findOne(id) {
        return this.paymentLogsService.findOne(+id);
    }
    update(id, updatePaymentLogDto) {
        return this.paymentLogsService.update(+id, updatePaymentLogDto);
    }
    remove(id) {
        return this.paymentLogsService.remove(+id);
    }
};
exports.PaymentLogsController = PaymentLogsController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_payment_log_dto_1.CreatePaymentLogDto]),
    __metadata("design:returntype", void 0)
], PaymentLogsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], PaymentLogsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PaymentLogsController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_payment_log_dto_1.UpdatePaymentLogDto]),
    __metadata("design:returntype", void 0)
], PaymentLogsController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PaymentLogsController.prototype, "remove", null);
exports.PaymentLogsController = PaymentLogsController = __decorate([
    (0, common_1.Controller)('payment-logs'),
    __metadata("design:paramtypes", [payment_logs_service_1.PaymentLogsService])
], PaymentLogsController);
//# sourceMappingURL=payment-logs.controller.js.map