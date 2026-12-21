import type {
	BarcodeAssignment,
	BarcodeLabelTemplate,
	LabelPrintJob,
} from "../domain/barcode";

/**
 * Storage contract for the INV-BARCODE-01 label slice. Kept separate
 * from the stock ledger store: labels are a registry concern, not a
 * stock concern. The same interface is what a persistent
 * (PostgreSQL) implementation must honour.
 */
export interface LabelStore {
	insertTemplate(template: BarcodeLabelTemplate): void;
	updateTemplate(template: BarcodeLabelTemplate): void;
	deleteTemplate(tenantId: string, templateId: string): boolean;
	listTemplates(tenantId: string): BarcodeLabelTemplate[];
	findTemplate(
		tenantId: string,
		templateId: string,
	): BarcodeLabelTemplate | undefined;
	findAssignment(
		tenantId: string,
		sku: string,
	): BarcodeAssignment | undefined;
	findAssignmentByBarcode(
		tenantId: string,
		barcode: string,
	): BarcodeAssignment | undefined;
	insertAssignment(assignment: BarcodeAssignment): void;
	updateAssignment(assignment: BarcodeAssignment): void;
	/** Next per-tenant internal-barcode sequence (1-based). */
	nextBarcodeSequence(tenantId: string): number;
	insertPrintJob(job: LabelPrintJob): void;
	updatePrintJob(job: LabelPrintJob): void;
	listPrintJobs(tenantId: string): LabelPrintJob[];
	findPrintJob(tenantId: string, jobId: string): LabelPrintJob | undefined;
	/** Next per-tenant print-job sequence (1-based). */
	nextPrintJobSequence(tenantId: string): number;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

/** In-memory LabelStore keyed by tenant. */
export class InMemoryLabelStore implements LabelStore {
	private readonly templates = new Map<string, BarcodeLabelTemplate[]>();
	private readonly assignments = new Map<string, BarcodeAssignment[]>();
	private readonly jobs = new Map<string, LabelPrintJob[]>();
	private readonly barcodeSequences = new Map<string, number>();
	private readonly jobSequences = new Map<string, number>();

	insertTemplate(template: BarcodeLabelTemplate): void {
		const key = tenantKey(template.tenantId);
		const list = this.templates.get(key) ?? [];
		list.push(template);
		this.templates.set(key, list);
	}

	updateTemplate(template: BarcodeLabelTemplate): void {
		const list = this.templates.get(tenantKey(template.tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === template.id);
		if (index >= 0) list[index] = template;
	}

	deleteTemplate(tenantId: string, templateId: string): boolean {
		const key = tenantKey(tenantId);
		const list = this.templates.get(key) ?? [];
		const next = list.filter((entry) => entry.id !== templateId);
		if (next.length === list.length) return false;
		this.templates.set(key, next);
		return true;
	}

	listTemplates(tenantId: string): BarcodeLabelTemplate[] {
		return [...(this.templates.get(tenantKey(tenantId)) ?? [])];
	}

	findTemplate(
		tenantId: string,
		templateId: string,
	): BarcodeLabelTemplate | undefined {
		return this.listTemplates(tenantId).find(
			(entry) => entry.id === templateId,
		);
	}

	findAssignment(
		tenantId: string,
		sku: string,
	): BarcodeAssignment | undefined {
		return (this.assignments.get(tenantKey(tenantId)) ?? []).find(
			(entry) => entry.sku === sku,
		);
	}

	findAssignmentByBarcode(
		tenantId: string,
		barcode: string,
	): BarcodeAssignment | undefined {
		return (this.assignments.get(tenantKey(tenantId)) ?? []).find(
			(entry) => entry.barcode === barcode,
		);
	}

	insertAssignment(assignment: BarcodeAssignment): void {
		const key = tenantKey(assignment.tenantId);
		const list = this.assignments.get(key) ?? [];
		list.push(assignment);
		this.assignments.set(key, list);
		this.observeBarcodeSequence(key, assignment.barcode);
	}

	updateAssignment(assignment: BarcodeAssignment): void {
		const key = tenantKey(assignment.tenantId);
		const list = this.assignments.get(key) ?? [];
		const index = list.findIndex((entry) => entry.sku === assignment.sku);
		if (index >= 0) list[index] = assignment;
		else list.push(assignment);
		this.assignments.set(key, list);
		this.observeBarcodeSequence(key, assignment.barcode);
	}

	/**
	 * Snapshot restores may carry assignments without the sequence map
	 * (older snapshots / partial flushes). Derive the floor from the
	 * assignments themselves so a restored registry never re-mints a
	 * code it already gave out.
	 */
	private observeBarcodeSequence(key: string, barcode: string): void {
		const match = /^2(\d{11})\d$/.exec(barcode);
		if (!match) return;
		const sequence = Number(match[1]);
		if (sequence > (this.barcodeSequences.get(key) ?? 0)) {
			this.barcodeSequences.set(key, sequence);
		}
	}

	nextBarcodeSequence(tenantId: string): number {
		const key = tenantKey(tenantId);
		for (const assignment of this.assignments.get(key) ?? []) {
			this.observeBarcodeSequence(key, assignment.barcode);
		}
		const next = (this.barcodeSequences.get(key) ?? 0) + 1;
		this.barcodeSequences.set(key, next);
		return next;
	}

	insertPrintJob(job: LabelPrintJob): void {
		const key = tenantKey(job.tenantId);
		const list = this.jobs.get(key) ?? [];
		list.push(job);
		this.jobs.set(key, list);
	}

	updatePrintJob(job: LabelPrintJob): void {
		const list = this.jobs.get(tenantKey(job.tenantId)) ?? [];
		const index = list.findIndex((entry) => entry.id === job.id);
		if (index >= 0) list[index] = job;
	}

	listPrintJobs(tenantId: string): LabelPrintJob[] {
		return [...(this.jobs.get(tenantKey(tenantId)) ?? [])];
	}

	findPrintJob(tenantId: string, jobId: string): LabelPrintJob | undefined {
		return this.listPrintJobs(tenantId).find((entry) => entry.id === jobId);
	}

	nextPrintJobSequence(tenantId: string): number {
		const key = tenantKey(tenantId);
		const next = (this.jobSequences.get(key) ?? 0) + 1;
		this.jobSequences.set(key, next);
		return next;
	}
}
