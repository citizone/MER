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
	periodOfSale,
	ratingFor,
} from "../domain/performance";
import type {
	CommissionAccrual,
	CommissionRule,
	GoalScore,
	PerformanceGoal,
	PerformanceReview,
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
			categoryId: input.categoryId,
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
			.sort((a, b) => a.createdAt - b.createdAt);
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
					: patch.categoryId,
			minOrderTotal:
				patch.minOrderTotal === undefined
					? rule.minOrderTotal
					: assertMoneyAmount(patch.minOrderTotal, "minOrderTotal"),
			active: patch.active === undefined ? rule.active : patch.active,
			updatedAt: Date.now(),
		};
		this.store.updateCommissionRule(updated);
		this.audit(
			options,
			updated.tenantId,
			"performance.commission-rule-updated",
			"commission-rule",
			updated.id,
			{ ratePercent: updated.ratePercent, active: updated.active },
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
			{ name: rule.name },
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
		const amount = Math.round((input.total * rule.ratePercent) / 100);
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
			.sort((a, b) => a.createdAt - b.createdAt);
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
		this.assertEmployee(tenantId, salespersonId);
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
