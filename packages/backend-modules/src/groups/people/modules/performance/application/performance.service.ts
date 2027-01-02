import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertEnum,
	assertNonEmptyString,
	assertNumber,
	assertString,
	createCorrelationId,
	getAuditContext,
	paginate,
	parsePageQuery,
	percentOf,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { HrmPayrollService } from "../../hrm-payroll/application/hrm-payroll.service";
import {
	DEFAULT_RATING_THRESHOLDS,
	computeFinalScore,
	periodOfSale,
	ratingFor,
} from "../domain/performance";
import type {
	CommissionAccrual,
	CommissionRule,
	EmployeeKpiSummary,
	GoalScore,
	ImprovementPlan,
	PerformanceAlert,
	PerformanceAlertReason,
	PerformanceGoal,
	PerformanceReview,
	QuickAssessment,
	RatingThresholds,
	ReviewCycle,
	SalesKpi,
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

/** PERF-UP26: lightweight assessment input. */
export interface QuickAssessmentInput {
	employeeId: string;
	reviewerId?: string;
	score: number;
	strengths?: string;
	concerns?: string;
}

/** PERF-UP26: improvement plan input. */
export interface ImprovementPlanInput {
	employeeId: string;
	reviewId?: string;
	title: string;
	reason: string;
	actions: { title: string; dueAt?: number }[];
	createdBy?: string;
	dueAt?: number;
}

/** PERF-UP26: improvement plan check-in input. */
export interface ImprovementCheckInInput {
	note: string;
	progressPercent: number;
	completedActionIds?: string[];
	by?: string;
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

function assertRatePercent(value: unknown): number {
	if (
		typeof value !== "number" ||
		!Number.isFinite(value) ||
		value < 0 ||
		value > 100
	) {
		throw new ApiError(
			"INVALID_RATE",
			"ratePercent must be a number between 0 and 100",
			400,
		);
	}
	return value;
}

function assertMoneyAmount(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
		throw new ApiError(
			"INVALID_AMOUNT",
			`${field} must be a non-negative integer amount (VND)`,
			400,
		);
	}
	return value;
}

function assertOptionalText(
	value: unknown,
	field: string,
): string | undefined {
	if (value === undefined || value === null || value === "") return undefined;
	return assertNonEmptyString(value as string, field);
}

function assertOptionalEpoch(
	value: unknown,
	field: string,
): number | undefined {
	if (value === undefined || value === null) return undefined;
	if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
		throw new ApiError(
			"INVALID_TIMESTAMP",
			`${field} must be a non-negative epoch-ms number`,
			400,
		);
	}
	return value;
}

function assertGoalScores(
	store: PerformanceStore,
	tenantId: string,
	cycleId: string,
	employeeId: string,
	scores: GoalScore[],
): GoalScore[] {
	if (!Array.isArray(scores)) {
		throw new ApiError(
			"INVALID_GOAL_SCORES",
			"goalScores must be an array of { goalId, score }",
			400,
		);
	}
	const seen = new Set<string>();
	return scores.map((entry) => {
		if (!entry || typeof entry !== "object") {
			throw new ApiError(
				"INVALID_GOAL_SCORES",
				"Each goal score must be an object",
				400,
			);
		}
		if (seen.has(entry.goalId)) {
			throw new ApiError(
				"INVALID_GOAL_SCORES",
				`Duplicate goal score for goal: ${entry.goalId}`,
				400,
			);
		}
		seen.add(entry.goalId);
		const goal = store.findGoal(tenantId, entry.goalId);
		if (!goal || goal.cycleId !== cycleId || goal.employeeId !== employeeId) {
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

/** PERF-UP26: 'YYYY-MM' period guard for KPI/alert queries. */
function assertPeriod(period: string): void {
	if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
		throw new ApiError(
			"INVALID_PERIOD",
			"period must look like 'YYYY-MM'",
			400,
		);
	}
}

/** PERF-UP26: the 'YYYY-MM' month before the given one. */
function previousPeriod(period: string): string {
	const [year, month] = period.split("-").map(Number);
	const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 2, 1));
	return date.toISOString().slice(0, 7);
}

/**
 * PERF-UP26: completed reviews of one employee, newest first.
 * Insertion order breaks completedAt ties (two reviews can complete
 * inside the same millisecond in tests and batch jobs).
 */
function completedReviewsOf(
	store: PerformanceStore,
	tenantId: string,
	employeeId: string,
): PerformanceReview[] {
	return store
		.listReviews(tenantId)
		.map((review, index) => ({ review, index }))
		.filter(
			({ review }) =>
				review.employeeId === employeeId &&
				review.status === "completed" &&
				review.finalScore !== undefined,
		)
		.sort(
			(a, b) =>
				(b.review.completedAt ?? 0) - (a.review.completedAt ?? 0) ||
				b.index - a.index,
		)
		.map(({ review }) => review);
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
		// Sales→payroll spine: HRM pulls accrued commissions into a
		// payroll run through these hooks, so the payroll service never
		// reaches into the performance store directly.
		deps.hrm?.setCommissionHooks({
			listAccrued: (tenantId, period) =>
				this.listAccruedCommissions(tenantId, period).map(
					(accrual) => ({
						accrualId: accrual.id,
						employeeId: accrual.salespersonId,
						amount: accrual.amount,
					}),
				),
			markIncluded: (tenantId, accrualIds, payrollRunId) =>
				this.markCommissionsIncluded(
					tenantId,
					accrualIds,
					payrollRunId,
				),
		});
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
		const startsAt = assertOptionalEpoch(input?.startsAt, "startsAt");
		const endsAt = assertOptionalEpoch(input?.endsAt, "endsAt");
		if (startsAt !== undefined && endsAt !== undefined && endsAt < startsAt) {
			throw new ApiError(
				"INVALID_CYCLE_RANGE",
				"endsAt must not precede startsAt",
				400,
			);
		}
		const now = Date.now();
		const cycle: ReviewCycle = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			name: assertNonEmptyString(input?.name, "name"),
			period: assertNonEmptyString(input?.period, "period"),
			status: "draft",
			startsAt,
			endsAt,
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
		if (cycle.status !== "open") {
			this.audit(
				{},
				updated.tenantId,
				"performance.cycle-opened",
				"review-cycle",
				updated.id,
				{ status: updated.status },
				{ status: cycle.status },
			);
		}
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
		this.audit(
			{},
			updated.tenantId,
			"performance.cycle-closed",
			"review-cycle",
			updated.id,
			{ status: updated.status },
			{ status: cycle.status },
		);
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
			description: assertOptionalText(input.description, "description"),
			weight,
			target: assertOptionalText(input.target, "target"),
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
			.sort((a, b) => b.createdAt - a.createdAt);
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
			reviewerId: assertOptionalText(input.reviewerId, "reviewerId"),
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
				input?.score !== undefined
					? assertScore(input.score, "selfScore")
					: review.selfScore,
			selfGoalScores:
				input?.goalScores !== undefined
					? assertGoalScores(
							this.store,
							tenantId,
							review.cycleId,
							review.employeeId,
							input.goalScores,
						)
					: review.selfGoalScores,
			selfComment:
				input?.comment !== undefined
					? assertOptionalText(input.comment, "comment")
					: review.selfComment,
			status:
				review.status === "draft" ? "self-submitted" : review.status,
			updatedAt: Date.now(),
		};
		this.store.updateReview(updated);
		this.audit(
			options,
			updated.tenantId,
			"performance.self-assessment-submitted",
			"performance-review",
			updated.id,
			this.reviewSnapshot(updated),
			this.reviewSnapshot(review),
		);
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
				input?.score !== undefined
					? assertScore(input.score, "managerScore")
					: review.managerScore,
			managerGoalScores:
				input?.goalScores !== undefined
					? assertGoalScores(
							this.store,
							tenantId,
							review.cycleId,
							review.employeeId,
							input.goalScores,
						)
					: review.managerGoalScores,
			managerComment:
				input?.comment !== undefined
					? assertOptionalText(input.comment, "comment")
					: review.managerComment,
			reviewerId:
				input?.reviewerId !== undefined
					? assertOptionalText(input.reviewerId, "reviewerId")
					: review.reviewerId,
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
			this.reviewSnapshot(review),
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

	// ── Commission rules (Phase-2 Batch 1) ──────────────────────────────

	createCommissionRule(
		tenantId: string,
		input: {
			name: string;
			ratePercent: number;
			categoryId?: string;
			minOrderTotal?: number;
		},
		options: CallOptions = {},
	): CommissionRule {
		const now = Date.now();
		const rule: CommissionRule = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			name: assertNonEmptyString(input.name, "name"),
			ratePercent: assertRatePercent(input.ratePercent),
			categoryId: assertOptionalText(input.categoryId, "categoryId"),
			minOrderTotal:
				input.minOrderTotal === undefined
					? undefined
					: assertMoneyAmount(input.minOrderTotal, "minOrderTotal"),
			active: true,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertCommissionRule(rule);
		this.audit(
			options,
			rule.tenantId,
			"performance.commission-rule-created",
			"commission-rule",
			rule.id,
			{ name: rule.name, ratePercent: rule.ratePercent },
		);
		return rule;
	}

	listCommissionRules(tenantId: string): CommissionRule[] {
		return this.store
			.listCommissionRules(tenantId)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	getCommissionRule(tenantId: string, ruleId: string): CommissionRule {
		const rule = this.store.findCommissionRule(tenantId, ruleId);
		if (!rule) {
			throw new ApiError(
				"COMMISSION_RULE_NOT_FOUND",
				"Commission rule not found",
				404,
			);
		}
		return rule;
	}

	updateCommissionRule(
		tenantId: string,
		ruleId: string,
		patch: {
			name?: string;
			ratePercent?: number;
			categoryId?: string;
			minOrderTotal?: number;
			active?: boolean;
		},
		options: CallOptions = {},
	): CommissionRule {
		const rule = this.getCommissionRule(tenantId, ruleId);
		const updated: CommissionRule = {
			...rule,
			name:
				patch.name === undefined
					? rule.name
					: assertNonEmptyString(patch.name, "name"),
			ratePercent:
				patch.ratePercent === undefined
					? rule.ratePercent
					: assertRatePercent(patch.ratePercent),
			categoryId:
				patch.categoryId === undefined
					? rule.categoryId
					: assertOptionalText(patch.categoryId, "categoryId"),
			minOrderTotal:
				patch.minOrderTotal === undefined
					? rule.minOrderTotal
					: assertMoneyAmount(patch.minOrderTotal, "minOrderTotal"),
			active:
				patch.active === undefined
					? rule.active
					: typeof patch.active === "boolean"
						? patch.active
						: (() => {
								throw new ApiError(
									"INVALID_ACTIVE",
									"active must be a boolean",
									400,
								);
							})(),
			updatedAt: Date.now(),
		};
		this.store.updateCommissionRule(updated);
		this.audit(
			options,
			updated.tenantId,
			"performance.commission-rule-updated",
			"commission-rule",
			updated.id,
			{
				ratePercent: updated.ratePercent,
				active: updated.active,
				categoryId: updated.categoryId ?? null,
				minOrderTotal: updated.minOrderTotal ?? null,
			},
			{
				ratePercent: rule.ratePercent,
				active: rule.active,
				categoryId: rule.categoryId ?? null,
				minOrderTotal: rule.minOrderTotal ?? null,
			},
		);
		return updated;
	}

	deleteCommissionRule(
		tenantId: string,
		ruleId: string,
		options: CallOptions = {},
	): CommissionRule {
		const rule = this.getCommissionRule(tenantId, ruleId);
		this.store.deleteCommissionRule(tenantId, ruleId);
		this.audit(
			options,
			rule.tenantId,
			"performance.commission-rule-deleted",
			"commission-rule",
			rule.id,
			{ name: rule.name, deleted: true },
			{
				name: rule.name,
				ratePercent: rule.ratePercent,
				active: rule.active,
			},
		);
		return rule;
	}

	// ── Commission accruals & sales KPI (Phase-2 Batch 1) ───────────────

	/**
	 * Accrues the commission for one completed POS order. Called from
	 * the POS checkout outbox handler; idempotent by order id (a
	 * redelivered event returns the original accrual). Returns
	 * undefined when nothing accrues: no matching active rule, a total
	 * below the rule floor, a zero amount, or — when HRM is wired — an
	 * unknown salesperson. A new accrual always publishes
	 * `performance.commission-accrued` on this module's outbox; the
	 * audit entry stays with the caller when it orchestrates
	 * (emitSideEffects=false), matching the batch-1 convention.
	 */
	accrueCommissionForOrder(
		tenantId: string,
		input: {
			orderId: string;
			salespersonId: string;
			total: number;
			occurredAt?: number;
		},
		options: CallOptions = {},
	): CommissionAccrual | undefined {
		const existing = this.store.findCommissionAccrualByOrder(
			tenantId,
			input.orderId,
		);
		if (existing) return existing;
		if (input.total <= 0) return undefined;
		if (this.deps.hrm) {
			try {
				this.deps.hrm.getEmployee(tenantId, input.salespersonId);
			} catch {
				return undefined;
			}
		}
		const rule = this.listCommissionRules(tenantId).find(
			(candidate) =>
				candidate.active &&
				candidate.categoryId === undefined &&
				(candidate.minOrderTotal === undefined ||
					input.total >= candidate.minOrderTotal),
		);
		if (!rule) return undefined;
		const amount = percentOf(input.total, rule.ratePercent);
		if (amount <= 0) return undefined;
		const now = Date.now();
		const accrual: CommissionAccrual = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			salespersonId: input.salespersonId,
			orderId: input.orderId,
			ruleId: rule.id,
			ratePercent: rule.ratePercent,
			orderTotal: input.total,
			amount,
			period: periodOfSale(input.occurredAt ?? now),
			status: "accrued",
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertCommissionAccrual(accrual);
		this.deps.outbox?.append({
			type: "performance.commission-accrued",
			tenantId: accrual.tenantId,
			correlationId: options.correlationId ?? createCorrelationId(),
			actorId: options.actorId,
			payload: {
				accrualId: accrual.id,
				salespersonId: accrual.salespersonId,
				orderId: accrual.orderId,
				amount: accrual.amount,
				ruleId: accrual.ruleId,
				period: accrual.period,
			},
		});
		this.audit(
			options,
			accrual.tenantId,
			"performance.commission-accrued",
			"commission-accrual",
			accrual.id,
			{
				salespersonId: accrual.salespersonId,
				orderId: accrual.orderId,
				amount: accrual.amount,
			},
		);
		return accrual;
	}

	listCommissionAccruals(
		tenantId: string,
		filter: {
			salespersonId?: string;
			period?: string;
			status?: CommissionAccrual["status"];
		} = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<CommissionAccrual> {
		if (filter.period !== undefined) assertPeriod(filter.period);
		if (filter.status !== undefined) {
			assertEnum(filter.status, "status", [
				"accrued",
				"included-in-payroll",
			] as const);
		}
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listCommissionAccruals(tenantId)
			.filter((accrual) => {
				if (
					filter.salespersonId !== undefined &&
					accrual.salespersonId !== filter.salespersonId
				)
					return false;
				if (
					filter.period !== undefined &&
					accrual.period !== filter.period
				)
					return false;
				if (
					filter.status !== undefined &&
					accrual.status !== filter.status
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

	/** Accruals of one period still waiting for a payroll run. */
	listAccruedCommissions(
		tenantId: string,
		period: string,
	): CommissionAccrual[] {
		return this.store
			.listCommissionAccruals(tenantId)
			.filter(
				(accrual) =>
					accrual.period === period && accrual.status === "accrued",
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	/**
	 * Flips accruals to included-in-payroll exactly once (the HRM hook
	 * calls this after the run absorbed them). Already-included or
	 * unknown ids are skipped, so a retried inclusion never double-pays.
	 */
	markCommissionsIncluded(
		tenantId: string,
		accrualIds: string[],
		payrollRunId: string,
	): CommissionAccrual[] {
		const updated: CommissionAccrual[] = [];
		for (const accrual of this.store.listCommissionAccruals(tenantId)) {
			if (!accrualIds.includes(accrual.id)) continue;
			if (accrual.status !== "accrued") continue;
			const next: CommissionAccrual = {
				...accrual,
				status: "included-in-payroll",
				payrollRunId,
				updatedAt: Date.now(),
			};
			this.store.updateCommissionAccrual(next);
			updated.push(next);
			this.audit(
				{},
				next.tenantId,
				"performance.commission-included-in-payroll",
				"commission-accrual",
				next.id,
				{
					salespersonId: next.salespersonId,
					status: next.status,
					payrollRunId,
				},
				{ salespersonId: accrual.salespersonId, status: accrual.status },
			);
		}
		return updated;
	}

	/**
	 * Sales KPI for one salesperson, aggregated from their commission
	 * accruals (which are themselves the record of their completed
	 * orders). Without a period, all periods are aggregated.
	 */
	getSalesKpi(
		tenantId: string,
		salespersonId: string,
		period?: string,
	): SalesKpi {
		if (period !== undefined) assertPeriod(period);
		this.assertEmployee(tenantId, salespersonId);
		return this.computeSalesKpi(tenantId, salespersonId, period);
	}

	private computeSalesKpi(
		tenantId: string,
		salespersonId: string,
		period?: string,
	): SalesKpi {
		const accruals = this.store
			.listCommissionAccruals(tenantId)
			.filter(
				(accrual) =>
					accrual.salespersonId === salespersonId &&
					(period === undefined || accrual.period === period),
			);
		let grossSales = 0;
		let commissionTotal = 0;
		let commissionPending = 0;
		let commissionIncluded = 0;
		for (const accrual of accruals) {
			grossSales += accrual.orderTotal;
			commissionTotal += accrual.amount;
			if (accrual.status === "included-in-payroll") {
				commissionIncluded += accrual.amount;
			} else {
				commissionPending += accrual.amount;
			}
		}
		return {
			salespersonId,
			period: period ?? null,
			orderCount: accruals.length,
			grossSales,
			commissionTotal,
			commissionPending,
			commissionIncluded,
		};
	}

	// ── PERF-UP26: auto KPI from in-module operational data ────────────

	/**
	 * PERF-UP26: KPI summary for one employee, computed only from data
	 * already in this module (completed reviews, goals, commission
	 * accruals = completed orders, quick assessments). `period`
	 * ('YYYY-MM') filters the sales part; review/goal parts always use
	 * the employee's full history in the module.
	 */
	getEmployeeKpiSummary(
		tenantId: string,
		employeeId: string,
		filter: { period?: string } = {},
	): EmployeeKpiSummary {
		this.assertEmployee(tenantId, employeeId);
		return this.computeKpiSummary(tenantId, employeeId, filter.period);
	}

	/**
	 * PERF-UP26: KPI summaries for every employee who appears in this
	 * module's data (reviews, goals, accruals or quick assessments),
	 * best latest score first (employees without a completed review
	 * last, then by gross sales).
	 */
	listEmployeeKpiSummaries(
		tenantId: string,
		filter: { period?: string } = {},
	): EmployeeKpiSummary[] {
		if (filter.period !== undefined) assertPeriod(filter.period);
		return this.knownEmployeeIds(tenantId)
			.map((employeeId) =>
				this.computeKpiSummary(tenantId, employeeId, filter.period),
			)
			.sort((a, b) => {
				const scoreA = a.reviews.latestFinalScore;
				const scoreB = b.reviews.latestFinalScore;
				if (scoreA === null && scoreB === null)
					return b.sales.grossSales - a.sales.grossSales;
				if (scoreA === null) return 1;
				if (scoreB === null) return -1;
				return scoreB - scoreA;
			});
	}

	private computeKpiSummary(
		tenantId: string,
		employeeId: string,
		period?: string,
	): EmployeeKpiSummary {
		if (period !== undefined) assertPeriod(period);
		const sales = this.computeSalesKpi(tenantId, employeeId, period);
		const completed = completedReviewsOf(this.store, tenantId, employeeId);
		const latest = completed[0];
		const previous = completed[1];
		const goals = this.store
			.listGoals(tenantId)
			.filter((goal) => goal.employeeId === employeeId);
		const latestCycleId = goals
			.slice()
			.sort((a, b) => b.createdAt - a.createdAt)[0]?.cycleId;
		let latestGoalScore: number | null = null;
		if (latest && latest.managerGoalScores.length > 0) {
			const cycleGoals = goals.filter(
				(goal) => goal.cycleId === latest.cycleId,
			);
			let weighted = 0;
			let weights = 0;
			for (const goal of cycleGoals) {
				const scored = latest.managerGoalScores.find(
					(entry) => entry.goalId === goal.id,
				);
				if (!scored) continue;
				weighted += scored.score * goal.weight;
				weights += goal.weight;
			}
			if (weights > 0)
				latestGoalScore = Math.round((weighted / weights) * 10) / 10;
		}
		const quick = this.store
			.listQuickAssessments(tenantId)
			.filter((entry) => entry.employeeId === employeeId)
			.sort((a, b) => b.createdAt - a.createdAt);
		const dataSources: EmployeeKpiSummary["dataSources"] = [];
		if (completed.length > 0) dataSources.push("reviews");
		if (goals.length > 0) dataSources.push("goals");
		if (sales.orderCount > 0) dataSources.push("commission-accruals");
		if (quick.length > 0) dataSources.push("quick-assessments");
		return {
			employeeId,
			period: period ?? null,
			sales,
			reviews: {
				completedCount: completed.length,
				latestFinalScore: latest?.finalScore ?? null,
				latestRating: latest?.rating ?? null,
				previousFinalScore: previous?.finalScore ?? null,
				scoreTrend:
					latest?.finalScore !== undefined &&
					previous?.finalScore !== undefined
						? Math.round(
								(latest.finalScore - previous.finalScore) * 10,
							) / 10
						: null,
				averageFinalScore:
					completed.length === 0
						? null
						: Math.round(
								(completed.reduce(
									(sum, review) =>
										sum + (review.finalScore ?? 0),
									0,
								) /
									completed.length) *
									10,
							) / 10,
			},
			goals: {
				totalGoals: goals.length,
				latestCycleGoalCount:
					latestCycleId === undefined
						? 0
						: goals.filter((goal) => goal.cycleId === latestCycleId)
								.length,
				latestGoalScore,
			},
			quickAssessments: {
				count: quick.length,
				latestScore: quick[0]?.score ?? null,
				averageScore:
					quick.length === 0
						? null
						: Math.round(
								(quick.reduce(
									(sum, entry) => sum + entry.score,
									0,
								) /
									quick.length) *
									10,
							) / 10,
			},
			dataSources,
			computedAt: Date.now(),
		};
	}

	private knownEmployeeIds(tenantId: string): string[] {
		const ids = new Set<string>();
		for (const review of this.store.listReviews(tenantId))
			ids.add(review.employeeId);
		for (const goal of this.store.listGoals(tenantId))
			ids.add(goal.employeeId);
		for (const accrual of this.store.listCommissionAccruals(tenantId))
			ids.add(accrual.salespersonId);
		for (const entry of this.store.listQuickAssessments(tenantId))
			ids.add(entry.employeeId);
		return [...ids];
	}

	/**
	 * PERF-UP26: talent alerts from in-module data only.
	 * Outstanding: latest completed score at/above the outstanding
	 * threshold, or a ≥10-point rise landing at/above the good band.
	 * Resignation risk: score drop ≥15 between the last two completed
	 * reviews, latest rating needs-improvement (critical when repeated),
	 * gross sales in `period` (default: latest accrual period present)
	 * down ≥40% vs the previous month on a base of ≥3 orders, latest
	 * quick assessment <50 or down ≥20 vs the previous one. Every
	 * reason carries the evidence metrics it was derived from.
	 */
	getPerformanceAlerts(
		tenantId: string,
		filter: {
			type?: PerformanceAlert["type"];
			period?: string;
		} = {},
	): PerformanceAlert[] {
		if (filter.type !== undefined) {
			assertEnum(filter.type, "type", [
				"outstanding",
				"resignation-risk",
			] as const);
		}
		if (filter.period !== undefined) assertPeriod(filter.period);
		const accruals = this.store.listCommissionAccruals(tenantId);
		const salesPeriod =
			filter.period ??
			accruals
				.map((accrual) => accrual.period)
				.sort()
				.at(-1);
		const alerts: PerformanceAlert[] = [];
		for (const employeeId of this.knownEmployeeIds(tenantId)) {
			const completed = completedReviewsOf(
				this.store,
				tenantId,
				employeeId,
			);
			const latest = completed[0];
			const previous = completed[1];
			const trend =
				latest?.finalScore !== undefined &&
				previous?.finalScore !== undefined
					? Math.round(
							(latest.finalScore - previous.finalScore) * 10,
						) / 10
					: null;
			const outstandingReasons: PerformanceAlertReason[] = [];
			if (
				latest?.finalScore !== undefined &&
				latest.finalScore >= this.thresholds.outstanding
			) {
				outstandingReasons.push({
					code: "outstanding-score",
					message: `Latest review score ${latest.finalScore} reaches the outstanding threshold ${this.thresholds.outstanding}`,
					messageKey: "mer.system.performance.outstandingScore",
					messageParams: {
						v0: latest.finalScore,
						v1: this.thresholds.outstanding,
					},
					metrics: {
						latestFinalScore: latest.finalScore,
						threshold: this.thresholds.outstanding,
					},
				});
			} else if (
				trend !== null &&
				trend >= 10 &&
				latest?.finalScore !== undefined &&
				latest.finalScore >= this.thresholds.good
			) {
				outstandingReasons.push({
					code: "strong-improvement",
					message: `Score increased by ${trend} versus the previous period, to ${latest.finalScore}`,
					messageKey: "mer.system.performance.strongImprovement",
					messageParams: { v0: trend, v1: latest.finalScore },
					metrics: {
						latestFinalScore: latest.finalScore,
						scoreTrend: trend,
					},
				});
			}
			if (outstandingReasons.length > 0) {
				alerts.push({
					employeeId,
					type: "outstanding",
					severity: "info",
					reasons: outstandingReasons,
					latestFinalScore: latest?.finalScore ?? null,
					latestRating: latest?.rating ?? null,
					computedAt: Date.now(),
				});
			}
			const riskReasons: PerformanceAlertReason[] = [];
			if (trend !== null && trend <= -15) {
				riskReasons.push({
					code: "score-drop",
					message: `Score decreased by ${Math.abs(trend)} versus the previous period (${previous?.finalScore} → ${latest?.finalScore})`,
					messageKey: "mer.system.performance.scoreDrop",
					messageParams: {
						v0: Math.abs(trend),
						v1: previous?.finalScore ?? 0,
						v2: latest?.finalScore ?? 0,
					},
					metrics: {
						latestFinalScore: latest?.finalScore ?? 0,
						previousFinalScore: previous?.finalScore ?? 0,
						scoreTrend: trend,
					},
				});
			}
			if (latest?.rating === "needs-improvement") {
				const repeated = previous?.rating === "needs-improvement";
				riskReasons.push({
					code: repeated
						? "repeated-needs-improvement"
						: "needs-improvement",
					message: repeated
						? "Two consecutive periods rated as needing improvement"
						: "The latest period is rated as needing improvement",
					messageKey: repeated
						? "mer.system.performance.repeatedNeedsImprovement"
						: "mer.system.performance.needsImprovement",
					metrics: { latestFinalScore: latest.finalScore ?? 0 },
				});
			}
			if (salesPeriod !== undefined) {
				const current = this.computeSalesKpi(
					tenantId,
					employeeId,
					salesPeriod,
				);
				const prior = this.computeSalesKpi(
					tenantId,
					employeeId,
					previousPeriod(salesPeriod),
				);
				if (
					prior.orderCount >= 3 &&
					prior.grossSales > 0 &&
					current.grossSales <= prior.grossSales * 0.6
				) {
					riskReasons.push({
						code: "sales-drop",
						message: `Sales in ${salesPeriod} dropped sharply versus ${previousPeriod(salesPeriod)} (${prior.grossSales} → ${current.grossSales} VND)`,
						messageKey: "mer.system.performance.salesDrop",
						messageParams: {
							v0: salesPeriod,
							v1: previousPeriod(salesPeriod),
							v2: prior.grossSales,
							v3: current.grossSales,
						},
						metrics: {
							grossSalesCurrent: current.grossSales,
							grossSalesPrevious: prior.grossSales,
							orderCountPrevious: prior.orderCount,
						},
					});
				}
			}
			const quick = this.store
				.listQuickAssessments(tenantId)
				.filter((entry) => entry.employeeId === employeeId)
				.sort((a, b) => b.createdAt - a.createdAt);
			if (quick[0] && quick[0].score < 50) {
				riskReasons.push({
					code: "low-quick-assessment",
					message: `Latest quick review is only ${quick[0].score}/100`,
					messageKey: "mer.system.performance.lowQuickAssessment",
					messageParams: { v0: quick[0].score },
					metrics: { latestQuickScore: quick[0].score },
				});
			} else if (
				quick[0] &&
				quick[1] &&
				quick[0].score - quick[1].score <= -20
			) {
				riskReasons.push({
					code: "quick-assessment-drop",
					message: `Quick review decreased by ${quick[1].score - quick[0].score} points (${quick[1].score} → ${quick[0].score})`,
					messageKey: "mer.system.performance.quickAssessmentDrop",
					messageParams: {
						v0: quick[1].score - quick[0].score,
						v1: quick[1].score,
						v2: quick[0].score,
					},
					metrics: {
						latestQuickScore: quick[0].score,
						previousQuickScore: quick[1].score,
					},
				});
			}
			if (riskReasons.length > 0) {
				const critical =
					riskReasons.some(
						(reason) =>
							reason.code === "repeated-needs-improvement",
					) ||
					(trend !== null && trend <= -25) ||
					riskReasons.length >= 3;
				alerts.push({
					employeeId,
					type: "resignation-risk",
					severity: critical ? "critical" : "warning",
					reasons: riskReasons,
					latestFinalScore: latest?.finalScore ?? null,
					latestRating: latest?.rating ?? null,
					computedAt: Date.now(),
				});
			}
		}
		const severityRank = { critical: 0, warning: 1, info: 2 } as const;
		return alerts
			.filter(
				(alert) =>
					filter.type === undefined || alert.type === filter.type,
			)
			.sort(
				(a, b) =>
					severityRank[a.severity] - severityRank[b.severity] ||
					(b.latestFinalScore ?? -1) - (a.latestFinalScore ?? -1),
			);
	}

	// ── PERF-UP26: light review + improvement plan ─────────────────────

	/** PERF-UP26: record a lightweight assessment between formal cycles. */
	submitQuickAssessment(
		tenantId: string,
		input: QuickAssessmentInput,
		options: CallOptions = {},
	): QuickAssessment {
		this.assertEmployee(tenantId, input.employeeId);
		const validator = new FieldValidator();
		let score = 0;
		validator.check(() => {
			score = assertNumber(input.score, "score", { min: 0, max: 100 });
		});
		validator.throwIfInvalid();
		const now = Date.now();
		const assessment: QuickAssessment = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			employeeId: input.employeeId,
			reviewerId: assertOptionalText(input.reviewerId, "reviewerId"),
			score,
			strengths: assertOptionalText(input.strengths, "strengths"),
			concerns: assertOptionalText(input.concerns, "concerns"),
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertQuickAssessment(assessment);
		this.audit(
			options,
			assessment.tenantId,
			"performance.quick-assessment-submitted",
			"quick-assessment",
			assessment.id,
			{ employeeId: assessment.employeeId, score },
		);
		return assessment;
	}

	listQuickAssessments(
		tenantId: string,
		filter: { employeeId?: string } = {},
	): QuickAssessment[] {
		return this.store
			.listQuickAssessments(tenantId)
			.filter(
				(entry) =>
					filter.employeeId === undefined ||
					entry.employeeId === filter.employeeId,
			)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	/**
	 * PERF-UP26: open an improvement plan with concrete actions. When
	 * `reviewId` is given it must be a review of the same employee.
	 */
	createImprovementPlan(
		tenantId: string,
		input: ImprovementPlanInput,
		options: CallOptions = {},
	): ImprovementPlan {
		this.assertEmployee(tenantId, input.employeeId);
		if (input.reviewId !== undefined) {
			const review = this.getReview(tenantId, input.reviewId);
			if (review.employeeId !== input.employeeId) {
				throw new ApiError(
					"REVIEW_EMPLOYEE_MISMATCH",
					"reviewId belongs to a different employee",
					400,
				);
			}
		}
		const validator = new FieldValidator();
		let title = "";
		let reason = "";
		validator.check(() => {
			title = assertString(input.title, "title", { maxLength: 200 });
		});
		validator.check(() => {
			reason = assertString(input.reason, "reason", { maxLength: 1000 });
		});
		if (!Array.isArray(input.actions) || input.actions.length === 0) {
			validator.add(
				"actions",
				"REQUIRED",
				"actions must have at least one improvement action",
			);
		}
		const actions: ImprovementPlan["actions"] = [];
		const rawActions = Array.isArray(input.actions) ? input.actions : [];
		for (const [index, action] of rawActions.entries()) {
			validator.check(() => {
				actions.push({
					id: randomUUID(),
					title: assertString(
						action?.title,
						`actions[${index}].title`,
						{
							maxLength: 300,
						},
					),
					dueAt: assertOptionalEpoch(
						action?.dueAt,
						`actions[${index}].dueAt`,
					),
					status: "pending",
				});
			});
		}
		validator.throwIfInvalid();
		const now = Date.now();
		const plan: ImprovementPlan = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			employeeId: input.employeeId,
			reviewId: input.reviewId,
			title,
			reason,
			actions,
			checkIns: [],
			status: "active",
			createdBy:
				assertOptionalText(input.createdBy, "createdBy") ??
				options.actorId,
			dueAt: assertOptionalEpoch(input.dueAt, "dueAt"),
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertImprovementPlan(plan);
		this.audit(
			options,
			plan.tenantId,
			"performance.improvement-plan-created",
			"improvement-plan",
			plan.id,
			{ employeeId: plan.employeeId, actionCount: actions.length },
		);
		return plan;
	}

	getImprovementPlan(tenantId: string, planId: string): ImprovementPlan {
		const plan = this.store.findImprovementPlan(tenantId, planId);
		if (!plan) {
			throw new ApiError(
				"IMPROVEMENT_PLAN_NOT_FOUND",
				"Improvement plan not found",
				404,
			);
		}
		return plan;
	}

	listImprovementPlans(
		tenantId: string,
		filter: {
			employeeId?: string;
			status?: ImprovementPlan["status"];
		} = {},
	): ImprovementPlan[] {
		if (filter.status !== undefined) {
			assertEnum(filter.status, "status", [
				"active",
				"completed",
				"cancelled",
			] as const);
		}
		return this.store
			.listImprovementPlans(tenantId)
			.filter((plan) => {
				if (
					filter.employeeId !== undefined &&
					plan.employeeId !== filter.employeeId
				)
					return false;
				if (
					filter.status !== undefined &&
					plan.status !== filter.status
				)
					return false;
				return true;
			})
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	/**
	 * PERF-UP26: record a check-in on an active plan, optionally marking
	 * actions done. Unknown action ids are rejected so progress can
	 * never be claimed against actions that do not exist.
	 */
	addImprovementCheckIn(
		tenantId: string,
		planId: string,
		input: ImprovementCheckInInput,
		options: CallOptions = {},
	): ImprovementPlan {
		const plan = this.getImprovementPlan(tenantId, planId);
		this.assertPlanActive(plan);
		const validator = new FieldValidator();
		let note = "";
		let progressPercent = 0;
		validator.check(() => {
			note = assertString(input.note, "note", { maxLength: 1000 });
		});
		validator.check(() => {
			progressPercent = assertNumber(
				input.progressPercent,
				"progressPercent",
				{ min: 0, max: 100 },
			);
		});
		validator.throwIfInvalid();
		if (
			input.completedActionIds !== undefined &&
			(!Array.isArray(input.completedActionIds) ||
				input.completedActionIds.some((id) => typeof id !== "string"))
		) {
			throw new ApiError(
				"INVALID_COMPLETED_ACTIONS",
				"completedActionIds must be an array of action id strings",
				400,
			);
		}
		const completedIds = input.completedActionIds ?? [];
		const knownIds = new Set(plan.actions.map((action) => action.id));
		const unknown = completedIds.filter((id) => !knownIds.has(id));
		if (unknown.length > 0) {
			throw new ApiError(
				"IMPROVEMENT_ACTION_NOT_FOUND",
				`Unknown action ids for this plan: ${unknown.join(", ")}`,
				400,
			);
		}
		const now = Date.now();
		const updated: ImprovementPlan = {
			...plan,
			actions: plan.actions.map((action) =>
				completedIds.includes(action.id) && action.status !== "done"
					? { ...action, status: "done" as const, completedAt: now }
					: action,
			),
			checkIns: [
				...plan.checkIns,
				{
					at: now,
					by: assertOptionalText(input.by, "by") ?? options.actorId,
					note,
					progressPercent,
					completedActionIds: [...completedIds],
				},
			],
			updatedAt: now,
		};
		this.store.updateImprovementPlan(updated);
		this.audit(
			options,
			updated.tenantId,
			"performance.improvement-check-in",
			"improvement-plan",
			updated.id,
			{ employeeId: updated.employeeId, progressPercent },
		);
		return updated;
	}

	/**
	 * PERF-UP26: complete a plan — only when every action is done, so a
	 * completed plan always reflects work actually finished.
	 */
	completeImprovementPlan(
		tenantId: string,
		planId: string,
		options: CallOptions = {},
	): ImprovementPlan {
		const plan = this.getImprovementPlan(tenantId, planId);
		this.assertPlanActive(plan);
		const pending = plan.actions.filter(
			(action) => action.status !== "done",
		);
		if (pending.length > 0) {
			throw new ApiError(
				"IMPROVEMENT_PLAN_INCOMPLETE",
				`Plan still has ${pending.length} pending action(s): ${pending.map((action) => action.title).join("; ")}`,
				409,
			);
		}
		const now = Date.now();
		const updated: ImprovementPlan = {
			...plan,
			status: "completed",
			completedAt: now,
			updatedAt: now,
		};
		this.store.updateImprovementPlan(updated);
		this.audit(
			options,
			updated.tenantId,
			"performance.improvement-plan-completed",
			"improvement-plan",
			updated.id,
			{ employeeId: updated.employeeId, status: updated.status },
			{ employeeId: plan.employeeId, status: plan.status },
		);
		return updated;
	}

	cancelImprovementPlan(
		tenantId: string,
		planId: string,
		options: CallOptions = {},
	): ImprovementPlan {
		const plan = this.getImprovementPlan(tenantId, planId);
		this.assertPlanActive(plan);
		const now = Date.now();
		const updated: ImprovementPlan = {
			...plan,
			status: "cancelled",
			cancelledAt: now,
			updatedAt: now,
		};
		this.store.updateImprovementPlan(updated);
		this.audit(
			options,
			updated.tenantId,
			"performance.improvement-plan-cancelled",
			"improvement-plan",
			updated.id,
			{ employeeId: updated.employeeId, status: updated.status },
			{ employeeId: plan.employeeId, status: plan.status },
		);
		return updated;
	}

	private assertPlanActive(plan: ImprovementPlan): void {
		if (plan.status !== "active") {
			throw new ApiError(
				"IMPROVEMENT_PLAN_CLOSED",
				`Improvement plan is already "${plan.status}"`,
				409,
			);
		}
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
		before?: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? getAuditContext()?.actorId ?? "system",
			action,
			module: "performance",
			result: "allowed",
			objectType,
			objectId,
			correlationId: options.correlationId,
			before,
			after,
		});
	}

	private reviewSnapshot(
		review: PerformanceReview,
	): Record<string, unknown> {
		return {
			employeeId: review.employeeId,
			cycleId: review.cycleId,
			status: review.status,
			selfScore: review.selfScore ?? null,
			managerScore: review.managerScore ?? null,
			finalScore: review.finalScore ?? null,
			selfCommentLength: review.selfComment?.length ?? 0,
			managerCommentLength: review.managerComment?.length ?? 0,
		};
	}
}
