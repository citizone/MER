import type {
	AgencyCollection,
	AgencyPartner,
	AgencySettlementRun,
	BankStatementLine,
	DebtReminderLog,
	DebtReminderRule,
	FinanceDocument,
	FinancePayment,
	InstallmentContract,
	InstallmentPeriod,
} from "../domain/finance-receivables";

/**
 * Storage contract for the finance receivables module. Documents are
 * uniquely identified per tenant by (sourceType, sourceId) — that pair
 * is the idempotency key for event-driven creation. The same interface
 * is what a persistent (PostgreSQL) implementation must honour.
 */
export interface FinanceReceivablesStore {
	insertDocument(document: FinanceDocument): void;
	updateDocument(document: FinanceDocument): void;
	listDocuments(tenantId: string): FinanceDocument[];
	findDocument(
		tenantId: string,
		documentId: string,
	): FinanceDocument | undefined;
	findDocumentBySource(
		tenantId: string,
		sourceType: string,
		sourceId: string,
	): FinanceDocument | undefined;
	insertPayment(payment: FinancePayment): void;
	listPayments(tenantId: string): FinancePayment[];
	findPayment(
		tenantId: string,
		paymentId: string,
	): FinancePayment | undefined;
	insertInstallmentContract(contract: InstallmentContract): void;
	updateInstallmentContract(contract: InstallmentContract): void;
	listInstallmentContracts(tenantId: string): InstallmentContract[];
	findInstallmentContract(
		tenantId: string,
		contractId: string,
	): InstallmentContract | undefined;
	insertInstallmentPeriod(period: InstallmentPeriod): void;
	updateInstallmentPeriod(period: InstallmentPeriod): void;
	listInstallmentPeriods(tenantId: string): InstallmentPeriod[];
	listInstallmentPeriodsByContract(
		tenantId: string,
		contractId: string,
	): InstallmentPeriod[];
	findInstallmentPeriod(
		tenantId: string,
		periodId: string,
	): InstallmentPeriod | undefined;
	insertBankLine(line: BankStatementLine): void;
	updateBankLine(line: BankStatementLine): void;
	listBankLines(tenantId: string): BankStatementLine[];
	findBankLine(
		tenantId: string,
		lineId: string,
	): BankStatementLine | undefined;
	insertReminderRule(rule: DebtReminderRule): void;
	updateReminderRule(rule: DebtReminderRule): void;
	listReminderRules(tenantId: string): DebtReminderRule[];
	findReminderRule(
		tenantId: string,
		ruleId: string,
	): DebtReminderRule | undefined;
	insertReminderLog(log: DebtReminderLog): void;
	listReminderLogs(tenantId: string): DebtReminderLog[];
	findReminderLogByKey(
		tenantId: string,
		idempotencyKey: string,
	): DebtReminderLog | undefined;
	/** GAP-18 agency bill collection (Phase-2 Batch 9). */
	insertAgencyPartner(partner: AgencyPartner): void;
	updateAgencyPartner(partner: AgencyPartner): void;
	listAgencyPartners(tenantId: string): AgencyPartner[];
	findAgencyPartner(
		tenantId: string,
		partnerId: string,
	): AgencyPartner | undefined;
	findAgencyPartnerByCode(
		tenantId: string,
		code: string,
	): AgencyPartner | undefined;
	insertAgencyCollection(collection: AgencyCollection): void;
	updateAgencyCollection(collection: AgencyCollection): void;
	listAgencyCollections(tenantId: string): AgencyCollection[];
	findAgencyCollection(
		tenantId: string,
		collectionId: string,
	): AgencyCollection | undefined;
	findAgencyCollectionByReference(
		tenantId: string,
		partnerId: string,
		externalReference: string,
	): AgencyCollection | undefined;
	insertAgencySettlementRun(run: AgencySettlementRun): void;
	listAgencySettlementRuns(tenantId: string): AgencySettlementRun[];
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory FinanceReceivablesStore keyed by tenant. */
export class InMemoryFinanceReceivablesStore implements FinanceReceivablesStore {
	private readonly documents = new Map<string, FinanceDocument[]>();
	private readonly payments = new Map<string, FinancePayment[]>();
	private readonly bankLines = new Map<string, BankStatementLine[]>();
	private readonly installmentContracts = new Map<
		string,
		InstallmentContract[]
	>();
	private readonly installmentPeriods = new Map<
		string,
		InstallmentPeriod[]
	>();
	private readonly reminderRules = new Map<string, DebtReminderRule[]>();
	private readonly reminderLogs = new Map<string, DebtReminderLog[]>();
	private readonly agencyPartners = new Map<string, AgencyPartner[]>();
	private readonly agencyCollections = new Map<string, AgencyCollection[]>();
	private readonly agencySettlementRuns = new Map<
		string,
		AgencySettlementRun[]
	>();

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

	insertDocument(document: FinanceDocument): void {
		this.push(this.documents, document.tenantId, document);
	}
	updateDocument(document: FinanceDocument): void {
		this.replace(this.documents, document.tenantId, document);
	}
	listDocuments(tenantId: string): FinanceDocument[] {
		return this.all(this.documents, tenantId);
	}
	findDocument(
		tenantId: string,
		documentId: string,
	): FinanceDocument | undefined {
		return this.listDocuments(tenantId).find(
			(document) => document.id === documentId,
		);
	}
	findDocumentBySource(
		tenantId: string,
		sourceType: string,
		sourceId: string,
	): FinanceDocument | undefined {
		return this.listDocuments(tenantId).find(
			(document) =>
				document.sourceType === sourceType &&
				document.sourceId === sourceId,
		);
	}

	insertPayment(payment: FinancePayment): void {
		this.push(this.payments, payment.tenantId, payment);
	}
	listPayments(tenantId: string): FinancePayment[] {
		return this.all(this.payments, tenantId);
	}
	findPayment(
		tenantId: string,
		paymentId: string,
	): FinancePayment | undefined {
		return this.listPayments(tenantId).find(
			(payment) => payment.id === paymentId,
		);
	}

	insertInstallmentContract(contract: InstallmentContract): void {
		this.push(this.installmentContracts, contract.tenantId, contract);
	}
	updateInstallmentContract(contract: InstallmentContract): void {
		this.replace(this.installmentContracts, contract.tenantId, contract);
	}
	listInstallmentContracts(tenantId: string): InstallmentContract[] {
		return this.all(this.installmentContracts, tenantId);
	}
	findInstallmentContract(
		tenantId: string,
		contractId: string,
	): InstallmentContract | undefined {
		return this.listInstallmentContracts(tenantId).find(
			(contract) => contract.id === contractId,
		);
	}

	insertInstallmentPeriod(period: InstallmentPeriod): void {
		this.push(this.installmentPeriods, period.tenantId, period);
	}
	updateInstallmentPeriod(period: InstallmentPeriod): void {
		this.replace(this.installmentPeriods, period.tenantId, period);
	}
	listInstallmentPeriods(tenantId: string): InstallmentPeriod[] {
		return this.all(this.installmentPeriods, tenantId);
	}
	listInstallmentPeriodsByContract(
		tenantId: string,
		contractId: string,
	): InstallmentPeriod[] {
		return this.listInstallmentPeriods(tenantId)
			.filter((period) => period.contractId === contractId)
			.sort((a, b) => a.periodIndex - b.periodIndex);
	}
	findInstallmentPeriod(
		tenantId: string,
		periodId: string,
	): InstallmentPeriod | undefined {
		return this.listInstallmentPeriods(tenantId).find(
			(period) => period.id === periodId,
		);
	}

	insertBankLine(line: BankStatementLine): void {
		this.push(this.bankLines, line.tenantId, line);
	}
	updateBankLine(line: BankStatementLine): void {
		this.replace(this.bankLines, line.tenantId, line);
	}
	listBankLines(tenantId: string): BankStatementLine[] {
		return this.all(this.bankLines, tenantId);
	}
	findBankLine(
		tenantId: string,
		lineId: string,
	): BankStatementLine | undefined {
		return this.listBankLines(tenantId).find((line) => line.id === lineId);
	}

	insertReminderRule(rule: DebtReminderRule): void {
		this.push(this.reminderRules, rule.tenantId, rule);
	}
	updateReminderRule(rule: DebtReminderRule): void {
		this.replace(this.reminderRules, rule.tenantId, rule);
	}
	listReminderRules(tenantId: string): DebtReminderRule[] {
		return this.all(this.reminderRules, tenantId);
	}
	findReminderRule(
		tenantId: string,
		ruleId: string,
	): DebtReminderRule | undefined {
		return this.listReminderRules(tenantId).find(
			(rule) => rule.id === ruleId,
		);
	}

	insertReminderLog(log: DebtReminderLog): void {
		this.push(this.reminderLogs, log.tenantId, log);
	}
	listReminderLogs(tenantId: string): DebtReminderLog[] {
		return this.all(this.reminderLogs, tenantId);
	}
	findReminderLogByKey(
		tenantId: string,
		idempotencyKey: string,
	): DebtReminderLog | undefined {
		return this.listReminderLogs(tenantId).find(
			(log) => log.idempotencyKey === idempotencyKey,
		);
	}

	insertAgencyPartner(partner: AgencyPartner): void {
		this.push(this.agencyPartners, partner.tenantId, partner);
	}
	updateAgencyPartner(partner: AgencyPartner): void {
		this.replace(this.agencyPartners, partner.tenantId, partner);
	}
	listAgencyPartners(tenantId: string): AgencyPartner[] {
		return this.all(this.agencyPartners, tenantId);
	}
	findAgencyPartner(
		tenantId: string,
		partnerId: string,
	): AgencyPartner | undefined {
		return this.listAgencyPartners(tenantId).find(
			(partner) => partner.id === partnerId,
		);
	}
	findAgencyPartnerByCode(
		tenantId: string,
		code: string,
	): AgencyPartner | undefined {
		return this.listAgencyPartners(tenantId).find(
			(partner) => partner.code === code,
		);
	}

	insertAgencyCollection(collection: AgencyCollection): void {
		this.push(this.agencyCollections, collection.tenantId, collection);
	}
	updateAgencyCollection(collection: AgencyCollection): void {
		this.replace(this.agencyCollections, collection.tenantId, collection);
	}
	listAgencyCollections(tenantId: string): AgencyCollection[] {
		return this.all(this.agencyCollections, tenantId);
	}
	findAgencyCollection(
		tenantId: string,
		collectionId: string,
	): AgencyCollection | undefined {
		return this.listAgencyCollections(tenantId).find(
			(collection) => collection.id === collectionId,
		);
	}
	findAgencyCollectionByReference(
		tenantId: string,
		partnerId: string,
		externalReference: string,
	): AgencyCollection | undefined {
		return this.listAgencyCollections(tenantId).find(
			(collection) =>
				collection.partnerId === partnerId &&
				collection.externalReference === externalReference,
		);
	}

	insertAgencySettlementRun(run: AgencySettlementRun): void {
		this.push(this.agencySettlementRuns, run.tenantId, run);
	}
	listAgencySettlementRuns(tenantId: string): AgencySettlementRun[] {
		return this.all(this.agencySettlementRuns, tenantId);
	}
}
