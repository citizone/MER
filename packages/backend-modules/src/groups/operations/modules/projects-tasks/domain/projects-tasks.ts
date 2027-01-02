/**
 * Projects & tasks domain model (PRJ): projects with budgets,
 * milestones, tasks assigned to HRM employees (or plain user ids), and
 * time logs whose cost rolls up against the project budget.
 *
 * Cost model: every time log snapshots its hourly rate at logging time
 * — the explicit rate on the log wins, otherwise the project's default
 * hourly rate applies; a log with no resolvable rate is rejected.
 * Cost of a log = minutes / 60 x hourlyRate, rounded to integer VND.
 * A task that is done accepts no further time logs, and a project can
 * only complete when every task is done.
 */
import { applyRate } from "@mer/backend-platform/src/core";

export type ProjectStatus = "planned" | "active" | "completed" | "cancelled";

export interface Project {
	id: string;
	tenantId: string;
	/** Project code, unique per tenant (e.g. PRJ-ERP). */
	code: string;
	name: string;
	description?: string;
	status: ProjectStatus;
	/** Budget in integer VND. */
	budget: number;
	/** PRJ-UP26: contract/revenue value (VND); profit falls back to budget. */
	contractValue?: number;
	/** Default hourly labour rate (VND) for time logs on this project. */
	hourlyRate?: number;
	managerId?: string;
	startsAt?: number;
	endsAt?: number;
	completedAt?: number;
	createdBy?: string;
	createdAt: number;
	updatedAt: number;
}

export type MilestoneStatus = "open" | "done";

export interface Milestone {
	id: string;
	tenantId: string;
	projectId: string;
	name: string;
	dueDate?: number;
	status: MilestoneStatus;
	createdAt: number;
	updatedAt: number;
}

export type TaskStatus = "todo" | "in-progress" | "done";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type AssigneeType = "employee" | "user";

export interface ProjectTask {
	id: string;
	tenantId: string;
	projectId: string;
	milestoneId?: string;
	title: string;
	description?: string;
	/** HRM employee id (assigneeType 'employee') or user id. */
	assigneeId?: string;
	assigneeType: AssigneeType;
	status: TaskStatus;
	priority: TaskPriority;
	dueDate?: number;
	estimatedMinutes?: number;
	completedAt?: number;
	createdAt: number;
	updatedAt: number;
}

export interface TimeLog {
	id: string;
	tenantId: string;
	taskId: string;
	projectId: string;
	/** Who did the work: HRM employee id or user id. */
	workerId: string;
	workerType: AssigneeType;
	minutes: number;
	/** Working day, 'YYYY-MM-DD'. */
	date: string;
	note?: string;
	/** Hourly rate snapshot used for this log (VND). */
	hourlyRate: number;
	/** minutes / 60 x hourlyRate, integer VND. */
	cost: number;
	createdAt: number;
}

export interface ProjectReport {
	projectId: string;
	code: string;
	status: ProjectStatus;
	taskCount: number;
	completedTaskCount: number;
	/** completedTaskCount / taskCount x 100 (0 when there are no tasks). */
	progressPercent: number;
	totalLoggedMinutes: number;
	totalCost: number;
	budget: number;
	/** totalCost / budget x 100 (0 when the budget is 0). */
	budgetUsedPercent: number;
	remainingBudget: number;
}

/** Cost of one time log in integer VND. */
export function costOfLog(minutes: number, hourlyRate: number): number {
	return applyRate(minutes / 60, hourlyRate);
}

// ── PRJ-UP26: templates, milestone forecast, timers, profitability ──

export interface ProjectTemplateMilestone {
	name: string;
	/** Days after project start the milestone is due. */
	dueOffsetDays?: number;
}

export interface ProjectTemplateTask {
	title: string;
	description?: string;
	priority?: TaskPriority;
	estimatedMinutes?: number;
	/** Days after project start the task is due. */
	dueOffsetDays?: number;
	/** Index into the template's milestones array. */
	milestoneIndex?: number;
	/** Skill a candidate must carry to be auto-assigned this task. */
	requiredSkill?: string;
}

/**
 * PRJ-UP26: a reusable project blueprint per work type. Instantiating
 * it creates the project, its milestones and tasks with due dates
 * offset from the start date, then auto-assigns by current load.
 */
export interface ProjectTemplate {
	id: string;
	tenantId: string;
	/** Template code, unique per tenant (e.g. TPL-WEB). */
	code: string;
	name: string;
	/** Work type this blueprint is for, e.g. "website", "triển khai ERP". */
	workType: string;
	description?: string;
	defaultBudget?: number;
	hourlyRate?: number;
	milestones: ProjectTemplateMilestone[];
	tasks: ProjectTemplateTask[];
	createdAt: number;
	updatedAt: number;
}

/** One person in the auto-assignment pool. */
export interface AssignmentCandidate {
	assigneeId: string;
	assigneeType?: AssigneeType;
	skills?: string[];
	/** Open-work capacity in minutes; load ratio is measured against it. */
	capacityMinutes?: number;
}

export interface TaskAssignment {
	taskId: string;
	title: string;
	assigneeId?: string;
	assigneeType?: AssigneeType;
	/** Candidate's remaining open minutes before/after this assignment. */
	loadMinutesBefore?: number;
	loadMinutesAfter?: number;
	overCapacity?: boolean;
	reason: string;
}

export type MilestoneRisk =
	"done" | "on-track" | "at-risk" | "late" | "no-due-date";

export interface RecoveryAction {
	type: "add-capacity" | "descope" | "extend-deadline" | "rebalance";
	description: string;
	/** Locale key (mer.system.projects.*) for `description`. */
	descriptionKey?: string;
	descriptionParams?: Record<string, string | number>;
	extraMinutesPerDay?: number;
	taskIds?: string[];
	minutesSaved?: number;
	suggestedDueDate?: number;
	fromAssigneeId?: string;
	toAssigneeId?: string;
}

export interface MilestoneForecast {
	milestoneId: string;
	name: string;
	status: MilestoneStatus;
	dueDate?: number;
	taskCount: number;
	completedTaskCount: number;
	overdueTaskCount: number;
	/** Open tasks without an estimate (forecast used a default). */
	tasksMissingEstimate: number;
	remainingMinutes: number;
	loggedMinutes: number;
	dailyThroughputMinutes: number;
	forecastCompletionAt?: number;
	/** Positive when the forecast lands after the due date. */
	delayDays: number;
	risk: MilestoneRisk;
	recoveryActions: RecoveryAction[];
}

export interface ProjectForecast {
	projectId: string;
	code: string;
	asOf: number;
	milestones: MilestoneForecast[];
	/** Worst milestone risk of the project. */
	risk: MilestoneRisk;
	lateMilestoneCount: number;
	atRiskMilestoneCount: number;
}

export type TaskTimerStatus = "running" | "stopped";

/**
 * PRJ-UP26: one-touch timer. Starting stamps the clock, stopping
 * converts the elapsed span into a regular time log (so cost and
 * reporting stay single-sourced in TimeLog).
 */
export interface TaskTimer {
	id: string;
	tenantId: string;
	taskId: string;
	projectId: string;
	workerId: string;
	workerType: AssigneeType;
	status: TaskTimerStatus;
	startedAt: number;
	stoppedAt?: number;
	note?: string;
	hourlyRate?: number;
	/** Filled on stop: the time log this timer produced. */
	timeLogId?: string;
	minutes?: number;
	createdAt: number;
	updatedAt: number;
}

/**
 * PRJ-UP26: real-time project profitability. Labour cost includes the
 * accrued cost of timers still running at `asOf`, and the forecast
 * prices the remaining estimated minutes at the blended rate.
 */
export interface ProjectProfitability {
	projectId: string;
	code: string;
	asOf: number;
	/** contractValue when set, otherwise the budget. */
	revenue: number;
	revenueSource: "contractValue" | "budget";
	budget: number;
	loggedMinutes: number;
	/** Cost of finished time logs. */
	laborCost: number;
	runningTimerCount: number;
	/** Accrued cost of running timers up to asOf (not yet logged). */
	accruedTimerCost: number;
	totalCost: number;
	grossProfit: number;
	/** grossProfit / revenue x 100 (0 when revenue is 0). */
	marginPercent: number;
	progressPercent: number;
	remainingEstimatedMinutes: number;
	blendedHourlyRate: number;
	forecastTotalCost: number;
	forecastProfit: number;
	health: "healthy" | "watch" | "loss-making";
}
