"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiResponseHelper = void 0;
const common_1 = require("@nestjs/common");
class ApiResponseHelper {
    static success(data, status = common_1.HttpStatus.OK, meta) {
        return {
            status: 'success',
            data,
            meta,
        };
    }
}
exports.ApiResponseHelper = ApiResponseHelper;
//# sourceMappingURL=api-response.helper.js.map