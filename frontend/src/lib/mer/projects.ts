import {
  merGet,
  merPatch,
  merPost,
  type PageResult,
} from "./api";
import { getDefaultOrgId } from "./auth";

// ─────────────────────────────────────────────────────────────────────────────
// projects-tasks API surface (frontend Phase 4 — Operations group).
//
// Mirrors the backend domain model 1:1
// (packages/backend-modules/src/groups/operations/modules/
// projects-tasks/domain/projects-tasks.ts): projects with budgets,
// milestones, tasks assigned to HRM employees (or plain user ids),
// and time logs whose cost rolls up against the project budget.
// Every time log snapshots its hourly rate at logging time — the
// explicit rate on the log wins, otherwise the project's default
// rate applies; a done task accepts no further logs, and a project
// completes only when every task is done. The generated menu groups
// this module into just two submenus (projects, tasks); milestones,
// time logs and the budget report live inside them.
//
// ─────────────────────────────────────────────────────────────────────────────

export type ProjectStatus = "planned" | "active" | "completed" | "cancelled";

export interface Project {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  description?: string;
  status: ProjectStatus;
  budget: number;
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
  workerId: string;
  workerType: AssigneeType;
  minutes: number;
  date: string;
  note?: string;
  hourlyRate: number;
  cost: number;
  createdAt: number;
}

export interface ProjectReport {
  projectId: string;
  code: string;
  status: ProjectStatus;
  taskCount: number;
  completedTaskCount: number;
  progressPercent: number;
  totalLoggedMinutes: number;
  totalCost: number;
  budget: number;
  budgetUsedPercent: number;
  remainingBudget: number;
}

const base = (orgId: string) => `/orgs/${orgId}/projects`;

export const prjOrgId = (): string => getDefaultOrgId();

async function pageOf<T>(
  path: string,
  params: Record<string, unknown> = {}
): Promise<PageResult<T>> {
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 20);
  const data: any = await merGet<any>(path, {
    params: { ...params, page, pageSize },
  });
  if (Array.isArray(data)) {
    return { items: data, total: data.length, page, pageSize, totalPages: 1 };
  }
  const items: T[] = data?.items ?? [];
  const total = data?.total ?? items.length;
  return {
    items,
    total,
    page: data?.page ?? page,
    pageSize: data?.pageSize ?? pageSize,
    totalPages:
      data?.totalPages ??
      (total > 0 ? Math.ceil(total / (data?.pageSize ?? pageSize)) : 0),
  };
}

async function listOf<T>(path: string, params: Record<string, unknown> = {}): Promise<T[]> {
  const data: any = await merGet<any>(path, { params });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

const PROJECT_ID = "d1111111-1111-4111-8111-111111111111";
const MILESTONE_ID = "d2222222-2222-4222-8222-222222222222";
const TASK_ID = "d3333333-3333-4333-8333-333333333333";
const EMP_ID = "b3333333-3333-4333-8333-333333333333";

// ── Projects (+ milestones + budget report) ────────────────────────────────
export interface ProjectBody {
  code: string;
  name: string;
  description?: string;
  budget: number;
  hourlyRate?: number;
  managerId?: string;
  startsAt?: number;
  endsAt?: number;
}

export async function listProjects(
  orgId: string,
  filter: { status?: ProjectStatus; search?: string } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<Project>> {
    return pageOf<Project>(base(orgId), { ...filter, page, pageSize });
}

export async function getProject(
  orgId: string,
  projectId: string
): Promise<Project> {
    return merGet<Project>(`${base(orgId)}/${projectId}`);
}

export async function createProject(
  orgId: string,
  body: ProjectBody
): Promise<Project> {
    return merPost<Project>(base(orgId), body);
}

export async function updateProject(
  orgId: string,
  projectId: string,
  body: Partial<ProjectBody> & { status?: ProjectStatus }
): Promise<Project> {
    return merPatch<Project>(`${base(orgId)}/${projectId}`, body);
}

export async function completeProject(
  orgId: string,
  projectId: string
): Promise<Project> {
    return merPost<Project>(`${base(orgId)}/${projectId}/complete`, {});
}

export async function getProjectReport(
  orgId: string,
  projectId: string
): Promise<ProjectReport> {
    return merGet<ProjectReport>(`${base(orgId)}/${projectId}/report`);
}

export async function listMilestones(
  orgId: string,
  projectId: string
): Promise<Milestone[]> {
    return listOf<Milestone>(`${base(orgId)}/${projectId}/milestones`);
}

export async function createMilestone(
  orgId: string,
  projectId: string,
  body: { name: string; dueDate?: number }
): Promise<Milestone> {
    return merPost<Milestone>(`${base(orgId)}/${projectId}/milestones`, body);
}

export async function completeMilestone(
  orgId: string,
  projectId: string,
  milestoneId: string
): Promise<Milestone> {
    return merPost<Milestone>(
    `${base(orgId)}/${projectId}/milestones/${milestoneId}/complete`,
    {}
  );
}

// ── Tasks (+ time logs + cost rollup) ──────────────────────────────────────
export interface TaskBody {
  title: string;
  description?: string;
  milestoneId?: string;
  assigneeId?: string;
  assigneeType?: AssigneeType;
  priority?: TaskPriority;
  dueDate?: number;
  estimatedMinutes?: number;
}

export async function listTasks(
  orgId: string,
  filter: { projectId?: string; assigneeId?: string; status?: TaskStatus } = {},
  page = 1,
  pageSize = 20
): Promise<PageResult<ProjectTask>> {
    return pageOf<ProjectTask>(`${base(orgId)}/tasks`, { ...filter, page, pageSize });
}

export async function getTask(orgId: string, taskId: string): Promise<ProjectTask> {
    return merGet<ProjectTask>(`${base(orgId)}/tasks/${taskId}`);
}

export async function createTask(
  orgId: string,
  projectId: string,
  body: TaskBody
): Promise<ProjectTask> {
    return merPost<ProjectTask>(`${base(orgId)}/${projectId}/tasks`, body);
}

export async function setTaskStatus(
  orgId: string,
  taskId: string,
  status: TaskStatus
): Promise<ProjectTask> {
    return merPost<ProjectTask>(`${base(orgId)}/tasks/${taskId}/status`, { status });
}

export interface TimeLogBody {
  workerId: string;
  workerType?: AssigneeType;
  minutes: number;
  date: string;
  hourlyRate?: number;
  note?: string;
}

export async function listTimeLogs(
  orgId: string,
  taskId: string
): Promise<TimeLog[]> {
    return listOf<TimeLog>(`${base(orgId)}/tasks/${taskId}/time-logs`);
}

export async function logTime(
  orgId: string,
  taskId: string,
  body: TimeLogBody
): Promise<TimeLog> {
    return merPost<TimeLog>(`${base(orgId)}/tasks/${taskId}/time-logs`, body);
}
