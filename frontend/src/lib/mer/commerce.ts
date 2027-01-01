import {
  merDelete,
  merGet,
  merPage,
  merPatch,
  merPost,
  type PageResult,
} from "./api";

// ─────────────────────────────────────────────────────────────────────────────
// Commerce admin API surface (Botble-style selling modules):
// commerce-cart, commerce-checkout, commerce-orders,
// commerce-transactions, commerce-shipping-tax, commerce-promotions,
// commerce-reviews. Every call is org-scoped and talks to the real
// backend; money is integer VND, timestamps epoch milliseconds.
// Cart/checkout access tokens are never rendered by the admin UI.
// ─────────────────────────────────────────────────────────────────────────────

export type CartStatus =
  | "active"
  | "abandoned"
  | "converted"
  | "merged"
  | "expired";

export interface CommerceLineItem {
  id?: string;
  productId: string;
  variantId?: string;
  sku: string;
  name: string;
  unitPriceVnd: number;
  quantity: number;
  imageUrl?: string;
  lineTotalVnd: number;
}

export interface CartTotals {
  subtotalVnd: number;
  discountVnd: number;
  totalVnd: number;
  itemCount: number;
  lineCount: number;
}

export interface CommerceCart {
  id: string;
  customerId?: string;
  status: CartStatus;
  items: CommerceLineItem[];
  couponCode?: string;
  totals: CartTotals;
  lastActivityAt: number;
  abandonedAt?: number;
  recoveredAt?: number;
  convertedOrderId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface CartDashboard {
  totalCarts: number;
  activeCarts: number;
  abandonedCarts: number;
  convertedCarts: number;
  guestCarts: number;
  customerCarts: number;
  averageCartValueVnd: number;
  openCartValueVnd: number;
}

export type CheckoutSessionStatus = "open" | "placed" | "expired" | "cancelled";

export type PaymentMethod =
  | "cod"
  | "bank-qr"
  | "wallet"
  | "gateway"
  | "card"
  | "bank-transfer"
  | "cash";

export interface CommerceCustomer {
  customerId?: string;
  name: string;
  phone: string;
  email?: string;
}

export interface CommerceAddress {
  province: string;
  district: string;
  ward: string;
  detail: string;
  note?: string;
}

export interface CheckoutTotals {
  subtotalVnd: number;
  discountVnd: number;
  shippingFeeVnd: number;
  taxVnd: number;
  grandTotalVnd: number;
  itemCount: number;
}

export interface CheckoutSession {
  id: string;
  status: CheckoutSessionStatus;
  cartId?: string;
  customer?: CommerceCustomer;
  address?: CommerceAddress;
  items: CommerceLineItem[];
  couponCode?: string;
  shippingMethod?: string;
  paymentMethod?: PaymentMethod;
  totals: CheckoutTotals;
  customerNote?: string;
  orderId?: string;
  orderCode?: string;
  expiresAt: number;
  placedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface CheckoutDashboard {
  totalSessions: number;
  openSessions: number;
  placedSessions: number;
  expiredSessions: number;
  conversionRate: number;
  placedValueVnd: number;
}

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned"
  | "refunded";

export type PaymentStatus = "unpaid" | "paid" | "partially-paid" | "refunded";

export type ReturnRequestStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "received"
  | "completed";

export interface OrderTimelineEntry {
  id: string;
  type: string;
  message: string;
  fromStatus?: OrderStatus;
  toStatus?: OrderStatus;
  createdAt: number;
}

export interface ReturnRequest {
  id: string;
  reason: string;
  items: { orderItemId: string; sku: string; quantity: number }[];
  status: ReturnRequestStatus;
  adminNote?: string;
  createdAt: number;
  updatedAt: number;
}

export interface CommerceOrder {
  id: string;
  code: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  customer: CommerceCustomer;
  address: CommerceAddress;
  items: (CommerceLineItem & { id: string })[];
  totals: CheckoutTotals;
  couponCode?: string;
  shippingMethod?: string;
  trackingCode?: string;
  carrier?: string;
  customerNote?: string;
  adminNote?: string;
  cancelReason?: string;
  paidAmountVnd: number;
  refundedAmountVnd: number;
  timeline: OrderTimelineEntry[];
  returnRequests: ReturnRequest[];
  createdAt: number;
  updatedAt: number;
}

export interface OrderDashboard {
  totalOrders: number;
  ordersToday: number;
  revenueTodayVnd: number;
  revenueVnd: number;
  collectedVnd: number;
  byStatus: Record<OrderStatus, number>;
  byPaymentStatus: Record<PaymentStatus, number>;
  pendingReturnRequests: number;
}

export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned", "refunded"],
  cancelled: [],
  returned: ["refunded"],
  refunded: [],
};

export type TransactionType =
  | "charge"
  | "refund"
  | "void"
  | "cod-collection"
  | "adjustment";

export type TransactionStatus = "pending" | "succeeded" | "failed";

export interface CommerceTransaction {
  id: string;
  orderId: string;
  orderCode: string;
  type: TransactionType;
  method: PaymentMethod;
  amountVnd: number;
  status: TransactionStatus;
  provider?: string;
  providerRef?: string;
  note?: string;
  reconciled: boolean;
  reconciledAt?: number;
  reconcileNote?: string;
  createdAt: number;
  updatedAt: number;
}

export interface TransactionDashboard {
  totalTransactions: number;
  collectedVnd: number;
  refundedVnd: number;
  netVnd: number;
  pendingCount: number;
  failedCount: number;
  unreconciledCount: number;
  byMethod: Record<
    PaymentMethod,
    { count: number; collectedVnd: number; refundedVnd: number }
  >;
  byStatus: Record<TransactionStatus, number>;
  byType: Record<TransactionType, number>;
}

export type ShippingMethodKind = "flat" | "free" | "weight" | "order-value";

export interface ShippingZone {
  id: string;
  name: string;
  provinces: string[];
  active: boolean;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface ShippingMethod {
  id: string;
  zoneId: string | null;
  name: string;
  kind: ShippingMethodKind;
  baseFeeVnd: number;
  freeAboveVnd: number | null;
  perKgFeeVnd: number | null;
  minSubtotalVnd: number | null;
  maxSubtotalVnd: number | null;
  estimatedDaysMin: number | null;
  estimatedDaysMax: number | null;
  active: boolean;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface TaxClass {
  id: string;
  name: string;
  ratePercent: number;
  provinceRates: { province: string; ratePercent: number }[];
  active: boolean;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface ShippingTaxDashboard {
  zones: number;
  activeZones: number;
  methods: number;
  activeMethods: number;
  freeShippingMethods: number;
  taxClasses: number;
  activeTaxClasses: number;
}

export type DiscountType = "percent" | "fixed";
export type PromotionKind = "percent" | "fixed" | "free-shipping";

export interface Coupon {
  id: string;
  code: string;
  name: string | null;
  discountType: DiscountType;
  discountValue: number;
  minSubtotalVnd: number;
  maxDiscountVnd: number | null;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  usedCount: number;
  startsAt: number | null;
  endsAt: number | null;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export type PromotionScopeType =
  | "all"
  | "product"
  | "category"
  | "brand"
  | "variant";

export interface PromotionScope {
  type: PromotionScopeType;
  refs: string[];
}

export interface Promotion {
  id: string;
  name: string;
  scope?: PromotionScope;
  kind: PromotionKind;
  value: number;
  minSubtotalVnd: number;
  maxDiscountVnd: number | null;
  startsAt: number | null;
  endsAt: number | null;
  active: boolean;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface FlashSale {
  id: string;
  productId: string;
  productName: string | null;
  variantSku?: string | null;
  salePriceVnd: number;
  originalPriceVnd: number | null;
  quantityLimit: number;
  soldCount: number;
  startsAt: number | null;
  endsAt: number | null;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface PromotionsDashboard {
  coupons: number;
  activeCoupons: number;
  redemptions: number;
  totalDiscountVnd: number;
  promotions: number;
  activePromotions: number;
  flashSales: number;
  activeFlashSales: number;
  flashSaleUnitsRemaining: number;
  flashSalesEndingSoon: number;
}

export type ReviewStatus = "pending" | "approved" | "rejected";

export interface ProductReview {
  id: string;
  productId: string;
  customerKey: string;
  customerName: string;
  rating: number;
  title: string;
  body: string;
  imageUrls: string[];
  orderId: string | null;
  verifiedPurchase: boolean;
  status: ReviewStatus;
  shopReply: string | null;
  shopRepliedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface ReviewsDashboard {
  reviews: number;
  pendingReviews: number;
  approvedReviews: number;
  rejectedReviews: number;
  averageRating: number;
  productsReviewed: number;
  wishlistItems: number;
  compareItems: number;
}

export interface CustomerListItem {
  id: string;
  customerKey: string;
  productId: string;
  productName: string | null;
  priceVnd: number | null;
  createdAt: number;
}

const base = (orgId: string, module: string) => `/orgs/${orgId}/${module}`;

type ListParams = Record<string, string | number | undefined>;

const cleanParams = (params: ListParams) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== "")
  );

// ── Cart ────────────────────────────────────────────────────────────────────
export const cartDashboard = (orgId: string) =>
  merGet<CartDashboard>(`${base(orgId, "commerce-cart")}/admin/dashboard`);

export const listCarts = (
  orgId: string,
  params: ListParams & { page?: number; pageSize?: number }
): Promise<PageResult<CommerceCart>> =>
  merPage(`${base(orgId, "commerce-cart")}/admin/carts`, cleanParams(params));

export const listAbandonedCarts = (
  orgId: string,
  params: { page?: number; pageSize?: number }
): Promise<PageResult<CommerceCart>> =>
  merPage(`${base(orgId, "commerce-cart")}/admin/abandoned`, params);

export const getCart = (orgId: string, cartId: string) =>
  merGet<CommerceCart>(
    `${base(orgId, "commerce-cart")}/admin/carts/${encodeURIComponent(cartId)}`
  );

// Admin cart CRUD (staff channel on the backend; tokens never returned).
export interface CartItemInput {
  productId: string;
  variantId?: string;
  sku: string;
  slug?: string;
  name: string;
  unitPriceVnd: number;
  quantity: number;
  imageUrl?: string;
}

export const createCart = (
  orgId: string,
  body: { customerId?: string; items?: CartItemInput[] }
) => merPost<CommerceCart>(`${base(orgId, "commerce-cart")}/admin/carts`, body);

export const addCartItem = (
  orgId: string,
  cartId: string,
  body: CartItemInput
) =>
  merPost<CommerceCart>(
    `${base(orgId, "commerce-cart")}/admin/carts/${encodeURIComponent(cartId)}/items`,
    body
  );

export const updateCartItemQuantity = (
  orgId: string,
  cartId: string,
  itemId: string,
  quantity: number
) =>
  merPatch<CommerceCart>(
    `${base(orgId, "commerce-cart")}/admin/carts/${encodeURIComponent(cartId)}/items/${encodeURIComponent(itemId)}`,
    { quantity }
  );

export const removeCartItem = (orgId: string, cartId: string, itemId: string) =>
  merDelete<CommerceCart>(
    `${base(orgId, "commerce-cart")}/admin/carts/${encodeURIComponent(cartId)}/items/${encodeURIComponent(itemId)}`
  );

export const clearCart = (orgId: string, cartId: string) =>
  merPost<CommerceCart>(
    `${base(orgId, "commerce-cart")}/admin/carts/${encodeURIComponent(cartId)}/clear`,
    {}
  );

export const applyCartCoupon = (
  orgId: string,
  cartId: string,
  body: { couponCode: string; discountVnd: number }
) =>
  merPost<CommerceCart>(
    `${base(orgId, "commerce-cart")}/admin/carts/${encodeURIComponent(cartId)}/coupon`,
    body
  );

export const removeCartCoupon = (orgId: string, cartId: string) =>
  merDelete<CommerceCart>(
    `${base(orgId, "commerce-cart")}/admin/carts/${encodeURIComponent(cartId)}/coupon`
  );

export const mergeGuestCart = (
  orgId: string,
  cartId: string,
  customerId: string
) =>
  merPost<CommerceCart>(
    `${base(orgId, "commerce-cart")}/carts/${encodeURIComponent(cartId)}/merge`,
    { customerId }
  );

export const deleteCart = (orgId: string, cartId: string) =>
  merDelete<CommerceCart>(
    `${base(orgId, "commerce-cart")}/admin/carts/${encodeURIComponent(cartId)}`
  );

export const sweepAbandonedCarts = (orgId: string, abandonAfterHours: number) =>
  merPost<{ swept?: number; count?: number }>(
    `${base(orgId, "commerce-cart")}/admin/sweep-abandoned`,
    { abandonAfterHours }
  );

// ── Checkout ────────────────────────────────────────────────────────────────
export const checkoutDashboard = (orgId: string) =>
  merGet<CheckoutDashboard>(
    `${base(orgId, "commerce-checkout")}/admin/dashboard`
  );

export const listCheckoutSessions = (
  orgId: string,
  params: ListParams & { page?: number; pageSize?: number }
): Promise<PageResult<CheckoutSession>> =>
  merPage(
    `${base(orgId, "commerce-checkout")}/admin/sessions`,
    cleanParams(params)
  );

export const createCheckoutSession = (
  orgId: string,
  body: Record<string, unknown>
) =>
  merPost<CheckoutSession>(
    `${base(orgId, "commerce-checkout")}/admin/sessions`,
    body
  );

export const getCheckoutSession = (orgId: string, sessionId: string) =>
  merGet<CheckoutSession>(
    `${base(orgId, "commerce-checkout")}/admin/sessions/${encodeURIComponent(sessionId)}`
  );

export const updateCheckoutSession = (
  orgId: string,
  sessionId: string,
  body: Record<string, unknown>
) =>
  merPatch<CheckoutSession>(
    `${base(orgId, "commerce-checkout")}/admin/sessions/${encodeURIComponent(sessionId)}`,
    body
  );

export const cancelCheckoutSession = (orgId: string, sessionId: string) =>
  merPost<CheckoutSession>(
    `${base(orgId, "commerce-checkout")}/admin/sessions/${encodeURIComponent(sessionId)}/cancel`,
    {}
  );

export const deleteCheckoutSession = (orgId: string, sessionId: string) =>
  merDelete<CheckoutSession>(
    `${base(orgId, "commerce-checkout")}/admin/sessions/${encodeURIComponent(sessionId)}`
  );

// ── Orders ──────────────────────────────────────────────────────────────────
export const ordersDashboard = (orgId: string) =>
  merGet<OrderDashboard>(`${base(orgId, "commerce-orders")}/dashboard`);

export const listOrders = (
  orgId: string,
  params: ListParams & { page?: number; pageSize?: number }
): Promise<PageResult<CommerceOrder>> =>
  merPage(`${base(orgId, "commerce-orders")}/orders`, cleanParams(params));

export const getOrder = (orgId: string, orderId: string) =>
  merGet<CommerceOrder>(
    `${base(orgId, "commerce-orders")}/orders/${encodeURIComponent(orderId)}`
  );

export const updateOrderStatus = (
  orgId: string,
  orderId: string,
  status: OrderStatus,
  note?: string
) =>
  merPatch<CommerceOrder>(
    `${base(orgId, "commerce-orders")}/orders/${encodeURIComponent(orderId)}/status`,
    { status, note: note || undefined }
  );

export const cancelOrder = (orgId: string, orderId: string, reason: string) =>
  merPost<CommerceOrder>(
    `${base(orgId, "commerce-orders")}/orders/${encodeURIComponent(orderId)}/cancel`,
    { reason }
  );

export const updateOrderTracking = (
  orgId: string,
  orderId: string,
  trackingCode: string,
  carrier?: string
) =>
  merPatch<CommerceOrder>(
    `${base(orgId, "commerce-orders")}/orders/${encodeURIComponent(orderId)}/tracking`,
    { trackingCode, carrier: carrier || undefined }
  );

export const addOrderNote = (
  orgId: string,
  orderId: string,
  note: string,
  visibility: "admin" | "customer"
) =>
  merPost<CommerceOrder>(
    `${base(orgId, "commerce-orders")}/orders/${encodeURIComponent(orderId)}/notes`,
    { note, visibility }
  );

export const createReturnRequest = (
  orgId: string,
  orderId: string,
  reason: string,
  items: { orderItemId: string; quantity: number }[]
) =>
  merPost<CommerceOrder>(
    `${base(orgId, "commerce-orders")}/orders/${encodeURIComponent(orderId)}/return-requests`,
    { reason, items }
  );

export const updateReturnRequest = (
  orgId: string,
  orderId: string,
  returnRequestId: string,
  status: ReturnRequestStatus,
  adminNote?: string
) =>
  merPatch<CommerceOrder>(
    `${base(orgId, "commerce-orders")}/orders/${encodeURIComponent(orderId)}/return-requests/${encodeURIComponent(returnRequestId)}`,
    { status, adminNote: adminNote || undefined }
  );

// ── Transactions ────────────────────────────────────────────────────────────
export const transactionsDashboard = (orgId: string) =>
  merGet<TransactionDashboard>(
    `${base(orgId, "commerce-transactions")}/dashboard`
  );

export const listTransactions = (
  orgId: string,
  params: ListParams & { page?: number; pageSize?: number }
): Promise<PageResult<CommerceTransaction>> =>
  merPage(
    `${base(orgId, "commerce-transactions")}/transactions`,
    cleanParams(params)
  );

export const listOrderTransactions = (orgId: string, orderId: string) =>
  merGet<CommerceTransaction[]>(
    `${base(orgId, "commerce-transactions")}/orders/${encodeURIComponent(orderId)}/transactions`
  );

export const recordCodCollection = (
  orgId: string,
  orderId: string,
  amountVnd: number,
  note?: string
) =>
  merPost<CommerceTransaction>(
    `${base(orgId, "commerce-transactions")}/orders/${encodeURIComponent(orderId)}/cod-collection`,
    { amountVnd, note: note || undefined }
  );

export const refundOrder = (
  orgId: string,
  orderId: string,
  body: {
    amountVnd: number;
    method: PaymentMethod;
    provider?: string;
    providerRef?: string;
    note?: string;
  }
) =>
  merPost<CommerceTransaction>(
    `${base(orgId, "commerce-transactions")}/orders/${encodeURIComponent(orderId)}/refunds`,
    body
  );

export const updateTransactionStatus = (
  orgId: string,
  transactionId: string,
  status: TransactionStatus,
  providerRef?: string
) =>
  merPatch<CommerceTransaction>(
    `${base(orgId, "commerce-transactions")}/transactions/${encodeURIComponent(transactionId)}/status`,
    { status, providerRef: providerRef || undefined }
  );

export const reconcileTransaction = (
  orgId: string,
  transactionId: string,
  reconciled: boolean,
  note?: string
) =>
  merPost<CommerceTransaction>(
    `${base(orgId, "commerce-transactions")}/transactions/${encodeURIComponent(transactionId)}/reconcile`,
    { reconciled, note: note || undefined }
  );

// ── Shipping & tax (generic CRUD resources) ─────────────────────────────────
export const shippingTaxDashboard = (orgId: string) =>
  merGet<ShippingTaxDashboard>(
    `${base(orgId, "commerce-shipping-tax")}/dashboard`
  );

export const listShippingZones = (orgId: string, search?: string) =>
  merGet<ShippingZone[]>(`${base(orgId, "commerce-shipping-tax")}/zones`, {
    params: cleanParams({ search }),
  });

export const listShippingMethods = (orgId: string, search?: string) =>
  merGet<ShippingMethod[]>(`${base(orgId, "commerce-shipping-tax")}/methods`, {
    params: cleanParams({ search }),
  });

export const listTaxClasses = (orgId: string, search?: string) =>
  merGet<TaxClass[]>(`${base(orgId, "commerce-shipping-tax")}/tax-classes`, {
    params: cleanParams({ search }),
  });

// ── Promotions ──────────────────────────────────────────────────────────────
export const promotionsDashboard = (orgId: string) =>
  merGet<PromotionsDashboard>(
    `${base(orgId, "commerce-promotions")}/dashboard`
  );

export const listCoupons = (orgId: string, search?: string) =>
  merGet<Coupon[]>(`${base(orgId, "commerce-promotions")}/coupons`, {
    params: cleanParams({ search }),
  });

export const listPromotions = (orgId: string, search?: string) =>
  merGet<Promotion[]>(`${base(orgId, "commerce-promotions")}/promotions`, {
    params: cleanParams({ search }),
  });

export const listFlashSales = (orgId: string, search?: string) =>
  merGet<FlashSale[]>(`${base(orgId, "commerce-promotions")}/flash-sales`, {
    params: cleanParams({ search }),
  });

// ── Reviews / wishlist / compare ────────────────────────────────────────────
export const reviewsDashboard = (orgId: string) =>
  merGet<ReviewsDashboard>(`${base(orgId, "commerce-reviews")}/dashboard`);

export const listReviews = (
  orgId: string,
  params: ListParams
): Promise<ProductReview[] | PageResult<ProductReview>> =>
  merGet(`${base(orgId, "commerce-reviews")}/reviews`, {
    params: cleanParams(params),
  });

export const moderateReview = (
  orgId: string,
  reviewId: string,
  status: ReviewStatus
) =>
  merPost<ProductReview>(
    `${base(orgId, "commerce-reviews")}/reviews/${encodeURIComponent(reviewId)}/moderate`,
    { status }
  );

export const replyReview = (orgId: string, reviewId: string, reply: string) =>
  merPost<ProductReview>(
    `${base(orgId, "commerce-reviews")}/reviews/${encodeURIComponent(reviewId)}/reply`,
    { reply }
  );

export const listWishlist = (orgId: string, customerKey: string) =>
  merGet<CustomerListItem[]>(`${base(orgId, "commerce-reviews")}/wishlist`, {
    params: { customerKey },
  });

export const listCompare = (orgId: string, customerKey: string) =>
  merGet<CustomerListItem[]>(`${base(orgId, "commerce-reviews")}/compare`, {
    params: { customerKey },
  });

// ── Generic CRUD dispatch for the config-driven resources ───────────────────
export type CommerceCrudModule =
  | "commerce-shipping-tax"
  | "commerce-promotions"
  | "commerce-reviews";

export const commerceCreate = <T>(
  orgId: string,
  module: CommerceCrudModule,
  resource: string,
  body: Record<string, unknown>
) => merPost<T>(`${base(orgId, module)}/${encodeURIComponent(resource)}`, body);

export const commerceUpdate = <T>(
  orgId: string,
  module: CommerceCrudModule,
  resource: string,
  id: string,
  body: Record<string, unknown>
) =>
  merPatch<T>(
    `${base(orgId, module)}/${encodeURIComponent(resource)}/${encodeURIComponent(id)}`,
    body
  );

export const commerceDelete = (
  orgId: string,
  module: CommerceCrudModule,
  resource: string,
  id: string
) =>
  merDelete(
    `${base(orgId, module)}/${encodeURIComponent(resource)}/${encodeURIComponent(id)}`
  );
