import type {
	ExtendedWarrantyPack,
	SerialRecord,
	SupportTicket,
	WarrantyCenter,
	WarrantyClaim,
	SatisfactionSurvey,
	WarrantyPolicy,
} from "../domain/support-warranty";

/**
 * Storage contract for the support-warranty module. The same interface
 * is what a persistent (PostgreSQL) implementation must honour.
 */
export interface SupportWarrantyStore {
	insertSerial(serial: SerialRecord): void;
	updateSerial(serial: SerialRecord): void;
	listSerials(tenantId: string): SerialRecord[];
	findSerial(tenantId: string, serialId: string): SerialRecord | undefined;
	findSerialByValue(
		tenantId: string,
		serial: string,
	): SerialRecord | undefined;
	insertClaim(claim: WarrantyClaim): void;
	updateClaim(claim: WarrantyClaim): void;
	listClaims(tenantId: string): WarrantyClaim[];
	findClaim(tenantId: string, claimId: string): WarrantyClaim | undefined;
	insertCenter(center: WarrantyCenter): void;
	updateCenter(center: WarrantyCenter): void;
	listCenters(tenantId: string): WarrantyCenter[];
	findCenter(tenantId: string, centerId: string): WarrantyCenter | undefined;
	getPolicy(tenantId: string): WarrantyPolicy | undefined;
	savePolicy(policy: WarrantyPolicy): void;
	insertPack(pack: ExtendedWarrantyPack): void;
	listPacks(tenantId: string): ExtendedWarrantyPack[];
	insertTicket(ticket: SupportTicket): void;
	updateTicket(ticket: SupportTicket): void;
	listTickets(tenantId: string): SupportTicket[];
	findTicket(tenantId: string, ticketId: string): SupportTicket | undefined;
	/** The still-open ticket for a conversation, when one exists. */
	findOpenTicketByConversation(
		tenantId: string,
		conversationId: string,
	): SupportTicket | undefined;
	/** Next per-tenant claim sequence (1-based). */
	insertSurvey(survey: SatisfactionSurvey): void;
	updateSurvey(survey: SatisfactionSurvey): void;
	listSurveys(tenantId: string): SatisfactionSurvey[];
	findSurvey(tenantId: string, surveyId: string): SatisfactionSurvey | undefined;
	nextClaimSequence(tenantId: string): number;
	/** Next per-tenant ticket sequence (1-based). */
	nextTicketSequence(tenantId: string): number;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory SupportWarrantyStore keyed by tenant. */
export class InMemorySupportWarrantyStore implements SupportWarrantyStore {
	private readonly serials = new Map<string, SerialRecord[]>();
	private readonly claims = new Map<string, WarrantyClaim[]>();
	private readonly centers = new Map<string, WarrantyCenter[]>();
	private readonly policies = new Map<string, WarrantyPolicy>();
	private readonly packs = new Map<string, ExtendedWarrantyPack[]>();
	private readonly tickets = new Map<string, SupportTicket[]>();
	private readonly sequences = new Map<string, number>();
	private readonly ticketSequences = new Map<string, number>();
	private readonly surveys = new Map<string, SatisfactionSurvey[]>();

	private push<T>(map: Map<string, T[]>, tenantId: string, row: T): void {
		const key = tenantKey(tenantId);
		const list = map.get(key) ?? [];
		list.push(row);
		map.set(key, list);
	}

	private replace<T extends { id: string }>(
		map: Map<string, T[]>,
		tenantId: string,
		row: T,
	): void {
		const list = map.get(tenantKey(tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === row.id);
		if (index >= 0) list[index] = row;
	}

	private all<T>(map: Map<string, T[]>, tenantId: string): T[] {
		return [...(map.get(tenantKey(tenantId)) ?? [])];
	}

	insertSerial(serial: SerialRecord): void {
		this.push(this.serials, serial.tenantId, serial);
	}
	updateSerial(serial: SerialRecord): void {
		this.replace(this.serials, serial.tenantId, serial);
	}
	listSerials(tenantId: string): SerialRecord[] {
		return this.all(this.serials, tenantId);
	}
	findSerial(tenantId: string, serialId: string): SerialRecord | undefined {
		return this.listSerials(tenantId).find(
			(serial) => serial.id === serialId,
		);
	}
	findSerialByValue(
		tenantId: string,
		serial: string,
	): SerialRecord | undefined {
		const normalized = serial.trim().toUpperCase();
		return this.listSerials(tenantId).find(
			(entry) => entry.serial === normalized,
		);
	}

	insertClaim(claim: WarrantyClaim): void {
		this.push(this.claims, claim.tenantId, claim);
	}
	updateClaim(claim: WarrantyClaim): void {
		this.replace(this.claims, claim.tenantId, claim);
	}
	listClaims(tenantId: string): WarrantyClaim[] {
		return this.all(this.claims, tenantId);
	}
	findClaim(tenantId: string, claimId: string): WarrantyClaim | undefined {
		return this.listClaims(tenantId).find((claim) => claim.id === claimId);
	}

	insertCenter(center: WarrantyCenter): void {
		this.push(this.centers, center.tenantId, center);
	}
	updateCenter(center: WarrantyCenter): void {
		this.replace(this.centers, center.tenantId, center);
	}
	listCenters(tenantId: string): WarrantyCenter[] {
		return this.all(this.centers, tenantId);
	}
	findCenter(tenantId: string, centerId: string): WarrantyCenter | undefined {
		return this.listCenters(tenantId).find(
			(center) => center.id === centerId,
		);
	}

	getPolicy(tenantId: string): WarrantyPolicy | undefined {
		return this.policies.get(tenantKey(tenantId));
	}
	savePolicy(policy: WarrantyPolicy): void {
		this.policies.set(tenantKey(policy.tenantId), policy);
	}

	insertPack(pack: ExtendedWarrantyPack): void {
		this.push(this.packs, pack.tenantId, pack);
	}
	listPacks(tenantId: string): ExtendedWarrantyPack[] {
		return this.all(this.packs, tenantId);
	}

	insertTicket(ticket: SupportTicket): void {
		this.push(this.tickets, ticket.tenantId, ticket);
	}
	updateTicket(ticket: SupportTicket): void {
		this.replace(this.tickets, ticket.tenantId, ticket);
	}
	listTickets(tenantId: string): SupportTicket[] {
		return this.all(this.tickets, tenantId);
	}
	findTicket(tenantId: string, ticketId: string): SupportTicket | undefined {
		return this.listTickets(tenantId).find((t) => t.id === ticketId);
	}
	findOpenTicketByConversation(
		tenantId: string,
		conversationId: string,
	): SupportTicket | undefined {
		return this.listTickets(tenantId).find(
			(t) =>
				t.conversationId === conversationId &&
				(t.status === "open" || t.status === "in-progress"),
		);
	}

	nextTicketSequence(tenantId: string): number {
		const key = tenantKey(tenantId);
		const next = (this.ticketSequences.get(key) ?? 0) + 1;
		this.ticketSequences.set(key, next);
		return next;
	}

	nextClaimSequence(tenantId: string): number {
		const key = tenantKey(tenantId);
		const next = (this.sequences.get(key) ?? 0) + 1;
		this.sequences.set(key, next);
		return next;
	}

	insertSurvey(survey: SatisfactionSurvey): void { this.push(this.surveys, survey.tenantId, survey); }
	updateSurvey(survey: SatisfactionSurvey): void { this.replace(this.surveys, survey.tenantId, survey); }
	listSurveys(tenantId: string): SatisfactionSurvey[] { return this.all(this.surveys, tenantId); }
	findSurvey(tenantId: string, surveyId: string): SatisfactionSurvey | undefined {
		return this.listSurveys(tenantId).find((x) => x.id === surveyId);
	}
}
