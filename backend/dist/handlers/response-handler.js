"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CREATED = exports.OK = exports.FobbidenError = exports.NotFoundError = exports.AuthFailureError = exports.BadRequestError = exports.ErrorResponse = void 0;
const status_code_1 = require("../common/constants/status-code");
class ErrorResponse extends Error {
    statusCode;
    constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
    }
}
exports.ErrorResponse = ErrorResponse;
class BadRequestError extends ErrorResponse {
    constructor(message = status_code_1.ReasonStatusCode.BAD_REQUEST, statusCode = status_code_1.StatusCode.BAD_REQUEST) {
        super(message, statusCode);
    }
}
exports.BadRequestError = BadRequestError;
class AuthFailureError extends ErrorResponse {
    constructor(message = status_code_1.ReasonStatusCode.UNAUTHORIZED, statusCode = status_code_1.StatusCode.UNAUTHORIZED) {
        super(message, statusCode);
    }
}
exports.AuthFailureError = AuthFailureError;
class NotFoundError extends ErrorResponse {
    constructor(message = status_code_1.ReasonStatusCode.NOT_FOUND, statusCode = status_code_1.StatusCode.NOT_FOUND) {
        super(message, statusCode);
    }
}
exports.NotFoundError = NotFoundError;
class FobbidenError extends ErrorResponse {
    constructor(message = status_code_1.ReasonStatusCode.FORBIDDEN, statusCode = status_code_1.StatusCode.FORBIDDEN) {
        super(message, statusCode);
    }
}
exports.FobbidenError = FobbidenError;
class SuccessResponse {
    message;
    status;
    data;
    constructor({ message, statusCode, reasonStatusCode, data = {}, }) {
        this.message = !message ? reasonStatusCode : message;
        this.status = statusCode;
        this.data = data;
    }
    send(res, headers = {}) {
        return res.status(this.status).json(this);
    }
}
class OK extends SuccessResponse {
    constructor({ message, data }) {
        super({
            message,
            statusCode: status_code_1.StatusCode.OK,
            reasonStatusCode: status_code_1.ReasonStatusCode.OK,
            data,
        });
    }
}
exports.OK = OK;
class CREATED extends SuccessResponse {
    constructor({ message, data }) {
        super({
            message,
            statusCode: status_code_1.StatusCode.CREATED,
            reasonStatusCode: status_code_1.ReasonStatusCode.CREATED,
            data,
        });
    }
}
exports.CREATED = CREATED;
//# sourceMappingURL=response-handler.js.map