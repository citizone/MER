import type { Company, IntercompanyTransaction } from "../domain/multi-company";

/**
 * Storage contract for the multi-company module. The same interface is
 * what a persistent (PostgreSQL) implementation must honour — rows are
 * only ever visible to their own tenant.
 */
export interface MultiCompanyStore {
	insertCompany(company: Company): void;
	updateCompany(company: Company): void;
	listCompanies(tenantId: string): Company[];
	findCompany(tenantId: string, companyId: string): Company | undefined;
	findCompanyByCode(tenantId: string, code: string): Company | undefined;
	insertTransaction(transaction: IntercompanyTransaction): void;
	listTransactions(tenantId: string): IntercompanyTransaction[];
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function bucket<T>(map: Map<string, T[]>, tenantId: string): T[] {
	const key = tenantKey(tenantId);
	const list = map.get(key) ?? [];
	map.set(key, list);
	return list;
}

function replace<T extends { id: string }>(list: T[], item: T): void {
	const index = list.findIndex((entry) => entry.id === item.id);
	if (index >= 0) list[index] = item;
}

/** In-memory MultiCompanyStore keyed by tenant. */
export class InMemoryMultiCompanyStore implements MultiCompanyStore {
	private readonly companies = new Map<string, Company[]>();
	private readonly transactions = new Map<
		string,
		IntercompanyTransaction[]
	>();

	insertCompany(company: Company): void {
		bucket(this.companies, company.tenantId).push(company);
	}
	updateCompany(company: Company): void {
		replace(bucket(this.companies, company.tenantId), company);
	}
	listCompanies(tenantId: string): Company[] {
		return [...(this.companies.get(tenantKey(tenantId)) ?? [])];
	}
	findCompany(tenantId: string, companyId: string): Company | undefined {
		return this.listCompanies(tenantId).find(
			(entry) => entry.id === companyId,
		);
	}
	findCompanyByCode(tenantId: string, code: string): Company | undefined {
		return this.listCompanies(tenantId).find(
			(entry) => entry.code === code,
		);
	}

	insertTransaction(transaction: IntercompanyTransaction): void {
		bucket(this.transactions, transaction.tenantId).push(transaction);
	}
	listTransactions(tenantId: string): IntercompanyTransaction[] {
		return [...(this.transactions.get(tenantKey(tenantId)) ?? [])];
	}

	/** UP26 P1 records (journeys, seams, batches) kept in this store so
	 * the snapshot persistence layer durably saves them with the module. */
	private readonly up26Records = new Map<string, unknown[]>();

	up26List<T>(tenantId: string, kind: string): T[] {
		return [
			...((this.up26Records.get(
				`${tenantId.trim().toLowerCase()}|${kind}`,
			) ?? []) as T[]),
		];
	}

	up26Insert<T>(tenantId: string, kind: string, row: T): T {
		const key = `${tenantId.trim().toLowerCase()}|${kind}`;
		const list = this.up26Records.get(key) ?? [];
		list.push(row);
		this.up26Records.set(key, list);
		return row;
	}

	up26Update<T extends { id: string }>(
		tenantId: string,
		kind: string,
		row: T,
	): T {
		const key = `${tenantId.trim().toLowerCase()}|${kind}`;
		const list = (this.up26Records.get(key) ?? []) as T[];
		const index = list.findIndex((entry) => entry.id === row.id);
		if (index >= 0) list[index] = row;
		else list.push(row);
		this.up26Records.set(key, list as unknown[]);
		return row;
	}
}
