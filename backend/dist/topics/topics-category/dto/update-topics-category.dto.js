"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateTopicsCategoryDto = void 0;
const mapped_types_1 = require("@nestjs/mapped-types");
const create_topics_category_dto_1 = require("./create-topics-category.dto");
class UpdateTopicsCategoryDto extends (0, mapped_types_1.PartialType)(create_topics_category_dto_1.CreateTopicsCategoryDto) {
}
exports.UpdateTopicsCategoryDto = UpdateTopicsCategoryDto;
//# sourceMappingURL=update-topics-category.dto.js.map