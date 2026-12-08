import {
  merGet,
  merPatch,
  merPost,
  USE_MOCK,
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
// Mock fallback follows the foundation convention (NEXT_PUBLIC_USE_MOCK).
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

const mockDelay = <T,>(value: T): Promise<T> =>
  new Promise(resolve => setTimeout(() => resolve(value), 150));

function mockPage<T>(all: T[], page = 1, pageSize = 20): PageResult<T> {
  const total = all.length;
  return {
    items: all.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// ── Mock fixtures (USE_MOCK only) ──────────────────────────────────────────
const PROJECT_ID = "d1111111-1111-4111-8111-111111111111";
const MILESTONE_ID = "d2222222-2222-4222-8222-222222222222";
const TASK_ID = "d3333333-3333-4333-8333-333333333333";
const EMP_ID = "b3333333-3333-4333-8333-333333333333";

let mockProjects: Project[] = [
  {
    id: PROJECT_ID,
    tenantId: "mock",
    code: "PRJ-ERP",
    name: "Triển khai MER tại chuỗi Minh Anh",
    description: "Giai đoạn 1: POS + tồn kho cho 3 cửa hàng.",
    status: "active",
    budget: 120000000,
    hourlyRate: 150000,
    startsAt: 1733000000000,
    createdAt: 1732900000000,
    updatedAt: 1733600000000,
  },
];

let mockMilestones: Milestone[] = [
  {
    id: MILESTONE_ID,
    tenantId: "mock",
    projectId: PROJECT_ID,
    name: "Go-live cửa hàng 1",
    dueDate: 1736200000000,
    status: "open",
    createdAt: 1733000000000,
    updatedAt: 1733000000000,
  },
];

let mockTasks: ProjectTask[] = [
  {
    id: TASK_ID,
    tenantId: "mock",
    projectId: PROJECT_ID,
    milestoneId: MILESTONE_ID,
    title: "Nhập dữ liệu sản phẩm ban đầu",
    assigneeId: EMP_ID,
    assigneeType: "employee",
    status: "in-progress",
    priority: "high",
    dueDate: 1735000000000,
    estimatedMinutes: 480,
    createdAt: 1733100000000,
    updatedAt: 1733600000000,
  },
  {
    id: "d3434343-4343-4434-8434-343434343434",
    tenantId: "mock",
    projectId: PROJECT_ID,
    title: "Đào tạo thu ngân ca 1",
    assigneeType: "employee",
    status: "todo",
    priority: "medium",
    estimatedMinutes: 240,
    createdAt: 1733100000000,
    updatedAt: 1733100000000,
  },
];

let mockLogs: TimeLog[] = [
  {
    id: "d4444444-4444-4444-8444-444444444444",
    tenantId: "mock",
    taskId: TASK_ID,
    projectId: PROJECT_ID,
    workerId: EMP_ID,
    workerType: "employee",
    minutes: 240,
    date: "2026-12-07",
    note: "Nhập 60% danh mục",
    hourlyRate: 150000,
    cost: 600000,
    createdAt: 1733600000000,
  },
];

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
  if (USE_MOCK) {
    const q = (filter.search ?? "").toLowerCase();
    return mockDelay(
      mockPage(
        mockProjects.filter(
          p =>
            (!filter.status || p.status === filter.status) &&
            (!q ||
              p.name.toLowerCase().includes(q) ||
              p.code.toLowerCase().includes(q))
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<Project>(base(orgId), { ...filter, page, pageSize });
}

export async function getProject(
  orgId: string,
  projectId: string
): Promise<Project> {
  if (USE_MOCK) {
    return mockDelay(mockProjects.find(p => p.id === projectId) as Project);
  }
  return merGet<Project>(`${base(orgId)}/${projectId}`);
}

export async function createProject(
  orgId: string,
  body: ProjectBody
): Promise<Project> {
  if (USE_MOCK) {
    const project: Project = {
      id: `d1000000-0000-4000-8000-${String(mockProjects.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      ...body,
      status: "planned",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockProjects = [...mockProjects, project];
    return mockDelay(project);
  }
  return merPost<Project>(base(orgId), body);
}

export async function updateProject(
  orgId: string,
  projectId: string,
  body: Partial<ProjectBody> & { status?: ProjectStatus }
): Promise<Project> {
  if (USE_MOCK) {
    mockProjects = mockProjects.map(p =>
      p.id === projectId ? { ...p, ...body, updatedAt: Date.now() } : p
    );
    return mockDelay(mockProjects.find(p => p.id === projectId) as Project);
  }
  return merPatch<Project>(`${base(orgId)}/${projectId}`, body);
}

export async function completeProject(
  orgId: string,
  projectId: string
): Promise<Project> {
  if (USE_MOCK) {
    mockProjects = mockProjects.map(p =>
      p.id === projectId
        ? { ...p, status: "completed" as const, completedAt: Date.now(), updatedAt: Date.now() }
        : p
    );
    return mockDelay(mockProjects.find(p => p.id === projectId) as Project);
  }
  return merPost<Project>(`${base(orgId)}/${projectId}/complete`, {});
}

export async function getProjectReport(
  orgId: string,
  projectId: string
): Promise<ProjectReport> {
  if (USE_MOCK) {
    const project = mockProjects.find(p => p.id === projectId) as Project;
    const tasks = mockTasks.filter(t => t.projectId === projectId);
    const logs = mockLogs.filter(l => l.projectId === projectId);
    const totalCost = logs.reduce((s, l) => s + l.cost, 0);
    const completed = tasks.filter(t => t.status === "done").length;
    return mockDelay({
      projectId,
      code: project.code,
      status: project.status,
      taskCount: tasks.length,
      completedTaskCount: completed,
      progressPercent: tasks.length ? Math.round((completed / tasks.length) * 1000) / 10 : 0,
      totalLoggedMinutes: logs.reduce((s, l) => s + l.minutes, 0),
      totalCost,
      budget: project.budget,
      budgetUsedPercent:
        project.budget > 0 ? Math.round((totalCost / project.budget) * 1000) / 10 : 0,
      remainingBudget: project.budget - totalCost,
    });
  }
  return merGet<ProjectReport>(`${base(orgId)}/${projectId}/report`);
}

export async function listMilestones(
  orgId: string,
  projectId: string
): Promise<Milestone[]> {
  if (USE_MOCK) {
    return mockDelay(mockMilestones.filter(m => m.projectId === projectId));
  }
  return listOf<Milestone>(`${base(orgId)}/${projectId}/milestones`);
}

export async function createMilestone(
  orgId: string,
  projectId: string,
  body: { name: string; dueDate?: number }
): Promise<Milestone> {
  if (USE_MOCK) {
    const milestone: Milestone = {
      id: `d2000000-0000-4000-8000-${String(mockMilestones.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      projectId,
      ...body,
      status: "open",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockMilestones = [...mockMilestones, milestone];
    return mockDelay(milestone);
  }
  return merPost<Milestone>(`${base(orgId)}/${projectId}/milestones`, body);
}

export async function completeMilestone(
  orgId: string,
  projectId: string,
  milestoneId: string
): Promise<Milestone> {
  if (USE_MOCK) {
    mockMilestones = mockMilestones.map(m =>
      m.id === milestoneId ? { ...m, status: "done" as const, updatedAt: Date.now() } : m
    );
    return mockDelay(mockMilestones.find(m => m.id === milestoneId) as Milestone);
  }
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
  if (USE_MOCK) {
    return mockDelay(
      mockPage(
        mockTasks.filter(
          t =>
            (!filter.projectId || t.projectId === filter.projectId) &&
            (!filter.assigneeId || t.assigneeId === filter.assigneeId) &&
            (!filter.status || t.status === filter.status)
        ),
        page,
        pageSize
      )
    );
  }
  return pageOf<ProjectTask>(`${base(orgId)}/tasks`, { ...filter, page, pageSize });
}

export async function getTask(orgId: string, taskId: string): Promise<ProjectTask> {
  if (USE_MOCK) {
    return mockDelay(mockTasks.find(t => t.id === taskId) as ProjectTask);
  }
  return merGet<ProjectTask>(`${base(orgId)}/tasks/${taskId}`);
}

export async function createTask(
  orgId: string,
  projectId: string,
  body: TaskBody
): Promise<ProjectTask> {
  if (USE_MOCK) {
    const task: ProjectTask = {
      id: `d3000000-0000-4000-8000-${String(mockTasks.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      projectId,
      ...body,
      assigneeType: body.assigneeType ?? "employee",
      status: "todo",
      priority: body.priority ?? "medium",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    mockTasks = [...mockTasks, task];
    return mockDelay(task);
  }
  return merPost<ProjectTask>(`${base(orgId)}/${projectId}/tasks`, body);
}

export async function setTaskStatus(
  orgId: string,
  taskId: string,
  status: TaskStatus
): Promise<ProjectTask> {
  if (USE_MOCK) {
    mockTasks = mockTasks.map(t =>
      t.id === taskId
        ? {
            ...t,
            status,
            completedAt: status === "done" ? Date.now() : t.completedAt,
            updatedAt: Date.now(),
          }
        : t
    );
    return mockDelay(mockTasks.find(t => t.id === taskId) as ProjectTask);
  }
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
  if (USE_MOCK) {
    return mockDelay(mockLogs.filter(l => l.taskId === taskId));
  }
  return listOf<TimeLog>(`${base(orgId)}/tasks/${taskId}/time-logs`);
}

export async function logTime(
  orgId: string,
  taskId: string,
  body: TimeLogBody
): Promise<TimeLog> {
  if (USE_MOCK) {
    const task = mockTasks.find(t => t.id === taskId) as ProjectTask;
    const project = mockProjects.find(p => p.id === task.projectId);
    const rate = body.hourlyRate ?? project?.hourlyRate ?? 0;
    const log: TimeLog = {
      id: `d4000000-0000-4000-8000-${String(mockLogs.length + 1).padStart(12, "0")}`,
      tenantId: "mock",
      taskId,
      projectId: task.projectId,
      workerId: body.workerId,
      workerType: body.workerType ?? "employee",
      minutes: body.minutes,
      date: body.date,
      note: body.note,
      hourlyRate: rate,
      cost: Math.round((body.minutes / 60) * rate),
      createdAt: Date.now(),
    };
    mockLogs = [...mockLogs, log];
    return mockDelay(log);
  }
  return merPost<TimeLog>(`${base(orgId)}/tasks/${taskId}/time-logs`, body);
}
