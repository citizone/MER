import { randomUUID } from "node:crypto";
import {
    ApiError,
    assertNonEmptyString,
    createCorrelationId,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { HrmPayrollService } from "../../hrm-payroll/application/hrm-payroll.service";
import {
    DEFAULT_RATING_THRESHOLDS,
    computeFinalScore,
    ratingFor,
} from "../domain/performance";
import type {
    GoalScore,
    PerformanceGoal,
    PerformanceReview,
    RatingThresholds,
    ReviewCycle,
} from "../domain/performance";
import type { PerformanceStore } from "./performance-store";

export interface PerformanceServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
    /** When present, goals and reviews validate the HRM employee. */
    hrm?: HrmPayrollService;
    thresholds?: RatingThresholds;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /** When false, the orchestrating caller owns audit + event emission. */
    emitSideEffects?: boolean;
}

function normalizeTenant(tenantId: string): string {
    return tenantId.trim().toLowerCase();
}

function assertScore(value: unknown, field: string): number {
    if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        value < 0 ||
        value > 100
    ) {
        throw new ApiError(
            "INVALID_SCORE",
            `${field} must be a number between 0 and 100`,
            400,
        );
    }
    return value;
}

function assertGoalScores(
    store: PerformanceStore,
    tenantId: string,
    cycleId: string,
    scores: GoalScore[],
): GoalScore[] {
    return scores.map((entry) => {
        const goal = store.findGoal(tenantId, entry.goalId);
        if (!goal || goal.cycleId !== cycleId) {
            throw new ApiError(
                "GOAL_NOT_IN_CYCLE",
                `Goal is not part of this cycle: ${entry.goalId}`,
                400,
            );
        }
        return {
            goalId: entry.goalId,
            score: assertScore(entry.score, "goal score"),
        };
    });
}

/**
 * Performance application service (PERF). Owns review cycles, goals
 * and reviews. Employees are HRM master data — when the HRM service is
 * wired in, goals and reviews for unknown employees are rejected.
 * Completing a review freezes the weighted final score and its rating
 * band and publishes `perf.review-completed` with a stable event id.
 */
export class PerformanceService {
    private readonly thresholds: RatingThresholds;

    constructor(
        private readonly store: PerformanceStore,
        private readonly deps: PerformanceServiceDeps = {},
    ) {
        this.thresholds = deps.thresholds ?? DEFAULT_RATING_THRESHOLDS;
    }

    // ── Cycles ──────────────────────────────────────────────────────────

    createCycle(
        tenantId: string,
        input: {
            name: string;
            period: string;
            startsAt?: number;
            endsAt?: number;
        },
        options: CallOptions = {},
    ): ReviewCycle {
        const now = Date.now();
        const cycle: ReviewCycle = {
            id: randomUUID(),
            tenantId: normalizeTenant(tenantId),
            name: assertNonEmptyString(input.name, "name"),
            period: assertNonEmptyString(input.period, "period"),
            status: "draft",
            startsAt: input.startsAt,
            endsAt: input.endsAt,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertCycle(cycle);
        this.audit(
            options,
            cycle.tenantId,
            "performance.cycle-created",
            "review-cycle",
            cycle.id,
            {
                name: cycle.name,
                period: cycle.period,
            },
        );
        return cycle;
    }

    getCycle(tenantId: string, cycleId: string): ReviewCycle {
        const cycle = this.store.findCycle(tenantId, cycleId);
        if (!cycle)
            throw new ApiError(
                "REVIEW_CYCLE_NOT_FOUND",
                "Review cycle not found",
                404,
            );
        return cycle;
    }

    listCycles(tenantId: string): ReviewCycle[] {
        return this.store
            .listCycles(tenantId)
            .sort((a, b) => b.createdAt - a.createdAt);
    }

    openCycle(tenantId: string, cycleId: string): ReviewCycle {
        const cycle = this.getCycle(tenantId, cycleId);
        if (cycle.status === "closed") {
            throw new ApiError(
                "REVIEW_CYCLE_CLOSED",
                "A closed cycle cannot be reopened",
                409,
            );
        }
        const updated: ReviewCycle = {
            ...cycle,
            status: "open",
            updatedAt: Date.now(),
        };
        this.store.updateCycle(updated);
        return updated;
    }

    closeCycle(tenantId: string, cycleId: string): ReviewCycle {
        const cycle = this.getCycle(tenantId, cycleId);
        if (cycle.status === "closed") return cycle;
        const updated: ReviewCycle = {
            ...cycle,
            status: "closed",
            updatedAt: Date.now(),
        };
        this.store.updateCycle(updated);
        return updated;
    }

    // ── Goals ───────────────────────────────────────────────────────────

    addGoal(
        tenantId: string,
        input: {
            cycleId: string;
            employeeId: string;
            title: string;
            description?: string;
            weight?: number;
            target?: string;
        },
        options: CallOptions = {},
    ): PerformanceGoal {
        const cycle = this.getCycle(tenantId, input.cycleId);
        if (cycle.status === "closed") {
            throw new ApiError(
                "REVIEW_CYCLE_CLOSED",
                "Goals cannot be added to a closed cycle",
                409,
            );
        }
        this.assertEmployee(tenantId, input.employeeId);
        const weight = input.weight ?? 1;
        if (
            typeof weight !== "number" ||
            !Number.isFinite(weight) ||
            weight <= 0
        ) {
            throw new ApiError(
                "INVALID_GOAL_WEIGHT",
                "weight must be a positive number",
                400,
            );
        }
        const now = Date.now();
        const goal: PerformanceGoal = {
            id: randomUUID(),
            tenantId: normalizeTenant(tenantId),
            cycleId: cycle.id,
            employeeId: input.employeeId,
            title: assertNonEmptyString(input.title, "title"),
            description: input.description,
            weight,
            target: input.target,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertGoal(goal);
        this.audit(
            options,
            goal.tenantId,
            "performance.goal-added",
            "performance-goal",
            goal.id,
            {
                cycleId: goal.cycleId,
                employeeId: goal.employeeId,
                weight: goal.weight,
            },
        );
        return goal;
    }

    getGoal(tenantId: string, goalId: string): PerformanceGoal {
        const goal = this.store.findGoal(tenantId, goalId);
        if (!goal)
            throw new ApiError(
                "GOAL_NOT_FOUND",
                "Performance goal not found",
                404,
            );
        return goal;
    }

    listGoals(
        tenantId: string,
        filter: { cycleId?: string; employeeId?: string } = {},
    ): PerformanceGoal[] {
        return this.store
            .listGoals(tenantId)
            .filter((goal) => {
                if (
                    filter.cycleId !== undefined &&
                    goal.cycleId !== filter.cycleId
                )
                    return false;
                if (
                    filter.employeeId !== undefined &&
                    goal.employeeId !== filter.employeeId
                )
                    return false;
                return true;
            })
            .sort((a, b) => a.createdAt - b.createdAt);
    }

    // ── Reviews ─────────────────────────────────────────────────────────

    createReview(
        tenantId: string,
        input: { cycleId: string; employeeId: string; reviewerId?: string },
        options: CallOptions = {},
    ): PerformanceReview {
        const cycle = this.getCycle(tenantId, input.cycleId);
        if (cycle.status === "closed") {
            throw new ApiError(
                "REVIEW_CYCLE_CLOSED",
                "Reviews cannot be created in a closed cycle",
                409,
            );
        }
        this.assertEmployee(tenantId, input.employeeId);
        const existing = this.store
            .listReviews(tenantId)
            .find(
                (review) =>
                    review.cycleId === cycle.id &&
                    review.employeeId === input.employeeId,
            );
        if (existing) {
            throw new ApiError(
                "REVIEW_ALREADY_EXISTS",
                "Employee already has a review in this cycle",
                409,
                {
                    reviewId: existing.id,
                },
            );
        }
        const now = Date.now();
        const review: PerformanceReview = {
            id: randomUUID(),
            tenantId: normalizeTenant(tenantId),
            cycleId: cycle.id,
            employeeId: input.employeeId,
            reviewerId: input.reviewerId,
            status: "draft",
            selfGoalScores: [],
            managerGoalScores: [],
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertReview(review);
        this.audit(
            options,
            review.tenantId,
            "performance.review-created",
            "performance-review",
            review.id,
            {
                cycleId: review.cycleId,
                employeeId: review.employeeId,
            },
        );
        return review;
    }

    getReview(tenantId: string, reviewId: string): PerformanceReview {
        const review = this.store.findReview(tenantId, reviewId);
        if (!review)
            throw new ApiError(
                "REVIEW_NOT_FOUND",
                "Performance review not found",
                404,
            );
        return review;
    }

    listReviews(
        tenantId: string,
        filter: {
            cycleId?: string;
            employeeId?: string;
            status?: PerformanceReview["status"];
        } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<PerformanceReview> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listReviews(tenantId)
            .filter((review) => {
                if (
                    filter.cycleId !== undefined &&
                    review.cycleId !== filter.cycleId
                )
                    return false;
                if (
                    filter.employeeId !== undefined &&
                    review.employeeId !== filter.employeeId
                )
                    return false;
                if (
                    filter.status !== undefined &&
                    review.status !== filter.status
                )
                    return false;
                return true;
            })
            .sort((a, b) => b.createdAt - a.createdAt);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    submitSelfAssessment(
        tenantId: string,
        reviewId: string,
        input: { score?: number; goalScores?: GoalScore[]; comment?: string },
        options: CallOptions = {},
    ): PerformanceReview {
        const review = this.getReview(tenantId, reviewId);
        this.assertNotCompleted(review);
        const updated: PerformanceReview = {
            ...review,
            selfScore:
                input.score !== undefined
                    ? assertScore(input.score, "selfScore")
                    : review.selfScore,
            selfGoalScores:
                input.goalScores !== undefined
                    ? assertGoalScores(
                          this.store,
                          tenantId,
                          review.cycleId,
                          input.goalScores,
                      )
                    : review.selfGoalScores,
            selfComment: input.comment ?? review.selfComment,
            status:
                review.status === "draft" ? "self-submitted" : review.status,
            updatedAt: Date.now(),
        };
        this.store.updateReview(updated);
        return updated;
    }

    submitManagerReview(
        tenantId: string,
        reviewId: string,
        input: {
            score?: number;
            goalScores?: GoalScore[];
            comment?: string;
            reviewerId?: string;
        },
        options: CallOptions = {},
    ): PerformanceReview {
        const review = this.getReview(tenantId, reviewId);
        this.assertNotCompleted(review);
        const updated: PerformanceReview = {
            ...review,
            managerScore:
                input.score !== undefined
                    ? assertScore(input.score, "managerScore")
                    : review.managerScore,
            managerGoalScores:
                input.goalScores !== undefined
                    ? assertGoalScores(
                          this.store,
                          tenantId,
                          review.cycleId,
                          input.goalScores,
                      )
                    : review.managerGoalScores,
            managerComment: input.comment ?? review.managerComment,
            reviewerId: input.reviewerId ?? review.reviewerId,
            status: "manager-submitted",
            updatedAt: Date.now(),
        };
        this.store.updateReview(updated);
        this.audit(
            options,
            updated.tenantId,
            "performance.manager-review-submitted",
            "performance-review",
            updated.id,
            {
                employeeId: updated.employeeId,
                managerScore: updated.managerScore,
            },
        );
        return updated;
    }

    /**
     * Freezes the review: computes the weighted final score (goals 70% /
     * manager 30% when both exist), derives the rating band and publishes
     * `perf.review-completed`. Completing twice is rejected — a completed
     * review is a historical record.
     */
    completeReview(
        tenantId: string,
        reviewId: string,
        options: CallOptions = {},
    ): PerformanceReview {
        const review = this.getReview(tenantId, reviewId);
        if (review.status === "completed") {
            throw new ApiError(
                "REVIEW_ALREADY_COMPLETED",
                "Performance review was already completed",
                409,
            );
        }
        const goals = this.listGoals(tenantId, {
            cycleId: review.cycleId,
            employeeId: review.employeeId,
        });
        const finalScore = computeFinalScore({
            goals,
            goalScores: review.managerGoalScores,
            managerScore: review.managerScore,
        });
        if (finalScore === undefined) {
            throw new ApiError(
                "REVIEW_NOT_SCORED",
                "A manager score or goal scores are required before completion",
                409,
            );
        }
        const rating = ratingFor(finalScore, this.thresholds);
        const updated: PerformanceReview = {
            ...review,
            status: "completed",
            finalScore,
            rating,
            completedAt: Date.now(),
            updatedAt: Date.now(),
        };
        this.store.updateReview(updated);
        const correlationId = options.correlationId ?? createCorrelationId();
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: updated.tenantId,
                actorId: options.actorId ?? "system",
                action: "performance.review-completed",
                objectType: "performance-review",
                objectId: updated.id,
                correlationId,
                after: { employeeId: updated.employeeId, finalScore, rating },
            });
            this.deps.outbox?.append({
                eventId: `perf.review-completed:${updated.id}`,
                type: "perf.review-completed",
                tenantId: updated.tenantId,
                correlationId,
                actorId: options.actorId,
                payload: {
                    reviewId: updated.id,
                    cycleId: updated.cycleId,
                    employeeId: updated.employeeId,
                    score: finalScore,
                    rating,
                },
            });
        }
        return updated;
    }

    /** Completed reviews of one employee, newest first — the history view. */
    getEmployeeHistory(
        tenantId: string,
        employeeId: string,
    ): PerformanceReview[] {
        this.assertEmployee(tenantId, employeeId);
        return this.store
            .listReviews(tenantId)
            .filter(
                (review) =>
                    review.employeeId === employeeId &&
                    review.status === "completed",
            )
            .sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));
    }

    // ── Internals ───────────────────────────────────────────────────────

    private assertEmployee(tenantId: string, employeeId: string): void {
        if (this.deps.hrm) this.deps.hrm.getEmployee(tenantId, employeeId);
    }

    private assertNotCompleted(review: PerformanceReview): void {
        if (review.status === "completed") {
            throw new ApiError(
                "REVIEW_ALREADY_COMPLETED",
                "A completed review can no longer be edited",
                409,
            );
        }
    }

    private audit(
        options: CallOptions,
        tenantId: string,
        action: string,
        objectType: string,
        objectId: string,
        after: Record<string, unknown>,
    ): void {
        if (options.emitSideEffects === false) return;
        this.deps.audit?.append({
            tenantId,
            actorId: options.actorId ?? "system",
            action,
            objectType,
            objectId,
            correlationId: options.correlationId,
            after,
        });
    }
}
