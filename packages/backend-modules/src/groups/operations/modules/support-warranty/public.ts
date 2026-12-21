export { SupportWarrantyModule } from "./support-warranty.module";
export { SupportWarrantyService } from "./application/support-warranty.service";
export type {
	CallOptions,
	SupportWarrantyServiceDeps,
} from "./application/support-warranty.service";
export { InMemorySupportWarrantyStore } from "./application/support-warranty-store";
export type { SupportWarrantyStore } from "./application/support-warranty-store";
export type {
	ClaimOutcome,
	ClaimStatus,
	ExtendedWarrantyPack,
	IssueType,
	SerialRecord,
	SerialSourceType,
	SerialStatus,
	SupportTicket,
	TicketPriority,
	TicketStatus,
	WarrantyCenter,
	WarrantyClaim,
	WarrantyLookup,
	WarrantyPolicy,
} from "./domain/support-warranty";
export { SUPPORT_WARRANTY_PERMISSION } from "./presentation/http/permission";
