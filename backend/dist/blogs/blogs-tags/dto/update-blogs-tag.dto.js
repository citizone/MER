"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateBlogsTagDto = void 0;
const mapped_types_1 = require("@nestjs/mapped-types");
const create_blogs_tag_dto_1 = require("./create-blogs-tag.dto");
class UpdateBlogsTagDto extends (0, mapped_types_1.PartialType)(create_blogs_tag_dto_1.CreateBlogsTagDto) {
}
exports.UpdateBlogsTagDto = UpdateBlogsTagDto;
//# sourceMappingURL=update-blogs-tag.dto.js.map