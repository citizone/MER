"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderMethod = exports.OrderStatus = void 0;
exports.OrderStatus = {
    ON_HOLD: 'on-hold',
    PROCESSING: 'processing',
    READY_FOR_PICKUP: 'ready-for-pickup',
    IN_TRANSIT: 'in-transit',
    DELIVERED: 'delivered',
    FAILED: 'failed',
    RETURN_TO_SENDER: 'return-to-sender',
    CANCELED: 'canceled',
};
exports.OrderMethod = {
    DIRECT: 'DIRECT',
    WEBSTORE: 'WEBSTORE',
};
exports.default = {
    OrderStatus: exports.OrderStatus,
    OrderMethod: exports.OrderMethod,
};
//# sourceMappingURL=order.js.map