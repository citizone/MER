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
