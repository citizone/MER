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
import { HrmPayrollService } from "../../../people/modules/hrm-payroll/application/hrm-payroll.service";
import { costOfLog } from "../domain/projects-tasks";
import type {
    AssigneeType,
    Milestone,
    Project,
    ProjectReport,
    ProjectStatus,
    ProjectTask,
    TaskPriority,
    TaskStatus,
    TimeLog,
} from "../domain/projects-tasks";
import type { ProjectsTasksStore } from "./projects-tasks-store";

export interface ProjectsTasksServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
    /** When present, employee assignees/workers validate against HRM. */
    hrm?: HrmPayrollService;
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

function assertMoney(value: unknown, field: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
        throw new ApiError(
            "INVALID_AMOUNT",
            `${field} must be a non-negative integer amount (VND)`,
            400,
        );
    }
    return value;
}

function assertPositiveMinutes(value: unknown): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
        throw new ApiError(
            "INVALID_MINUTES",
            "minutes must be a positive integer",
            400,
        );
    }
    return value;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Projects & tasks application service (PRJ). Owns projects, their
 * milestones and tasks, and the time logs that turn worked hours into
 * project cost. Assignees are HRM employees (validated when HRM is
 * wired in) or plain user ids. Completing a task publishes
 * `prj.task-completed`; completing a project — only possible when
 * every task is done — publishes `prj.project-completed` with the
 * final cost roll-up.
 */
export class ProjectsTasksService {
    constructor(
        private readonly store: ProjectsTasksStore,
        private readonly deps: ProjectsTasksServiceDeps = {},
    ) {}

    // ── Projects ────────────────────────────────────────────────────────

    createProject(
        tenantId: string,
        input: {
            code: string;
            name: string;
            description?: string;
            budget: number;
            hourlyRate?: number;
            managerId?: string;
            startsAt?: number;
            endsAt?: number;
        },
        options: CallOptions = {},
    ): Project {
        const code = assertNonEmptyString(input.code, "code").toUpperCase();
        if (this.store.findProjectByCode(tenantId, code)) {
            throw new ApiError(
                "PROJECT_CODE_TAKEN",
                `Project code already exists: ${code}`,
                409,
            );
        }
        const now = Date.now();
        const project: Project = {
            id: randomUUID(),
            tenantId: normalizeTenant(tenantId),
            code,
            name: assertNonEmptyString(input.name, "name"),
            description: input.description,
            status: "planned",
            budget: assertMoney(input.budget, "budget"),
            hourlyRate:
                input.hourlyRate !== undefined
                    ? assertMoney(input.hourlyRate, "hourlyRate")
                    : undefined,
            managerId: input.managerId,
            startsAt: input.startsAt,
            endsAt: input.endsAt,
            createdBy: options.actorId,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertProject(project);
        this.audit(
            options,
            project.tenantId,
            "projects.project-created",
            "project",
            project.id,
            {
                code: project.code,
                budget: project.budget,
            },
        );
        return project;
    }

    getProject(tenantId: string, projectId: string): Project {
        const project = this.store.findProject(tenantId, projectId);
        if (!project)
            throw new ApiError("PROJECT_NOT_FOUND", "Project not found", 404);
        return project;
    }

    listProjects(
        tenantId: string,
        filter: { status?: ProjectStatus; search?: string } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<Project> {
        const query = parsePageQuery(pageInput ?? {});
        const search = filter.search?.trim().toLowerCase();
        const matched = this.store
            .listProjects(tenantId)
            .filter((project) => {
                if (
                    filter.status !== undefined &&
                    project.status !== filter.status
                )
                    return false;
                if (search !== undefined && search.length > 0) {
                    const haystack =
                        `${project.code} ${project.name}`.toLowerCase();
                    if (!haystack.includes(search)) return false;
                }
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

    updateProject(
        tenantId: string,
        projectId: string,
        patch: {
            name?: string;
            description?: string;
            budget?: number;
            hourlyRate?: number;
            status?: ProjectStatus;
        },
    ): Project {
        const project = this.getProject(tenantId, projectId);
        if (project.status === "completed") {
            throw new ApiError(
                "PROJECT_COMPLETED",
                "A completed project can no longer be edited",
                409,
            );
        }
        const updated: Project = {
            ...project,
            name:
                patch.name !== undefined
                    ? assertNonEmptyString(patch.name, "name")
                    : project.name,
            description: patch.description ?? project.description,
            budget:
                patch.budget !== undefined
                    ? assertMoney(patch.budget, "budget")
                    : project.budget,
            hourlyRate:
                patch.hourlyRate !== undefined
                    ? assertMoney(patch.hourlyRate, "hourlyRate")
                    : project.hourlyRate,
            status: patch.status ?? project.status,
            updatedAt: Date.now(),
        };
        this.store.updateProject(updated);
        return updated;
    }

    /**
     * Completes a project once every task is done and publishes
     * `prj.project-completed` with the cost roll-up. Completing twice is
     * a safe no-op returning the finished project.
     */
    completeProject(
        tenantId: string,
        projectId: string,
        options: CallOptions = {},
    ): Project {
        const project = this.getProject(tenantId, projectId);
        if (project.status === "completed") return project;
        if (project.status === "cancelled") {
            throw new ApiError(
                "PROJECT_CANCELLED",
                "A cancelled project cannot be completed",
                409,
            );
        }
        const report = this.getProjectReport(tenantId, projectId);
        if (report.completedTaskCount !== report.taskCount) {
            throw new ApiError(
                "PROJECT_HAS_OPEN_TASKS",
                "Every task must be done before the project completes",
                409,
                {
                    taskCount: report.taskCount,
                    completedTaskCount: report.completedTaskCount,
                },
            );
        }
        const updated: Project = {
            ...project,
            status: "completed",
            completedAt: Date.now(),
            updatedAt: Date.now(),
        };
        this.store.updateProject(updated);
        const correlationId = options.correlationId ?? createCorrelationId();
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: updated.tenantId,
                actorId: options.actorId ?? "system",
                action: "projects.project-completed",
                objectType: "project",
                objectId: updated.id,
                correlationId,
                after: {
                    code: updated.code,
                    totalCost: report.totalCost,
                    budget: updated.budget,
                },
            });
            this.deps.outbox?.append({
                eventId: `prj.project-completed:${updated.id}`,
                type: "prj.project-completed",
                tenantId: updated.tenantId,
                correlationId,
                actorId: options.actorId,
                payload: {
                    projectId: updated.id,
                    code: updated.code,
                    taskCount: report.taskCount,
                    completedTaskCount: report.completedTaskCount,
                    totalLoggedMinutes: report.totalLoggedMinutes,
                    totalCost: report.totalCost,
                    budget: updated.budget,
                },
            });
        }
        return updated;
    }

    // ── Milestones ──────────────────────────────────────────────────────

    createMilestone(
        tenantId: string,
        projectId: string,
        input: { name: string; dueDate?: number },
        options: CallOptions = {},
    ): Milestone {
        const project = this.getProject(tenantId, projectId);
        const now = Date.now();
        const milestone: Milestone = {
            id: randomUUID(),
            tenantId: normalizeTenant(tenantId),
            projectId: project.id,
            name: assertNonEmptyString(input.name, "name"),
            dueDate: input.dueDate,
            status: "open",
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertMilestone(milestone);
        this.audit(
            options,
            milestone.tenantId,
            "projects.milestone-created",
            "milestone",
            milestone.id,
            {
                projectId: milestone.projectId,
                name: milestone.name,
            },
        );
        return milestone;
    }

    listMilestones(tenantId: string, projectId: string): Milestone[] {
        this.getProject(tenantId, projectId);
        return this.store
            .listMilestones(tenantId)
            .filter((milestone) => milestone.projectId === projectId)
            .sort((a, b) => a.createdAt - b.createdAt);
    }

    completeMilestone(tenantId: string, milestoneId: string): Milestone {
        const milestone = this.store.findMilestone(tenantId, milestoneId);
        if (!milestone)
            throw new ApiError(
                "MILESTONE_NOT_FOUND",
                "Milestone not found",
                404,
            );
        const updated: Milestone = {
            ...milestone,
            status: "done",
            updatedAt: Date.now(),
        };
        this.store.updateMilestone(updated);
        return updated;
    }

    // ── Tasks ───────────────────────────────────────────────────────────

    createTask(
        tenantId: string,
        projectId: string,
        input: {
            title: string;
            description?: string;
            milestoneId?: string;
            assigneeId?: string;
            assigneeType?: AssigneeType;
            priority?: TaskPriority;
            dueDate?: number;
            estimatedMinutes?: number;
        },
        options: CallOptions = {},
    ): ProjectTask {
        const project = this.getProject(tenantId, projectId);
        if (project.status === "completed" || project.status === "cancelled") {
            throw new ApiError(
                "PROJECT_NOT_ACTIVE",
                `Tasks cannot be added to a ${project.status} project`,
                409,
            );
        }
        if (input.milestoneId) {
            const milestone = this.store.findMilestone(
                tenantId,
                input.milestoneId,
            );
            if (!milestone || milestone.projectId !== project.id) {
                throw new ApiError(
                    "MILESTONE_NOT_IN_PROJECT",
                    "Milestone does not belong to this project",
                    400,
                );
            }
        }
        const assigneeType: AssigneeType = input.assigneeType ?? "employee";
        if (input.assigneeId && assigneeType === "employee")
            this.assertEmployee(tenantId, input.assigneeId);
        const now = Date.now();
        const task: ProjectTask = {
            id: randomUUID(),
            tenantId: normalizeTenant(tenantId),
            projectId: project.id,
            milestoneId: input.milestoneId,
            title: assertNonEmptyString(input.title, "title"),
            description: input.description,
            assigneeId: input.assigneeId,
            assigneeType,
            status: "todo",
            priority: input.priority ?? "medium",
            dueDate: input.dueDate,
            estimatedMinutes: input.estimatedMinutes,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertTask(task);
        this.audit(
            options,
            task.tenantId,
            "projects.task-created",
            "project-task",
            task.id,
            {
                projectId: task.projectId,
                title: task.title,
                assigneeId: task.assigneeId,
            },
        );
        return task;
    }

    getTask(tenantId: string, taskId: string): ProjectTask {
        const task = this.store.findTask(tenantId, taskId);
        if (!task)
            throw new ApiError("TASK_NOT_FOUND", "Project task not found", 404);
        return task;
    }

    listTasks(
        tenantId: string,
        filter: {
            projectId?: string;
            assigneeId?: string;
            status?: TaskStatus;
        } = {},
        pageInput?: { page?: unknown; pageSize?: unknown },
    ): PaginatedResult<ProjectTask> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listTasks(tenantId)
            .filter((task) => {
                if (
                    filter.projectId !== undefined &&
                    task.projectId !== filter.projectId
                )
                    return false;
                if (
                    filter.assigneeId !== undefined &&
                    task.assigneeId !== filter.assigneeId
                )
                    return false;
                if (
                    filter.status !== undefined &&
                    task.status !== filter.status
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

    updateTask(
        tenantId: string,
        taskId: string,
        patch: {
            title?: string;
            description?: string;
            assigneeId?: string;
            assigneeType?: AssigneeType;
            priority?: TaskPriority;
            dueDate?: number;
        },
    ): ProjectTask {
        const task = this.getTask(tenantId, taskId);
        if (task.status === "done") {
            throw new ApiError(
                "TASK_ALREADY_DONE",
                "A done task can no longer be edited",
                409,
            );
        }
        const assigneeType = patch.assigneeType ?? task.assigneeType;
        const assigneeId = patch.assigneeId ?? task.assigneeId;
        if (assigneeId && assigneeType === "employee")
            this.assertEmployee(tenantId, assigneeId);
        const updated: ProjectTask = {
            ...task,
            title:
                patch.title !== undefined
                    ? assertNonEmptyString(patch.title, "title")
                    : task.title,
            description: patch.description ?? task.description,
            assigneeId,
            assigneeType,
            priority: patch.priority ?? task.priority,
            dueDate: patch.dueDate ?? task.dueDate,
            updatedAt: Date.now(),
        };
        this.store.updateTask(updated);
        return updated;
    }

    /**
     * Moves a task along todo → in-progress → done. Reaching done stamps
     * the completion time and publishes `prj.task-completed` with the
     * total minutes logged so far; a done task is frozen.
     */
    setTaskStatus(
        tenantId: string,
        taskId: string,
        status: TaskStatus,
        options: CallOptions = {},
    ): ProjectTask {
        const task = this.getTask(tenantId, taskId);
        if (task.status === "done") {
            throw new ApiError(
                "TASK_ALREADY_DONE",
                "A done task cannot change status",
                409,
            );
        }
        if (task.status === status) return task;
        const updated: ProjectTask = {
            ...task,
            status,
            completedAt: status === "done" ? Date.now() : task.completedAt,
            updatedAt: Date.now(),
        };
        this.store.updateTask(updated);
        if (status === "done") {
            const loggedMinutes = this.store
                .listTimeLogs(tenantId)
                .filter((log) => log.taskId === task.id)
                .reduce((sum, log) => sum + log.minutes, 0);
            const correlationId =
                options.correlationId ?? createCorrelationId();
            if (options.emitSideEffects !== false) {
                this.deps.audit?.append({
                    tenantId: updated.tenantId,
                    actorId: options.actorId ?? "system",
                    action: "projects.task-completed",
                    objectType: "project-task",
                    objectId: updated.id,
                    correlationId,
                    after: { projectId: updated.projectId, loggedMinutes },
                });
                this.deps.outbox?.append({
                    eventId: `prj.task-completed:${updated.id}`,
                    type: "prj.task-completed",
                    tenantId: updated.tenantId,
                    correlationId,
                    actorId: options.actorId,
                    payload: {
                        taskId: updated.id,
                        projectId: updated.projectId,
                        assigneeId: updated.assigneeId,
                        loggedMinutes,
                    },
                });
            }
        }
        return updated;
    }

    // ── Time logs & reporting ───────────────────────────────────────────

    /**
     * Logs worked time against a task. The rate is snapshotted: explicit
     * rate on the log, else the project's default rate. Logging against
     * a done task is rejected so completed work stays final.
     */
    logTime(
        tenantId: string,
        taskId: string,
        input: {
            workerId: string;
            workerType?: AssigneeType;
            minutes: number;
            date: string;
            hourlyRate?: number;
            note?: string;
        },
        options: CallOptions = {},
    ): TimeLog {
        const task = this.getTask(tenantId, taskId);
        if (task.status === "done") {
            throw new ApiError(
                "TIME_LOG_ON_DONE_TASK",
                "Time cannot be logged against a done task",
                409,
            );
        }
        const workerType: AssigneeType = input.workerType ?? "employee";
        if (workerType === "employee")
            this.assertEmployee(tenantId, input.workerId);
        const minutes = assertPositiveMinutes(input.minutes);
        if (!DATE_PATTERN.test(input.date)) {
            throw new ApiError(
                "INVALID_DATE",
                "date must be formatted YYYY-MM-DD",
                400,
            );
        }
        const project = this.getProject(tenantId, task.projectId);
        const hourlyRate = input.hourlyRate ?? project.hourlyRate;
        if (hourlyRate === undefined) {
            throw new ApiError(
                "MISSING_HOURLY_RATE",
                "No hourly rate on the log or the project",
                400,
            );
        }
        assertMoney(hourlyRate, "hourlyRate");
        const log: TimeLog = {
            id: randomUUID(),
            tenantId: normalizeTenant(tenantId),
            taskId: task.id,
            projectId: task.projectId,
            workerId: input.workerId,
            workerType,
            minutes,
            date: input.date,
            note: input.note,
            hourlyRate,
            cost: costOfLog(minutes, hourlyRate),
            createdAt: Date.now(),
        };
        this.store.insertTimeLog(log);
        this.audit(
            options,
            log.tenantId,
            "projects.time-logged",
            "time-log",
            log.id,
            {
                taskId: log.taskId,
                minutes: log.minutes,
                cost: log.cost,
            },
        );
        return log;
    }

    listTimeLogs(
        tenantId: string,
        filter: { taskId?: string; projectId?: string } = {},
    ): TimeLog[] {
        return this.store
            .listTimeLogs(tenantId)
            .filter((log) => {
                if (filter.taskId !== undefined && log.taskId !== filter.taskId)
                    return false;
                if (
                    filter.projectId !== undefined &&
                    log.projectId !== filter.projectId
                )
                    return false;
                return true;
            })
            .sort((a, b) => a.createdAt - b.createdAt);
    }

    /** Progress report: task completion, logged time and cost vs budget. */
    getProjectReport(tenantId: string, projectId: string): ProjectReport {
        const project = this.getProject(tenantId, projectId);
        const tasks = this.store
            .listTasks(tenantId)
            .filter((task) => task.projectId === project.id);
        const logs = this.store
            .listTimeLogs(tenantId)
            .filter((log) => log.projectId === project.id);
        const completedTaskCount = tasks.filter(
            (task) => task.status === "done",
        ).length;
        const totalLoggedMinutes = logs.reduce(
            (sum, log) => sum + log.minutes,
            0,
        );
        const totalCost = logs.reduce((sum, log) => sum + log.cost, 0);
        return {
            projectId: project.id,
            code: project.code,
            status: project.status,
            taskCount: tasks.length,
            completedTaskCount,
            progressPercent:
                tasks.length === 0
                    ? 0
                    : Math.round((completedTaskCount / tasks.length) * 1000) /
                      10,
            totalLoggedMinutes,
            totalCost,
            budget: project.budget,
            budgetUsedPercent:
                project.budget === 0
                    ? 0
                    : Math.round((totalCost / project.budget) * 1000) / 10,
            remainingBudget: project.budget - totalCost,
        };
    }

    // ── Internals ───────────────────────────────────────────────────────

    private assertEmployee(tenantId: string, employeeId: string): void {
        if (this.deps.hrm) this.deps.hrm.getEmployee(tenantId, employeeId);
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
