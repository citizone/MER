import type {
    Milestone,
    Project,
    ProjectTask,
    TimeLog,
} from "../domain/projects-tasks";

/**
 * Storage contract for the projects & tasks module. The same interface
 * is what a persistent (PostgreSQL) implementation must honour — rows
 * are only ever visible to their own tenant.
 */
export interface ProjectsTasksStore {
    insertProject(project: Project): void;
    updateProject(project: Project): void;
    listProjects(tenantId: string): Project[];
    findProject(tenantId: string, projectId: string): Project | undefined;
    findProjectByCode(tenantId: string, code: string): Project | undefined;
    insertMilestone(milestone: Milestone): void;
    updateMilestone(milestone: Milestone): void;
    listMilestones(tenantId: string): Milestone[];
    findMilestone(tenantId: string, milestoneId: string): Milestone | undefined;
    insertTask(task: ProjectTask): void;
    updateTask(task: ProjectTask): void;
    listTasks(tenantId: string): ProjectTask[];
    findTask(tenantId: string, taskId: string): ProjectTask | undefined;
    insertTimeLog(log: TimeLog): void;
    listTimeLogs(tenantId: string): TimeLog[];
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

/** In-memory ProjectsTasksStore keyed by tenant. */
export class InMemoryProjectsTasksStore implements ProjectsTasksStore {
    private readonly projects = new Map<string, Project[]>();
    private readonly milestones = new Map<string, Milestone[]>();
    private readonly tasks = new Map<string, ProjectTask[]>();
    private readonly timeLogs = new Map<string, TimeLog[]>();

    insertProject(project: Project): void {
        bucket(this.projects, project.tenantId).push(project);
    }
    updateProject(project: Project): void {
        replace(bucket(this.projects, project.tenantId), project);
    }
    listProjects(tenantId: string): Project[] {
        return [...(this.projects.get(tenantKey(tenantId)) ?? [])];
    }
    findProject(tenantId: string, projectId: string): Project | undefined {
        return this.listProjects(tenantId).find(
            (entry) => entry.id === projectId,
        );
    }
    findProjectByCode(tenantId: string, code: string): Project | undefined {
        return this.listProjects(tenantId).find((entry) => entry.code === code);
    }

    insertMilestone(milestone: Milestone): void {
        bucket(this.milestones, milestone.tenantId).push(milestone);
    }
    updateMilestone(milestone: Milestone): void {
        replace(bucket(this.milestones, milestone.tenantId), milestone);
    }
    listMilestones(tenantId: string): Milestone[] {
        return [...(this.milestones.get(tenantKey(tenantId)) ?? [])];
    }
    findMilestone(
        tenantId: string,
        milestoneId: string,
    ): Milestone | undefined {
        return this.listMilestones(tenantId).find(
            (entry) => entry.id === milestoneId,
        );
    }

    insertTask(task: ProjectTask): void {
        bucket(this.tasks, task.tenantId).push(task);
    }
    updateTask(task: ProjectTask): void {
        replace(bucket(this.tasks, task.tenantId), task);
    }
    listTasks(tenantId: string): ProjectTask[] {
        return [...(this.tasks.get(tenantKey(tenantId)) ?? [])];
    }
    findTask(tenantId: string, taskId: string): ProjectTask | undefined {
        return this.listTasks(tenantId).find((entry) => entry.id === taskId);
    }

    insertTimeLog(log: TimeLog): void {
        bucket(this.timeLogs, log.tenantId).push(log);
    }
    listTimeLogs(tenantId: string): TimeLog[] {
        return [...(this.timeLogs.get(tenantKey(tenantId)) ?? [])];
    }
}
