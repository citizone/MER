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
    AssigneeType,
    ProjectStatus,
    TaskPriority,
    TaskStatus,
} from "../../domain/projects-tasks";
import { PROJECTS_TASKS_PERMISSION } from "./permission";

interface ProjectBody {
    code: string;
    name: string;
    description?: string;
    budget: number;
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
                actorId: body.actorId,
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
                actorId: body.actorId,
                correlationId: body.correlationId,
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
                actorId: body.actorId,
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
                actorId: body.actorId,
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
        return { data: this.projects.completeMilestone(orgId, milestoneId) };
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
                actorId: body.actorId,
            }),
        };
    }
}
