import type {
	CustomerAccount,
	ReturnRequest,
	ServiceBookingLink,
} from "../domain/customer-self-service";

/**
 * Storage contract for customer self-service. Every list is keyed by
 * tenant and every owned row carries the CRM customer id it belongs
 * to, so the service can enforce the CSS-01 isolation scope on each
 * read. The same interface is what a persistent (PostgreSQL)
 * implementation must honour.
 */
export interface CustomerSelfServiceStore {
	insertAccount(account: CustomerAccount): void;
	updateAccount(account: CustomerAccount): void;
	listAccounts(tenantId: string): CustomerAccount[];
	findAccount(
		tenantId: string,
		accountId: string,
	): CustomerAccount | undefined;
	findAccountByUser(
		tenantId: string,
		userId: string,
	): CustomerAccount | undefined;
	insertReturnRequest(request: ReturnRequest): void;
	listReturnRequests(tenantId: string): ReturnRequest[];
	insertBookingLink(link: ServiceBookingLink): void;
	listBookingLinks(tenantId: string): ServiceBookingLink[];
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory CustomerSelfServiceStore keyed by tenant. */
export class InMemoryCustomerSelfServiceStore implements CustomerSelfServiceStore {
	private readonly accounts = new Map<string, CustomerAccount[]>();
	private readonly returnRequests = new Map<string, ReturnRequest[]>();
	private readonly bookingLinks = new Map<string, ServiceBookingLink[]>();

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

	insertAccount(account: CustomerAccount): void {
		this.push(this.accounts, account.tenantId, account);
	}
	updateAccount(account: CustomerAccount): void {
		this.replace(this.accounts, account.tenantId, account);
	}
	listAccounts(tenantId: string): CustomerAccount[] {
		return this.all(this.accounts, tenantId);
	}
	findAccount(
		tenantId: string,
		accountId: string,
	): CustomerAccount | undefined {
		return this.listAccounts(tenantId).find(
			(account) => account.id === accountId,
		);
	}
	findAccountByUser(
		tenantId: string,
		userId: string,
	): CustomerAccount | undefined {
		return this.listAccounts(tenantId).find(
			(account) => account.userId === userId,
		);
	}

	insertReturnRequest(request: ReturnRequest): void {
		this.push(this.returnRequests, request.tenantId, request);
	}
	listReturnRequests(tenantId: string): ReturnRequest[] {
		return this.all(this.returnRequests, tenantId);
	}

	insertBookingLink(link: ServiceBookingLink): void {
		this.push(this.bookingLinks, link.tenantId, link);
	}
	listBookingLinks(tenantId: string): ServiceBookingLink[] {
		return this.all(this.bookingLinks, tenantId);
	}
}
