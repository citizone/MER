import { ApiError, type AuditStore } from "@mer/backend-platform";
import {
	DeliveryCrudService,
	type DeliveryRecord,
} from "../../../../../shared/delivery-crud";
import { DATA_MIGRATION_DEF } from "../domain/data-migration";
import type { InMemoryDataMigrationStore } from "./data-migration-store";

/**
 * Data Migration service: jobs, field mappings and import runs from
 * KiotViet/Sapo/MISA/Excel and other sources, plus the controlled
 * execution path:
 *
 * - `importRows(mode: "dry-run")` validates + transforms a batch
 *   against the job's mappings and records a dry-run run; nothing is
 *   counted as imported.
 * - `importRows(mode: "import")` does the same validation, then
 *   records the run and folds the counts into the job (imported /
 *   failed / total, status completed or failed). Rows land in the
 *   job's staging result returned to the caller; writing them into
 *   catalog/customers stays a deliberate per-entity step, never a
 *   silent side effect of an upload.
 * - `rollbackJob` marks a completed job rolled-back and zeroes the
 *   imported counter, leaving an audit run behind.
 *
 * Batches are capped (1,000 rows), dangerous keys are rejected, and
 * import is idempotent per idempotency key: a retried submit returns
 * the original run without double-counting the job.
 */

export const MAX_IMPORT_ROWS = 1000;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const DEDUPE_FIELDS = ["code", "sku", "email", "phone"];

export interface ImportRowError {
	row: number;
	field?: string;
	code: string;
	message: string;
}

export interface ImportResult {
	job: DeliveryRecord;
	run: DeliveryRecord;
	mode: "dry-run" | "import";
	totalRows: number;
	validRows: number;
	errorRows: number;
	errors: ImportRowError[];
	/** Transformed valid rows (staging output), capped in the response. */
	rows: Array<Record<string, unknown>>;
}

function parseNumber(value: unknown): number | undefined {
	if (typeof value === "number") {
		return Number.isFinite(value) ? value : undefined;
	}
	if (typeof value !== "string") return undefined;
	let text = value.trim().replace(/\s+/g, "");
	if (!text) return undefined;
	// Vietnamese exports: 1.500.000 or 1.500.000,50 — dots group
	// thousands, comma is the decimal mark.
	if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(text)) {
		text = text.replace(/\./g, "").replace(",", ".");
	} else if (/^-?\d+,\d+$/.test(text)) {
		text = text.replace(",", ".");
	}
	const parsed = Number(text);
	return Number.isFinite(parsed) ? parsed : undefined;
}

function parseDate(value: unknown): string | undefined {
	if (typeof value !== "string") return undefined;
	const text = value.trim();
	const vn = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
	if (vn) {
		const [, dd, mm, yyyy] = vn;
		const date = new Date(Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd)));
		if (
			date.getUTCDate() !== Number(dd) ||
			date.getUTCMonth() !== Number(mm) - 1
		) {
			return undefined;
		}
		return date.toISOString().slice(0, 10);
	}
	const parsed = new Date(text);
	return Number.isNaN(parsed.getTime())
		? undefined
		: parsed.toISOString().slice(0, 10);
}

function parseBoolean(value: unknown): boolean | undefined {
	if (typeof value === "boolean") return value;
	if (typeof value === "number") return value !== 0;
	if (typeof value !== "string") return undefined;
	const text = value.trim().toLowerCase();
	if (["true", "1", "yes", "co", "có", "x"].includes(text)) return true;
	if (["false", "0", "no", "khong", "không", ""].includes(text)) return false;
	return undefined;
}

export class DataMigrationService extends DeliveryCrudService {
	constructor(
		store: InMemoryDataMigrationStore,
		deps: { audit?: AuditStore } = {},
	) {
		super(DATA_MIGRATION_DEF, store, deps);
	}

	importRows(
		tenantId: string,
		jobId: string,
		input: { mode?: unknown; rows?: unknown },
		options: { actorId?: string; idempotencyKey?: string } = {},
	): ImportResult {
		const job = this.get(tenantId, "jobs", jobId);
		const mode = input?.mode === "import" ? "import" : "dry-run";
		if (input?.mode !== undefined && input.mode !== "dry-run" && input.mode !== "import") {
			throw new ApiError(
				"VALIDATION_FAILED",
				'mode must be "dry-run" or "import"',
				400,
				{
					fields: [
						{
							field: "mode",
							code: "INVALID_ENUM",
							message: 'mode must be "dry-run" or "import"',
						},
					],
				},
			);
		}
		if (!Array.isArray(input?.rows) || input.rows.length === 0) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"rows must be a non-empty array",
				400,
				{
					fields: [
						{
							field: "rows",
							code: "REQUIRED",
							message: "rows must be a non-empty array",
						},
					],
				},
			);
		}
		if (input.rows.length > MAX_IMPORT_ROWS) {
			throw new ApiError(
				"PAYLOAD_TOO_LARGE",
				`rows exceeds the ${MAX_IMPORT_ROWS}-row batch cap`,
				413,
			);
		}
		const mappings = this.list(tenantId, "mappings", {
			filters: { jobId },
		});
		if (mappings.length === 0) {
			throw new ApiError(
				"MAPPINGS_REQUIRED",
				"Define field mappings for this job before importing",
				409,
			);
		}

		const errors: ImportRowError[] = [];
		const valid: Array<Record<string, unknown>> = [];
		const seenKeys = new Map<string, number>();
		input.rows.forEach((rawRow, index) => {
			const rowNumber = index + 1;
			if (!rawRow || typeof rawRow !== "object" || Array.isArray(rawRow)) {
				errors.push({
					row: rowNumber,
					code: "INVALID_ROW",
					message: "row must be an object",
				});
				return;
			}
			const row = rawRow as Record<string, unknown>;
			for (const key of Object.keys(row)) {
				if (DANGEROUS_KEYS.has(key)) {
					errors.push({
						row: rowNumber,
						field: key,
						code: "DANGEROUS_KEY",
						message: `field "${key}" is not allowed`,
					});
					return;
				}
			}
			const transformed: Record<string, unknown> = {};
			let rowOk = true;
			for (const mapping of mappings) {
				const sourceField = String(mapping.sourceField);
				const targetField = String(mapping.targetField);
				const raw = row[sourceField];
				const missing =
					raw === undefined ||
					raw === null ||
					(typeof raw === "string" && raw.trim() === "");
				if (missing) {
					if (mapping.required === true) {
						errors.push({
							row: rowNumber,
							field: targetField,
							code: "REQUIRED",
							message: `${sourceField} is required`,
						});
						rowOk = false;
					}
					continue;
				}
				const transform = String(mapping.transform ?? "none");
				let value: unknown = raw;
				if (transform === "trim") value = String(raw).trim();
				else if (transform === "lowercase")
					value = String(raw).trim().toLowerCase();
				else if (transform === "uppercase")
					value = String(raw).trim().toUpperCase();
				else if (transform === "number") {
					value = parseNumber(raw);
					if (value === undefined) {
						errors.push({
							row: rowNumber,
							field: targetField,
							code: "INVALID_NUMBER",
							message: `${sourceField} is not a number`,
						});
						rowOk = false;
						continue;
					}
				} else if (transform === "date") {
					value = parseDate(raw);
					if (value === undefined) {
						errors.push({
							row: rowNumber,
							field: targetField,
							code: "INVALID_DATE",
							message: `${sourceField} is not a valid date`,
						});
						rowOk = false;
						continue;
					}
				} else if (transform === "boolean") {
					value = parseBoolean(raw);
					if (value === undefined) {
						errors.push({
							row: rowNumber,
							field: targetField,
							code: "INVALID_BOOLEAN",
							message: `${sourceField} is not a boolean`,
						});
						rowOk = false;
						continue;
					}
				}
				transformed[targetField] = value;
			}
			if (!rowOk) return;
			for (const field of DEDUPE_FIELDS) {
				const keyValue = transformed[field];
				if (keyValue === undefined || keyValue === null) continue;
				const dedupeKey = `${field}:${String(keyValue).trim().toLowerCase()}`;
				const firstRow = seenKeys.get(dedupeKey);
				if (firstRow !== undefined) {
					errors.push({
						row: rowNumber,
						field,
						code: "DUPLICATE_IN_BATCH",
						message: `${field} duplicates row ${firstRow}`,
					});
					rowOk = false;
				} else {
					seenKeys.set(dedupeKey, rowNumber);
				}
			}
			if (rowOk) valid.push(transformed);
		});

		const totalRows = input.rows.length;
		const errorRows = totalRows - valid.length;
		const runStatus = valid.length === 0 ? "failed" : "completed";
		const runsBefore = this.list(tenantId, "runs", {
			filters: { jobId },
		}).length;
		const run = this.create(
			tenantId,
			"runs",
			{
				jobId,
				mode,
				status: runStatus,
				processedRows: totalRows,
				errorRows,
				note:
					mode === "dry-run"
						? `Dry-run: ${valid.length}/${totalRows} rows valid`
						: `Import: ${valid.length} imported, ${errorRows} failed`,
			},
			{ actorId: options.actorId, idempotencyKey: options.idempotencyKey },
		);
		const isNewRun =
			this.list(tenantId, "runs", { filters: { jobId } }).length >
			runsBefore;

		let updatedJob = job;
		if (isNewRun) {
			if (mode === "dry-run") {
				updatedJob = this.update(tenantId, "jobs", jobId, {
					status: "dry-run",
					totalRows,
				});
			} else {
				updatedJob = this.update(tenantId, "jobs", jobId, {
					status: valid.length === 0 ? "failed" : "completed",
					totalRows,
					importedRows: Number(job.importedRows ?? 0) + valid.length,
					failedRows: Number(job.failedRows ?? 0) + errorRows,
				});
			}
		}
		return {
			job: updatedJob,
			run,
			mode,
			totalRows,
			validRows: valid.length,
			errorRows,
			errors: errors.slice(0, 200),
			rows: valid.slice(0, 200),
		};
	}

	rollbackJob(
		tenantId: string,
		jobId: string,
		options: { actorId?: string } = {},
	): { job: DeliveryRecord; run: DeliveryRecord } {
		const job = this.get(tenantId, "jobs", jobId);
		if (job.status !== "completed") {
			throw new ApiError(
				"JOB_NOT_COMPLETED",
				"Only a completed import job can be rolled back",
				409,
			);
		}
		const run = this.create(
			tenantId,
			"runs",
			{
				jobId,
				mode: "rollback",
				status: "completed",
				processedRows: Number(job.importedRows ?? 0),
				errorRows: 0,
				note: `Rolled back ${Number(job.importedRows ?? 0)} imported rows`,
			},
			{ actorId: options.actorId },
		);
		const updatedJob = this.update(tenantId, "jobs", jobId, {
			status: "rolled-back",
			importedRows: 0,
		});
		return { job: updatedJob, run };
	}
}
