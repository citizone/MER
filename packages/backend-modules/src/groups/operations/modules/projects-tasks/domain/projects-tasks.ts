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
    return Math.round((minutes / 60) * hourlyRate);
}
