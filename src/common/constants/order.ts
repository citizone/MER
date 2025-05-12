export const OrderStatus = {
  ON_HOLD: "on-hold",
  PROCESSING: "processing",
  READY_FOR_PICKUP: "ready-for-pickup",
  IN_TRANSIT: "in-transit",
  DELIVERED: "delivered",
  FAILED: "failed",
  RETURN_TO_SENDER: "return-to-sender",
  CANCELED: "canceled",
};

export const OrderMethod = {
  DIRECT: "DIRECT",
  WEBSTORE: "WEBSTORE",
};

export default {
  OrderStatus,
  OrderMethod,
};
