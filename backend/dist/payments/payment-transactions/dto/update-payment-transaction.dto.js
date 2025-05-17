"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdatePaymentTransactionDto = void 0;
const mapped_types_1 = require("@nestjs/mapped-types");
const create_payment_transaction_dto_1 = require("./create-payment-transaction.dto");
class UpdatePaymentTransactionDto extends (0, mapped_types_1.PartialType)(create_payment_transaction_dto_1.CreatePaymentTransactionDto) {
}
exports.UpdatePaymentTransactionDto = UpdatePaymentTransactionDto;
//# sourceMappingURL=update-payment-transaction.dto.js.map