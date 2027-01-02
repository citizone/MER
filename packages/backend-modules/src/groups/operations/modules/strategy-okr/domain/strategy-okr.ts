/**
 * Strategy & OKR domain model (STR). The module owns objectives,
 * key results, check-ins, initiatives and the executive decision
 * log; it never owns the figures behind a key result — a KR either
 * tracks a metric key from the shared dictionary (reporting-alerts /
 * BI own the computation) or a manually evidenced value, and only
 * references projects, tasks and campaigns of other modules by id.
 *
 * Progress is a pure, deterministic function of baseline, target and
 * current value, honouring the KR direction: for "increase" the value
 * climbs from baseline to target, for "decrease" it falls. Target
 * changes are versioned: every change keeps the previous target, the
 * new target and the reason, and every check-in snapshots the target
 * in force when it was recorded (STR-03), so a mid-cycle target
 * change never rewrites history.
 */
import { roundTo } from "@mer/backend-platform/src/core";

export type OkrDirection = "increase" | "decrease";

export type ObjectiveStatus = "draft" | "active" | "closed";

export interface OkrObjective {
	id: string;
	tenantId: string;
	/** Planning cycle the objective belongs to, e.g. "2026-Q1". */
	cycleId: string;
	title: string;
	description?: string;
	/** Accountable owner (user id from user-accounts, referenced by id). */
	ownerId: string;
	/** Alignment link: the parent objective this one cascades from. */
	parentObjectiveId?: string;
	/** Unit of the allocation figure (e.g. "VND", "orders"). */
	unit?: string;
	direction: OkrDirection;
	/** Rollup weight of this objective inside its cycle (default 1). */
	weight: number;
	/**
	 * Total target handed to this objective for cascade allocation
	 * (STR-02): children declare their share in `allocationTarget` and
	 * the unallocated remainder stays visible on the parent.
	 */
	allocationTarget?: number;
	status: ObjectiveStatus;
	createdAt: number;
	updatedAt: number;
}

export interface TargetChange {
	/** Target in force after this change (the initial target is entry 0). */
	target: number;
	reason: string;
	changedBy?: string;
	changedAt: number;
}

export interface KeyResult {
	id: string;
	tenantId: string;
	objectiveId: string;
	title: string;
	/** Shared metric dictionary key when the KR is measured by a KPI. */
	metricKey?: string;
	unit: string;
	direction: OkrDirection;
	baseline: number;
	target: number;
	currentValue: number;
	/** Rollup weight inside the objective (default 1). */
	weight: number;
	/** Versioned target history, oldest first (STR-03). */
	targetHistory: TargetChange[];
	createdAt: number;
	updatedAt: number;
}

export interface OkrCheckIn {
	id: string;
	tenantId: string;
	keyResultId: string;
	/** The KR value evidenced by this check-in. */
	value: number;
	/** Confidence 0..1 that the cycle target will be met. */
	confidence: number;
	note?: string;
	blocker?: string;
	/** Target in force at check-in time (snapshot, never rewritten). */
	targetAtTime: number;
	recordedBy?: string;
	createdAt: number;
}

export type InitiativeStatus = "planned" | "in-progress" | "done" | "dropped";

export interface OkrInitiative {
	id: string;
	tenantId: string;
	objectiveId: string;
	title: string;
	ownerId: string;
	status: InitiativeStatus;
	/** Source objects stay in their owning modules; only ids are kept. */
	linkedProjectId?: string;
	linkedTaskId?: string;
	linkedCampaignId?: string;
	createdAt: number;
	updatedAt: number;
}

export type DecisionStatus = "open" | "continued" | "adjusted" | "stopped";

export type DecisionOutcome = "achieved" | "missed";

export interface DecisionRecord {
	id: string;
	tenantId: string;
	title: string;
	/** What the decision is measured against: a KR and/or a KPI metric. */
	keyResultId?: string;
	kpiMetric?: string;
	/** Baseline/target snapshot taken when the decision was made. */
	targetSnapshot?: number;
	hypothesis?: string;
	evidenceSource?: string;
	ownerId: string;
	/** Review cycle at which the outcome is checked, e.g. "2026-Q2". */
	reviewCycle: string;
	status: DecisionStatus;
	outcome?: DecisionOutcome;
	/** Set when this decision follows up an earlier missed decision. */
	previousDecisionId?: string;
	/** Set on the earlier decision when a follow-up is spawned. */
	followUpDecisionId?: string;
	createdAt: number;
	updatedAt: number;
	reviewedAt?: number;
}

function clamp01(value: number): number {
	if (value < 0) return 0;
	if (value > 1) return 1;
	return value;
}

function round4(value: number): number {
	return roundTo(value, 4);
}

/**
 * Deterministic KR progress in [0, 1]. Degenerate ranges
 * (target == baseline) resolve to 1 once the value reaches the
 * target in the KR's direction, else 0.
 */
export function keyResultProgress(keyResult: KeyResult): number {
	const { baseline, target, currentValue, direction } = keyResult;
	if (direction === "increase") {
		const span = target - baseline;
		if (span <= 0) return currentValue >= target ? 1 : 0;
		return round4(clamp01((currentValue - baseline) / span));
	}
	const span = baseline - target;
	if (span <= 0) return currentValue <= target ? 1 : 0;
	return round4(clamp01((baseline - currentValue) / span));
}

/** Weighted rollup of KR progress into one objective progress figure. */
export function objectiveProgress(keyResults: readonly KeyResult[]): number {
	if (keyResults.length === 0) return 0;
	let weighted = 0;
	let weights = 0;
	for (const keyResult of keyResults) {
		weighted += keyResultProgress(keyResult) * keyResult.weight;
		weights += keyResult.weight;
	}
	if (weights <= 0) return 0;
	return round4(weighted / weights);
}
