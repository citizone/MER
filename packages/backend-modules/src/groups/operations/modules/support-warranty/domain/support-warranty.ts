/**
 * Support & warranty domain model (SUP) — serial registry, warranty
 * claims, exchanges and extended-warranty packs.
 *
 * This module closes GAP-09 from the retail gap analysis: until now the
 * ERP sold goods without ever knowing which physical unit went to which
 * customer, so warranty was untrackable. The serial registry is the
 * missing link — every serial ties a SKU to a sale (POS, B2B or
 * omnichannel), a customer and an activation date, and every later
 * question ("is this unit still covered, by whom, until when") is
 * answered from it.
 *
 * Real retail practice shaped the details: a 1-for-1 exchange window
 * for manufacturer defects that is configurable per tenant and per
 * product category (retailers run 10 to 30 days), claims that are free
 * inside the warranty period and billed outside it, PCs whose warranty
 * lives per component rather than per machine (a component serial
 * points at its parent build serial), extended-warranty packs sold
 * alongside the product, and claims handled by a dedicated service
 * centre inside the company.
 *
 * Money is integer VND everywhere.
 */

export type SerialSourceType =
	"pos-order" | "b2b-order" | "omni-order" | "manual";

export type SerialStatus = "active" | "exchanged" | "retired";

export interface SerialRecord {
	id: string;
	tenantId: string;
	/** Serial / IMEI as printed on the unit, stored upper-cased. */
	serial: string;
	sku: string;
	/** Product category, used for per-category policy windows. */
	category?: string;
	customerId?: string;
	sourceType: SerialSourceType;
	/** Sale document the serial was registered from. */
	sourceId?: string;
	/** Parent serial for components of a build (PC parts, GAP-09). */
	parentSerialId?: string;
	/** Epoch milliseconds of the sale / activation. */
	soldAt: number;
	warrantyMonths: number;
	/** soldAt + warrantyMonths (+ extended packs), epoch milliseconds. */
	warrantyExpiresAt: number;
	status: SerialStatus;
	createdAt: number;
	updatedAt: number;
}

export type ClaimStatus =
	"reported" | "diagnosed" | "in-repair" | "done" | "rejected";

export type ClaimOutcome = "repaired" | "replaced" | "rejected";

export type IssueType = "manufacturer-defect" | "accidental" | "wear" | "other";

export interface WarrantyClaim {
	id: string;
	tenantId: string;
	/** Human-facing claim number, e.g. WC-0001. */
	number: string;
	serialId: string;
	customerId?: string;
	/** Internal service centre handling the claim. */
	centerId?: string;
	issue: string;
	issueType: IssueType;
	status: ClaimStatus;
	/** Whether the unit was inside its warranty period at report time. */
	inWarranty: boolean;
	diagnosis?: string;
	estimatedCost: number;
	actualCost?: number;
	/** Part of the cost the warranty covers (VND). */
	coveredAmount: number;
	/** Part of the cost the customer pays (VND). */
	customerCharge: number;
	outcome?: ClaimOutcome;
	/** Serial that replaced this unit on an approved exchange. */
	replacementSerialId?: string;
	rejectionReason?: string;
	reportedAt: number;
	completedAt?: number;
	createdAt: number;
	updatedAt: number;
}

export interface WarrantyCenter {
	id: string;
	tenantId: string;
	name: string;
	address?: string;
	active: boolean;
	createdAt: number;
	updatedAt: number;
}

/**
 * Tenant warranty policy. The exchange window is configurable per
 * tenant and overridable per product category, because the retailers
 * benchmarked for this module run different windows (10 vs 30 days).
 */
export interface WarrantyPolicy {
	tenantId: string;
	/** Default 1-for-1 exchange window for manufacturer defects, days. */
	exchangeWindowDays: number;
	/** Per-category overrides of the exchange window, days. */
	categoryExchangeWindows: Record<string, number>;
	updatedAt: number;
}

export interface ExtendedWarrantyPack {
	id: string;
	tenantId: string;
	serialId: string;
	/** Extra coverage bought with the pack, months. */
	extraMonths: number;
	/** Fee charged for the pack, VND. */
	fee: number;
	soldAt: number;
	createdAt: number;
}

export type TicketPriority = "low" | "normal" | "high" | "urgent";

export type TicketStatus = "open" | "in-progress" | "resolved" | "closed";

/**
 * A support ticket opened from a customer conversation
 * (SUP-TICKET-01). The ticket is deliberately not a claim: it starts
 * as a conversation hand-off — keeping the links to the conversation
 * and the order the customer is asking about — and only becomes a
 * warranty claim when a serial is diagnosed. The SLA deadline is
 * stamped at creation from the priority, so the queue can be worked
 * oldest-deadline-first.
 */
export interface SupportTicket {
	id: string;
	tenantId: string;
	/** Human-facing ticket number, e.g. ST-0001. */
	number: string;
	/** Conversation the ticket was opened from (social-live-commerce id). */
	conversationId: string;
	/** Order the customer is asking about, when known (id only). */
	orderId?: string;
	customerId?: string;
	subject: string;
	priority: TicketPriority;
	status: TicketStatus;
	/** Epoch ms the first response / resolution is due, by priority. */
	slaDueAt: number;
	createdAt: number;
	updatedAt: number;
}

export interface WarrantyLookup {
	serial: SerialRecord;
	/** Coverage state at the lookup instant. */
	coverage: "in-warranty" | "expired" | "exchanged" | "retired";
	/** Component serials registered under this unit (PC builds). */
	components: SerialRecord[];
	claims: WarrantyClaim[];
}

/** Satisfaction survey after warranty handling (SUP-UP26-P1). */
export interface SatisfactionSurvey {
	id: string;
	tenantId: string;
	claimId: string;
	customerId?: string;
	status: "pending" | "submitted";
	/** Score 1..5 once the customer has answered. */
	score?: number;
	comment?: string;
	createdAt: number;
	submittedAt?: number;
}
