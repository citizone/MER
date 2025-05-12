"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiResponseHelper = void 0;
var common_1 = require("@nestjs/common");
var ApiResponseHelper = /** @class */ (function () {
    function ApiResponseHelper() {
    }
    ApiResponseHelper.success = function (data, status, meta) {
        if (status === void 0) { status = common_1.HttpStatus.OK; }
        return {
            status: 'success',
            data: data,
            meta: meta,
        };
    };
    return ApiResponseHelper;
}());
exports.ApiResponseHelper = ApiResponseHelper;
