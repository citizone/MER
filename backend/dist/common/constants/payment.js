"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentStatus = void 0;
exports.PaymentStatus = {
    REQUIRES_PAYMENT_METHOD: 'requires_payment_method',
    REQUIRES_CONFIRMATION: 'requires_confirmation',
    REQUIRES_ACTION: 'requires_action',
    PROCESSING: 'processing',
    REQUIRES_CAPTURE: 'requires_capture',
    CANCELED: 'canceled',
    SUCCEEDED: 'succeeded',
    FAILED: 'failed',
    PENDING: 'pending',
    COMPLETED: 'completed',
};
exports.default = {
    PaymentStatus: exports.PaymentStatus,
};
//# sourceMappingURL=payment.js.map