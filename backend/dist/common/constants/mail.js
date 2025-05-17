"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EMAIL_SUBJECTS = exports.EmailTemplate = void 0;
var EmailTemplate;
(function (EmailTemplate) {
    EmailTemplate["VERIFY_EMAIL"] = "verify-email";
    EmailTemplate["RESET_PASSWORD"] = "reset-password";
    EmailTemplate["WELCOME"] = "welcome";
    EmailTemplate["VERIFY_COMPANY_EMAIL"] = "verify-company-email";
})(EmailTemplate || (exports.EmailTemplate = EmailTemplate = {}));
exports.EMAIL_SUBJECTS = {
    [EmailTemplate.VERIFY_EMAIL]: 'Verify Your Email',
    [EmailTemplate.RESET_PASSWORD]: 'Reset Your Password',
    [EmailTemplate.WELCOME]: 'Welcome to Zocular',
    [EmailTemplate.VERIFY_COMPANY_EMAIL]: 'Verify Your Company Email',
};
//# sourceMappingURL=mail.js.map