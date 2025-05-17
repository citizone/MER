"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateEcommerceCustomerDto = void 0;
const mapped_types_1 = require("@nestjs/mapped-types");
const create_ecommerce_customer_dto_1 = require("./create-ecommerce-customer.dto");
class UpdateEcommerceCustomerDto extends (0, mapped_types_1.PartialType)(create_ecommerce_customer_dto_1.CreateEcommerceCustomerDto) {
}
exports.UpdateEcommerceCustomerDto = UpdateEcommerceCustomerDto;
//# sourceMappingURL=update-ecommerce-customer.dto.js.map