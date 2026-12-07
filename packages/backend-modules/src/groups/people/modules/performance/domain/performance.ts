/**
 * Performance domain model (PERF): review cycles, per-employee goals
 * and KPIs, self + manager assessments, and a weighted final score
 * mapped to a rating band.
 *
 * Scoring model (documented, deliberately simple): when the review
 * carries per-goal scores, the goal score is the weight-averaged goal
 * result; the final score blends goals 70% with the manager's overall
 * score 30%. Without goal scores the manager score is the final score.
 * The self-assessment is recorded for the conversation but never counts
 * into the final score. Rating bands are configurable thresholds:
 * >= 90 outstanding, >= 75 good, >= 60 meets expectations, below that
 * needs improvement.
 */

export type ReviewCycleStatus = "draft" | "open" | "closed";

export interface ReviewCycle {
	id: string;
	tenantId: string;
	name: string;
	/** Free-form period label, e.g. '2026-Q4' or '2026'. */
	period: string;
	status: ReviewCycleStatus;
	startsAt?: number;
	endsAt?: number;
	createdAt: number;
	updatedAt: number;
}

export interface PerformanceGoal {
	id: string;
	tenantId: string;
	cycleId: string;
	/** HRM employee id the goal belongs to. */
	employeeId: string;
	title: string;
	description?: string;
	/** Relative weight inside the cycle (weights are normalised). */
	weight: number;
	target?: string;
	createdAt: number;
	updatedAt: number;
}

export interface GoalScore {
	goalId: string;
	/** 0..100. */
	score: number;
}

export type PerformanceRating =
	"outstanding" | "good" | "meets" | "needs-improvement";

export interface RatingThresholds {
	outstanding: number;
	good: number;
	meets: number;
}

export const DEFAULT_RATING_THRESHOLDS: RatingThresholds = {
	outstanding: 90,
	good: 75,
	meets: 60,
};

export function ratingFor(
	score: number,
	thresholds: RatingThresholds = DEFAULT_RATING_THRESHOLDS,
): PerformanceRating {
	if (score >= thresholds.outstanding) return "outstanding";
	if (score >= thresholds.good) return "good";
	if (score >= thresholds.meets) return "meets";
	return "needs-improvement";
}

export type ReviewStatus =
	"draft" | "self-submitted" | "manager-submitted" | "completed";

export interface PerformanceReview {
	id: string;
	tenantId: string;
	cycleId: string;
	employeeId: string;
	reviewerId?: string;
	status: ReviewStatus;
	/** 0..100; recorded, never counted into the final score. */
	selfScore?: number;
	selfGoalScores: GoalScore[];
	selfComment?: string;
	/** 0..100 overall manager score. */
	managerScore?: number;
	managerGoalScores: GoalScore[];
	managerComment?: string;
	/** Weighted final score (0..100, one decimal) once completed. */
	finalScore?: number;
	rating?: PerformanceRating;
	completedAt?: number;
	createdAt: number;
	updatedAt: number;
}

/**
 * Phase-2 (Batch 1) — sales commissions, the performance side of the
 * sales→payroll spine. A commission rule prices a completed POS order
 * as a percentage of its total; category-scoped rules exist for the
 * catalog dimension, but the order-completed payload carries no
 * category, so only unscoped rules match at accrual time (documented,
 * deterministic). The first matching active rule (oldest first) wins.
 */
export interface CommissionRule {
	id: string;
	tenantId: string;
	name: string;
	/** Percent of the order total, 0..100 (fractions allowed). */
	ratePercent: number;
	/** Catalog category the rule is scoped to; absent = all sales. */
	categoryId?: string;
	/** Orders below this total (VND) accrue nothing under the rule. */
	minOrderTotal?: number;
	active: boolean;
	createdAt: number;
	updatedAt: number;
}

export type CommissionAccrualStatus = "accrued" | "included-in-payroll";

/**
 * One accrued commission, created from a pos.order-completed event.
 * Idempotent by order id: a redelivered event returns the original
 * accrual. Payroll inclusion flips the status exactly once.
 */
export interface CommissionAccrual {
	id: string;
	tenantId: string;
	/** HRM employee id of the salesperson (GAP-19). */
	salespersonId: string;
	orderId: string;
	ruleId?: string;
	ratePercent: number;
	/** Order total the commission was priced on (VND). */
	orderTotal: number;
	/** Commission amount (VND). */
	amount: number;
	/** 'YYYY-MM' of the sale — the payroll period it belongs to. */
	period: string;
	status: CommissionAccrualStatus;
	/** Payroll run that pulled this accrual in, once included. */
	payrollRunId?: string;
	createdAt: number;
	updatedAt: number;
}

/** Aggregated sales KPI for one salesperson, from their accruals. */
export interface SalesKpi {
	salespersonId: string;
	/** 'YYYY-MM' filter applied, or null for all periods. */
	period: string | null;
	orderCount: number;
	/** Sum of order totals the accruals were priced on (VND). */
	grossSales: number;
	/** Sum of all commission amounts (VND). */
	commissionTotal: number;
	/** Commission still waiting for a payroll run (VND). */
	commissionPending: number;
	/** Commission already pulled into payroll (VND). */
	commissionIncluded: number;
}

/** 'YYYY-MM' of an epoch-milliseconds instant (UTC, like HRM dates). */
export function periodOfSale(occurredAt: number): string {
	return new Date(occurredAt).toISOString().slice(0, 7);
}

/**
 * Blends goal scores (weight-averaged over the cycle goals) 70% with
 * the manager's overall score 30%. Returns undefined when there is
 * nothing to score yet.
 */
export function computeFinalScore(input: {
	goals: PerformanceGoal[];
	goalScores: GoalScore[];
	managerScore?: number;
}): number | undefined {
	let goalScore: number | undefined;
	if (input.goalScores.length > 0) {
		let weighted = 0;
		let weights = 0;
		for (const goal of input.goals) {
			const scored = input.goalScores.find(
				(entry) => entry.goalId === goal.id,
			);
			if (!scored) continue;
			weighted += scored.score * goal.weight;
			weights += goal.weight;
		}
		if (weights > 0) goalScore = weighted / weights;
	}
	let final: number | undefined;
	if (goalScore !== undefined && input.managerScore !== undefined) {
		final = goalScore * 0.7 + input.managerScore * 0.3;
	} else if (goalScore !== undefined) {
		final = goalScore;
	} else {
		final = input.managerScore;
	}
	return final === undefined ? undefined : Math.round(final * 10) / 10;
}
