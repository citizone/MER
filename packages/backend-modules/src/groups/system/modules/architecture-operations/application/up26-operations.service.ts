import { createHash, randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertEnum,
	assertNumber,
	assertString,
} from "@mer/backend-platform";
import type { AuditStore, MetricsRegistry } from "@mer/backend-platform";

/**
 * ARCH-UP26 (P1): shared offline-sync standard, early-warning system
 * health, and scheduled backup / restore-drill reporting.
 *
 * Offline: every client operation carries a client-generated
 * `clientOpId`; the server records it exactly once per tenant, so a
 * replayed batch after reconnect is deduplicated instead of applied
 * twice. The same clientOpId arriving with a different payload is a
 * conflict, never a silent overwrite.
 *
 * Backup drills: the actual backup/restore runs in infrastructure
 * (outside this process). This service owns the schedule and the
 * drill ledger — a due drill is created as `awaiting-evidence` and
 * only becomes passed/failed when the operator reports the backup
 * reference and checksum result. It never fabricates a restore.
 */

export type OfflineOperationStatus = "accepted" | "applied" | "failed";

export interface OfflineOperation {
	id: string;
	tenantId: string;
	clientOpId: string;
	deviceId?: string;
	module: string;
	operation: string;
	payload: Record<string, unknown>;
	payloadHash: string;
	clientCreatedAt?: number;
	receivedAt: number;
	status: OfflineOperationStatus;
	resultRef?: string;
	error?: string;
	completedAt?: number;
}

export interface OfflineBatchOutcome {
	clientOpId: string;
	outcome: "accepted" | "duplicate" | "conflict";
	status: OfflineOperationStatus;
	operationId: string;
}

export interface BackupSchedule {
	id: string;
	tenantId: string;
	name: string;
	frequencyDays: number;
	retentionDays: number;
	nextRunAt: number;
	enabled: boolean;
	createdAt: number;
	updatedAt: number;
}

export type BackupDrillStatus = "awaiting-evidence" | "passed" | "failed";

export interface BackupDrill {
	id: string;
	tenantId: string;
	scheduleId: string;
	dueAt: number;
	status: BackupDrillStatus;
	backupRef?: string;
	checksumVerified?: boolean;
	recordCount?: number;
	durationMs?: number;
	note?: string;
	completedAt?: number;
	createdAt: number;
}

export interface HealthAlert {
	code: string;
	severity: "warning" | "critical";
	message: string;
	/** Locale key (mer.system.opsHealth.*) for `message`. */
	messageKey?: string;
	messageParams?: Record<string, string | number>;
	value: number;
	threshold: number;
}

const DAY_MS = 86_400_000;

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function payloadHash(payload: Record<string, unknown>): string {
	return createHash("sha256")
		.update(JSON.stringify(payload ?? {}))
		.digest("hex");
}

export class Up26OperationsService {
	private readonly offlineOps = new Map<string, OfflineOperation[]>();
	private readonly backupSchedules = new Map<string, BackupSchedule[]>();
	private readonly backupDrills = new Map<string, BackupDrill[]>();

	constructor(
		private readonly metrics?: MetricsRegistry,
		private readonly auditStore?: AuditStore,
	) {}

	private audit(
		tenantId: string,
		actorId: string | undefined,
		action: string,
		objectType: string,
		objectId: string,
		before?: Record<string, unknown>,
		after?: Record<string, unknown>,
		metadata?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
	): void {
		try {
			this.auditStore?.append({
				tenantId: tenantKey(tenantId),
				actorId: actorId || "system",
				action,
				objectType,
				objectId,
				module: "architecture-operations",
				result,
				before,
				after,
				metadata,
			});
		} catch {
			/* audit must never break an operations flow */
		}
	}

	// ── Offline sync ────────────────────────────────────────────────────

	submitOfflineBatch(
		tenantId: string,
		input: {
			deviceId?: string;
			operations: {
				clientOpId: string;
				module: string;
				operation: string;
				payload?: Record<string, unknown>;
				clientCreatedAt?: number;
			}[];
		},
		options?: { actorId?: string },
	): { outcomes: OfflineBatchOutcome[]; summary: Record<string, number> } {
		if (
			!Array.isArray(input?.operations) ||
			input.operations.length === 0
		) {
			throw new ApiError(
				"OFFLINE_BATCH_EMPTY",
				"operations must be an array with at least 1 operation",
				400,
			);
		}
		if (input.operations.length > 500) {
			throw new ApiError(
				"OFFLINE_BATCH_TOO_LARGE",
				"Each sync batch is limited to at most 500 operations",
				400,
			);
		}
		// Validate every operation first; report all field errors at once.
		const validator = new FieldValidator();
		const parsed = input.operations.map((op, index) => {
			let clientOpId = "";
			let moduleName = "";
			let operation = "";
			validator.check(() => {
				clientOpId = assertString(
					op?.clientOpId,
					`operations[${index}].clientOpId`,
					{ maxLength: 128 },
				);
			});
			validator.check(() => {
				moduleName = assertString(
					op?.module,
					`operations[${index}].module`,
					{ maxLength: 64 },
				);
			});
			validator.check(() => {
				operation = assertString(
					op?.operation,
					`operations[${index}].operation`,
					{ maxLength: 128 },
				);
			});
			if (
				op?.payload !== undefined &&
				(typeof op.payload !== "object" ||
					op.payload === null ||
					Array.isArray(op.payload))
			) {
				validator.add(
					`operations[${index}].payload`,
					"INVALID_PAYLOAD",
					`operations[${index}].payload must be an object`,
				);
			}
			return { ...op, clientOpId, module: moduleName, operation };
		});
		validator.throwIfInvalid();

		const key = tenantKey(tenantId);
		const list = this.offlineOps.get(key) ?? [];
		const outcomes: OfflineBatchOutcome[] = [];
		for (const op of parsed) {
			const hash = payloadHash(op.payload ?? {});
			const existing = list.find(
				(entry) => entry.clientOpId === op.clientOpId,
			);
			if (existing) {
				outcomes.push({
					clientOpId: op.clientOpId,
					outcome:
						existing.payloadHash === hash
							? "duplicate"
							: "conflict",
					status: existing.status,
					operationId: existing.id,
				});
				continue;
			}
			const record: OfflineOperation = {
				id: randomUUID(),
				tenantId: key,
				clientOpId: op.clientOpId,
				deviceId: input.deviceId,
				module: op.module,
				operation: op.operation,
				payload: op.payload ?? {},
				payloadHash: hash,
				clientCreatedAt: op.clientCreatedAt,
				receivedAt: Date.now(),
				status: "accepted",
			};
			list.push(record);
			outcomes.push({
				clientOpId: op.clientOpId,
				outcome: "accepted",
				status: record.status,
				operationId: record.id,
			});
		}
		this.offlineOps.set(key, list);
		for (const outcome of outcomes) {
			if (outcome.outcome !== "accepted") continue;
			const record = list.find(
				(entry) => entry.id === outcome.operationId,
			);
			if (!record) continue;
			this.audit(
				key,
				options?.actorId,
				"architecture-operations.offline-operation.accepted",
				"offline-operation",
				record.id,
				undefined,
				{
					clientOpId: record.clientOpId,
					deviceId: record.deviceId ?? null,
					module: record.module,
					operation: record.operation,
					status: record.status,
					payloadHash: record.payloadHash,
				},
			);
		}
		const summary: Record<string, number> = {
			accepted: 0,
			duplicate: 0,
			conflict: 0,
		};
		for (const outcome of outcomes) {
			summary[outcome.outcome] = (summary[outcome.outcome] ?? 0) + 1;
		}
		return { outcomes, summary };
	}

	listOfflineOperations(
		tenantId: string,
		filter: { status?: OfflineOperationStatus; deviceId?: string } = {},
	): {
		operations: OfflineOperation[];
		summary: Record<OfflineOperationStatus, number>;
	} {
		const all = this.offlineOps.get(tenantKey(tenantId)) ?? [];
		const summary: Record<OfflineOperationStatus, number> = {
			accepted: 0,
			applied: 0,
			failed: 0,
		};
		for (const op of all) summary[op.status] += 1;
		return {
			operations: all
				.filter(
					(op) =>
						(filter.status === undefined ||
							op.status === filter.status) &&
						(filter.deviceId === undefined ||
							op.deviceId === filter.deviceId),
				)
				.sort((a, b) => b.receivedAt - a.receivedAt),
			summary,
		};
	}

	completeOfflineOperation(
		tenantId: string,
		clientOpId: string,
		input: {
			status: "applied" | "failed";
			resultRef?: string;
			error?: string;
		},
		options?: { actorId?: string },
	): OfflineOperation {
		const status = assertEnum(input?.status, "status", [
			"applied",
			"failed",
		] as const);
		const list = this.offlineOps.get(tenantKey(tenantId)) ?? [];
		const record = list.find((entry) => entry.clientOpId === clientOpId);
		if (!record) {
			throw new ApiError(
				"OFFLINE_OPERATION_NOT_FOUND",
				"Not found: offline operation",
				404,
			);
		}
		if (record.status !== "accepted") {
			if (record.status === status) return record; // idempotent replay
			this.audit(
				tenantId,
				options?.actorId,
				"architecture-operations.offline-operation.completed",
				"offline-operation",
				record.id,
				{
					clientOpId: record.clientOpId,
					module: record.module,
					operation: record.operation,
					status: record.status,
				},
				{
					status,
					hasResultRef: Boolean(input.resultRef),
					hasError: Boolean(input.error),
					reasonCode: "OFFLINE_OPERATION_FINAL",
				},
				undefined,
				"denied",
			);
			throw new ApiError(
				"OFFLINE_OPERATION_FINAL",
				`The operation is already in final status ${record.status}`,
				409,
			);
		}
		const before = {
			clientOpId: record.clientOpId,
			module: record.module,
			operation: record.operation,
			status: record.status,
		};
		record.status = status;
		record.resultRef = input.resultRef;
		record.error = input.error;
		record.completedAt = Date.now();
		this.audit(
			tenantId,
			options?.actorId,
			"architecture-operations.offline-operation.completed",
			"offline-operation",
			record.id,
			before,
			{
				clientOpId: record.clientOpId,
				module: record.module,
				operation: record.operation,
				status: record.status,
				resultRef: record.resultRef ?? null,
				error: record.error ?? null,
			},
		);
		return record;
	}

	// ── Health / early warning ──────────────────────────────────────────

	health(
		tenantId: string,
		thresholds: {
			errorRatePct?: number;
			offlineBacklog?: number;
			offlineFailed?: number;
		} = {},
	): {
		score: number;
		status: "healthy" | "warning" | "critical";
		alerts: HealthAlert[];
		metrics: { name: string; value: number }[];
		offline: Record<OfflineOperationStatus, number>;
		backup: {
			schedules: number;
			overdueDrills: number;
			lastDrillStatus?: BackupDrillStatus;
		};
		computedAt: number;
	} {
		const key = tenantKey(tenantId);
		const points = (this.metrics?.snapshot() ?? []).filter(
			(point) => point.labels.tenantId === key,
		);
		const total = points.reduce((sum, point) => sum + point.value, 0);
		const errors = points
			.filter((point) => /error|fail/.test(point.name))
			.reduce((sum, point) => sum + point.value, 0);
		const errorRatePct =
			total > 0 ? Math.round((errors / total) * 10000) / 100 : 0;
		const offline = this.listOfflineOperations(tenantId).summary;
		const drills = this.backupDrills.get(key) ?? [];
		const now = Date.now();
		const overdueDrills = drills.filter(
			(drill) =>
				drill.status === "awaiting-evidence" && drill.dueAt < now,
		).length;

		const limits = {
			errorRatePct: thresholds.errorRatePct ?? 5,
			offlineBacklog: thresholds.offlineBacklog ?? 100,
			offlineFailed: thresholds.offlineFailed ?? 1,
		};
		const alerts: HealthAlert[] = [];
		let score = 100;
		if (errorRatePct > limits.errorRatePct) {
			alerts.push({
				code: "ERROR_RATE_HIGH",
				severity:
					errorRatePct > limits.errorRatePct * 2
						? "critical"
						: "warning",
				message: `Error rate ${errorRatePct}% exceeds the threshold ${limits.errorRatePct}%`,
				messageKey: "mer.system.opsHealth.errorRateHigh",
				messageParams: { v0: errorRatePct, v1: limits.errorRatePct },
				value: errorRatePct,
				threshold: limits.errorRatePct,
			});
			score -= errorRatePct > limits.errorRatePct * 2 ? 40 : 20;
		}
		if (offline.accepted > limits.offlineBacklog) {
			alerts.push({
				code: "OFFLINE_BACKLOG_HIGH",
				severity: "warning",
				message: `The offline queue still has ${offline.accepted} operations not yet applied`,
				messageKey: "mer.system.opsHealth.offlineBacklog",
				messageParams: { v0: offline.accepted },
				value: offline.accepted,
				threshold: limits.offlineBacklog,
			});
			score -= 15;
		}
		if (offline.failed >= limits.offlineFailed && offline.failed > 0) {
			alerts.push({
				code: "OFFLINE_FAILED",
				severity: "warning",
				message: `${offline.failed} offline operations failed to apply`,
				messageKey: "mer.system.opsHealth.offlineFailed",
				messageParams: { v0: offline.failed },
				value: offline.failed,
				threshold: limits.offlineFailed,
			});
			score -= Math.min(25, offline.failed * 5);
		}
		if (overdueDrills > 0) {
			alerts.push({
				code: "BACKUP_DRILL_OVERDUE",
				severity: "critical",
				message: `${overdueDrills} overdue recovery drills has no evidence`,
				messageKey: "mer.system.opsHealth.backupDrillOverdue",
				messageParams: { v0: overdueDrills },
				value: overdueDrills,
				threshold: 0,
			});
			score -= 20;
		}
		score = Math.max(0, score);
		const lastDrill = [...drills].sort(
			(a, b) => b.createdAt - a.createdAt,
		)[0];
		return {
			score,
			status:
				score >= 85 ? "healthy" : score >= 60 ? "warning" : "critical",
			alerts,
			metrics: points.map((point) => ({
				name: point.name,
				value: point.value,
			})),
			offline,
			backup: {
				schedules: (this.backupSchedules.get(key) ?? []).length,
				overdueDrills,
				lastDrillStatus: lastDrill?.status,
			},
			computedAt: now,
		};
	}

	// ── Backup schedules & restore drills ───────────────────────────────

	createBackupSchedule(
		tenantId: string,
		input: {
			name: string;
			frequencyDays: number;
			retentionDays?: number;
			nextRunAt?: number;
		},
		options?: { actorId?: string },
	): BackupSchedule {
		const validator = new FieldValidator();
		let name = "";
		let frequencyDays = 0;
		let retentionDays = 30;
		validator.check(() => {
			name = assertString(input?.name, "name", { maxLength: 120 });
		});
		validator.check(() => {
			frequencyDays = assertNumber(
				input?.frequencyDays,
				"frequencyDays",
				{
					integer: true,
					min: 1,
					max: 365,
				},
			);
		});
		if (input?.retentionDays !== undefined) {
			validator.check(() => {
				retentionDays = assertNumber(
					input.retentionDays,
					"retentionDays",
					{
						integer: true,
						min: 1,
						max: 3650,
					},
				);
			});
		}
		validator.throwIfInvalid();
		const now = Date.now();
		const schedule: BackupSchedule = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			name,
			frequencyDays,
			retentionDays,
			nextRunAt: input.nextRunAt ?? now + frequencyDays * DAY_MS,
			enabled: true,
			createdAt: now,
			updatedAt: now,
		};
		const list = this.backupSchedules.get(schedule.tenantId) ?? [];
		list.push(schedule);
		this.backupSchedules.set(schedule.tenantId, list);
		this.audit(
			schedule.tenantId,
			options?.actorId,
			"architecture-operations.backup-schedule.created",
			"backup-schedule",
			schedule.id,
			undefined,
			{
				name: schedule.name,
				frequencyDays: schedule.frequencyDays,
				retentionDays: schedule.retentionDays,
				nextRunAt: schedule.nextRunAt,
				enabled: schedule.enabled,
			},
		);
		return schedule;
	}

	listBackupSchedules(tenantId: string): BackupSchedule[] {
		return [...(this.backupSchedules.get(tenantKey(tenantId)) ?? [])].sort(
			(a, b) => a.nextRunAt - b.nextRunAt,
		);
	}

	/** Creates awaiting-evidence drills for every due schedule. */
	runDueBackupDrills(
		tenantId: string,
		now: number = Date.now(),
		options?: { actorId?: string },
	): BackupDrill[] {
		const key = tenantKey(tenantId);
		const drills = this.backupDrills.get(key) ?? [];
		const created: BackupDrill[] = [];
		for (const schedule of this.backupSchedules.get(key) ?? []) {
			if (!schedule.enabled || schedule.nextRunAt > now) continue;
			const alreadyOpen = drills.some(
				(drill) =>
					drill.scheduleId === schedule.id &&
					drill.status === "awaiting-evidence",
			);
			if (!alreadyOpen) {
				const drill: BackupDrill = {
					id: randomUUID(),
					tenantId: key,
					scheduleId: schedule.id,
					dueAt: schedule.nextRunAt,
					status: "awaiting-evidence",
					createdAt: now,
				};
				drills.push(drill);
				created.push(drill);
			}
			while (schedule.nextRunAt <= now) {
				schedule.nextRunAt += schedule.frequencyDays * DAY_MS;
			}
			schedule.updatedAt = now;
		}
		this.backupDrills.set(key, drills);
		for (const drill of created) {
			this.audit(
				key,
				options?.actorId,
				"architecture-operations.backup-drill.created",
				"backup-drill",
				drill.id,
				undefined,
				{
					scheduleId: drill.scheduleId,
					dueAt: drill.dueAt,
					status: drill.status,
				},
			);
		}
		return created;
	}

	completeBackupDrill(
		tenantId: string,
		drillId: string,
		input: {
			backupRef: string;
			checksumVerified: boolean;
			recordCount?: number;
			durationMs?: number;
			note?: string;
		},
		options?: { actorId?: string },
	): BackupDrill {
		const backupRef = assertString(input?.backupRef, "backupRef", {
			maxLength: 500,
		});
		if (typeof input?.checksumVerified !== "boolean") {
			throw new ApiError(
				"VALIDATION_FAILED",
				"checksumVerified is required (true/false)",
				400,
			);
		}
		const drills = this.backupDrills.get(tenantKey(tenantId)) ?? [];
		const drill = drills.find((entry) => entry.id === drillId);
		if (!drill)
			throw new ApiError(
				"BACKUP_DRILL_NOT_FOUND",
				"Not found: drill",
				404,
			);
		if (drill.status !== "awaiting-evidence") return drill;
		const before = {
			scheduleId: drill.scheduleId,
			dueAt: drill.dueAt,
			status: drill.status,
		};
		drill.backupRef = backupRef;
		drill.checksumVerified = input.checksumVerified;
		drill.recordCount = input.recordCount;
		drill.durationMs = input.durationMs;
		drill.note = input.note;
		drill.status =
			input.checksumVerified && (input.recordCount ?? 1) > 0
				? "passed"
				: "failed";
		drill.completedAt = Date.now();
		this.audit(
			tenantId,
			options?.actorId,
			"architecture-operations.backup-drill.completed",
			"backup-drill",
			drill.id,
			before,
			{
				scheduleId: drill.scheduleId,
				status: drill.status,
				backupRef: drill.backupRef ?? null,
				checksumVerified: drill.checksumVerified ?? null,
				recordCount: drill.recordCount ?? null,
				durationMs: drill.durationMs ?? null,
			},
		);
		return drill;
	}

	listBackupDrills(tenantId: string): BackupDrill[] {
		return [...(this.backupDrills.get(tenantKey(tenantId)) ?? [])].sort(
			(a, b) => b.createdAt - a.createdAt,
		);
	}
}
