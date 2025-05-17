"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateEcommerceOrderDto = void 0;
const mapped_types_1 = require("@nestjs/mapped-types");
const create_ecommerce_order_dto_1 = require("./create-ecommerce-order.dto");
class UpdateEcommerceOrderDto extends (0, mapped_types_1.PartialType)(create_ecommerce_order_dto_1.CreateEcommerceOrderDto) {
}
exports.UpdateEcommerceOrderDto = UpdateEcommerceOrderDto;
//# sourceMappingURL=update-ecommerce-order.dto.js.map