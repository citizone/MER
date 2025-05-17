"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validate = void 0;
const express_validator_1 = require("express-validator");
const validate = (req, res, next) => {
    const error = (0, express_validator_1.validationResult)(req);
    if (!error.isEmpty()) {
        return res.status(400).json({ message: error.array()[0].msg });
    }
    next();
};
exports.validate = validate;
exports.default = {
    validate: exports.validate,
};
//# sourceMappingURL=request-handler.js.map