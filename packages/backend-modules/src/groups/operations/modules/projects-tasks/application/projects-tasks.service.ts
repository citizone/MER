import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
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
	matchesSearch,
	normalizeSearchText,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { HrmPayrollService } from "../../../../people/modules/hrm-payroll/public";
import {
	calendarDayKey,
	calendarNextDayKey,
	calendarOverlaps,
	resolveCalendarRange,
	sortCalendarEvents,
	type CalendarEvent,
	type CalendarFeed,
} from "../../../../../shared/calendar-feed";
import { costOfLog } from "../domain/projects-tasks";
import type {
	AssignmentCandidate,
	AssigneeType,
	Milestone,
	MilestoneForecast,
	MilestoneRisk,
	Project,
	ProjectForecast,
	ProjectProfitability,
	ProjectReport,
	ProjectStatus,
	ProjectTask,
	ProjectTemplate,
	ProjectTemplateMilestone,
	ProjectTemplateTask,
	RecoveryAction,
	TaskAssignment,
	TaskPriority,
	TaskStatus,
	TaskTimer,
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

const CALENDAR_CATEGORIES = ["project", "milestone", "task"] as const;

function assertCalendarCategories(
	value: string | undefined,
): Set<(typeof CALENDAR_CATEGORIES)[number]> {
	if (value === undefined || value.trim() === "") {
		return new Set(CALENDAR_CATEGORIES);
	}
	const picked = value.split(",").map((entry) => entry.trim());
	for (const entry of picked) {
		if (!(CALENDAR_CATEGORIES as readonly string[]).includes(entry)) {
			throw new ApiError(
				"INVALID_CATEGORY",
				`category must be a comma list of ${CALENDAR_CATEGORIES.join("|")}`,
				400,
			);
		}
	}
	return new Set(picked as (typeof CALENDAR_CATEGORIES)[number][]);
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

function assertEnumValue<T extends string>(
	value: unknown,
	field: string,
	allowed: readonly T[],
): T {
	if (typeof value !== "string" || !allowed.includes(value as T)) {
		throw new ApiError(
			"INVALID_ENUM",
			`${field} must be one of: ${allowed.join(", ")}`,
			400,
		);
	}
	return value as T;
}

function assertOptionalText(value: unknown, field: string): string | undefined {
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

function isCalendarDate(value: unknown): value is string {
	if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
	const parsed = new Date(`${value}T00:00:00Z`);
	return (
		!Number.isNaN(parsed.getTime()) &&
		parsed.toISOString().slice(0, 10) === value
	);
}

/** PRJ-UP26: assumed size of an unestimated open task, in minutes. */
const DEFAULT_TASK_MINUTES = 60;
const DAY_MS = 86_400_000;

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
			contractValue?: number;
			hourlyRate?: number;
			managerId?: string;
			startsAt?: number;
			endsAt?: number;
		},
		options: CallOptions = {},
	): Project {
		const code = assertNonEmptyString(input?.code, "code").toUpperCase();
		const startsAt = assertOptionalEpoch(input.startsAt, "startsAt");
		const endsAt = assertOptionalEpoch(input.endsAt, "endsAt");
		if (
			startsAt !== undefined &&
			endsAt !== undefined &&
			endsAt < startsAt
		) {
			throw new ApiError(
				"INVALID_PROJECT_RANGE",
				"endsAt must not precede startsAt",
				400,
			);
		}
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
			description: assertOptionalText(input.description, "description"),
			status: "planned",
			budget: assertMoney(input.budget, "budget"),
			contractValue:
				input.contractValue !== undefined
					? assertMoney(input.contractValue, "contractValue")
					: undefined,
			hourlyRate:
				input.hourlyRate !== undefined
					? assertMoney(input.hourlyRate, "hourlyRate")
					: undefined,
			managerId: assertOptionalText(input.managerId, "managerId"),
			startsAt,
			endsAt,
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
		if (filter.status !== undefined) {
			assertEnumValue(filter.status, "status", [
				"planned",
				"active",
				"completed",
				"cancelled",
			]);
		}
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listProjects(tenantId)
			.filter((project) => {
				if (
					filter.status !== undefined &&
					project.status !== filter.status
				)
					return false;
				if (!matchesSearch(filter.search, project.code, project.name))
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

	updateProject(
		tenantId: string,
		projectId: string,
		patch: {
			name?: string;
			description?: string;
			budget?: number;
			contractValue?: number;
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
			description:
				patch.description !== undefined
					? assertOptionalText(patch.description, "description")
					: project.description,
			budget:
				patch.budget !== undefined
					? assertMoney(patch.budget, "budget")
					: project.budget,
			contractValue:
				patch.contractValue !== undefined
					? assertMoney(patch.contractValue, "contractValue")
					: project.contractValue,
			hourlyRate:
				patch.hourlyRate !== undefined
					? assertMoney(patch.hourlyRate, "hourlyRate")
					: project.hourlyRate,
			status:
				patch.status === undefined
					? project.status
					: patch.status === "completed"
						? (() => {
								throw new ApiError(
									"PROJECT_COMPLETE_VIA_ENDPOINT",
									"Complete a project through the complete endpoint so open tasks are checked",
									409,
								);
							})()
						: assertEnumValue(patch.status, "status", [
								"planned",
								"active",
								"cancelled",
							]),
			updatedAt: Date.now(),
		};
		this.store.updateProject(updated);
		this.audit(
			{},
			updated.tenantId,
			"projects.project-updated",
			"project",
			updated.id,
			this.projectSnapshot(updated),
			this.projectSnapshot(project),
		);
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
				module: "projects-tasks",
				result: "allowed",
				objectType: "project",
				objectId: updated.id,
				correlationId,
				before: this.projectSnapshot(project),
				after: {
					status: updated.status,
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
			name: assertNonEmptyString(input?.name, "name"),
			dueDate: assertOptionalEpoch(input.dueDate, "dueDate"),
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
			.map((milestone, index) => ({ milestone, index }))
			.sort(
				(a, b) =>
					b.milestone.createdAt - a.milestone.createdAt ||
					b.index - a.index,
			)
			.map(({ milestone }) => milestone);
	}

	completeMilestone(
		tenantId: string,
		projectId: string,
		milestoneId: string,
	): Milestone {
		const milestone = this.store.findMilestone(tenantId, milestoneId);
		if (!milestone || milestone.projectId !== projectId)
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
		if (milestone.status !== "done") {
			this.audit(
				{},
				updated.tenantId,
				"projects.milestone-completed",
				"milestone",
				updated.id,
				{ projectId: updated.projectId, status: updated.status },
				{ projectId: milestone.projectId, status: milestone.status },
			);
		}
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
		const assigneeType: AssigneeType =
			input.assigneeType === undefined
				? "employee"
				: assertEnumValue(input.assigneeType, "assigneeType", [
						"employee",
						"user",
					]);
		if (input.assigneeId && assigneeType === "employee")
			this.assertEmployee(tenantId, input.assigneeId);
		const now = Date.now();
		const task: ProjectTask = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			projectId: project.id,
			milestoneId: input.milestoneId,
			title: assertNonEmptyString(input.title, "title"),
			description: assertOptionalText(input.description, "description"),
			assigneeId: assertOptionalText(input.assigneeId, "assigneeId"),
			assigneeType,
			status: "todo",
			priority:
				input.priority === undefined
					? "medium"
					: assertEnumValue(input.priority, "priority", [
							"low",
							"medium",
							"high",
							"urgent",
						]),
			dueDate: assertOptionalEpoch(input.dueDate, "dueDate"),
			estimatedMinutes:
				input.estimatedMinutes === undefined
					? undefined
					: assertPositiveMinutes(input.estimatedMinutes),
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
		if (filter.status !== undefined) {
			assertEnumValue(filter.status, "status", [
				"todo",
				"in-progress",
				"done",
			]);
		}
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

	/**
	 * FullCalendar feed (template_admin calendar component): project
	 * spans, milestone due dates and task due dates as all-day events
	 * in the requested window. Read-only; records without a date are
	 * honestly absent, never placed on a fabricated day.
	 */
	getCalendarEvents(
		tenantId: string,
		input: {
			from?: string;
			to?: string;
			category?: string;
			projectId?: string;
			assigneeId?: string;
			status?: string;
		} = {},
	): CalendarFeed {
		const range = resolveCalendarRange({ from: input.from, to: input.to });
		const categories = assertCalendarCategories(input.category);
		if (input.status !== undefined) {
			assertEnumValue(input.status, "status", [
				"todo",
				"in-progress",
				"done",
				"planned",
				"active",
				"completed",
				"cancelled",
				"open",
			]);
		}
		const events: CalendarEvent[] = [];
		const projects = this.store.listProjects(tenantId);
		const projectById = new Map(projects.map((p) => [p.id, p]));
		if (categories.has("project")) {
			for (const project of projects) {
				if (project.startsAt === undefined) continue;
				if (input.projectId && project.id !== input.projectId) continue;
				if (input.status && project.status !== input.status) continue;
				if (
					!calendarOverlaps(project.startsAt, project.endsAt, range)
				) {
					continue;
				}
				events.push({
					id: `project:${project.id}`,
					title: project.name,
					start: calendarDayKey(project.startsAt),
					end:
						project.endsAt !== undefined &&
						project.endsAt > project.startsAt
							? calendarNextDayKey(project.endsAt)
							: calendarNextDayKey(project.startsAt),
					allDay: true,
					category: "project",
					className:
						project.status === "completed"
							? "bg-success"
							: project.status === "cancelled"
								? "bg-secondary"
								: "bg-primary",
					description: project.description,
					extendedProps: {
						projectId: project.id,
						code: project.code,
						status: project.status,
						managerId: project.managerId,
					},
				});
			}
		}
		if (categories.has("milestone")) {
			for (const milestone of this.store.listMilestones(tenantId)) {
				if (milestone.dueDate === undefined) continue;
				if (
					input.projectId &&
					milestone.projectId !== input.projectId
				) {
					continue;
				}
				if (input.status && milestone.status !== input.status) continue;
				if (!calendarOverlaps(milestone.dueDate, undefined, range))
					continue;
				events.push({
					id: `milestone:${milestone.id}`,
					title: milestone.name,
					start: calendarDayKey(milestone.dueDate),
					end: calendarNextDayKey(milestone.dueDate),
					allDay: true,
					category: "milestone",
					className:
						milestone.status === "done"
							? "bg-success"
							: "bg-warning",
					extendedProps: {
						milestoneId: milestone.id,
						projectId: milestone.projectId,
						projectCode: projectById.get(milestone.projectId)?.code,
						status: milestone.status,
					},
				});
			}
		}
		if (categories.has("task")) {
			for (const task of this.store.listTasks(tenantId)) {
				if (task.dueDate === undefined) continue;
				if (input.projectId && task.projectId !== input.projectId)
					continue;
				if (input.assigneeId && task.assigneeId !== input.assigneeId)
					continue;
				if (input.status && task.status !== input.status) continue;
				if (!calendarOverlaps(task.dueDate, undefined, range)) continue;
				events.push({
					id: `task:${task.id}`,
					title: task.title,
					start: calendarDayKey(task.dueDate),
					end: calendarNextDayKey(task.dueDate),
					allDay: true,
					category: "task",
					className:
						task.status === "done"
							? "bg-success"
							: task.priority === "urgent"
								? "bg-danger"
								: task.priority === "high"
									? "bg-warning"
									: "bg-info",
					description: task.description,
					extendedProps: {
						taskId: task.id,
						projectId: task.projectId,
						projectCode: projectById.get(task.projectId)?.code,
						milestoneId: task.milestoneId,
						assigneeId: task.assigneeId,
						status: task.status,
						priority: task.priority,
					},
				});
			}
		}
		return { range, events: sortCalendarEvents(events) };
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
		const assigneeType =
			patch.assigneeType === undefined
				? task.assigneeType
				: assertEnumValue(patch.assigneeType, "assigneeType", [
						"employee",
						"user",
					]);
		const assigneeId = patch.assigneeId ?? task.assigneeId;
		if (assigneeId && assigneeType === "employee")
			this.assertEmployee(tenantId, assigneeId);
		const updated: ProjectTask = {
			...task,
			title:
				patch.title !== undefined
					? assertNonEmptyString(patch.title, "title")
					: task.title,
			description:
				patch.description !== undefined
					? assertOptionalText(patch.description, "description")
					: task.description,
			assigneeId,
			assigneeType,
			priority:
				patch.priority === undefined
					? task.priority
					: assertEnumValue(patch.priority, "priority", [
							"low",
							"medium",
							"high",
							"urgent",
						]),
			dueDate:
				patch.dueDate !== undefined
					? assertOptionalEpoch(patch.dueDate, "dueDate")
					: task.dueDate,
			updatedAt: Date.now(),
		};
		this.store.updateTask(updated);
		this.audit(
			{},
			updated.tenantId,
			"projects.task-updated",
			"project-task",
			updated.id,
			this.taskSnapshot(updated),
			this.taskSnapshot(task),
		);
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
		assertEnumValue(status, "status", ["todo", "in-progress", "done"]);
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
		if (status !== "done") {
			this.audit(
				options,
				updated.tenantId,
				"projects.task-status-changed",
				"project-task",
				updated.id,
				this.taskSnapshot(updated),
				this.taskSnapshot(task),
			);
		}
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
					module: "projects-tasks",
					result: "allowed",
					objectType: "project-task",
					objectId: updated.id,
					correlationId,
					before: this.taskSnapshot(task),
					after: {
						...this.taskSnapshot(updated),
						loggedMinutes,
					},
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
		const workerId = assertNonEmptyString(input?.workerId, "workerId");
		const workerType: AssigneeType =
			input.workerType === undefined
				? "employee"
				: assertEnumValue(input.workerType, "workerType", [
						"employee",
						"user",
					]);
		if (workerType === "employee") this.assertEmployee(tenantId, workerId);
		const minutes = assertPositiveMinutes(input.minutes);
		if (!isCalendarDate(input.date)) {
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
			workerId,
			workerType,
			minutes,
			date: input.date,
			note: assertOptionalText(input.note, "note"),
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
			.map((log, index) => ({ log, index }))
			.sort(
				(a, b) =>
					b.log.createdAt - a.log.createdAt || b.index - a.index,
			)
			.map(({ log }) => log);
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

	// ── PRJ-UP26: templates + load-based auto-assignment ────────────

	createProjectTemplate(
		tenantId: string,
		input: {
			code: string;
			name: string;
			workType: string;
			description?: string;
			defaultBudget?: number;
			hourlyRate?: number;
			milestones?: ProjectTemplateMilestone[];
			tasks: ProjectTemplateTask[];
		},
		options: CallOptions = {},
	): ProjectTemplate {
		const validator = new FieldValidator();
		let code = "";
		let name = "";
		let workType = "";
		validator
			.check(() => {
				code = assertString(input?.code, "code").toUpperCase();
			})
			.check(() => {
				name = assertString(input?.name, "name");
			})
			.check(() => {
				workType = assertString(input?.workType, "workType");
			})
			.check(() => {
				if (input?.defaultBudget !== undefined)
					assertNumber(input.defaultBudget, "defaultBudget", {
						min: 0,
						integer: true,
					});
				if (input?.hourlyRate !== undefined)
					assertNumber(input.hourlyRate, "hourlyRate", {
						min: 0,
						integer: true,
					});
			});
		const milestones = Array.isArray(input?.milestones)
			? input.milestones
			: [];
		if (input?.milestones !== undefined && !Array.isArray(input.milestones))
			validator.add(
				"milestones",
				"INVALID",
				"milestones must be an array",
			);
		milestones.forEach((milestone, index) => {
			validator.check(() => {
				assertString(milestone?.name, `milestones[${index}].name`);
				if (milestone?.dueOffsetDays !== undefined)
					assertNumber(
						milestone.dueOffsetDays,
						`milestones[${index}].dueOffsetDays`,
						{ min: 0 },
					);
			});
		});
		const tasks = Array.isArray(input?.tasks) ? input.tasks : [];
		if (!Array.isArray(input?.tasks) || tasks.length === 0)
			validator.add(
				"tasks",
				"REQUIRED",
				"tasks must have at least one sample task",
			);
		tasks.forEach((task, index) => {
			validator.check(() => {
				assertString(task?.title, `tasks[${index}].title`);
				if (task?.priority !== undefined)
					assertEnum(task.priority, `tasks[${index}].priority`, [
						"low",
						"medium",
						"high",
						"urgent",
					] as const);
				if (task?.estimatedMinutes !== undefined)
					assertNumber(
						task.estimatedMinutes,
						`tasks[${index}].estimatedMinutes`,
						{ min: 1, integer: true },
					);
				if (task?.dueOffsetDays !== undefined)
					assertNumber(
						task.dueOffsetDays,
						`tasks[${index}].dueOffsetDays`,
						{
							min: 0,
						},
					);
				if (
					task?.milestoneIndex !== undefined &&
					(!Number.isInteger(task.milestoneIndex) ||
						task.milestoneIndex < 0 ||
						task.milestoneIndex >= milestones.length)
				)
					validator.add(
						`tasks[${index}].milestoneIndex`,
						"OUT_OF_RANGE",
						`milestoneIndex must point to a milestone in the template (0..${milestones.length - 1})`,
					);
			});
		});
		validator.throwIfInvalid();
		if (this.store.findTemplateByCode(tenantId, code))
			throw new ApiError(
				"TEMPLATE_CODE_TAKEN",
				`Project template code already exists: ${code}`,
				409,
				{ code },
			);
		const now = Date.now();
		const template: ProjectTemplate = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			code,
			name,
			workType,
			description: assertOptionalText(input.description, "description"),
			defaultBudget: input.defaultBudget,
			hourlyRate: input.hourlyRate,
			milestones: milestones.map((m) => ({ ...m })),
			tasks: tasks.map((t) => ({ ...t })),
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertTemplate(template);
		this.audit(
			options,
			template.tenantId,
			"projects.template-created",
			"project-template",
			template.id,
			{ code, workType, taskCount: tasks.length },
		);
		return template;
	}

	getProjectTemplate(tenantId: string, templateId: string): ProjectTemplate {
		const template = this.store.findTemplate(tenantId, templateId);
		if (!template)
			throw new ApiError(
				"TEMPLATE_NOT_FOUND",
				"Project template not found",
				404,
			);
		return template;
	}

	listProjectTemplates(
		tenantId: string,
		filter: { workType?: string } = {},
	): ProjectTemplate[] {
		return this.store
			.listTemplates(tenantId)
			.filter(
				(template) =>
					filter.workType === undefined ||
					normalizeSearchText(template.workType) ===
						normalizeSearchText(filter.workType),
			)
			.map((template, index) => ({ template, index }))
			.sort(
				(a, b) =>
					b.template.createdAt - a.template.createdAt ||
					b.index - a.index,
			)
			.map(({ template }) => template);
	}

	/**
	 * PRJ-UP26: instantiates a template into a real project —
	 * milestones and tasks with due dates offset from `startsAt`
	 * (default now) — and, when candidates are given, auto-assigns
	 * each task to the eligible person with the lightest remaining
	 * open load (skill-gated when the template task requires one).
	 */
	instantiateProjectTemplate(
		tenantId: string,
		templateId: string,
		input: {
			code: string;
			name: string;
			budget?: number;
			contractValue?: number;
			hourlyRate?: number;
			managerId?: string;
			startsAt?: number;
			candidates?: AssignmentCandidate[];
		},
		options: CallOptions = {},
	): {
		project: Project;
		milestones: Milestone[];
		tasks: ProjectTask[];
		assignments: TaskAssignment[];
	} {
		const template = this.getProjectTemplate(tenantId, templateId);
		const startsAt =
			assertOptionalEpoch(input?.startsAt, "startsAt") ?? Date.now();
		if (input.candidates !== undefined) {
			if (!Array.isArray(input.candidates)) {
				throw new ApiError(
					"VALIDATION_FAILED",
					"candidates must be an array",
					400,
				);
			}
			// Validate before creating anything: a bad candidate must not
			// leave a half-instantiated project behind.
			this.validateCandidates(tenantId, input.candidates);
		}
		const project = this.createProject(
			tenantId,
			{
				code: input.code,
				name: input.name,
				description: template.description,
				budget: input.budget ?? template.defaultBudget ?? 0,
				contractValue: input.contractValue,
				hourlyRate: input.hourlyRate ?? template.hourlyRate,
				managerId: input.managerId,
				startsAt,
			},
			options,
		);
		const milestones = template.milestones.map((milestone) =>
			this.createMilestone(
				tenantId,
				project.id,
				{
					name: milestone.name,
					dueDate:
						milestone.dueOffsetDays === undefined
							? undefined
							: startsAt + milestone.dueOffsetDays * DAY_MS,
				},
				options,
			),
		);
		const created = template.tasks.map((task) =>
			this.createTask(
				tenantId,
				project.id,
				{
					title: task.title,
					description: task.description,
					milestoneId:
						task.milestoneIndex === undefined
							? undefined
							: milestones[task.milestoneIndex]?.id,
					priority: task.priority,
					dueDate:
						task.dueOffsetDays === undefined
							? undefined
							: startsAt + task.dueOffsetDays * DAY_MS,
					estimatedMinutes: task.estimatedMinutes,
				},
				options,
			),
		);
		const requiredSkills = new Map(
			created.map((task, index) => [
				task.id,
				template.tasks[index]?.requiredSkill,
			]),
		);
		const assignments =
			input.candidates && input.candidates.length > 0
				? this.assignTasksByLoad(
						tenantId,
						created,
						input.candidates,
						requiredSkills,
					)
				: created.map((task) => ({
						taskId: task.id,
						title: task.title,
						reason: "No candidate list for auto-assignment",
					}));
		const tasks = created.map((task) => this.getTask(tenantId, task.id));
		this.audit(
			options,
			project.tenantId,
			"projects.template-instantiated",
			"project",
			project.id,
			{ templateCode: template.code, taskCount: tasks.length },
		);
		return { project, milestones, tasks, assignments };
	}

	/**
	 * PRJ-UP26: auto-assigns the unassigned open tasks of a project
	 * (or the named ones) to the least-loaded eligible candidates.
	 * Load = remaining estimated minutes of a candidate's open tasks
	 * across the tenant (estimate minus logged, default 60/task).
	 */
	autoAssignProjectTasks(
		tenantId: string,
		projectId: string,
		input: { candidates: AssignmentCandidate[]; taskIds?: string[] },
		options: CallOptions = {},
	): { assignments: TaskAssignment[]; tasks: ProjectTask[] } {
		const project = this.getProject(tenantId, projectId);
		if (!Array.isArray(input?.candidates) || input.candidates.length === 0)
			throw new ApiError(
				"VALIDATION_FAILED",
				"candidates must have at least one person",
				400,
				{
					fields: [
						{
							field: "candidates",
							code: "REQUIRED",
							message: "candidates must have at least one person",
						},
					],
				},
			);
		if (
			input.taskIds !== undefined &&
			(!Array.isArray(input.taskIds) ||
				input.taskIds.some((id) => typeof id !== "string"))
		) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"taskIds must be an array of strings",
				400,
			);
		}
		const open = this.store
			.listTasks(tenantId)
			.filter(
				(task) =>
					task.projectId === project.id && task.status !== "done",
			)
			.filter((task) =>
				input.taskIds === undefined
					? task.assigneeId === undefined
					: input.taskIds.includes(task.id),
			)
			.sort((a, b) => a.createdAt - b.createdAt);
		const assignments = this.assignTasksByLoad(
			tenantId,
			open,
			input.candidates,
			new Map(),
		);
		this.audit(
			options,
			project.tenantId,
			"projects.tasks-auto-assigned",
			"project",
			project.id,
			{
				assigned: assignments.filter((a) => a.assigneeId).length,
				total: assignments.length,
			},
		);
		return {
			assignments,
			tasks: open.map((task) => this.getTask(tenantId, task.id)),
		};
	}

	private validateCandidates(
		tenantId: string,
		candidates: AssignmentCandidate[],
	): (AssignmentCandidate & {
		assigneeId: string;
		assigneeType: AssigneeType;
	})[] {
		const validator = new FieldValidator();
		const pool = candidates.map((candidate, index) => {
			let assigneeId = "";
			let assigneeType: AssigneeType = "employee";
			validator.check(() => {
				assigneeId = assertString(
					candidate?.assigneeId,
					`candidates[${index}].assigneeId`,
				);
				if (candidate?.assigneeType !== undefined)
					assigneeType = assertEnum(
						candidate.assigneeType,
						`candidates[${index}].assigneeType`,
						["employee", "user"] as const,
					);
				if (candidate?.capacityMinutes !== undefined)
					assertNumber(
						candidate.capacityMinutes,
						`candidates[${index}].capacityMinutes`,
						{ min: 1, integer: true },
					);
				if (
					candidate?.skills !== undefined &&
					(!Array.isArray(candidate.skills) ||
						candidate.skills.some(
							(skill) => typeof skill !== "string",
						))
				) {
					validator.add(
						`candidates[${index}].skills`,
						"INVALID",
						"skills must be an array of strings",
					);
				}
			});
			return { ...candidate, assigneeId, assigneeType };
		});
		validator.throwIfInvalid();
		for (const candidate of pool) {
			if (candidate.assigneeType === "employee")
				this.assertEmployee(tenantId, candidate.assigneeId);
		}
		return pool;
	}

	private assignTasksByLoad(
		tenantId: string,
		tasks: ProjectTask[],
		candidates: AssignmentCandidate[],
		requiredSkills: Map<string, string | undefined>,
	): TaskAssignment[] {
		const pool = this.validateCandidates(tenantId, candidates);
		const loggedByTask = new Map<string, number>();
		for (const log of this.store.listTimeLogs(tenantId))
			loggedByTask.set(
				log.taskId,
				(loggedByTask.get(log.taskId) ?? 0) + log.minutes,
			);
		const remainingOf = (task: ProjectTask) =>
			Math.max(
				(task.estimatedMinutes ?? getNumberSetting(tenantId, "projects.defaultTaskMinutes", DEFAULT_TASK_MINUTES)) -
					(loggedByTask.get(task.id) ?? 0),
				0,
			);
		const load = new Map<string, number>(
			pool.map((candidate) => [candidate.assigneeId, 0]),
		);
		for (const task of this.store.listTasks(tenantId)) {
			if (task.status === "done" || !task.assigneeId) continue;
			if (load.has(task.assigneeId))
				load.set(
					task.assigneeId,
					(load.get(task.assigneeId) ?? 0) + remainingOf(task),
				);
		}
		return tasks.map((task) => {
			const requiredSkill = requiredSkills.get(task.id);
			const eligible = pool.filter(
				(candidate) =>
					requiredSkill === undefined ||
					(candidate.skills ?? []).some(
						(skill) =>
							skill.trim().toLowerCase() ===
							requiredSkill.trim().toLowerCase(),
					),
			);
			if (eligible.length === 0)
				return {
					taskId: task.id,
					title: task.title,
					reason: `No candidate has the skill "${requiredSkill}"`,
					reasonKey: "mer.system.projects.noCandidateSkill",
					reasonParams: { v0: requiredSkill ?? "" },
				};
			const minutes = remainingOf(task);
			const ranked = [...eligible].sort((a, b) => {
				const ratio = (c: (typeof pool)[number]) =>
					(load.get(c.assigneeId) ?? 0) /
					(c.capacityMinutes ?? Number.MAX_SAFE_INTEGER);
				return (
					ratio(a) - ratio(b) ||
					(load.get(a.assigneeId) ?? 0) -
						(load.get(b.assigneeId) ?? 0)
				);
			});
			const withinCapacity = ranked.filter(
				(c) =>
					c.capacityMinutes === undefined ||
					(load.get(c.assigneeId) ?? 0) + minutes <=
						c.capacityMinutes,
			);
			const chosen = (withinCapacity[0] ?? ranked[0])!;
			const before = load.get(chosen.assigneeId) ?? 0;
			load.set(chosen.assigneeId, before + minutes);
			const updated: ProjectTask = {
				...task,
				assigneeId: chosen.assigneeId,
				assigneeType: chosen.assigneeType,
				updatedAt: Date.now(),
			};
			this.store.updateTask(updated);
			return {
				taskId: task.id,
				title: task.title,
				assigneeId: chosen.assigneeId,
				assigneeType: chosen.assigneeType,
				loadMinutesBefore: before,
				loadMinutesAfter: before + minutes,
				overCapacity:
					chosen.capacityMinutes !== undefined &&
					before + minutes > chosen.capacityMinutes,
				reason: requiredSkill
					? `Least loaded in the group with skill "${requiredSkill}" (${before} open minutes)`
					: `Least loaded among the candidates (${before} open minutes)`,
			};
		});
	}

	// ── PRJ-UP26: milestone delay forecast + recovery ───────────────

	/**
	 * PRJ-UP26: forecasts each milestone's completion from remaining
	 * estimated minutes and the team's daily throughput (distinct
	 * assignees on open work x dailyCapacityMinutes, default 480),
	 * flags late/at-risk milestones and proposes concrete recovery
	 * actions with numbers. Read-only.
	 */
	getProjectForecast(
		tenantId: string,
		projectId: string,
		input: {
			asOf?: number;
			dailyCapacityMinutes?: number;
			atRiskThresholdDays?: number;
		} = {},
	): ProjectForecast {
		const project = this.getProject(tenantId, projectId);
		const validator = new FieldValidator();
		let dailyCapacity = getNumberSetting(tenantId, "projects.dailyCapacityMinutes", 480);
		let atRiskDays = getNumberSetting(tenantId, "projects.atRiskThresholdDays", 2);
		validator.check(() => {
			if (input.dailyCapacityMinutes !== undefined)
				dailyCapacity = assertNumber(
					input.dailyCapacityMinutes,
					"dailyCapacityMinutes",
					{ min: 1 },
				);
			if (input.atRiskThresholdDays !== undefined)
				atRiskDays = assertNumber(
					input.atRiskThresholdDays,
					"atRiskThresholdDays",
					{ min: 0 },
				);
			if (input.asOf !== undefined)
				assertNumber(input.asOf, "asOf", { min: 0 });
		});
		validator.throwIfInvalid();
		const asOf = input.asOf ?? Date.now();
		const tasks = this.store
			.listTasks(tenantId)
			.filter((task) => task.projectId === project.id);
		const loggedByTask = new Map<string, number>();
		for (const log of this.store.listTimeLogs(tenantId)) {
			if (log.projectId !== project.id) continue;
			loggedByTask.set(
				log.taskId,
				(loggedByTask.get(log.taskId) ?? 0) + log.minutes,
			);
		}
		const remainingOf = (task: ProjectTask) =>
			Math.max(
				(task.estimatedMinutes ?? getNumberSetting(tenantId, "projects.defaultTaskMinutes", DEFAULT_TASK_MINUTES)) -
					(loggedByTask.get(task.id) ?? 0),
				0,
			);
		const milestones = this.listMilestones(tenantId, project.id).map(
			(milestone): MilestoneForecast => {
				const own = tasks.filter(
					(task) => task.milestoneId === milestone.id,
				);
				const open = own.filter((task) => task.status !== "done");
				const remainingMinutes = open.reduce(
					(sum, task) => sum + remainingOf(task),
					0,
				);
				const assignees = new Set(
					open.map((task) => task.assigneeId).filter(Boolean),
				);
				const throughput = Math.max(assignees.size, 1) * dailyCapacity;
				const forecastCompletionAt =
					milestone.status === "done" || remainingMinutes === 0
						? asOf
						: asOf +
							Math.ceil(remainingMinutes / throughput) * DAY_MS;
				const delayDays =
					milestone.dueDate === undefined ||
					milestone.status === "done"
						? 0
						: Math.max(
								Math.ceil(
									(forecastCompletionAt - milestone.dueDate) /
										DAY_MS,
								),
								0,
							);
				const slackDays =
					milestone.dueDate === undefined
						? undefined
						: (milestone.dueDate - forecastCompletionAt) / DAY_MS;
				const risk: MilestoneRisk =
					milestone.status === "done"
						? "done"
						: milestone.dueDate === undefined
							? "no-due-date"
							: delayDays > 0
								? "late"
								: slackDays !== undefined &&
									  slackDays <= atRiskDays
									? "at-risk"
									: "on-track";
				const recoveryActions: RecoveryAction[] = [];
				if (
					(risk === "late" || risk === "at-risk") &&
					milestone.dueDate !== undefined
				) {
					const daysLeft = Math.max(
						Math.ceil((milestone.dueDate - asOf) / DAY_MS),
						1,
					);
					const neededPerDay = Math.ceil(remainingMinutes / daysLeft);
					if (neededPerDay > throughput)
						recoveryActions.push({
							type: "add-capacity",
							description: `Add ${neededPerDay - throughput} minutes/day (add people or overtime) to meet the milestone`,
							descriptionKey:
								"mer.system.projects.recoveryAddCapacity",
							descriptionParams: {
								v0: neededPerDay - throughput,
							},
							extraMinutesPerDay: neededPerDay - throughput,
						});
					const excess = remainingMinutes - throughput * daysLeft;
					if (excess > 0) {
						const priorityRank: Record<TaskPriority, number> = {
							low: 0,
							medium: 1,
							high: 2,
							urgent: 3,
						};
						const candidates = [...open].sort(
							(a, b) =>
								priorityRank[a.priority] -
									priorityRank[b.priority] ||
								remainingOf(b) - remainingOf(a),
						);
						const descope: ProjectTask[] = [];
						let saved = 0;
						for (const task of candidates) {
							if (saved >= excess) break;
							descope.push(task);
							saved += remainingOf(task);
						}
						if (descope.length > 0)
							recoveryActions.push({
								type: "descope",
								description: `Move ${descope.length} low-priority tasks out of the milestone to free up ${saved} minutes`,
								descriptionKey:
									"mer.system.projects.recoveryDescope",
								descriptionParams: {
									v0: descope.length,
									v1: saved,
								},
								taskIds: descope.map((t) => t.id),
								minutesSaved: saved,
							});
					}
					const loadByAssignee = new Map<string, number>();
					for (const task of open) {
						if (!task.assigneeId) continue;
						loadByAssignee.set(
							task.assigneeId,
							(loadByAssignee.get(task.assigneeId) ?? 0) +
								remainingOf(task),
						);
					}
					const loads = [...loadByAssignee.entries()].sort(
						(a, b) => b[1] - a[1],
					);
					const heaviest = loads[0];
					const lightest = loads[loads.length - 1];
					if (
						heaviest &&
						lightest &&
						loads.length >= 2 &&
						heaviest[1] > lightest[1] * 2
					) {
						const movable = open
							.filter((task) => task.assigneeId === heaviest[0])
							.sort((a, b) => remainingOf(a) - remainingOf(b))[0];
						if (movable)
							recoveryActions.push({
								type: "rebalance",
								description: `Move tasks "${movable.title}" from the overloaded person to the least loaded person`,
								descriptionKey:
									"mer.system.projects.recoveryRebalance",
								descriptionParams: { v0: movable.title },
								taskIds: [movable.id],
								fromAssigneeId: heaviest[0],
								toAssigneeId: lightest[0],
								minutesSaved: remainingOf(movable),
							});
					}
					if (delayDays > 0)
						recoveryActions.push({
							type: "extend-deadline",
							description: `Move the milestone deadline by ${delayDays} days per the completion forecast`,
							descriptionKey:
								"mer.system.projects.recoveryExtendDeadline",
							descriptionParams: { v0: delayDays },
							suggestedDueDate:
								milestone.dueDate + delayDays * DAY_MS,
						});
				}
				return {
					milestoneId: milestone.id,
					name: milestone.name,
					status: milestone.status,
					dueDate: milestone.dueDate,
					taskCount: own.length,
					completedTaskCount: own.length - open.length,
					overdueTaskCount: open.filter(
						(task) =>
							task.dueDate !== undefined && task.dueDate < asOf,
					).length,
					tasksMissingEstimate: open.filter(
						(task) => task.estimatedMinutes === undefined,
					).length,
					remainingMinutes,
					loggedMinutes: own.reduce(
						(sum, task) => sum + (loggedByTask.get(task.id) ?? 0),
						0,
					),
					dailyThroughputMinutes: throughput,
					forecastCompletionAt,
					delayDays,
					risk,
					recoveryActions,
				};
			},
		);
		const riskRank: Record<MilestoneRisk, number> = {
			late: 4,
			"at-risk": 3,
			"no-due-date": 2,
			"on-track": 1,
			done: 0,
		};
		return {
			projectId: project.id,
			code: project.code,
			asOf,
			milestones,
			risk:
				milestones.length === 0
					? "on-track"
					: milestones.reduce(
							(worst, m) =>
								riskRank[m.risk] > riskRank[worst]
									? m.risk
									: worst,
							"done" as MilestoneRisk,
						),
			lateMilestoneCount: milestones.filter((m) => m.risk === "late")
				.length,
			atRiskMilestoneCount: milestones.filter((m) => m.risk === "at-risk")
				.length,
		};
	}

	// ── PRJ-UP26: one-touch timer + real-time profitability ─────────

	/**
	 * PRJ-UP26: starts the one-touch timer for a worker on a task.
	 * One running timer per worker per tenant — starting a second is
	 * a 409 naming the running one, so hours never double-count.
	 */
	startTaskTimer(
		tenantId: string,
		taskId: string,
		input: {
			workerId: string;
			workerType?: AssigneeType;
			startedAt?: number;
			note?: string;
			hourlyRate?: number;
		},
		options: CallOptions = {},
	): TaskTimer {
		const task = this.getTask(tenantId, taskId);
		if (task.status === "done")
			throw new ApiError(
				"TIME_LOG_ON_DONE_TASK",
				"Time cannot be logged against a done task",
				409,
			);
		const validator = new FieldValidator();
		let workerId = "";
		let workerType: AssigneeType = "employee";
		validator.check(() => {
			workerId = assertString(input?.workerId, "workerId");
			if (input?.workerType !== undefined)
				workerType = assertEnum(input.workerType, "workerType", [
					"employee",
					"user",
				] as const);
			if (input?.startedAt !== undefined)
				assertNumber(input.startedAt, "startedAt", { min: 0 });
			if (input?.hourlyRate !== undefined)
				assertNumber(input.hourlyRate, "hourlyRate", {
					min: 0,
					integer: true,
				});
		});
		validator.throwIfInvalid();
		if (workerType === "employee") this.assertEmployee(tenantId, workerId);
		const running = this.store
			.listTimers(tenantId)
			.find(
				(timer) =>
					timer.workerId === workerId && timer.status === "running",
			);
		if (running)
			throw new ApiError(
				"TIMER_ALREADY_RUNNING",
				`Worker ${workerId} already has a running timer`,
				409,
				{ timerId: running.id, taskId: running.taskId },
			);
		const now = Date.now();
		const timer: TaskTimer = {
			id: randomUUID(),
			tenantId: normalizeTenant(tenantId),
			taskId: task.id,
			projectId: task.projectId,
			workerId,
			workerType,
			status: "running",
			startedAt: input.startedAt ?? now,
			note: assertOptionalText(input.note, "note"),
			hourlyRate: input.hourlyRate,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertTimer(timer);
		this.audit(
			options,
			timer.tenantId,
			"projects.timer-started",
			"task-timer",
			timer.id,
			{
				taskId: task.id,
				workerId,
			},
		);
		return timer;
	}

	getActiveTimer(tenantId: string, workerId: string): TaskTimer | null {
		assertNonEmptyString(workerId, "workerId");
		return (
			this.store
				.listTimers(tenantId)
				.find(
					(timer) =>
						timer.workerId === workerId &&
						timer.status === "running",
				) ?? null
		);
	}

	/**
	 * PRJ-UP26: stops a timer and books the elapsed span as a time
	 * log (minutes rounded up, minimum 1). Stopping twice is a safe
	 * no-op returning the original timer + log.
	 */
	stopTaskTimer(
		tenantId: string,
		timerId: string,
		input: { stoppedAt?: number; note?: string } = {},
		options: CallOptions = {},
	): { timer: TaskTimer; timeLog: TimeLog } {
		const timer = this.store.findTimer(tenantId, timerId);
		if (!timer)
			throw new ApiError("TIMER_NOT_FOUND", "Task timer not found", 404);
		if (timer.status === "stopped" && timer.timeLogId) {
			const timeLog = this.store
				.listTimeLogs(tenantId)
				.find((log) => log.id === timer.timeLogId);
			if (timeLog) return { timer, timeLog };
		}
		const stoppedAt =
			assertOptionalEpoch(input?.stoppedAt, "stoppedAt") ?? Date.now();
		const stopNote = assertOptionalText(input?.note, "note");
		if (stoppedAt <= timer.startedAt)
			throw new ApiError(
				"INVALID_TIMER_SPAN",
				"stoppedAt must be after the timer start",
				400,
				{ startedAt: timer.startedAt, stoppedAt },
			);
		const minutes = Math.max(
			Math.ceil((stoppedAt - timer.startedAt) / 60_000),
			1,
		);
		const timeLog = this.logTime(
			tenantId,
			timer.taskId,
			{
				workerId: timer.workerId,
				workerType: timer.workerType,
				minutes,
				date: new Date(stoppedAt).toISOString().slice(0, 10),
				hourlyRate: timer.hourlyRate,
				note: stopNote ?? timer.note,
			},
			options,
		);
		const updated: TaskTimer = {
			...timer,
			status: "stopped",
			stoppedAt,
			timeLogId: timeLog.id,
			minutes,
			updatedAt: Date.now(),
		};
		this.store.updateTimer(updated);
		this.audit(
			options,
			updated.tenantId,
			"projects.timer-stopped",
			"task-timer",
			updated.id,
			{
				taskId: updated.taskId,
				status: updated.status,
				minutes,
				cost: timeLog.cost,
			},
			{ taskId: timer.taskId, status: timer.status },
		);
		return { timer: updated, timeLog };
	}

	/**
	 * PRJ-UP26: real-time profitability — revenue (contract value or
	 * budget) minus logged labour cost and the accrued cost of timers
	 * still running, plus a forecast that prices remaining estimated
	 * minutes at the blended hourly rate.
	 */
	getProjectProfitability(
		tenantId: string,
		projectId: string,
		input: { asOf?: number } = {},
	): ProjectProfitability {
		const project = this.getProject(tenantId, projectId);
		const asOf = assertOptionalEpoch(input.asOf, "asOf") ?? Date.now();
		const report = this.getProjectReport(tenantId, projectId);
		const logs = this.store
			.listTimeLogs(tenantId)
			.filter((log) => log.projectId === project.id);
		const loggedByTask = new Map<string, number>();
		for (const log of logs)
			loggedByTask.set(
				log.taskId,
				(loggedByTask.get(log.taskId) ?? 0) + log.minutes,
			);
		const blendedHourlyRate =
			report.totalLoggedMinutes > 0
				? Math.round(
						report.totalCost / (report.totalLoggedMinutes / 60),
					)
				: (project.hourlyRate ?? 0);
		const running = this.store
			.listTimers(tenantId)
			.filter(
				(timer) =>
					timer.projectId === project.id &&
					timer.status === "running",
			);
		const accruedTimerCost = running.reduce((sum, timer) => {
			const minutes = Math.max((asOf - timer.startedAt) / 60_000, 0);
			const rate =
				timer.hourlyRate ?? project.hourlyRate ?? blendedHourlyRate;
			return sum + costOfLog(minutes, rate);
		}, 0);
		const remainingEstimatedMinutes = this.store
			.listTasks(tenantId)
			.filter(
				(task) =>
					task.projectId === project.id && task.status !== "done",
			)
			.reduce(
				(sum, task) =>
					sum +
					Math.max(
						(task.estimatedMinutes ?? getNumberSetting(tenantId, "projects.defaultTaskMinutes", DEFAULT_TASK_MINUTES)) -
							(loggedByTask.get(task.id) ?? 0),
						0,
					),
				0,
			);
		const revenue = project.contractValue ?? project.budget;
		const totalCost = report.totalCost + accruedTimerCost;
		const grossProfit = revenue - totalCost;
		const forecastTotalCost =
			totalCost + costOfLog(remainingEstimatedMinutes, blendedHourlyRate);
		const forecastProfit = revenue - forecastTotalCost;
		const marginPercent =
			revenue === 0 ? 0 : Math.round((grossProfit / revenue) * 1000) / 10;
		return {
			projectId: project.id,
			code: project.code,
			asOf,
			revenue,
			revenueSource:
				project.contractValue !== undefined
					? "contractValue"
					: "budget",
			budget: project.budget,
			loggedMinutes: report.totalLoggedMinutes,
			laborCost: report.totalCost,
			runningTimerCount: running.length,
			accruedTimerCost,
			totalCost,
			grossProfit,
			marginPercent,
			progressPercent: report.progressPercent,
			remainingEstimatedMinutes,
			blendedHourlyRate,
			forecastTotalCost,
			forecastProfit,
			health:
				forecastProfit < 0 || grossProfit < 0
					? "loss-making"
					: marginPercent < 10
						? "watch"
						: "healthy",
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
		before?: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? getAuditContext()?.actorId ?? "system",
			action,
			module: "projects-tasks",
			result: "allowed",
			objectType,
			objectId,
			correlationId: options.correlationId,
			before,
			after,
		});
	}

	private projectSnapshot(project: Project): Record<string, unknown> {
		return {
			code: project.code,
			status: project.status,
			budget: project.budget,
			contractValue: project.contractValue,
			hourlyRate: project.hourlyRate,
			nameLength: project.name.length,
		};
	}

	private taskSnapshot(task: ProjectTask): Record<string, unknown> {
		return {
			projectId: task.projectId,
			status: task.status,
			priority: task.priority,
			assigneeId: task.assigneeId ?? null,
			dueDate: task.dueDate ?? null,
			titleLength: task.title.length,
		};
	}
}
