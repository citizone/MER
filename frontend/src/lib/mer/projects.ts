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

function toPage<T>(data: any, page: number, pageSize: number): PageResult<T> {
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

function toList<T>(data: any): T[] {
  return Array.isArray(data) ? data : (data?.items ?? []);
}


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
  const data: any = await merGet<any>(`${base(orgId)}`, {
    params: { ...filter, page, pageSize },
  });
  return toPage<Project>(data, page, pageSize);
}

export async function getProject(
  orgId: string,
  projectId: string
): Promise<Project> {
    return merGet<Project>(`${base(orgId)}/${encodeURIComponent(projectId)}`);
}

export async function createProject(
  orgId: string,
  body: ProjectBody
): Promise<Project> {
    return merPost<Project>(`${base(orgId)}`, body);
}

export async function updateProject(
  orgId: string,
  projectId: string,
  body: Partial<ProjectBody> & { status?: ProjectStatus }
): Promise<Project> {
    return merPatch<Project>(`${base(orgId)}/${encodeURIComponent(projectId)}`, body);
}

export async function completeProject(
  orgId: string,
  projectId: string
): Promise<Project> {
    return merPost<Project>(`${base(orgId)}/${encodeURIComponent(projectId)}/complete`, {});
}

export async function getProjectReport(
  orgId: string,
  projectId: string
): Promise<ProjectReport> {
    return merGet<ProjectReport>(`${base(orgId)}/${encodeURIComponent(projectId)}/report`);
}

export async function listMilestones(
  orgId: string,
  projectId: string
): Promise<Milestone[]> {
  const data: any = await merGet<any>(
    `${base(orgId)}/${encodeURIComponent(projectId)}/milestones`
  );
  return toList<Milestone>(data);
}

export async function createMilestone(
  orgId: string,
  projectId: string,
  body: { name: string; dueDate?: number }
): Promise<Milestone> {
    return merPost<Milestone>(`${base(orgId)}/${encodeURIComponent(projectId)}/milestones`, body);
}

export async function completeMilestone(
  orgId: string,
  projectId: string,
  milestoneId: string
): Promise<Milestone> {
    return merPost<Milestone>(
    `${base(orgId)}/${encodeURIComponent(projectId)}/milestones/${encodeURIComponent(milestoneId)}/complete`,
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
  const data: any = await merGet<any>(`${base(orgId)}/tasks`, {
    params: { ...filter, page, pageSize },
  });
  return toPage<ProjectTask>(data, page, pageSize);
}

export async function getTask(orgId: string, taskId: string): Promise<ProjectTask> {
    return merGet<ProjectTask>(`${base(orgId)}/tasks/${encodeURIComponent(taskId)}`);
}

export async function createTask(
  orgId: string,
  projectId: string,
  body: TaskBody
): Promise<ProjectTask> {
    return merPost<ProjectTask>(`${base(orgId)}/${encodeURIComponent(projectId)}/tasks`, body);
}

export async function setTaskStatus(
  orgId: string,
  taskId: string,
  status: TaskStatus
): Promise<ProjectTask> {
    return merPost<ProjectTask>(`${base(orgId)}/tasks/${encodeURIComponent(taskId)}/status`, { status });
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
  const data: any = await merGet<any>(
    `${base(orgId)}/tasks/${encodeURIComponent(taskId)}/time-logs`
  );
  return toList<TimeLog>(data);
}

export async function logTime(
  orgId: string,
  taskId: string,
  body: TimeLogBody
): Promise<TimeLog> {
    return merPost<TimeLog>(`${base(orgId)}/tasks/${encodeURIComponent(taskId)}/time-logs`, body);
}

// ── Templates / forecast / profitability / timer (UP26) ────────────────────
export interface ProjectTemplate {
  id: string;
  code: string;
  name: string;
  workType: string;
  description?: string;
  defaultBudget?: number;
  hourlyRate?: number;
  milestones: { name: string; dueOffsetDays?: number }[];
  tasks: {
    title: string; description?: string; priority?: TaskPriority;
    estimatedMinutes?: number; dueOffsetDays?: number;
  }[];
  createdAt: number;
  updatedAt: number;
}
export async function listProjectTemplates(orgId: string): Promise<ProjectTemplate[]> {
  const data: any = await merGet<any>(`${base(orgId)}/templates`);
  return toList<ProjectTemplate>(data);
}
export async function createProjectTemplate(
  orgId: string,
  body: {
    code: string; name: string; workType: string; description?: string;
    defaultBudget?: number; hourlyRate?: number;
    milestones?: { name: string; dueOffsetDays?: number }[];
    tasks: { title: string; priority?: TaskPriority; estimatedMinutes?: number; dueOffsetDays?: number }[];
  }
): Promise<ProjectTemplate> {
  return merPost<ProjectTemplate>(`${base(orgId)}/templates`, body);
}
export async function instantiateProjectTemplate(
  orgId: string,
  templateId: string,
  body: {
    code: string;
    name: string;
    budget?: number;
    contractValue?: number;
    startsAt?: number;
    candidates?: AssignmentCandidate[];
  }
): Promise<{
  project: Project;
  milestones: Milestone[];
  tasks: ProjectTask[];
  assignments: TaskAssignment[];
}> {
  return merPost(`${base(orgId)}/templates/${encodeURIComponent(templateId)}/instantiate`, body);
}
export type MilestoneRisk = "done" | "on-track" | "at-risk" | "late" | "no-due-date";
export interface ProjectForecast {
  code: string;
  asOf: number;
  risk: MilestoneRisk;
  lateMilestoneCount: number;
  atRiskMilestoneCount: number;
  milestones: {
    name: string; status: MilestoneStatus; dueDate?: number;
    taskCount: number; completedTaskCount: number; overdueTaskCount: number;
    remainingMinutes: number; forecastCompletionAt?: number;
    delayDays: number; risk: MilestoneRisk;
    recoveryActions: {
      description: string;
      descriptionKey?: string;
      descriptionParams?: Record<string, string | number>;
    }[];
  }[];
}
export async function getProjectForecast(
  orgId: string,
  projectId: string
): Promise<ProjectForecast> {
  return merGet<ProjectForecast>(`${base(orgId)}/${encodeURIComponent(projectId)}/forecast`);
}
export interface ProjectProfitability {
  code: string;
  revenue: number;
  budget: number;
  loggedMinutes: number;
  laborCost: number;
  runningTimerCount: number;
  totalCost: number;
  grossProfit: number;
  marginPercent: number;
  progressPercent: number;
  forecastTotalCost: number;
  forecastProfit: number;
  health: "healthy" | "watch" | "loss-making";
}
export async function getProjectProfitability(
  orgId: string,
  projectId: string
): Promise<ProjectProfitability> {
  return merGet<ProjectProfitability>(`${base(orgId)}/${encodeURIComponent(projectId)}/profitability`);
}
export interface TaskTimer {
  id: string;
  taskId: string;
  projectId: string;
  status: "running" | "stopped";
  startedAt: number;
  stoppedAt?: number;
  minutes?: number;
  createdAt: number;
  updatedAt: number;
}
export async function startTaskTimer(
  orgId: string,
  taskId: string,
  body: {
    workerId: string;
    workerType?: AssigneeType;
    note?: string;
    startedAt?: number;
    hourlyRate?: number;
  }
): Promise<TaskTimer> {
  return merPost<TaskTimer>(`${base(orgId)}/tasks/${encodeURIComponent(taskId)}/timer/start`, body);
}
export interface StopTaskTimerResult {
  timer: TaskTimer;
  timeLog: TimeLog;
}

export async function stopTaskTimer(
  orgId: string,
  timerId: string,
  body: { stoppedAt?: number; note?: string } = {}
): Promise<StopTaskTimerResult> {
  return merPost<StopTaskTimerResult>(
    `${base(orgId)}/timers/${encodeURIComponent(timerId)}/stop`,
    body
  );
}

// ── Template detail, auto-assign, active timer ─────────────────────────────
export interface AssignmentCandidate {
  assigneeId: string;
  assigneeType?: AssigneeType;
  skills?: string[];
  capacityMinutes?: number;
}

export interface TaskAssignment {
  taskId: string;
  title: string;
  assigneeId?: string;
  assigneeType?: AssigneeType;
  loadMinutesBefore?: number;
  loadMinutesAfter?: number;
  overCapacity?: boolean;
  reason: string;
}

export async function getProjectTemplate(
  orgId: string,
  templateId: string
): Promise<ProjectTemplate> {
  return merGet<ProjectTemplate>(`${base(orgId)}/templates/${encodeURIComponent(templateId)}`);
}

export async function autoAssignProjectTasks(
  orgId: string,
  projectId: string,
  body: { candidates: AssignmentCandidate[]; taskIds?: string[] }
): Promise<{ assignments: TaskAssignment[]; tasks: ProjectTask[] }> {
  return merPost<{ assignments: TaskAssignment[]; tasks: ProjectTask[] }>(
    `${base(orgId)}/${projectId}/auto-assign`,
    body
  );
}

export async function getActiveTimer(
  orgId: string,
  workerId: string
): Promise<TaskTimer | null> {
  return merGet<TaskTimer | null>(`${base(orgId)}/timers/active`, {
    params: { workerId },
  });
}
