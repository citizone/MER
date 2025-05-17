"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdatePaymentLogDto = void 0;
const mapped_types_1 = require("@nestjs/mapped-types");
const create_payment_log_dto_1 = require("./create-payment-log.dto");
class UpdatePaymentLogDto extends (0, mapped_types_1.PartialType)(create_payment_log_dto_1.CreatePaymentLogDto) {
}
exports.UpdatePaymentLogDto = UpdatePaymentLogDto;
//# sourceMappingURL=update-payment-log.dto.js.map