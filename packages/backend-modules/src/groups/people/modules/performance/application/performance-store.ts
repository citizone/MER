import type {
	CommissionAccrual,
	CommissionRule,
	PerformanceGoal,
	PerformanceReview,
	ReviewCycle,
} from "../domain/performance";

/**
 * Storage contract for the performance module. The same interface is
 * what a persistent (PostgreSQL) implementation must honour — rows are
 * only ever visible to their own tenant.
 */
export interface PerformanceStore {
	insertCycle(cycle: ReviewCycle): void;
	updateCycle(cycle: ReviewCycle): void;
	listCycles(tenantId: string): ReviewCycle[];
	findCycle(tenantId: string, cycleId: string): ReviewCycle | undefined;
	insertGoal(goal: PerformanceGoal): void;
	updateGoal(goal: PerformanceGoal): void;
	listGoals(tenantId: string): PerformanceGoal[];
	findGoal(tenantId: string, goalId: string): PerformanceGoal | undefined;
	insertReview(review: PerformanceReview): void;
	updateReview(review: PerformanceReview): void;
	listReviews(tenantId: string): PerformanceReview[];
	findReview(
		tenantId: string,
		reviewId: string,
	): PerformanceReview | undefined;
	insertCommissionRule(rule: CommissionRule): void;
	updateCommissionRule(rule: CommissionRule): void;
	deleteCommissionRule(tenantId: string, ruleId: string): void;
	listCommissionRules(tenantId: string): CommissionRule[];
	findCommissionRule(
		tenantId: string,
		ruleId: string,
	): CommissionRule | undefined;
	insertCommissionAccrual(accrual: CommissionAccrual): void;
	updateCommissionAccrual(accrual: CommissionAccrual): void;
	listCommissionAccruals(tenantId: string): CommissionAccrual[];
	findCommissionAccrualByOrder(
		tenantId: string,
		orderId: string,
	): CommissionAccrual | undefined;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function bucket<T>(map: Map<string, T[]>, tenantId: string): T[] {
	const key = tenantKey(tenantId);
	const list = map.get(key) ?? [];
	map.set(key, list);
	return list;
}

function replace<T extends { id: string }>(list: T[], item: T): void {
	const index = list.findIndex((entry) => entry.id === item.id);
	if (index >= 0) list[index] = item;
}

/** In-memory PerformanceStore keyed by tenant. */
export class InMemoryPerformanceStore implements PerformanceStore {
	private readonly cycles = new Map<string, ReviewCycle[]>();
	private readonly goals = new Map<string, PerformanceGoal[]>();
	private readonly reviews = new Map<string, PerformanceReview[]>();
	private readonly commissionRules = new Map<string, CommissionRule[]>();
	private readonly commissionAccruals = new Map<
		string,
		CommissionAccrual[]
	>();

	insertCycle(cycle: ReviewCycle): void {
		bucket(this.cycles, cycle.tenantId).push(cycle);
	}
	updateCycle(cycle: ReviewCycle): void {
		replace(bucket(this.cycles, cycle.tenantId), cycle);
	}
	listCycles(tenantId: string): ReviewCycle[] {
		return [...(this.cycles.get(tenantKey(tenantId)) ?? [])];
	}
	findCycle(tenantId: string, cycleId: string): ReviewCycle | undefined {
		return this.listCycles(tenantId).find((entry) => entry.id === cycleId);
	}

	insertGoal(goal: PerformanceGoal): void {
		bucket(this.goals, goal.tenantId).push(goal);
	}
	updateGoal(goal: PerformanceGoal): void {
		replace(bucket(this.goals, goal.tenantId), goal);
	}
	listGoals(tenantId: string): PerformanceGoal[] {
		return [...(this.goals.get(tenantKey(tenantId)) ?? [])];
	}
	findGoal(tenantId: string, goalId: string): PerformanceGoal | undefined {
		return this.listGoals(tenantId).find((entry) => entry.id === goalId);
	}

	insertReview(review: PerformanceReview): void {
		bucket(this.reviews, review.tenantId).push(review);
	}
	updateReview(review: PerformanceReview): void {
		replace(bucket(this.reviews, review.tenantId), review);
	}
	listReviews(tenantId: string): PerformanceReview[] {
		return [...(this.reviews.get(tenantKey(tenantId)) ?? [])];
	}
	findReview(
		tenantId: string,
		reviewId: string,
	): PerformanceReview | undefined {
		return this.listReviews(tenantId).find(
			(entry) => entry.id === reviewId,
		);
	}

	insertCommissionRule(rule: CommissionRule): void {
		bucket(this.commissionRules, rule.tenantId).push(rule);
	}
	updateCommissionRule(rule: CommissionRule): void {
		replace(bucket(this.commissionRules, rule.tenantId), rule);
	}
	deleteCommissionRule(tenantId: string, ruleId: string): void {
		const list = bucket(this.commissionRules, tenantId);
		const index = list.findIndex((entry) => entry.id === ruleId);
		if (index >= 0) list.splice(index, 1);
	}
	listCommissionRules(tenantId: string): CommissionRule[] {
		return [...(this.commissionRules.get(tenantKey(tenantId)) ?? [])];
	}
	findCommissionRule(
		tenantId: string,
		ruleId: string,
	): CommissionRule | undefined {
		return this.listCommissionRules(tenantId).find(
			(entry) => entry.id === ruleId,
		);
	}

	insertCommissionAccrual(accrual: CommissionAccrual): void {
		bucket(this.commissionAccruals, accrual.tenantId).push(accrual);
	}
	updateCommissionAccrual(accrual: CommissionAccrual): void {
		replace(bucket(this.commissionAccruals, accrual.tenantId), accrual);
	}
	listCommissionAccruals(tenantId: string): CommissionAccrual[] {
		return [...(this.commissionAccruals.get(tenantKey(tenantId)) ?? [])];
	}
	findCommissionAccrualByOrder(
		tenantId: string,
		orderId: string,
	): CommissionAccrual | undefined {
		return this.listCommissionAccruals(tenantId).find(
			(entry) => entry.orderId === orderId,
		);
	}
}
