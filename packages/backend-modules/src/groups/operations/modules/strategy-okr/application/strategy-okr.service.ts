import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertNonEmptyString,
	assertNumber as assertValidNumber,
	createCorrelationId,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import {
	keyResultProgress,
	objectiveProgress,
	type DecisionOutcome,
	type DecisionRecord,
	type DecisionStatus,
	type InitiativeStatus,
	type KeyResult,
	type ObjectiveStatus,
	type OkrCheckIn,
	type OkrDirection,
	type OkrInitiative,
	type OkrObjective,
} from "../domain/strategy-okr";
import type { StrategyOkrStore } from "./strategy-okr-store";

export interface StrategyOkrServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

export interface ObjectiveView {
	objective: OkrObjective;
	/** Weighted rollup of this objective's KR progress, 0..1. */
	progress: number;
	keyResults: (KeyResult & { progress: number })[];
	children: { objectiveId: string; allocationTarget?: number }[];
	/** Cascade allocation of this objective's own target (STR-02). */
	allocation: {
		target?: number;
		allocated: number;
		remaining?: number;
	};
}

export interface CycleScorecard {
	cycleId: string;
	/** Weighted rollup of objective progress across the cycle, 0..1. */
	progress: number;
	objectives: {
		objective: OkrObjective;
		progress: number;
		keyResults: (KeyResult & {
			progress: number;
			latestCheckIn?: OkrCheckIn;
		})[];
	}[];
}

function normalizeTenant(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function assertDirection(value: unknown, field: string): OkrDirection {
	if (value !== "increase" && value !== "decrease") {
		throw new ApiError(
			"INVALID_DIRECTION",
			`${field} must be "increase" or "decrease"`,
			400,
		);
	}
	return value;
}

function assertWeight(value: unknown, field: string): number {
	if (value === undefined) return 1;
	if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
		throw new ApiError(
			"INVALID_WEIGHT",
			`${field} must be a positive number`,
			400,
		);
	}
	return value;
}

function assertEnumValue<T extends string>(
	value: unknown,
	field: string,
	allowed: readonly T[],
): T {
	if (typeof value !== "string" || !allowed.includes(value as T)) {
		throw new ApiError(
			"INVALID_ENUM",
			`${field} must be one of: ${allowed.join(", ")}`,
			400,
		);
	}
	return value as T;
}

function assertOptionalText(value: unknown, field: string): string | undefined {
	if (value === undefined || value === null || value === "") return undefined;
	return assertNonEmptyString(value as string, field);
}

function assertNumber(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isFinite(value)) {
		throw new ApiError(
			"INVALID_NUMBER",
			`${field} must be a finite number`,
			400,
		);
	}
	return value;
}

/**
 * Strategy & OKR application service (STR). Objectives form an
 * alignment tree inside a planning cycle (no cycles — STR-01); key
 * results carry a versioned target and evidenced check-ins; the
 * cycle scorecard is a deterministic weighted rollup (KR → objective
 * → cycle). The decision log (STR-06) refuses records that cannot be
 * followed up — a decision without a KPI/KR, an owner or a review
 * cycle is rejected — and a missed decision spawns its follow-up
 * automatically, linked both ways (STR-06-T1/T2).
 */
export class StrategyOkrService {
	constructor(
		private readonly store: StrategyOkrStore,
		private readonly deps: StrategyOkrServiceDeps = {},
	) {}

	// ── Objectives (STR-01/02) ─────────────────────────────────────────

	createObjective(
		tenantId: string,
		input: {
			cycleId: string;
			title: string;
			description?: string;
			ownerId: string;
			parentObjectiveId?: string;
			unit?: string;
			direction?: OkrDirection;
			weight?: number;
			allocationTarget?: number;
			status?: ObjectiveStatus;
		},
		options: CallOptions = {},
	): OkrObjective {
		const tenant = normalizeTenant(tenantId);
		const cycleId = assertNonEmptyString(input?.cycleId, "cycleId");
		let parent: OkrObjective | undefined;
		if (input.parentObjectiveId) {
			parent = this.requireObjective(tenant, input.parentObjectiveId);
			if (parent.cycleId !== cycleId) {
				this.audit(
					tenant,
					options,
					"okr.objective-created",
					parent.id,
					{
						cycleId,
						parentObjectiveId: parent.id,
						reasonCode: "OBJECTIVE_PARENT_CYCLE_MISMATCH",
					},
					this.snapshot(parent),
					"denied",
				);
				throw new ApiError(
					"OBJECTIVE_PARENT_CYCLE_MISMATCH",
					"A child objective must sit in the same cycle as its parent",
					400,
				);
			}
		}
		const now = Date.now();
		const objective: OkrObjective = {
			id: randomUUID(),
			tenantId: tenant,
			cycleId,
			title: assertNonEmptyString(input.title, "title"),
			description: assertOptionalText(input.description, "description"),
			ownerId: assertNonEmptyString(input.ownerId, "ownerId"),
			parentObjectiveId: parent?.id,
			unit: assertOptionalText(input.unit, "unit"),
			direction:
				input.direction === undefined
					? "increase"
					: assertDirection(input.direction, "direction"),
			weight: assertWeight(input.weight, "weight"),
			allocationTarget:
				input.allocationTarget === undefined
					? undefined
					: assertNumber(input.allocationTarget, "allocationTarget"),
			status:
				input.status === undefined
					? "active"
					: assertEnumValue(input.status, "status", [
							"draft",
							"active",
							"closed",
						]),
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertObjective(objective);
		this.audit(
			tenant,
			options,
			"okr.objective-created",
			objective.id,
			this.snapshot(objective),
			parent ? this.snapshot(parent) : undefined,
		);
		return objective;
	}

	listObjectives(
		tenantId: string,
		filter: { cycleId?: string; parentObjectiveId?: string } = {},
	): OkrObjective[] {
		return this.store
			.listObjectives(tenantId)
			.filter(
				(objective) =>
					(filter.cycleId === undefined ||
						objective.cycleId === filter.cycleId) &&
					(filter.parentObjectiveId === undefined ||
						objective.parentObjectiveId ===
							filter.parentObjectiveId),
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	getObjective(tenantId: string, objectiveId: string): ObjectiveView {
		const objective = this.requireObjective(
			normalizeTenant(tenantId),
			objectiveId,
		);
		return this.objectiveView(tenantId, objective);
	}

	updateObjective(
		tenantId: string,
		objectiveId: string,
		patch: {
			title?: string;
			description?: string;
			ownerId?: string;
			parentObjectiveId?: string | null;
			unit?: string;
			direction?: OkrDirection;
			weight?: number;
			allocationTarget?: number;
			status?: ObjectiveStatus;
		},
		options: CallOptions = {},
	): OkrObjective {
		const tenant = normalizeTenant(tenantId);
		const objective = this.requireObjective(tenant, objectiveId);
		const updated: OkrObjective = { ...objective };
		if (patch.title !== undefined)
			updated.title = assertNonEmptyString(patch.title, "title");
		if (patch.description !== undefined)
			updated.description = assertOptionalText(
				patch.description,
				"description",
			);
		if (patch.ownerId !== undefined)
			updated.ownerId = assertNonEmptyString(patch.ownerId, "ownerId");
		if (patch.unit !== undefined)
			updated.unit = assertOptionalText(patch.unit, "unit");
		if (patch.direction !== undefined)
			updated.direction = assertDirection(patch.direction, "direction");
		if (patch.weight !== undefined)
			updated.weight = assertWeight(patch.weight, "weight");
		if (patch.allocationTarget !== undefined)
			updated.allocationTarget = assertNumber(
				patch.allocationTarget,
				"allocationTarget",
			);
		if (patch.status !== undefined)
			updated.status = assertEnumValue(patch.status, "status", [
				"draft",
				"active",
				"closed",
			]);
		if (patch.parentObjectiveId !== undefined) {
			if (patch.parentObjectiveId === null) {
				updated.parentObjectiveId = undefined;
			} else {
				const parent = this.requireObjective(
					tenant,
					patch.parentObjectiveId,
				);
				if (parent.cycleId !== objective.cycleId) {
					this.audit(
						tenant,
						options,
						"okr.objective-updated",
						objective.id,
						{
							parentObjectiveId: parent.id,
							reasonCode: "OBJECTIVE_PARENT_CYCLE_MISMATCH",
						},
						this.snapshot(objective),
						"denied",
					);
					throw new ApiError(
						"OBJECTIVE_PARENT_CYCLE_MISMATCH",
						"A child objective must sit in the same cycle as its parent",
						400,
					);
				}
				// STR-01: the alignment tree must stay acyclic.
				let cursor: OkrObjective | undefined = parent;
				while (cursor) {
					if (cursor.id === objective.id) {
						this.audit(
							tenant,
							options,
							"okr.objective-updated",
							objective.id,
							{
								parentObjectiveId: parent.id,
								reasonCode: "OBJECTIVE_ALIGNMENT_CYCLE",
							},
							this.snapshot(objective),
							"denied",
						);
						throw new ApiError(
							"OBJECTIVE_ALIGNMENT_CYCLE",
							"An objective cannot be aligned under itself or a descendant",
							400,
						);
					}
					cursor = cursor.parentObjectiveId
						? this.store.findObjective(
								tenant,
								cursor.parentObjectiveId,
							)
						: undefined;
				}
				updated.parentObjectiveId = parent.id;
			}
		}
		updated.updatedAt = Date.now();
		this.store.updateObjective(updated);
		this.audit(
			tenant,
			options,
			"okr.objective-updated",
			updated.id,
			this.snapshot(updated),
			this.snapshot(objective),
		);
		return updated;
	}

	deleteObjective(
		tenantId: string,
		objectiveId: string,
		options: CallOptions = {},
	): void {
		const tenant = normalizeTenant(tenantId);
		const objective = this.requireObjective(tenant, objectiveId);
		const children = this.store
			.listObjectives(tenant)
			.filter((entry) => entry.parentObjectiveId === objective.id);
		if (children.length > 0) {
			this.audit(
				tenant,
				options,
				"okr.objective-deleted",
				objective.id,
				{
					childIds: children.map((child) => child.id),
					reasonCode: "OBJECTIVE_HAS_CHILDREN",
				},
				this.snapshot(objective),
				"denied",
			);
			throw new ApiError(
				"OBJECTIVE_HAS_CHILDREN",
				"Realign or delete the child objectives first",
				409,
			);
		}
		const keyResultIds = this.store
			.listKeyResults(tenant, objective.id)
			.map((keyResult) => keyResult.id);
		this.store.deleteCheckInsOfKeyResults(tenant, keyResultIds);
		this.store.deleteKeyResultsOfObjective(tenant, objective.id);
		this.store.deleteInitiativesOfObjective(tenant, objective.id);
		this.store.deleteObjective(tenant, objective.id);
		this.audit(
			tenant,
			options,
			"okr.objective-deleted",
			objective.id,
			{ deleted: true, keyResultIds },
			this.snapshot(objective),
		);
	}

	// ── Key results (STR-01/03) ────────────────────────────────────────

	createKeyResult(
		tenantId: string,
		objectiveId: string,
		input: {
			title: string;
			metricKey?: string;
			unit: string;
			direction?: OkrDirection;
			baseline: number;
			target: number;
			currentValue?: number;
			weight?: number;
		},
		options: CallOptions = {},
	): KeyResult {
		const tenant = normalizeTenant(tenantId);
		const objective = this.requireObjective(tenant, objectiveId);
		const now = Date.now();
		const target = assertNumber(input.target, "target");
		const keyResult: KeyResult = {
			id: randomUUID(),
			tenantId: tenant,
			objectiveId: objective.id,
			title: assertNonEmptyString(input.title, "title"),
			metricKey: assertOptionalText(input.metricKey, "metricKey"),
			unit: assertNonEmptyString(input.unit, "unit"),
			direction:
				input.direction === undefined
					? objective.direction
					: assertDirection(input.direction, "direction"),
			baseline: assertNumber(input.baseline, "baseline"),
			target,
			currentValue:
				input.currentValue === undefined
					? assertNumber(input.baseline, "baseline")
					: assertNumber(input.currentValue, "currentValue"),
			weight: assertWeight(input.weight, "weight"),
			targetHistory: [
				{
					target,
					reason: "initial",
					changedBy: options.actorId,
					changedAt: now,
				},
			],
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertKeyResult(keyResult);
		this.audit(
			tenant,
			options,
			"okr.key-result-created",
			keyResult.id,
			this.snapshot(keyResult),
			this.snapshot(objective),
		);
		return keyResult;
	}

	listKeyResults(tenantId: string, objectiveId: string): KeyResult[] {
		const objective = this.requireObjective(
			normalizeTenant(tenantId),
			objectiveId,
		);
		return this.store
			.listKeyResults(tenantId, objective.id)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	getKeyResult(
		tenantId: string,
		keyResultId: string,
	): KeyResult & { progress: number } {
		const keyResult = this.requireKeyResult(
			normalizeTenant(tenantId),
			keyResultId,
		);
		return { ...keyResult, progress: keyResultProgress(keyResult) };
	}

	/**
	 * Patches a KR. A target change is a versioned event (STR-03): it
	 * requires a reason, appends to targetHistory and never touches
	 * earlier check-ins, which keep the target they snapshot.
	 */
	updateKeyResult(
		tenantId: string,
		keyResultId: string,
		patch: {
			title?: string;
			currentValue?: number;
			target?: number;
			targetChangeReason?: string;
			weight?: number;
			unit?: string;
		},
		options: CallOptions = {},
	): KeyResult {
		const tenant = normalizeTenant(tenantId);
		const keyResult = this.requireKeyResult(tenant, keyResultId);
		const updated: KeyResult = {
			...keyResult,
			targetHistory: [...keyResult.targetHistory],
		};
		if (patch.title !== undefined)
			updated.title = assertNonEmptyString(patch.title, "title");
		if (patch.unit !== undefined)
			updated.unit = assertNonEmptyString(patch.unit, "unit");
		if (patch.weight !== undefined)
			updated.weight = assertWeight(patch.weight, "weight");
		if (patch.currentValue !== undefined)
			updated.currentValue = assertNumber(
				patch.currentValue,
				"currentValue",
			);
		if (patch.target !== undefined && patch.target !== keyResult.target) {
			const target = assertNumber(patch.target, "target");
			const reason =
				typeof patch.targetChangeReason === "string"
					? patch.targetChangeReason.trim()
					: undefined;
			if (!reason) {
				this.audit(
					tenant,
					options,
					"okr.key-result-updated",
					keyResult.id,
					{ target, reasonCode: "TARGET_CHANGE_REASON_REQUIRED" },
					this.snapshot(keyResult),
					"denied",
				);
				throw new ApiError(
					"TARGET_CHANGE_REASON_REQUIRED",
					"A mid-cycle target change must record its reason",
					400,
				);
			}
			updated.target = target;
			updated.targetHistory.push({
				target,
				reason,
				changedBy: options.actorId,
				changedAt: Date.now(),
			});
		}
		updated.updatedAt = Date.now();
		this.store.updateKeyResult(updated);
		this.audit(
			tenant,
			options,
			"okr.key-result-updated",
			updated.id,
			this.snapshot(updated),
			this.snapshot(keyResult),
		);
		return updated;
	}

	// ── Check-ins (STR-03) ─────────────────────────────────────────────

	recordCheckIn(
		tenantId: string,
		keyResultId: string,
		input: {
			value: number;
			confidence: number;
			note?: string;
			blocker?: string;
		},
		options: CallOptions = {},
	): OkrCheckIn {
		const tenant = normalizeTenant(tenantId);
		const keyResult = this.requireKeyResult(tenant, keyResultId);
		const value = assertNumber(input?.value, "value");
		if (
			typeof input?.confidence !== "number" ||
			!Number.isFinite(input.confidence) ||
			input.confidence < 0 ||
			input.confidence > 1
		) {
			throw new ApiError(
				"INVALID_CONFIDENCE",
				"confidence must be a number between 0 and 1",
				400,
			);
		}
		const checkIn: OkrCheckIn = {
			id: randomUUID(),
			tenantId: tenant,
			keyResultId: keyResult.id,
			value,
			confidence: input.confidence,
			note: assertOptionalText(input.note, "note"),
			blocker: assertOptionalText(input.blocker, "blocker"),
			targetAtTime: keyResult.target,
			recordedBy: options.actorId,
			createdAt: Date.now(),
		};
		this.store.insertCheckIn(checkIn);
		this.store.updateKeyResult({
			...keyResult,
			currentValue: value,
			updatedAt: checkIn.createdAt,
		});
		this.audit(
			tenant,
			options,
			"okr.check-in-recorded",
			checkIn.id,
			this.snapshot(checkIn),
			this.snapshot(keyResult),
		);
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `okr.check-in-recorded:${checkIn.id}`,
				type: "okr.check-in-recorded",
				tenantId: tenant,
				correlationId: options.correlationId ?? createCorrelationId(),
				actorId: options.actorId,
				payload: {
					checkInId: checkIn.id,
					keyResultId: keyResult.id,
					objectiveId: keyResult.objectiveId,
					cycleId: this.requireObjective(
						tenant,
						keyResult.objectiveId,
					).cycleId,
					value,
					confidence: input.confidence,
					targetAtTime: checkIn.targetAtTime,
				},
			});
		}
		return checkIn;
	}

	listCheckIns(tenantId: string, keyResultId: string): OkrCheckIn[] {
		const keyResult = this.requireKeyResult(
			normalizeTenant(tenantId),
			keyResultId,
		);
		return this.store
			.listCheckIns(tenantId, keyResult.id)
			.map((checkIn, index) => ({ checkIn, index }))
			.sort(
				(a, b) =>
					b.checkIn.createdAt - a.checkIn.createdAt ||
					b.index - a.index,
			)
			.map(({ checkIn }) => checkIn);
	}

	// ── Scorecard (STR-03) ─────────────────────────────────────────────

	getCycleScorecard(tenantId: string, cycleId: string): CycleScorecard {
		const tenant = normalizeTenant(tenantId);
		const objectives = this.store
			.listObjectives(tenant)
			.filter((objective) => objective.cycleId === cycleId)
			.map((objective, index) => ({ objective, index }))
			.sort(
				(a, b) =>
					b.objective.createdAt - a.objective.createdAt ||
					b.index - a.index,
			)
			.map(({ objective }) => objective);
		const entries = objectives.map((objective) => {
			const keyResults = this.store
				.listKeyResults(tenant, objective.id)
				.map((keyResult, index) => ({ keyResult, index }))
				.sort(
					(a, b) =>
						b.keyResult.createdAt - a.keyResult.createdAt ||
						b.index - a.index,
				)
				.map(({ keyResult }) => keyResult)
				.map((keyResult) => {
					const checkIns = this.store.listCheckIns(
						tenant,
						keyResult.id,
					);
					return {
						...keyResult,
						progress: keyResultProgress(keyResult),
						latestCheckIn: checkIns[checkIns.length - 1],
					};
				});
			return {
				objective,
				progress: objectiveProgress(keyResults),
				keyResults,
			};
		});
		let weighted = 0;
		let weights = 0;
		for (const entry of entries) {
			weighted += entry.progress * entry.objective.weight;
			weights += entry.objective.weight;
		}
		return {
			cycleId,
			progress:
				weights <= 0
					? 0
					: Math.round((weighted / weights) * 10000) / 10000,
			objectives: entries,
		};
	}

	// ── Initiatives (STR-02) ───────────────────────────────────────────

	createInitiative(
		tenantId: string,
		objectiveId: string,
		input: {
			title: string;
			ownerId: string;
			status?: InitiativeStatus;
			linkedProjectId?: string;
			linkedTaskId?: string;
			linkedCampaignId?: string;
		},
		options: CallOptions = {},
	): OkrInitiative {
		const tenant = normalizeTenant(tenantId);
		const objective = this.requireObjective(tenant, objectiveId);
		const now = Date.now();
		const initiative: OkrInitiative = {
			id: randomUUID(),
			tenantId: tenant,
			objectiveId: objective.id,
			title: assertNonEmptyString(input.title, "title"),
			ownerId: assertNonEmptyString(input.ownerId, "ownerId"),
			status:
				input.status === undefined
					? "planned"
					: assertEnumValue(input.status, "status", [
							"planned",
							"in-progress",
							"done",
							"dropped",
						]),
			linkedProjectId: assertOptionalText(
				input.linkedProjectId,
				"linkedProjectId",
			),
			linkedTaskId: assertOptionalText(
				input.linkedTaskId,
				"linkedTaskId",
			),
			linkedCampaignId: assertOptionalText(
				input.linkedCampaignId,
				"linkedCampaignId",
			),
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertInitiative(initiative);
		this.audit(
			tenant,
			options,
			"okr.initiative-created",
			initiative.id,
			this.snapshot(initiative),
			this.snapshot(objective),
		);
		return initiative;
	}

	listInitiatives(tenantId: string, objectiveId: string): OkrInitiative[] {
		const objective = this.requireObjective(
			normalizeTenant(tenantId),
			objectiveId,
		);
		return this.store
			.listInitiatives(tenantId, objective.id)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	// ── Decision log (STR-06, STR-06-T1/T2) ────────────────────────────

	/**
	 * STR-06-T1: a decision cannot enter follow-up tracking without a
	 * measure (KR or KPI metric), an accountable owner and a review
	 * cycle — missing any of them is a 400, not a silent gap.
	 */
	createDecision(
		tenantId: string,
		input: {
			title: string;
			keyResultId?: string;
			kpiMetric?: string;
			hypothesis?: string;
			evidenceSource?: string;
			ownerId: string;
			reviewCycle: string;
		},
		options: CallOptions = {},
	): DecisionRecord {
		const tenant = normalizeTenant(tenantId);
		const title = assertNonEmptyString(input?.title, "title");
		const ownerId =
			typeof input.ownerId === "string"
				? input.ownerId.trim()
				: undefined;
		const reviewCycle =
			typeof input.reviewCycle === "string"
				? input.reviewCycle.trim()
				: undefined;
		const kpiMetric = assertOptionalText(input.kpiMetric, "kpiMetric");
		if (!input.keyResultId && !kpiMetric) {
			throw new ApiError(
				"DECISION_MEASURE_REQUIRED",
				"A decision needs a keyResultId or a kpiMetric to be tracked against",
				400,
			);
		}
		if (!ownerId) {
			throw new ApiError(
				"DECISION_OWNER_REQUIRED",
				"A decision needs an accountable owner",
				400,
			);
		}
		if (!reviewCycle) {
			throw new ApiError(
				"DECISION_REVIEW_CYCLE_REQUIRED",
				"A decision needs the cycle at which its outcome is reviewed",
				400,
			);
		}
		let targetSnapshot: number | undefined;
		if (input.keyResultId) {
			targetSnapshot = this.requireKeyResult(
				tenant,
				input.keyResultId,
			).target;
		}
		const now = Date.now();
		const decision: DecisionRecord = {
			id: randomUUID(),
			tenantId: tenant,
			title,
			keyResultId: assertOptionalText(input.keyResultId, "keyResultId"),
			kpiMetric,
			targetSnapshot,
			hypothesis: assertOptionalText(input.hypothesis, "hypothesis"),
			evidenceSource: assertOptionalText(
				input.evidenceSource,
				"evidenceSource",
			),
			ownerId,
			reviewCycle,
			status: "open",
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertDecision(decision);
		this.audit(
			tenant,
			options,
			"okr.decision-created",
			decision.id,
			this.snapshot(decision),
		);
		return decision;
	}

	listDecisions(
		tenantId: string,
		filter: { status?: DecisionStatus; keyResultId?: string } = {},
	): DecisionRecord[] {
		if (filter.status !== undefined) {
			assertEnumValue(filter.status, "status", [
				"open",
				"continued",
				"adjusted",
				"stopped",
			]);
		}
		return this.store
			.listDecisions(tenantId)
			.filter(
				(decision) =>
					(filter.status === undefined ||
						decision.status === filter.status) &&
					(filter.keyResultId === undefined ||
						decision.keyResultId === filter.keyResultId),
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	/**
	 * STR-06-T2: reviewing a decision records the outcome and the
	 * follow-up stance; a missed decision automatically spawns the
	 * next decision, linked to its predecessor, so the chain of
	 * measures per cycle is never broken.
	 */
	reviewDecision(
		tenantId: string,
		decisionId: string,
		input: {
			outcome: DecisionOutcome;
			action?: "continue" | "adjust" | "stop";
			nextReviewCycle?: string;
		},
		options: CallOptions = {},
	): { decision: DecisionRecord; followUp?: DecisionRecord } {
		const tenant = normalizeTenant(tenantId);
		const decision = this.store.findDecision(tenant, decisionId);
		if (!decision) {
			throw new ApiError("DECISION_NOT_FOUND", "Decision not found", 404);
		}
		if (decision.status !== "open") {
			this.audit(
				tenant,
				options,
				"okr.decision-reviewed",
				decision.id,
				{
					outcome: input?.outcome,
					reasonCode: "DECISION_ALREADY_REVIEWED",
				},
				this.snapshot(decision),
				"denied",
			);
			throw new ApiError(
				"DECISION_ALREADY_REVIEWED",
				`Decision already reviewed: ${decision.status}`,
				409,
			);
		}
		if (input?.outcome !== "achieved" && input?.outcome !== "missed") {
			throw new ApiError(
				"INVALID_OUTCOME",
				'outcome must be "achieved" or "missed"',
				400,
			);
		}
		const action =
			input.action === undefined
				? "continue"
				: assertEnumValue(input.action, "action", [
						"continue",
						"adjust",
						"stop",
					]);
		const nextReviewCycle = assertOptionalText(
			input.nextReviewCycle,
			"nextReviewCycle",
		);
		const status: DecisionStatus =
			action === "stop"
				? "stopped"
				: action === "adjust"
					? "adjusted"
					: "continued";
		const now = Date.now();
		const updated: DecisionRecord = {
			...decision,
			status,
			outcome: input.outcome,
			reviewedAt: now,
			updatedAt: now,
		};
		let followUp: DecisionRecord | undefined;
		if (input.outcome === "missed" && status !== "stopped") {
			followUp = {
				id: randomUUID(),
				tenantId: tenant,
				title: decision.title,
				keyResultId: decision.keyResultId,
				kpiMetric: decision.kpiMetric,
				targetSnapshot: decision.targetSnapshot,
				hypothesis: decision.hypothesis,
				evidenceSource: decision.evidenceSource,
				ownerId: decision.ownerId,
				reviewCycle: nextReviewCycle ?? decision.reviewCycle,
				status: "open",
				previousDecisionId: decision.id,
				createdAt: now,
				updatedAt: now,
			};
			this.store.insertDecision(followUp);
			updated.followUpDecisionId = followUp.id;
		}
		this.store.updateDecision(updated);
		this.audit(
			tenant,
			options,
			"okr.decision-reviewed",
			updated.id,
			{
				...this.snapshot(updated),
				outcome: input.outcome,
				status,
				followUpDecisionId: followUp?.id,
			},
			this.snapshot(decision),
		);
		return { decision: updated, followUp };
	}

	// ── Internals ──────────────────────────────────────────────────────

	private objectiveView(
		tenantId: string,
		objective: OkrObjective,
	): ObjectiveView {
		const keyResults = this.store
			.listKeyResults(tenantId, objective.id)
			.map((keyResult, index) => ({ keyResult, index }))
			.sort(
				(a, b) =>
					b.keyResult.createdAt - a.keyResult.createdAt ||
					b.index - a.index,
			)
			.map(({ keyResult }) => keyResult)
			.map((keyResult) => ({
				...keyResult,
				progress: keyResultProgress(keyResult),
			}));
		const children = this.store
			.listObjectives(tenantId)
			.filter((entry) => entry.parentObjectiveId === objective.id)
			.map((entry) => ({
				objectiveId: entry.id,
				allocationTarget: entry.allocationTarget,
			}));
		const allocated = children.reduce(
			(sum, child) => sum + (child.allocationTarget ?? 0),
			0,
		);
		return {
			objective,
			progress: objectiveProgress(keyResults),
			keyResults,
			children,
			allocation: {
				target: objective.allocationTarget,
				allocated,
				remaining:
					objective.allocationTarget === undefined
						? undefined
						: objective.allocationTarget - allocated,
			},
		};
	}

	private requireObjective(
		tenantId: string,
		objectiveId: string,
	): OkrObjective {
		const objective = this.store.findObjective(tenantId, objectiveId);
		if (!objective) {
			throw new ApiError(
				"OBJECTIVE_NOT_FOUND",
				"Objective not found",
				404,
			);
		}
		return objective;
	}

	private requireKeyResult(tenantId: string, keyResultId: string): KeyResult {
		const keyResult = this.store.findKeyResult(tenantId, keyResultId);
		if (!keyResult) {
			throw new ApiError(
				"KEY_RESULT_NOT_FOUND",
				"Key result not found",
				404,
			);
		}
		return keyResult;
	}

	// ── STR-UP26-P1 ────────────────────────────────────────────────────

	/** OKR auto-update from real KPIs: match metricKey, record sourced check-ins. */
	syncKeyResultsFromKpis(
		tenantId: string,
		input: {
			metrics: { metricKey: string; value: number }[];
			confidence?: number;
		},
		options: CallOptions = {},
	) {
		const tenant = normalizeTenant(tenantId);
		if (!Array.isArray(input?.metrics) || input.metrics.length === 0)
			throw new ApiError(
				"VALIDATION_FAILED",
				"metrics must be a non-empty array",
				400,
			);
		const confidence =
			input.confidence === undefined
				? 0.8
				: assertValidNumber(input.confidence, "confidence", {
						min: 0,
						max: 1,
					});
		const updated = [];
		const unmatched: string[] = [];
		for (const metric of input.metrics) {
			const key = assertNonEmptyString(metric?.metricKey, "metricKey");
			const value = assertValidNumber(metric?.value, `metrics.${key}`);
			const krs = this.store
				.listKeyResults(tenant)
				.filter((kr) => kr.metricKey === key);
			if (!krs.length) {
				unmatched.push(key);
				continue;
			}
			for (const kr of krs) {
				const checkIn = this.recordCheckIn(
					tenant,
					kr.id,
					{ value, confidence, note: `Auto-updated from KPI ${key}` },
					options,
				);
				updated.push({
					keyResultId: kr.id,
					metricKey: key,
					value,
					progress: keyResultProgress({ ...kr, currentValue: value }),
					checkInId: checkIn.id,
				});
			}
		}
		return { syncedAt: Date.now(), updated, unmatched };
	}

	/** Simulate revenue/expense scenarios by % change without writing data. */
	simulateScenario(
		_tenantId: string,
		input: {
			baseRevenue: number;
			baseCost: number;
			scenarios: {
				name: string;
				revenueChangePct: number;
				costChangePct: number;
			}[];
		},
	) {
		const baseRevenue = assertValidNumber(
			input?.baseRevenue,
			"baseRevenue",
			{ min: 0 },
		);
		const baseCost = assertValidNumber(input?.baseCost, "baseCost", {
			min: 0,
		});
		if (!Array.isArray(input.scenarios) || !input.scenarios.length)
			throw new ApiError(
				"VALIDATION_FAILED",
				"scenarios must be a non-empty array",
				400,
			);
		const round = (n: number) => Math.round(n);
		const scenarios = input.scenarios.map((sc) => {
			const revenue = round(
				baseRevenue *
					(1 +
						assertValidNumber(
							sc?.revenueChangePct,
							"revenueChangePct",
							{ min: -100 },
						) /
							100),
			);
			const cost = round(
				baseCost *
					(1 +
						assertValidNumber(sc?.costChangePct, "costChangePct", {
							min: -100,
						}) /
							100),
			);
			const profit = revenue - cost;
			return {
				name: assertNonEmptyString(sc?.name, "name"),
				revenue,
				cost,
				profit,
				marginPct:
					revenue > 0
						? Math.round((profit / revenue) * 10000) / 100
						: 0,
				profitDeltaVsBase: profit - (baseRevenue - baseCost),
			};
		});
		return {
			base: {
				revenue: baseRevenue,
				cost: baseCost,
				profit: baseRevenue - baseCost,
			},
			scenarios: scenarios.sort((a, b) => b.profit - a.profit),
		};
	}

	/** Track decisions to verification: status + current KR value vs snapshot. */
	decisionVerificationBoard(
		tenantId: string,
		input: { cycleId?: string } = {},
	) {
		const tenant = normalizeTenant(tenantId);
		const rows = this.store
			.listDecisions(tenant)
			.filter((d) => !input.cycleId || d.reviewCycle === input.cycleId)
			.map((d, index) => ({ d, index }))
			.sort((a, b) => b.d.createdAt - a.d.createdAt || b.index - a.index)
			.map(({ d }) => d)
			.map((d) => {
				const kr = d.keyResultId
					? this.store.findKeyResult(tenant, d.keyResultId)
					: undefined;
				return {
					decisionId: d.id,
					title: d.title,
					status: d.status,
					outcome: d.outcome,
					reviewCycle: d.reviewCycle,
					ownerId: d.ownerId,
					needsVerification: d.status === "open",
					targetSnapshot: d.targetSnapshot,
					currentValue: kr?.currentValue,
					target: kr?.target,
					progress: kr ? keyResultProgress(kr) : undefined,
					followUpDecisionId: d.followUpDecisionId,
					reviewedAt: d.reviewedAt,
				};
			});
		return {
			generatedAt: Date.now(),
			total: rows.length,
			awaitingVerification: rows.filter((r) => r.needsVerification)
				.length,
			rows,
		};
	}

	private snapshot(entity: object): Record<string, unknown> {
		const {
			tenantId: _t,
			createdAt: _c,
			updatedAt: _u,
			...rest
		} = entity as Record<string, unknown>;
		return rest;
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "strategy-okr",
			objectId,
			module: "strategy-okr",
			result,
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
