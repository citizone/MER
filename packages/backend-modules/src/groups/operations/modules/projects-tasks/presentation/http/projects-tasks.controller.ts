import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { ProjectsTasksService } from "../../application/projects-tasks.service";
import type {
	AssignmentCandidate,
	AssigneeType,
	ProjectStatus,
	ProjectTemplateMilestone,
	ProjectTemplateTask,
	TaskPriority,
	TaskStatus,
} from "../../domain/projects-tasks";
import { PROJECTS_TASKS_PERMISSION } from "./permission";

interface ProjectBody {
	code: string;
	name: string;
	description?: string;
	budget: number;
	contractValue?: number;
	hourlyRate?: number;
	managerId?: string;
	startsAt?: number;
	endsAt?: number;
	actorId?: string;
}

interface TaskBody {
	title: string;
	description?: string;
	milestoneId?: string;
	assigneeId?: string;
	assigneeType?: AssigneeType;
	priority?: TaskPriority;
	dueDate?: number;
	estimatedMinutes?: number;
	actorId?: string;
}

interface TimeLogBody {
	workerId: string;
	workerType?: AssigneeType;
	minutes: number;
	date: string;
	hourlyRate?: number;
	note?: string;
	actorId?: string;
}

/**
 * Projects & tasks API (PRJ): projects with budgets, milestones,
 * tasks, time logs and the progress report. Writes declare the
 * projects-tasks.manage permission.
 */
@Controller({ path: "orgs/:orgId/projects", version: "1" })
export class ProjectsTasksController {
	constructor(
		@Inject(ProjectsTasksService)
		private readonly projects: ProjectsTasksService,
	) {}

	@Post()
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.manage")
	async createProject(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: ProjectBody,
	) {
		return {
			data: this.projects.createProject(orgId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get()
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.read")
	async listProjects(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: ProjectStatus,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.projects.listProjects(
				orgId,
				{ status, search },
				{ page, pageSize },
			),
		};
	}

	/** FullCalendar feed: project spans + milestone/task due dates. */
	@Get("calendar/events")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.read")
	async getCalendarEvents(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("from") from?: string,
		@Query("to") to?: string,
		@Query("category") category?: string,
		@Query("projectId") projectId?: string,
		@Query("assigneeId") assigneeId?: string,
		@Query("status") status?: string,
	) {
		return {
			data: this.projects.getCalendarEvents(orgId, {
				from,
				to,
				category,
				projectId,
				assigneeId,
				status,
			}),
		};
	}

	@Get("tasks")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.read")
	async listTasks(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("projectId") projectId?: string,
		@Query("assigneeId") assigneeId?: string,
		@Query("status") status?: TaskStatus,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.projects.listTasks(
				orgId,
				{ projectId, assigneeId, status },
				{ page, pageSize },
			),
		};
	}

	@Get("tasks/:taskId")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.read")
	async getTask(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("taskId", new ParseUUIDPipe()) taskId: string,
	) {
		return { data: this.projects.getTask(orgId, taskId) };
	}

	@Post("tasks/:taskId/status")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.manage")
	async setTaskStatus(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("taskId", new ParseUUIDPipe()) taskId: string,
		@Body()
		body: { status: TaskStatus; actorId?: string; correlationId?: string },
	) {
		return {
			data: this.projects.setTaskStatus(orgId, taskId, body.status, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Post("tasks/:taskId/time-logs")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.manage")
	async logTime(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("taskId", new ParseUUIDPipe()) taskId: string,
		@Body() body: TimeLogBody,
	) {
		return {
			data: this.projects.logTime(orgId, taskId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("tasks/:taskId/time-logs")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.read")
	async listTimeLogs(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("taskId", new ParseUUIDPipe()) taskId: string,
	) {
		return { data: this.projects.listTimeLogs(orgId, { taskId }) };
	}

	// ── PRJ-UP26: templates, auto-assign, forecast, timer, profit ───
	// (static segments before the :projectId routes below)

	@Post("templates")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.manage")
	async createProjectTemplate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			code: string;
			name: string;
			workType: string;
			description?: string;
			defaultBudget?: number;
			hourlyRate?: number;
			milestones?: ProjectTemplateMilestone[];
			tasks: ProjectTemplateTask[];
			actorId?: string;
		},
	) {
		return {
			data: this.projects.createProjectTemplate(orgId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("templates")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.read")
	async listProjectTemplates(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("workType") workType?: string,
	) {
		return {
			data: this.projects.listProjectTemplates(orgId, { workType }),
		};
	}

	@Get("templates/:templateId")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.read")
	async getProjectTemplate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("templateId", new ParseUUIDPipe()) templateId: string,
	) {
		return { data: this.projects.getProjectTemplate(orgId, templateId) };
	}

	@Post("templates/:templateId/instantiate")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.manage")
	async instantiateProjectTemplate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("templateId", new ParseUUIDPipe()) templateId: string,
		@Body()
		body: {
			code: string;
			name: string;
			budget?: number;
			contractValue?: number;
			hourlyRate?: number;
			managerId?: string;
			startsAt?: number;
			candidates?: AssignmentCandidate[];
			actorId?: string;
		},
	) {
		return {
			data: this.projects.instantiateProjectTemplate(
				orgId,
				templateId,
				body,
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	@Post("tasks/:taskId/timer/start")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.manage")
	async startTaskTimer(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("taskId", new ParseUUIDPipe()) taskId: string,
		@Body()
		body: {
			workerId: string;
			workerType?: AssigneeType;
			startedAt?: number;
			note?: string;
			hourlyRate?: number;
			actorId?: string;
		},
	) {
		return {
			data: this.projects.startTaskTimer(orgId, taskId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("timers/:timerId/stop")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.manage")
	async stopTaskTimer(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("timerId", new ParseUUIDPipe()) timerId: string,
		@Body() body: { stoppedAt?: number; note?: string; actorId?: string },
	) {
		return {
			data: this.projects.stopTaskTimer(orgId, timerId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("timers/active")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.read")
	async getActiveTimer(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("workerId") workerId: string,
	) {
		return { data: this.projects.getActiveTimer(orgId, workerId) };
	}

	@Post(":projectId/auto-assign")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.manage")
	async autoAssignProjectTasks(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("projectId", new ParseUUIDPipe()) projectId: string,
		@Body()
		body: {
			candidates: AssignmentCandidate[];
			taskIds?: string[];
			actorId?: string;
		},
	) {
		return {
			data: this.projects.autoAssignProjectTasks(orgId, projectId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get(":projectId/forecast")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.read")
	async getProjectForecast(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("projectId", new ParseUUIDPipe()) projectId: string,
		@Query("asOf") asOf?: string,
		@Query("dailyCapacityMinutes") dailyCapacityMinutes?: string,
		@Query("atRiskThresholdDays") atRiskThresholdDays?: string,
	) {
		return {
			data: this.projects.getProjectForecast(orgId, projectId, {
				asOf: asOf === undefined ? undefined : Number(asOf),
				dailyCapacityMinutes:
					dailyCapacityMinutes === undefined
						? undefined
						: Number(dailyCapacityMinutes),
				atRiskThresholdDays:
					atRiskThresholdDays === undefined
						? undefined
						: Number(atRiskThresholdDays),
			}),
		};
	}

	@Get(":projectId/profitability")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.read")
	async getProjectProfitability(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("projectId", new ParseUUIDPipe()) projectId: string,
		@Query("asOf") asOf?: string,
	) {
		return {
			data: this.projects.getProjectProfitability(orgId, projectId, {
				asOf: asOf === undefined ? undefined : Number(asOf),
			}),
		};
	}

	@Get(":projectId")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.read")
	async getProject(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("projectId", new ParseUUIDPipe()) projectId: string,
	) {
		return { data: this.projects.getProject(orgId, projectId) };
	}

	@Patch(":projectId")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.manage")
	async updateProject(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("projectId", new ParseUUIDPipe()) projectId: string,
		@Body() body: Partial<ProjectBody>,
	) {
		return { data: this.projects.updateProject(orgId, projectId, body) };
	}

	@Post(":projectId/complete")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.manage")
	async completeProject(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("projectId", new ParseUUIDPipe()) projectId: string,
		@Body() body: { actorId?: string; correlationId?: string },
	) {
		return {
			data: this.projects.completeProject(orgId, projectId, {
				actorId: body?.actorId,
				correlationId: body?.correlationId,
			}),
		};
	}

	@Get(":projectId/report")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.read")
	async getProjectReport(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("projectId", new ParseUUIDPipe()) projectId: string,
	) {
		return { data: this.projects.getProjectReport(orgId, projectId) };
	}

	@Post(":projectId/milestones")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.manage")
	async createMilestone(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("projectId", new ParseUUIDPipe()) projectId: string,
		@Body() body: { name: string; dueDate?: number; actorId?: string },
	) {
		return {
			data: this.projects.createMilestone(orgId, projectId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get(":projectId/milestones")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.read")
	async listMilestones(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("projectId", new ParseUUIDPipe()) projectId: string,
	) {
		return { data: this.projects.listMilestones(orgId, projectId) };
	}

	@Post(":projectId/milestones/:milestoneId/complete")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.manage")
	async completeMilestone(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("projectId", new ParseUUIDPipe()) projectId: string,
		@Param("milestoneId", new ParseUUIDPipe()) milestoneId: string,
	) {
		return {
			data: this.projects.completeMilestone(
				orgId,
				projectId,
				milestoneId,
			),
		};
	}

	@Post(":projectId/tasks")
	@SetMetadata(PROJECTS_TASKS_PERMISSION, "projects-tasks.manage")
	async createTask(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("projectId", new ParseUUIDPipe()) projectId: string,
		@Body() body: TaskBody,
	) {
		return {
			data: this.projects.createTask(orgId, projectId, body, {
				actorId: body?.actorId,
			}),
		};
	}
}
