"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateFaqsCategoryDto = void 0;
const mapped_types_1 = require("@nestjs/mapped-types");
const create_faqs_category_dto_1 = require("./create-faqs-category.dto");
class UpdateFaqsCategoryDto extends (0, mapped_types_1.PartialType)(create_faqs_category_dto_1.CreateFaqsCategoryDto) {
}
exports.UpdateFaqsCategoryDto = UpdateFaqsCategoryDto;
//# sourceMappingURL=update-faqs-category.dto.js.map