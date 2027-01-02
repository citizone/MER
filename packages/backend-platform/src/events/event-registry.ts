/**
 * Domain event registry (batch-1 + batch-2 + batch-3 + batch-4 + batch-4b): the single source of truth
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
	/**
	 * Phase-2 / GAP-19 optional extensions (absent on orders completed
	 * before the sales→payroll spine): the HRM employee who sold, the
	 * loyalty points the customer spent at this checkout and the
	 * finance-receivables installment contract the order is linked to
	 * (an ID reference only — FIN owns the contract).
	 */
	salespersonId?: string;
	pointsSpent?: number;
	installmentContractId?: string;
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

/**
 * INV-EXPIRY-01 (Phase-2 Batch 10): one stock lot entered the expiry
 * warning window (or is already expired) during an expiry scan. The
 * scan emits at most once per lot, so consumers never see duplicates
 * for the same lot.
 */
export interface InventoryExpiryWarningPayload {
	lotId: string;
	warehouseId: string;
	sku: string;
	lotCode: string;
	categoryId?: string;
	/** Epoch milliseconds of the lot's expiry date. */
	expiryDate: number;
	/** Whole days until expiry; negative once expired. */
	daysToExpiry: number;
	bucket: "expired" | "expiring";
	/** Units of the lot still on hand when the warning fired. */
	remainingQuantity: number;
	/** Warning window (days) that was in force for the lot's category. */
	thresholdDays: number;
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

/** Goods sent back to the supplier (MER-025); reverse of goods-received. */
export interface PurGoodsReturnedPayload {
	purchaseOrderId: string;
	/** The purchase return document id; consumers key idempotency on it. */
	returnId: string;
	supplierId: string;
	warehouseId: string;
	subtotal: number;
	vatAmount: number;
	total: number;
	reason: string;
	lines: PurGoodsReceivedLine[];
}

// ── Phase-2 Batch 5 events: supplier portal, debt reminders ─────────

export interface SupplierPoConfirmedLine {
	sku: string;
	quantity: number;
}

export interface SupplierPoConfirmedPayload {
	confirmationId: string;
	purchaseOrderId: string;
	supplierId: string;
	/** full | partial | reschedule */
	mode: string;
	lines: SupplierPoConfirmedLine[];
	newExpectedDate?: number;
	reason?: string;
}

export interface SupplierAsnLinePayload {
	sku: string;
	quantity: number;
	lot?: string;
	expiryDate?: number;
}

export interface SupplierAsnCreatedPayload {
	asnId: string;
	asnNumber: string;
	purchaseOrderId: string;
	supplierId: string;
	warehouseId: string;
	packageCount: number;
	lines: SupplierAsnLinePayload[];
}

export interface FinanceDebtReminderSentPayload {
	logId: string;
	documentId: string;
	/** Customer (receivable) or supplier (payable) that was reminded. */
	counterpartyId: string;
	/** receivable | payable */
	direction: string;
	/** before-due | due | overdue */
	tier: string;
	channel: string;
	/** Outstanding amount reminded about (VND). */
	outstanding: number;
}

export interface SelfServiceReturnRequestedLine {
	sku: string;
	quantity: number;
}

export interface SelfServiceReturnRequestedPayload {
	returnRequestId: string;
	/** CRM customer id that raised the request. */
	customerId: string;
	/** Owning sales module of the original order: pos | omnichannel | b2b. */
	source: string;
	orderId: string;
	lines: SelfServiceReturnRequestedLine[];
	reason: string;
}

export interface CrmWinbackSentPayload {
	campaignId: string;
	outreachId: string;
	/** CRM customer id the winback message was sent to. */
	customerId: string;
	channel: string;
	/** Whole days since the customer's previous purchase at send time. */
	daysSinceLastPurchase: number;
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
	/**
	 * Generic counterparty id of the payment (Phase-2 Batch 9 fix):
	 * for a payment made this is the supplier id, carried under the
	 * neutral name so consumers (e.g. the supplier portal's payment
	 * notification, SUP-06) do not have to know the direction-specific
	 * field. Always equal to supplierId for this event.
	 */
	counterpartyId: string;
	method: string;
	amount: number;
	allocations: FinPaymentAllocationPayload[];
}

export interface CrmChainPointsTransferredPayload {
	transferId: string;
	chainId: string;
	fromTenantId: string;
	toTenantId: string;
	fromCustomerId: string;
	toCustomerId: string;
	/** Points moved between the two store balances (GAP-17). */
	points: number;
	/** Caller-supplied idempotency reference of the transfer. */
	reference: string;
}

export interface CrmChainVoucherRedeemedPayload {
	voucherId: string;
	chainId: string;
	/** Tenant the voucher was issued in. */
	issuedTenantId: string;
	/** Tenant the voucher was redeemed in (may differ — GAP-17). */
	redeemedTenantId: string;
	customerId: string;
	/** Face value of the voucher (VND). */
	valueVnd: number;
}

export interface FinAgencyCollectionRecordedPayload {
	collectionId: string;
	partnerId: string;
	/** Bill / service reference at the partner (e.g. the invoice code). */
	externalReference: string;
	/** Cash collected from the walk-in customer (VND). */
	amount: number;
	/** Commission the store keeps, booked as service revenue (VND). */
	commissionAmount: number;
	/** Amount owed to the partner: amount - commissionAmount (VND). */
	payableAmount: number;
	/** Finance payable document carrying the amount owed. */
	payableDocumentId: string;
}

export interface FinAgencySettledPayload {
	settlementRunId: string;
	partnerId: string;
	collectionCount: number;
	totalCollected: number;
	totalCommission: number;
	/** Sum owed to the partner across the settled collections (VND). */
	totalPayable: number;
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

/** GAP-08/GAP-11: a pre-order whose stock hold is ready at the pickup store, and the completed click & collect hand-over. */
export interface OmniPreOrderPickupPayload {
	preOrderId: string;
	customerId: string;
	/** Warehouse (store) holding the stock. */
	warehouseId: string;
	channelId?: string;
	sku: string;
	quantity: number;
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

// ── Batch-3 events: HRM/payroll, performance, projects, documents ──

export interface HrmEmployeeCreatedPayload {
	employeeId: string;
	/** Employee code, unique per tenant (e.g. NV-001). */
	employeeCode: string;
	departmentId?: string;
	/** Linked user-accounts id, when the employee has a login. */
	userId?: string;
}

export interface HrmPayrollPostedPayload {
	payrollRunId: string;
	/** Accounting period, 'YYYY-MM'. */
	period: string;
	employeeCount: number;
	/** Total gross pay before deductions (VND). */
	grossTotal: number;
	employeeInsuranceTotal: number;
	employerInsuranceTotal: number;
	personalIncomeTaxTotal: number;
	/** Total net pay owed to employees (VND). */
	netTotal: number;
	/** Accounting journal entry that recognised the payroll cost. */
	journalEntryId?: string;
}

export interface HrmPayrollPaidPayload {
	payrollRunId: string;
	period: string;
	netTotal: number;
	/** Accounting journal entry that settled the payroll liability. */
	journalEntryId?: string;
}

/**
 * Phase-2 (Batch 1): a sales commission accrued in the performance
 * module from a completed POS order that carried a salespersonId.
 * Payroll pulls the accrual into a run through the performance
 * service; this event is the notification other consumers (reporting,
 * automation) subscribe to.
 */
export interface PerfCommissionAccruedPayload {
	accrualId: string;
	/** HRM employee id of the salesperson. */
	salespersonId: string;
	orderId: string;
	/** Commission amount (VND). */
	amount: number;
	/** Commission rule that produced the accrual, when one matched. */
	ruleId?: string;
	/** 'YYYY-MM' of the sale. */
	period: string;
}

export interface PerfReviewCompletedPayload {
	reviewId: string;
	cycleId: string;
	employeeId: string;
	/** Weighted final score, 0..100. */
	score: number;
	/** Rating band derived from the score (e.g. 'good'). */
	rating: string;
}

export interface PrjTaskCompletedPayload {
	taskId: string;
	projectId: string;
	assigneeId?: string;
	/** Total minutes logged against the task at completion. */
	loggedMinutes: number;
}

export interface PrjProjectCompletedPayload {
	projectId: string;
	code: string;
	taskCount: number;
	completedTaskCount: number;
	totalLoggedMinutes: number;
	/** Total labour cost booked against the project (VND). */
	totalCost: number;
	budget: number;
}

export interface DmsApprovalDecidedPayload {
	documentId: string;
	workflowId: string;
	/** Source object the document belongs to (e.g. a purchase order). */
	sourceType?: string;
	sourceId?: string;
	/** Approver who took the final decision. */
	decidedBy: string;
	stepCount: number;
}

// ── Batch-4 events: industry verticals (SVC, FNB, MRP, AST, LOG) ─────

export interface SvcBookingCompletedPayload {
	bookingId: string;
	serviceId: string;
	/** HRM employee who delivered the service. */
	employeeId: string;
	customerId?: string;
	/** Grand total including VAT (VND). */
	total: number;
	vatAmount: number;
}

export interface FnbTicketCompletedPayload {
	ticketId: string;
	/** The FNB order the ticket cooked for. */
	orderId: string;
	tableId: string;
	warehouseId: string;
	lineCount: number;
}

export interface MrpProductionCompletedPayload {
	productionOrderId: string;
	productSku: string;
	warehouseId: string;
	producedQuantity: number;
	lossQuantity: number;
}

export interface AstMaintenanceDuePayload {
	scheduleId: string;
	assetId: string;
	/** Epoch milliseconds of the due date that arrived. */
	dueAt: number;
}

export interface AstAssetRetiredPayload {
	assetId: string;
	code: string;
	/** Book value at retirement (VND). */
	bookValue: number;
}

export interface LogDeliveryCompletedPayload {
	deliveryId: string;
	sourceType: string;
	sourceId: string;
	/** COD cash collected on this delivery (VND, 0 when prepaid). */
	codAmount: number;
}

export interface LogCodCollectedPayload {
	deliveryId: string;
	/** HRM employee who collected, when the shipper is in-house. */
	shipperId?: string;
	amount: number;
}

export interface LogisticsShipmentCreatedPayload {
	shipmentId: string;
	/** pos-order | omni-order | manual — the sale stays with its module. */
	sourceType: string;
	sourceId?: string;
	carrierId?: string;
	warehouseId?: string;
	/** COD cash to collect on delivery (VND, 0 when prepaid). */
	codAmount: number;
	/** Quoted shipping fee (VND). */
	shippingFee: number;
}

export interface LogisticsShipmentDeliveredPayload {
	shipmentId: string;
	carrierId?: string;
	codAmount: number;
	/** Epoch milliseconds the carrier reported the drop. */
	deliveredAt: number;
}

export interface LogisticsCodReconciledPayload {
	reconciliationId: string;
	carrierId: string;
	shipmentIds: string[];
	/** COD the delivered shipments say the carrier collected (VND). */
	expectedAmount: number;
	/** COD the carrier handed back (VND). */
	remittedAmount: number;
	/** remittedAmount - expectedAmount; finance opens the receivable. */
	difference: number;
}

export interface LogisticsShipmentExceptionPayload {
	shipmentId: string;
	carrierId?: string;
	/** failed | returned | cancelled — the standardized journey status. */
	status: string;
	reason?: string;
}

export interface SocialConversationReceivedPayload {
	conversationId: string;
	channelId: string;
	/** facebook | zalo | instagram | tiktok | shopee | lazada | livechat | other. */
	channelType: string;
	/** chat | comment | livestream — where the conversation started. */
	source: string;
	/** Customer identity on the channel (page-scoped id, Zalo id, ...). */
	externalCustomerId: string;
	messageId: string;
}

export interface SocialDraftOrderCreatedPayload {
	draftOrderId: string;
	conversationId: string;
	/** CRM customer id when the conversation identity is linked. */
	customerId?: string;
	/** Phone captured from the conversation (digits only), when known. */
	phone?: string;
	lines: { sku: string; quantity: number; unitPrice?: number }[];
	/** draft | needs-info — needs-info drafts wait in the manual queue. */
	status: string;
}

export interface SocialTicketRequestedPayload {
	conversationId: string;
	/** Order the customer is asking about, when known (id only). */
	orderId?: string;
	customerId?: string;
	subject: string;
	/** low | normal | high | urgent — drives the support SLA. */
	priority: string;
}

// ── Phase-2 Batch 4 events: AI copilot ──

export interface AiProposalApprovedPayload {
	proposalId: string;
	extractionId: string;
	/** Journal entry the approval posted through accounting. */
	journalEntryId: string;
	/** Proposal total (== journal total), integer VND. */
	totalAmount: number;
}

export interface AiAnomalyDetectedPayload {
	alertId: string;
	/** revenue-drop | revenue-spike | stock-out-risk | stock-overstock. */
	kind: string;
	/** What was measured, e.g. "revenue:2026-12-06" or a SKU. */
	metric: string;
	/** observed / baseline (0 when the baseline is 0). */
	deviationRatio: number;
}

// ── Phase-2 Batch 7 events: reporting & alerts, BI & budgeting ─────

export interface ReportingAlertTriggeredPayload {
	instanceId: string;
	ruleId: string;
	/** Metric key the rule evaluated (DATA-01 dictionary). */
	metric: string;
	/** Observed value (deviation percent for anomaly rules). */
	value: number;
	/** Threshold or deviation percent the rule fired against. */
	limit: number;
	severity: string;
	/** Grouped occurrence count at triggering time (DATA-NC01). */
	occurrenceCount: number;
}

export interface ReportingReportGeneratedPayload {
	runId: string;
	definitionId: string;
	metric: string;
	value: number;
	/** Window start (inclusive), epoch milliseconds. */
	from: number;
	/** Window end (exclusive), epoch milliseconds. */
	to: number;
}

export interface BiBudgetVarianceBreachPayload {
	budgetId: string;
	/** Budget period, YYYY-MM. */
	period: string;
	accountCode: string;
	budgetAmount: number;
	actualAmount: number;
	/** Signed variance percent; 0 when the budget amount is zero. */
	variancePct: number;
	thresholdPct: number;
}

// ── Phase-2 Batch 8 events: strategy-okr, release-progress ──

export interface OkrCheckInRecordedPayload {
	checkInId: string;
	keyResultId: string;
	objectiveId: string;
	/** Planning cycle of the objective, e.g. "2026-Q1". */
	cycleId: string;
	/** KR value evidenced by the check-in. */
	value: number;
	/** Confidence 0..1 that the cycle target will be met. */
	confidence: number;
	/** Target in force at check-in time (snapshot). */
	targetAtTime: number;
}

export interface ReleaseGatePassedPayload {
	releaseId: string;
	gateId: string;
	/** Template key or custom key of the gate that passed. */
	gateKey: string;
	/** Release version label. */
	version: string;
	signedOffBy: string;
}

// ── Batch-4b events: marketing, support, integrations, PIM, automation ──

export interface MktCampaignActivatedPayload {
	campaignId: string;
	name: string;
	/** "promotion" or "flash-sale". */
	campaignType: string;
}

export interface MktFlashSaleSoldOutPayload {
	campaignId: string;
	/** Flash sale item whose quota just ran out. */
	itemId: string;
	sku: string;
	quota: number;
	sold: number;
}

export interface SupClaimCreatedPayload {
	claimId: string;
	serialId: string;
	sku: string;
	customerId?: string;
	/** Coverage snapshot at report time. */
	inWarranty: boolean;
}

export interface SupClaimCompletedPayload {
	claimId: string;
	serialId: string;
	/** "repaired", "replaced" or "rejected". */
	outcome: string;
	/** Actual repair cost (VND, 0 when not applicable). */
	totalCost: number;
	coveredAmount: number;
	customerCharge: number;
}

export interface SupExchangeApprovedPayload {
	claimId: string;
	serialId: string;
	/** Replacement unit's serial record, when a new serial was issued. */
	replacementSerialId?: string;
}

export interface IntPaymentSucceededPayload {
	transactionId: string;
	provider: string;
	method: string;
	amount: number;
	referenceType?: string;
	referenceId?: string;
}

export interface IntEinvoiceIssuedPayload {
	einvoiceId: string;
	invoiceNumber: string;
	sourceType: string;
	sourceId: string;
	total: number;
}

/**
 * EINV-CASHREG-01 (Phase-2 Batch 10): one cash-register period batch
 * was transmitted to the tax-reporting provider. Emitted once per
 * batch — retries of a failed batch emit only when they succeed, and
 * the (register, period) idempotency key travels with the event.
 */
export interface IntCashRegisterBatchTransmittedPayload {
	batchId: string;
	batchNumber: string;
	registerId: string;
	registerCode: string;
	/** 'YYYY-MM-DD', inclusive. */
	periodStart: string;
	/** 'YYYY-MM-DD', inclusive. */
	periodEnd: string;
	orderCount: number;
	total: number;
	providerReference: string;
	idempotencyKey: string;
}

export interface PimProductApprovedPayload {
	profileId: string;
	/** Catalog product the approved profile enriches. */
	productId: string;
	/** Completeness score at approval time, 0..100. */
	completeness: number;
}

export interface PimBulkPublishCompletedPayload {
	/** Publish batch the completed run belongs to. */
	batchId: string;
	/** Human-facing batch number, e.g. PUB-0001. */
	batchNumber: string;
	/** The run that just finished (one batch may run several times). */
	runId: string;
	/** "publish" for a full pass, "resend" for a failed-items retry. */
	kind: string;
	publishedCount: number;
	failedCount: number;
	/** Items left untouched because they were already published. */
	skippedCount: number;
}

export interface AutWebhookDeliveredPayload {
	deliveryId: string;
	subscriptionId: string;
	/** The domain event type that was delivered. */
	eventType: string;
}

export interface TradeInValuationCompletedPayload {
	valuationId: string;
	customerId?: string;
	deviceModel: string;
	conditionGrade: string;
	/** Buy-back price for the old device, integer VND. */
	tradeInValue: number;
	tierBonusAmount: number;
	subsidyAmount: number;
	/** tradeInValue + tierBonusAmount + subsidyAmount, integer VND. */
	totalDeduction: number;
	/** Linked new sale reference, when the quote was accepted with one. */
	orderReference?: string;
}

export interface TradeInDeviceCollectedPayload {
	valuationId: string;
	/** SKU the collected device was stocked under (used-goods line). */
	usedSkuCode: string;
	warehouseId: string;
	/** Inventory movement that received the device into stock. */
	movementId: string;
}

export interface AutRuleExecutedPayload {
	ruleId: string;
	executionId: string;
	triggerEventType: string;
	actionType: string;
}

export interface PlatformTenantProvisionedPayload {
	/** The new tenant (org) id. */
	tenantId: string;
	/** Human-facing tenant slug, unique across the platform. */
	slug: string;
	/** First owner account created inside the tenant (user-accounts id). */
	ownerAccountId: string;
	/** Package tier the tenant starts on. */
	packageTier: string;
}

export interface PlatformTenantBrandingChangedPayload {
	tenantId: string;
	/** Branding version after the change (starts at 1, monotonic). */
	version: number;
	/** Field names that actually changed, e.g. ["primaryColor"]. */
	changedFields: string[];
}

export interface PlatformSeoAuditCompletedPayload {
	/** The audit run id in platform-seo. */
	auditId: string;
	/** Deterministic health score 0-100 (100 - 10*critical - 4*major - minor). */
	healthScore: number;
	criticalCount: number;
	majorCount: number;
	minorCount: number;
}

export interface PlatformSeoRedirectRegisteredPayload {
	/** The redirect rule id in platform-seo. */
	redirectId: string;
	fromPath: string;
	toPath: string;
	/** 301 (permanent) or 410 (gone). */
	statusCode: number;
}

export interface PlatformSeoSerpFeaturesSyncedPayload {
	/** The verified domain whose Search Console data was synced. */
	domain: string;
	/** Provider seam implementation id (the bundled one is a mock). */
	provider: string;
	/** Number of appearance records stored by this sync. */
	records: number;
	fromDate: string;
	toDate: string;
}

export interface GrowthForecastCompletedPayload {
	/** The forecast run id in growth-ai. */
	runId: string;
	horizonDays: number;
	/** SKUs covered by the run. */
	skuCount: number;
	/** Reorder proposals drafted from the run (0 at run time). */
	proposalCount: number;
}

export interface GrowthReorderProposedPayload {
	/** The pending action id in growth-ai's approval queue. */
	actionId: string;
	sku: string;
	warehouseId: string;
	quantity: number;
	supplierId?: string;
}

export interface GrowthActionExecutedPayload {
	/** The pending action id that was approved and executed. */
	actionId: string;
	/** The executed action kind, e.g. "purchase-order.create". */
	kind: string;
	/** Host module that performed the write, e.g. "purchasing". */
	hostModule: string;
	/** The host module's own record id for the execution. */
	hostReferenceId: string;
}

export interface GrowthChurnFlaggedPayload {
	/** CRM customer id (ID reference only). */
	customerId: string;
	/** 0..1 churn risk from the growth-ai RFM model. */
	churnRisk: number;
	/** Segment the customer landed in, e.g. "churn-risk". */
	segment: string;
	/** Suggested next-best-action, e.g. "winback-offer". */
	nextBestAction: string;
}

export interface GrowthInboxMessageClassifiedPayload {
	/** The inbox message id in growth-ai. */
	messageId: string;
	/** Channel the message arrived on: zalo, facebook, tiktok, web. */
	channel: string;
	/** Classified intent, e.g. "price-ask", "complaint". */
	intent: string;
	/** 0..1 classifier confidence. */
	confidence: number;
	/** True when the reply waits for a human (not auto-sent). */
	requiresApproval: boolean;
}

export interface PlatformSeoSerpFeatureLostPayload {
	/** The verified domain whose Search Console data was evaluated. */
	domain: string;
	/** Public path of the page that lost the SERP feature. */
	page: string;
	/** The lost feature: sitelinks, local-pack, rich-results, grouped-results or searchbox. */
	feature: string;
	/** Last date (yyyy-mm-dd) the feature was present in the baseline window. */
	lastPresentDate: string;
}

/** Map of every registered domain event type to its payload shape. */
export interface DomainEventPayloadMap {
	"pos.order-completed": PosOrderCompletedPayload;
	"pos.payment-recorded": PosPaymentRecordedPayload;
	"pos.shift-closed": PosShiftClosedPayload;
	"pos.order-returned": PosOrderReturnedPayload;
	"inventory.stock-adjusted": InventoryStockAdjustedPayload;
	"inventory.low-stock": InventoryLowStockPayload;
	"inventory.expiry-warning": InventoryExpiryWarningPayload;
	"crm.customer-created": CrmCustomerCreatedPayload;
	"crm.customer-merged": CrmCustomerMergedPayload;
	"accounting.journal-posted": AccountingJournalPostedPayload;
	"pur.order-approved": PurOrderApprovedPayload;
	"pur.goods-received": PurGoodsReceivedPayload;
	"pur.goods-returned": PurGoodsReturnedPayload;
	"supplier.po-confirmed": SupplierPoConfirmedPayload;
	"supplier.asn-created": SupplierAsnCreatedPayload;
	"finance.debt-reminder-sent": FinanceDebtReminderSentPayload;
	"selfservice.return-requested": SelfServiceReturnRequestedPayload;
	"crm.winback-sent": CrmWinbackSentPayload;
	"fin.payment-received": FinPaymentReceivedPayload;
	"fin.payment-made": FinPaymentMadePayload;
	"crm.chain-points-transferred": CrmChainPointsTransferredPayload;
	"crm.chain-voucher-redeemed": CrmChainVoucherRedeemedPayload;
	"fin.agency-collection-recorded": FinAgencyCollectionRecordedPayload;
	"fin.agency-settled": FinAgencySettledPayload;
	"omni.order-imported": OmniOrderImportedPayload;
	"omni.order-ready-for-pickup": OmniPreOrderPickupPayload;
	"omni.order-picked-up": OmniPreOrderPickupPayload;
	"b2b.order-confirmed": B2bOrderConfirmedPayload;
	"b2b.invoice-issued": B2bInvoiceIssuedPayload;
	"warehouse.count-variance": WarehouseCountVariancePayload;
	"hrm.employee-created": HrmEmployeeCreatedPayload;
	"hrm.payroll-posted": HrmPayrollPostedPayload;
	"hrm.payroll-paid": HrmPayrollPaidPayload;
	"perf.review-completed": PerfReviewCompletedPayload;
	"performance.commission-accrued": PerfCommissionAccruedPayload;
	"prj.task-completed": PrjTaskCompletedPayload;
	"prj.project-completed": PrjProjectCompletedPayload;
	"dms.approval-approved": DmsApprovalDecidedPayload;
	"dms.approval-rejected": DmsApprovalDecidedPayload;
	"svc.booking-completed": SvcBookingCompletedPayload;
	"fnb.ticket-completed": FnbTicketCompletedPayload;
	"mrp.production-completed": MrpProductionCompletedPayload;
	"ast.maintenance-due": AstMaintenanceDuePayload;
	"ast.asset-retired": AstAssetRetiredPayload;
	"log.delivery-completed": LogDeliveryCompletedPayload;
	"log.cod-collected": LogCodCollectedPayload;
	"logistics.shipment-created": LogisticsShipmentCreatedPayload;
	"logistics.shipment-delivered": LogisticsShipmentDeliveredPayload;
	"logistics.cod-reconciled": LogisticsCodReconciledPayload;
	"logistics.shipment-exception": LogisticsShipmentExceptionPayload;
	"social.conversation-received": SocialConversationReceivedPayload;
	"social.draft-order-created": SocialDraftOrderCreatedPayload;
	"social.ticket-requested": SocialTicketRequestedPayload;
	"ai.proposal-approved": AiProposalApprovedPayload;
	"ai.anomaly-detected": AiAnomalyDetectedPayload;
	"reporting.alert-triggered": ReportingAlertTriggeredPayload;
	"reporting.report-generated": ReportingReportGeneratedPayload;
	"bi.budget-variance-breach": BiBudgetVarianceBreachPayload;
	"okr.check-in-recorded": OkrCheckInRecordedPayload;
	"release.gate-passed": ReleaseGatePassedPayload;
	"mkt.campaign-activated": MktCampaignActivatedPayload;
	"mkt.flash-sale-sold-out": MktFlashSaleSoldOutPayload;
	"sup.claim-created": SupClaimCreatedPayload;
	"sup.claim-completed": SupClaimCompletedPayload;
	"sup.exchange-approved": SupExchangeApprovedPayload;
	"int.payment-succeeded": IntPaymentSucceededPayload;
	"int.einvoice-issued": IntEinvoiceIssuedPayload;
	"int.cash-register-batch-transmitted": IntCashRegisterBatchTransmittedPayload;
	"pim.product-approved": PimProductApprovedPayload;
	"pim.bulk-publish-completed": PimBulkPublishCompletedPayload;
	"aut.webhook-delivered": AutWebhookDeliveredPayload;
	"aut.rule-executed": AutRuleExecutedPayload;
	"tradein.valuation-completed": TradeInValuationCompletedPayload;
	"tradein.device-collected": TradeInDeviceCollectedPayload;
	"platform.tenant-provisioned": PlatformTenantProvisionedPayload;
	"platform.tenant-branding-changed": PlatformTenantBrandingChangedPayload;
	"platform-seo.audit-completed": PlatformSeoAuditCompletedPayload;
	"platform-seo.redirect-registered": PlatformSeoRedirectRegisteredPayload;
	"platform-seo.serp-features-synced": PlatformSeoSerpFeaturesSyncedPayload;
	"platform-seo.serp-feature-lost": PlatformSeoSerpFeatureLostPayload;
	"growth.forecast-completed": GrowthForecastCompletedPayload;
	"growth.reorder-proposed": GrowthReorderProposedPayload;
	"growth.action-executed": GrowthActionExecutedPayload;
	"growth.churn-flagged": GrowthChurnFlaggedPayload;
	"growth.inbox-message-classified": GrowthInboxMessageClassifiedPayload;
}

export type DomainEventType = keyof DomainEventPayloadMap;

export const DOMAIN_EVENT_TYPES: readonly DomainEventType[] = [
	"pos.order-completed",
	"pos.payment-recorded",
	"pos.shift-closed",
	"pos.order-returned",
	"inventory.stock-adjusted",
	"inventory.low-stock",
	"inventory.expiry-warning",
	"crm.customer-created",
	"crm.customer-merged",
	"accounting.journal-posted",
	"pur.order-approved",
	"pur.goods-received",
	"pur.goods-returned",
	"supplier.po-confirmed",
	"supplier.asn-created",
	"finance.debt-reminder-sent",
	"fin.payment-received",
	"fin.payment-made",
	"crm.chain-points-transferred",
	"crm.chain-voucher-redeemed",
	"fin.agency-collection-recorded",
	"fin.agency-settled",
	"omni.order-imported",
	"omni.order-ready-for-pickup",
	"omni.order-picked-up",
	"b2b.order-confirmed",
	"b2b.invoice-issued",
	"warehouse.count-variance",
	"hrm.employee-created",
	"hrm.payroll-posted",
	"hrm.payroll-paid",
	"perf.review-completed",
	"performance.commission-accrued",
	"prj.task-completed",
	"prj.project-completed",
	"dms.approval-approved",
	"dms.approval-rejected",
	"svc.booking-completed",
	"fnb.ticket-completed",
	"mrp.production-completed",
	"ast.maintenance-due",
	"ast.asset-retired",
	"log.delivery-completed",
	"log.cod-collected",
	"logistics.shipment-created",
	"logistics.shipment-delivered",
	"logistics.cod-reconciled",
	"logistics.shipment-exception",
	"social.conversation-received",
	"social.draft-order-created",
	"social.ticket-requested",
	"ai.proposal-approved",
	"ai.anomaly-detected",
	"reporting.alert-triggered",
	"reporting.report-generated",
	"bi.budget-variance-breach",
	"okr.check-in-recorded",
	"release.gate-passed",
	"mkt.campaign-activated",
	"mkt.flash-sale-sold-out",
	"sup.claim-created",
	"sup.claim-completed",
	"sup.exchange-approved",
	"int.payment-succeeded",
	"int.einvoice-issued",
	"int.cash-register-batch-transmitted",
	"pim.product-approved",
	"pim.bulk-publish-completed",
	"aut.webhook-delivered",
	"aut.rule-executed",
	"tradein.valuation-completed",
	"tradein.device-collected",
	"selfservice.return-requested",
	"crm.winback-sent",
	"platform.tenant-provisioned",
	"platform.tenant-branding-changed",
	"platform-seo.audit-completed",
	"platform-seo.redirect-registered",
	"platform-seo.serp-features-synced",
	"platform-seo.serp-feature-lost",
	"growth.forecast-completed",
	"growth.reorder-proposed",
	"growth.action-executed",
	"growth.churn-flagged",
	"growth.inbox-message-classified",
];

export function isDomainEventType(value: string): value is DomainEventType {
	return (DOMAIN_EVENT_TYPES as readonly string[]).includes(value);
}

/**
 * Envelope every domain event travels in. `tenantId` and `correlationId`
 * are mandatory: an event without them cannot be appended to the outbox.
 */
export interface DomainEventEnvelope<
	TType extends DomainEventType = DomainEventType,
> {
	eventId: string;
	type: TType;
	tenantId: string;
	correlationId: string;
	/** Epoch milliseconds. */
	occurredAt: number;
	actorId?: string;
	payload: DomainEventPayloadMap[TType];
}
