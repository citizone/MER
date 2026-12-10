import type {
	ApprovalWorkflow,
	DocumentRecord,
	DocumentVersion,
	SignatureRecord,
} from "../domain/documents-approvals";

/**
 * Storage contract for the documents & approvals module. The same
 * interface is what a persistent (PostgreSQL) implementation must
 * honour — rows are only ever visible to their own tenant.
 */
export interface DocumentsApprovalsStore {
	insertDocument(document: DocumentRecord): void;
	updateDocument(document: DocumentRecord): void;
	listDocuments(tenantId: string): DocumentRecord[];
	findDocument(
		tenantId: string,
		documentId: string,
	): DocumentRecord | undefined;
	insertVersion(version: DocumentVersion): void;
	listVersions(tenantId: string): DocumentVersion[];
	findVersion(
		tenantId: string,
		documentId: string,
		version: number,
	): DocumentVersion | undefined;
	insertWorkflow(workflow: ApprovalWorkflow): void;
	updateWorkflow(workflow: ApprovalWorkflow): void;
	listWorkflows(tenantId: string): ApprovalWorkflow[];
	findWorkflow(
		tenantId: string,
		workflowId: string,
	): ApprovalWorkflow | undefined;
	insertSignature(signature: SignatureRecord): void;
	listSignatures(tenantId: string): SignatureRecord[];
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

/** In-memory DocumentsApprovalsStore keyed by tenant. */
export class InMemoryDocumentsApprovalsStore implements DocumentsApprovalsStore {
	private readonly documents = new Map<string, DocumentRecord[]>();
	private readonly versions = new Map<string, DocumentVersion[]>();
	private readonly workflows = new Map<string, ApprovalWorkflow[]>();
	private readonly signatures = new Map<string, SignatureRecord[]>();

	insertDocument(document: DocumentRecord): void {
		bucket(this.documents, document.tenantId).push(document);
	}
	updateDocument(document: DocumentRecord): void {
		replace(bucket(this.documents, document.tenantId), document);
	}
	listDocuments(tenantId: string): DocumentRecord[] {
		return [...(this.documents.get(tenantKey(tenantId)) ?? [])];
	}
	findDocument(
		tenantId: string,
		documentId: string,
	): DocumentRecord | undefined {
		return this.listDocuments(tenantId).find(
			(entry) => entry.id === documentId,
		);
	}

	insertVersion(version: DocumentVersion): void {
		bucket(this.versions, version.tenantId).push(version);
	}
	listVersions(tenantId: string): DocumentVersion[] {
		return [...(this.versions.get(tenantKey(tenantId)) ?? [])];
	}
	findVersion(
		tenantId: string,
		documentId: string,
		version: number,
	): DocumentVersion | undefined {
		return this.listVersions(tenantId).find(
			(entry) =>
				entry.documentId === documentId && entry.version === version,
		);
	}

	insertWorkflow(workflow: ApprovalWorkflow): void {
		bucket(this.workflows, workflow.tenantId).push(workflow);
	}
	updateWorkflow(workflow: ApprovalWorkflow): void {
		replace(bucket(this.workflows, workflow.tenantId), workflow);
	}
	listWorkflows(tenantId: string): ApprovalWorkflow[] {
		return [...(this.workflows.get(tenantKey(tenantId)) ?? [])];
	}
	findWorkflow(
		tenantId: string,
		workflowId: string,
	): ApprovalWorkflow | undefined {
		return this.listWorkflows(tenantId).find(
			(entry) => entry.id === workflowId,
		);
	}

	insertSignature(signature: SignatureRecord): void {
		bucket(this.signatures, signature.tenantId).push(signature);
	}
	listSignatures(tenantId: string): SignatureRecord[] {
		return [...(this.signatures.get(tenantKey(tenantId)) ?? [])];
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
