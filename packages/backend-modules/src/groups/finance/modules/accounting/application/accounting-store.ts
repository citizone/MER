import { DEFAULT_CHART_OF_ACCOUNTS } from "../domain/journal";
import type { JournalEntry, LedgerAccount } from "../domain/journal";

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
}

function tenantKey(tenantId: string): string {
    return tenantId.trim().toLowerCase();
}

/** In-memory AccountingStore keyed by tenant; seeds the default chart lazily. */
export class InMemoryAccountingStore implements AccountingStore {
    private readonly accounts = new Map<string, LedgerAccount[]>();
    private readonly entries = new Map<string, JournalEntry[]>();
    private readonly lockedPeriods = new Map<string, Set<string>>();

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
}
