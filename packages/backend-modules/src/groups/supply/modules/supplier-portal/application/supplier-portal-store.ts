import type {
	AsnNotice,
	PoConfirmation,
	SupplierAccount,
	SupplierDocument,
	SupplierNotification,
} from "../domain/supplier-portal";

/**
 * Storage contract for the supplier portal. Every list is keyed by
 * tenant and every portal-owned row carries the supplier id it belongs
 * to, so the service can enforce the SUP-01 isolation scope on each
 * read. The same interface is what a persistent (PostgreSQL)
 * implementation must honour.
 */
export interface SupplierPortalStore {
	insertAccount(account: SupplierAccount): void;
	updateAccount(account: SupplierAccount): void;
	listAccounts(tenantId: string): SupplierAccount[];
	findAccount(
		tenantId: string,
		accountId: string,
	): SupplierAccount | undefined;
	findAccountByUser(
		tenantId: string,
		userId: string,
	): SupplierAccount | undefined;
	insertConfirmation(confirmation: PoConfirmation): void;
	listConfirmations(tenantId: string): PoConfirmation[];
	insertAsn(asn: AsnNotice): void;
	listAsns(tenantId: string): AsnNotice[];
	findAsn(tenantId: string, asnId: string): AsnNotice | undefined;
	/** Next per-tenant ASN sequence (1-based). */
	nextAsnSequence(tenantId: string): number;
	insertDocument(document: SupplierDocument): void;
	updateDocument(document: SupplierDocument): void;
	listDocuments(tenantId: string): SupplierDocument[];
	findDocument(
		tenantId: string,
		documentId: string,
	): SupplierDocument | undefined;
	insertNotification(notification: SupplierNotification): void;
	listNotifications(tenantId: string): SupplierNotification[];
	findNotificationByKey(
		tenantId: string,
		accountId: string,
		kind: string,
		referenceId: string,
	): SupplierNotification | undefined;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory SupplierPortalStore keyed by tenant. */
export class InMemorySupplierPortalStore implements SupplierPortalStore {
	private readonly accounts = new Map<string, SupplierAccount[]>();
	private readonly confirmations = new Map<string, PoConfirmation[]>();
	private readonly asns = new Map<string, AsnNotice[]>();
	private readonly documents = new Map<string, SupplierDocument[]>();
	private readonly notifications = new Map<string, SupplierNotification[]>();
	private readonly sequences = new Map<string, number>();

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

	insertAccount(account: SupplierAccount): void {
		this.push(this.accounts, account.tenantId, account);
	}
	updateAccount(account: SupplierAccount): void {
		this.replace(this.accounts, account.tenantId, account);
	}
	listAccounts(tenantId: string): SupplierAccount[] {
		return this.all(this.accounts, tenantId);
	}
	findAccount(
		tenantId: string,
		accountId: string,
	): SupplierAccount | undefined {
		return this.listAccounts(tenantId).find(
			(account) => account.id === accountId,
		);
	}
	findAccountByUser(
		tenantId: string,
		userId: string,
	): SupplierAccount | undefined {
		return this.listAccounts(tenantId).find(
			(account) => account.userId === userId,
		);
	}

	insertConfirmation(confirmation: PoConfirmation): void {
		this.push(this.confirmations, confirmation.tenantId, confirmation);
	}
	listConfirmations(tenantId: string): PoConfirmation[] {
		return this.all(this.confirmations, tenantId);
	}

	insertAsn(asn: AsnNotice): void {
		this.push(this.asns, asn.tenantId, asn);
	}
	listAsns(tenantId: string): AsnNotice[] {
		return this.all(this.asns, tenantId);
	}
	findAsn(tenantId: string, asnId: string): AsnNotice | undefined {
		return this.listAsns(tenantId).find((asn) => asn.id === asnId);
	}
	nextAsnSequence(tenantId: string): number {
		const key = tenantKey(tenantId);
		const next = (this.sequences.get(key) ?? 0) + 1;
		this.sequences.set(key, next);
		return next;
	}

	insertDocument(document: SupplierDocument): void {
		this.push(this.documents, document.tenantId, document);
	}
	updateDocument(document: SupplierDocument): void {
		this.replace(this.documents, document.tenantId, document);
	}
	listDocuments(tenantId: string): SupplierDocument[] {
		return this.all(this.documents, tenantId);
	}
	findDocument(
		tenantId: string,
		documentId: string,
	): SupplierDocument | undefined {
		return this.listDocuments(tenantId).find(
			(document) => document.id === documentId,
		);
	}

	insertNotification(notification: SupplierNotification): void {
		this.push(this.notifications, notification.tenantId, notification);
	}
	listNotifications(tenantId: string): SupplierNotification[] {
		return this.all(this.notifications, tenantId);
	}
	findNotificationByKey(
		tenantId: string,
		accountId: string,
		kind: string,
		referenceId: string,
	): SupplierNotification | undefined {
		return this.listNotifications(tenantId).find(
			(notification) =>
				notification.accountId === accountId &&
				notification.kind === kind &&
				notification.referenceId === referenceId,
		);
	}
}
