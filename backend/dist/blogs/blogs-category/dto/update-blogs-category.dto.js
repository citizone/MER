"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateBlogsCategoryDto = void 0;
const mapped_types_1 = require("@nestjs/mapped-types");
const create_blogs_category_dto_1 = require("./create-blogs-category.dto");
class UpdateBlogsCategoryDto extends (0, mapped_types_1.PartialType)(create_blogs_category_dto_1.CreateBlogsCategoryDto) {
}
exports.UpdateBlogsCategoryDto = UpdateBlogsCategoryDto;
//# sourceMappingURL=update-blogs-category.dto.js.map