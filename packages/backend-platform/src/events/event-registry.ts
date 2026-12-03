/**
 * Domain event registry (batch-1): the single source of truth for the
 * business events MER modules publish and consume to work together.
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
