"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateBlogsPostDto = void 0;
const mapped_types_1 = require("@nestjs/mapped-types");
const create_blogs_post_dto_1 = require("./create-blogs-post.dto");
class UpdateBlogsPostDto extends (0, mapped_types_1.PartialType)(create_blogs_post_dto_1.CreateBlogsPostDto) {
}
exports.UpdateBlogsPostDto = UpdateBlogsPostDto;
//# sourceMappingURL=update-blogs-post.dto.js.map