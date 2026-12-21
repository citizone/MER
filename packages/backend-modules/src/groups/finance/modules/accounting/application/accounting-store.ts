import { DEFAULT_CHART_OF_ACCOUNTS } from "../domain/journal";
import type {
	InputInvoiceRecord,
	JournalEntry,
	LedgerAccount,
} from "../domain/journal";

/**
 * Storage contract for the accounting module. Journal entries are
 * append-only once posted. The same interface is what a persistent
 * (PostgreSQL) implementation must honour — rows are only ever visible
 * to their own tenant.
 */
export interface AccountingStore {
	listAccounts(tenantId: string): LedgerAccount[];
	findAccount(tenantId: string, code: string): LedgerAccount | undefined;
	insertAccount(account: LedgerAccount): void;
	appendEntry(entry: JournalEntry): void;
	listEntries(tenantId: string): JournalEntry[];
	findEntry(tenantId: string, entryId: string): JournalEntry | undefined;
	lockPeriod(tenantId: string, period: string): void;
	isPeriodLocked(tenantId: string, period: string): boolean;
	/** ACC-EINVOICE-01: recorded input invoices + the risk list. */
	listInputInvoices(tenantId: string): InputInvoiceRecord[];
	findInputInvoice(
		tenantId: string,
		invoiceNumber: string,
		supplierTaxCode: string,
	): InputInvoiceRecord | undefined;
	recordInputInvoice(record: InputInvoiceRecord): void;
	listRiskSuppliers(tenantId: string): string[];
	addRiskSupplier(tenantId: string, supplierTaxCode: string): void;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory AccountingStore keyed by tenant; seeds the default chart lazily. */
export class InMemoryAccountingStore implements AccountingStore {
	private readonly accounts = new Map<string, LedgerAccount[]>();
	private readonly entries = new Map<string, JournalEntry[]>();
	private readonly lockedPeriods = new Map<string, Set<string>>();
	private readonly inputInvoices = new Map<string, InputInvoiceRecord[]>();
	private readonly riskSuppliers = new Map<string, Set<string>>();

	private accountsFor(tenantId: string): LedgerAccount[] {
		const key = tenantKey(tenantId);
		let list = this.accounts.get(key);
		if (!list) {
			list = DEFAULT_CHART_OF_ACCOUNTS.map((seed) => ({
				tenantId: key,
				code: seed.code,
				name: seed.name,
				type: seed.type,
				normalSide: seed.normalSide,
				active: true,
				system: true,
			}));
			this.accounts.set(key, list);
		}
		return list;
	}

	listAccounts(tenantId: string): LedgerAccount[] {
		return [...this.accountsFor(tenantId)];
	}

	findAccount(tenantId: string, code: string): LedgerAccount | undefined {
		return this.accountsFor(tenantId).find(
			(account) => account.code === code,
		);
	}

	insertAccount(account: LedgerAccount): void {
		this.accountsFor(account.tenantId).push(account);
	}

	appendEntry(entry: JournalEntry): void {
		const key = tenantKey(entry.tenantId);
		const list = this.entries.get(key) ?? [];
		list.push(entry);
		this.entries.set(key, list);
	}

	listEntries(tenantId: string): JournalEntry[] {
		return [...(this.entries.get(tenantKey(tenantId)) ?? [])];
	}

	findEntry(tenantId: string, entryId: string): JournalEntry | undefined {
		return this.listEntries(tenantId).find((entry) => entry.id === entryId);
	}

	lockPeriod(tenantId: string, period: string): void {
		const key = tenantKey(tenantId);
		const set = this.lockedPeriods.get(key) ?? new Set<string>();
		set.add(period);
		this.lockedPeriods.set(key, set);
	}

	isPeriodLocked(tenantId: string, period: string): boolean {
		return (
			this.lockedPeriods.get(tenantKey(tenantId))?.has(period) ?? false
		);
	}

	listInputInvoices(tenantId: string): InputInvoiceRecord[] {
		return [...(this.inputInvoices.get(tenantKey(tenantId)) ?? [])];
	}

	findInputInvoice(
		tenantId: string,
		invoiceNumber: string,
		supplierTaxCode: string,
	): InputInvoiceRecord | undefined {
		return this.listInputInvoices(tenantId).find(
			(record) =>
				record.invoiceNumber === invoiceNumber &&
				record.supplierTaxCode === supplierTaxCode,
		);
	}

	recordInputInvoice(record: InputInvoiceRecord): void {
		const key = tenantKey(record.tenantId);
		const list = this.inputInvoices.get(key) ?? [];
		list.push(record);
		this.inputInvoices.set(key, list);
	}

	listRiskSuppliers(tenantId: string): string[] {
		return [...(this.riskSuppliers.get(tenantKey(tenantId)) ?? [])];
	}

	addRiskSupplier(tenantId: string, supplierTaxCode: string): void {
		const key = tenantKey(tenantId);
		const set = this.riskSuppliers.get(key) ?? new Set<string>();
		set.add(supplierTaxCode);
		this.riskSuppliers.set(key, set);
	}
}
