/**
 * Domain event registry (batch-1 + batch-2): the single source of truth
 * for the business events MER modules publish and consume to work
 * together.
 *
 * Every event travels in a DomainEventEnvelope that always carries the
 * tenant id and a correlation id, so one business transaction can be
 * followed across modules (inventory -> POS -> accounting -> CRM) and
 * matched against the audit trail (ARCH-06, AUD-01).
 *
 * Payloads are plain data: ids and amounts only. Modules never share
 * their internal entities through events; consumers re-read what they
 * need through the publisher's public service.
 */

export interface PosOrderCompletedPayload {
  orderId: string;
  shiftId: string;
  customerId: string;
  warehouseId: string;
  /** Goods amount before VAT (VND). */
  subtotal: number;
  discountTotal: number;
  vatRate: number;
  vatAmount: number;
  /** subtotal + vatAmount (VND). */
  total: number;
  paymentMethod: string;
  lineCount: number;
}

export interface PosPaymentRecordedPayload {
  orderId: string;
  paymentMethod: string;
  amount: number;
}

export interface PosShiftClosedPayload {
  shiftId: string;
  cashierId: string;
  openingCash: number;
  expectedCash: number;
  closingCash: number | null;
  orderCount: number;
  totalSales: number;
}

export interface PosOrderReturnedPayload {
  orderId: string;
  returnId: string;
  /** Refund amount including VAT (VND). */
  refundTotal: number;
  vatRefund: number;
  reason: string;
}

export interface InventoryStockAdjustedPayload {
  movementId: string;
  warehouseId: string;
  sku: string;
  movementType: string;
  quantityDelta: number;
  onHandAfter: number;
  availableAfter: number;
  referenceType?: string;
  referenceId?: string;
}

export interface InventoryLowStockPayload {
  warehouseId: string;
  sku: string;
  threshold: number;
  available: number;
}

export interface CrmCustomerCreatedPayload {
  customerId: string;
  customerType: string;
  name: string;
}

export interface CrmCustomerMergedPayload {
  primaryCustomerId: string;
  duplicateCustomerId: string;
  movedPurchases: number;
  movedPoints: number;
}

export interface AccountingJournalPostedPayload {
  entryId: string;
  period: string;
  totalDebit: number;
  totalCredit: number;
  referenceType?: string;
  referenceId?: string;
}

// ── Batch-2 events: purchasing, warehouse, finance, omnichannel, B2B ──

export interface PurOrderApprovedPayload {
  purchaseOrderId: string;
  supplierId: string;
  warehouseId: string;
  /** Goods amount before VAT (VND). */
  subtotal: number;
  vatAmount: number;
  /** subtotal + vatAmount (VND). */
  total: number;
  lineCount: number;
}

export interface PurGoodsReceivedLine {
  sku: string;
  quantity: number;
  /** Purchase price per unit before VAT (VND). */
  unitCost: number;
  vatRate: number;
}

export interface PurGoodsReceivedPayload {
  purchaseOrderId: string;
  /** The goods receipt document id; consumers key idempotency on it. */
  receiptId: string;
  supplierId: string;
  warehouseId: string;
  /** Supplier payment terms in days, for the payable due date. */
  paymentTermDays: number;
  subtotal: number;
  vatAmount: number;
  total: number;
  lines: PurGoodsReceivedLine[];
}

export interface FinPaymentAllocationPayload {
  documentId: string;
  amount: number;
}

export interface FinPaymentReceivedPayload {
  paymentId: string;
  /** CRM customer id the payment came from. */
  customerId: string;
  method: string;
  /** Total amount applied to documents (VND). */
  amount: number;
  allocations: FinPaymentAllocationPayload[];
}

export interface FinPaymentMadePayload {
  paymentId: string;
  /** Supplier id the payment went to. */
  supplierId: string;
  method: string;
  amount: number;
  allocations: FinPaymentAllocationPayload[];
}

export interface OmniOrderImportedPayload {
  channelId: string;
  channelType: string;
  externalOrderId: string;
  /** Internal order id created for the imported order. */
  orderId: string;
  customerId: string;
  warehouseId: string;
  subtotal: number;
  vatAmount: number;
  total: number;
  lineCount: number;
  /** Order lines, so warehouse picking can be planned from the event. */
  lines: { sku: string; quantity: number }[];
}

export interface B2bOrderConfirmedPayload {
  orderId: string;
  quotationId: string;
  customerId: string;
  warehouseId: string;
  subtotal: number;
  vatAmount: number;
  total: number;
}

export interface B2bInvoiceIssuedPayload {
  invoiceId: string;
  orderId: string;
  customerId: string;
  /** Epoch milliseconds the invoice falls due. */
  dueDate: number;
  subtotal: number;
  vatAmount: number;
  total: number;
}

export interface WarehouseCountVariancePayload {
  countSessionId: string;
  warehouseId: string;
  sku: string;
  binId?: string;
  expectedQuantity: number;
  countedQuantity: number;
  /** countedQuantity - expectedQuantity. */
  variance: number;
}

/** Map of every registered domain event type to its payload shape. */
export interface DomainEventPayloadMap {
  'pos.order-completed': PosOrderCompletedPayload;
  'pos.payment-recorded': PosPaymentRecordedPayload;
  'pos.shift-closed': PosShiftClosedPayload;
  'pos.order-returned': PosOrderReturnedPayload;
  'inventory.stock-adjusted': InventoryStockAdjustedPayload;
  'inventory.low-stock': InventoryLowStockPayload;
  'crm.customer-created': CrmCustomerCreatedPayload;
  'crm.customer-merged': CrmCustomerMergedPayload;
  'accounting.journal-posted': AccountingJournalPostedPayload;
  'pur.order-approved': PurOrderApprovedPayload;
  'pur.goods-received': PurGoodsReceivedPayload;
  'fin.payment-received': FinPaymentReceivedPayload;
  'fin.payment-made': FinPaymentMadePayload;
  'omni.order-imported': OmniOrderImportedPayload;
  'b2b.order-confirmed': B2bOrderConfirmedPayload;
  'b2b.invoice-issued': B2bInvoiceIssuedPayload;
  'warehouse.count-variance': WarehouseCountVariancePayload;
}

export type DomainEventType = keyof DomainEventPayloadMap;

export const DOMAIN_EVENT_TYPES: readonly DomainEventType[] = [
  'pos.order-completed',
  'pos.payment-recorded',
  'pos.shift-closed',
  'pos.order-returned',
  'inventory.stock-adjusted',
  'inventory.low-stock',
  'crm.customer-created',
  'crm.customer-merged',
  'accounting.journal-posted',
  'pur.order-approved',
  'pur.goods-received',
  'fin.payment-received',
  'fin.payment-made',
  'omni.order-imported',
  'b2b.order-confirmed',
  'b2b.invoice-issued',
  'warehouse.count-variance',
];

export function isDomainEventType(value: string): value is DomainEventType {
  return (DOMAIN_EVENT_TYPES as readonly string[]).includes(value);
}

/**
 * Envelope every domain event travels in. `tenantId` and `correlationId`
 * are mandatory: an event without them cannot be appended to the outbox.
 */
export interface DomainEventEnvelope<TType extends DomainEventType = DomainEventType> {
  eventId: string;
  type: TType;
  tenantId: string;
  correlationId: string;
  /** Epoch milliseconds. */
  occurredAt: number;
  actorId?: string;
  payload: DomainEventPayloadMap[TType];
}
