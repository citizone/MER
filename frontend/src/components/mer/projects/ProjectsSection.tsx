"use client";
import { panelErrorTexts, settlePanelLoads } from "@/lib/mer/panelLoad";

import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { matchesSearch } from "@/lib/mer/text";
import { localizeRecordText } from "@/lib/mer/systemLabels";
import React, { useCallback, useEffect, useState } from "react";
import { Badge, Button, Input, Progress, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { CrudDataTable, CrudRowActions } from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal } from "@/components/mer/shared/CrudFormModal";
import { CrudToastContainer, notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import { ErrorNotice, PanelErrorNotice, errText, fmtTime, fmtVnd } from "@/components/mer/shared";
import {
  completeMilestone, completeProject, createMilestone, createProject,
  createProjectTemplate, createTask, getProjectForecast,
  getProjectProfitability, getProjectReport, instantiateProjectTemplate,
  listMilestones, listProjectTemplates, listProjects, listTasks, listTimeLogs,
  logTime, prjOrgId, setTaskStatus, startTaskTimer, stopTaskTimer, updateProject,
  type Milestone, type Project, type ProjectForecast, type ProjectProfitability,
  type ProjectReport, type ProjectTask, type ProjectTemplate, type TaskTimer,
  type TimeLog,
} from "@/lib/mer/projects";
import {
  CODE_RE, ConfirmModal, DetailModal, DetailRows, KpiDashboard, StatusPill,
  ValidatedInput, countBy, newestFirst, sumBy,
  type ConfirmState,
} from "../documents/bizKit";
import { roundTo } from "@/lib/mer/core";

// Projects & tasks: project CRUD with budget report / forecast /
// profitability in the detail popup, milestones, task workflow with
// time logs and one-touch timer, project templates. Project code is the
// business identifier shown; people are entered by staff code and never
// rendered back as raw ids.

const PROJECT_STATUS = {
  planned: { labelKey: "mer.projects.planned", color: "secondary" as const },
  active: { labelKey: "mer.projects.active", color: "primary" as const },
  completed: { labelKey: "mer.projects.completed", color: "success" as const },
  cancelled: { labelKey: "mer.projects.cancelled", color: "danger" as const },
};
const TASK_STATUS = {
  todo: { labelKey: "mer.projects.toDo", color: "secondary" as const },
  "in-progress": { labelKey: "mer.projects.inProgress", color: "info" as const },
  done: { labelKey: "mer.projects.done", color: "success" as const },
  open: { labelKey: "mer.projects.open", color: "warning" as const },
};
const PRIORITY: Record<string, { labelKey: string; color: "secondary" | "info" | "warning" | "danger" }> = {
  low: { labelKey: "mer.projects.low", color: "secondary" },
  medium: { labelKey: "mer.projects.medium", color: "info" },
  high: { labelKey: "mer.projects.high", color: "warning" },
  urgent: { labelKey: "mer.projects.urgent", color: "danger" },
};
const RISK: Record<string, { labelKey: string; color: "success" | "info" | "warning" | "danger" | "secondary" }> = {
  done: { labelKey: "mer.projects.done", color: "success" },
  "on-track": { labelKey: "mer.projects.onTrack", color: "info" },
  "at-risk": { labelKey: "mer.projects.atRisk", color: "warning" },
  late: { labelKey: "mer.projects.late", color: "danger" },
  "no-due-date": { labelKey: "mer.projects.noDueDate", color: "secondary" },
  healthy: { labelKey: "mer.projects.healthy", color: "success" },
  watch: { labelKey: "mer.projects.watch", color: "warning" },
  "loss-making": { labelKey: "mer.projects.lossMaking", color: "danger" },
};
const fmtHours = (minutes: number, t: TFunction) =>
  minutes % 60
    ? t("mer.projects.hoursMinutes", {
        v0: Math.floor(minutes / 60),
        v1: minutes % 60,
      })
    : t("mer.projects.hoursOnly", { v0: Math.floor(minutes / 60) });

function useProjects() {
  const { t } = useTranslation();
  const orgId = prjOrgId();
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [ps, ts] = await Promise.all([
        listProjects(orgId, {}, 1, 100), listTasks(orgId, {}, 1, 100),
      ]);
      setProjects(newestFirst(ps.items));
      setTasks(newestFirst(ts.items));
    } catch (e) {
      setError(errText(e, t("mer.projects.couldNotLoadProjects")));
    } finally { setLoading(false); }
  }, [orgId]);
  useEffect(() => { void load(); }, [load]);
  const projectName = useCallback(
    (id: string) => {
      const p = projects.find(x => x.id === id);
      return p ? `${p.code} · ${p.name}` : "—";
    }, [projects]);
  return { orgId, projects, tasks, loading, error, load, projectName };
}
type ProjectsData = ReturnType<typeof useProjects>;

function Dashboard({ data }: { data: ProjectsData }) {
  const { t } = useTranslation();
  const byStatus = countBy(data.tasks, t => t.status);
  const overdue = data.tasks.filter(
    t => t.status !== "done" && t.dueDate && t.dueDate < Date.now()).length;
  return (
    <KpiDashboard
      kpis={[
        { label: t("mer.projects.projects"), value: data.projects.length, icon: "ri-folder-line", color: "primary" },
        { label: t("mer.projects.active"),
          value: data.projects.filter(p => p.status === "active").length, icon: "ri-play-circle-line", color: "info" },
        { label: t("mer.projects.overdueTasks"), value: overdue, icon: "ri-alarm-warning-line", color: "danger" },
        { label: t("mer.projects.totalBudget"),
          value: fmtVnd(sumBy(data.projects, p => p.budget)), icon: "ri-money-dollar-circle-line", color: "success" },
      ]}
      chartTitle={t("mer.projects.tasksByStatus")}
      chart={["todo", "in-progress", "done"].map(k => ({
        label: t(TASK_STATUS[k as keyof typeof TASK_STATUS].labelKey),
        value: byStatus.get(k) ?? 0,
      }))}
    />
  );
}

// ── Projects ────────────────────────────────────────────────────────────────
const ProjectsView = () => {
  const { t } = useTranslation();
  const data = useProjects();
  const { orgId, projects, tasks, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [selected, setSelected] = useState<Project | null>(null);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [report, setReport] = useState<ProjectReport | null>(null);
  const [forecast, setForecast] = useState<ProjectForecast | null>(null);
  const [profit, setProfit] = useState<ProjectProfitability | null>(null);
  const [milestoneName, setMilestoneName] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [panelErrors, setPanelErrors] = useState<Record<string,string>>({});
  const filtered = projects.filter(p => (!status || p.status === status) &&
    matchesSearch(search, p.code, p.name, p.description));

  const openDetail = async (p: Project) => {
    setSelected(p);
    setReport(null); setForecast(null); setProfit(null);
    const {errors} = await settlePanelLoads([
      { key: "milestones", load: () => listMilestones(orgId, p.id), apply: ms => setMilestones(newestFirst(ms)) },
      { key: "report", load: () => getProjectReport(orgId, p.id), apply: setReport },
      { key: "forecast", load: () => getProjectForecast(orgId, p.id), apply: setForecast },
      { key: "profit", load: () => getProjectProfitability(orgId, p.id), apply: setProfit },
    ]);
    setPanelErrors(panelErrorTexts(errors, e => errText(e, t("mer.projects.couldNotLoadProjectDetail"))));
  };

  const fields = (isEdit: boolean) => [
    { name: "code", label: t("mer.projects.projectCode"), required: true, col: 4,
      disabled: isEdit, pattern: CODE_RE,
      patternMessage: t("mer.projects.codeMayContainLettersDigitsDotsAnd") },
    { name: "name", label: t("mer.projects.projectName"), required: true, col: 8 },
    { name: "description", label: t("mer.projects.description"), type: "textarea" as const },
    { name: "budget", label: t("mer.projects.budget"), type: "number" as const, required: true, min: 0, col: 6 },
    { name: "hourlyRate", label: t("mer.projects.hourlyRate"), type: "number" as const, min: 0, col: 6 },
    { name: "startsAt", label: t("mer.projects.startDate"), type: "date" as const, col: 6 },
    { name: "endsAt", label: t("mer.projects.plannedEndDate"), type: "date" as const, col: 6,
      validate: (v: string, values: Record<string, string | boolean>) =>
        v && values.startsAt && v < String(values.startsAt)
          ? t("mer.projects.endDateMustBeAfterStartDate") : null },
    ...(isEdit ? [{ name: "status", label: t("mer.projects.status"),
      type: "select" as const, col: 6,
      options: Object.entries(PROJECT_STATUS).map(([k, v]) => ({
        value: k, label: t(v.labelKey),
      })) }] : []),
  ];
  const toBody = (v: Record<string, string | boolean>) => ({
    code: String(v.code), name: String(v.name),
    description: String(v.description) || undefined,
    budget: Number(v.budget),
    hourlyRate: v.hourlyRate ? Number(v.hourlyRate) : undefined,
    startsAt: v.startsAt ? new Date(String(v.startsAt)).getTime() : undefined,
    endsAt: v.endsAt ? new Date(String(v.endsAt)).getTime() : undefined,
  });

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />{Object.entries(panelErrors).map(([key,message]) => <PanelErrorNotice key={key} error={message} />)}
      <Dashboard data={data} />
      <CrudDataTable
        title={t("mer.projects.projects")} loading={loading} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.projects.searchProjectCodeOrName")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.projects.addProject")}
        emptyTitle={t("mer.projects.noProjectsYet")}
        onRowClick={p => void openDetail(p)} rowKey={p => p.id}
        toolbar={
          <Input type="select" style={{ width: 200 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={t("mer.projects.filterByStatus")}>
            <option value="">{t("mer.projects.allStatuses")}</option>
            {Object.entries(PROJECT_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{t(v.labelKey)}</option>))}
          </Input>
        }
        columns={[
          { key: "code", header: t("mer.projects.code"), render: p => <span className="fw-medium">{p.code}</span> },
          { key: "name", header: t("mer.projects.project"), render: p => p.name },
          { key: "tasks", header: t("mer.projects.tasks"),
            render: p => tasks.filter(t => t.projectId === p.id).length },
          { key: "budget", header: t("mer.projects.budget2"), render: p => fmtVnd(p.budget) },
          { key: "created", header: t("mer.projects.created"), render: p => fmtTime(p.createdAt) },
          { key: "status", header: t("mer.projects.status"), render: p => <StatusPill status={p.status} map={PROJECT_STATUS} /> },
          { key: "actions", header: "", render: p => (
            <CrudRowActions actions={[
              { label: t("mer.projects.viewDetail"), icon: "ri-eye-fill", onClick: () => void openDetail(p) },
              { label: t("mer.projects.edit"), icon: "ri-pencil-fill", onClick: () => setEditing(p) },
              { label: t("mer.projects.completeProject"), icon: "ri-checkbox-circle-line",
                hidden: p.status === "completed" || p.status === "cancelled",
                onClick: () => setConfirm({
                  title: t("mer.projects.completeProject2"),
                  message: t("mer.projects.projectCompletesOnlyWhenEveryTaskIs", { v0: p.code }),
                  confirmLabel: t("mer.projects.complete"),
                  onConfirm: async () => {
                    await completeProject(orgId, p.id);
                    notifySuccess(t("mer.projects.projectCompleted"));
                    void load();
                  },
                }) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={t("mer.projects.addProject")}
        submitLabel={t("mer.projects.addProject")} onClose={() => setCreateOpen(false)}
        initialValues={{ code: "", name: "", description: "", budget: "", hourlyRate: "", startsAt: "", endsAt: "" }}
        fields={fields(false)}
        onSubmit={async v => {
          await createProject(orgId, toBody(v));
          notifySuccess(t("mer.projects.projectAdded")); void load();
        }} />
      <CrudFormModal isOpen={!!editing} title={t("mer.projects.editProject")}
        submitLabel={t("mer.projects.saveChanges")} onClose={() => setEditing(null)}
        initialValues={{
          code: editing?.code ?? "", name: editing?.name ?? "",
          description: editing?.description ?? "", budget: String(editing?.budget ?? ""),
          hourlyRate: String(editing?.hourlyRate ?? ""),
          startsAt: editing?.startsAt ? new Date(editing.startsAt).toISOString().slice(0, 10) : "",
          endsAt: editing?.endsAt ? new Date(editing.endsAt).toISOString().slice(0, 10) : "",
          status: editing?.status ?? "planned",
        }}
        fields={fields(true)}
        onSubmit={async v => {
          if (!editing) return;
          await updateProject(orgId, editing.id, {
            ...toBody(v), status: String(v.status) as Project["status"],
          });
          notifySuccess(t("mer.projects.projectUpdated")); void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${selected.code} · ${selected.name}` : ""}
        onClose={() => setSelected(null)} size="xl">
        {selected && (
          <React.Fragment>
            <DetailRows rows={[
              [t("mer.projects.status"), <StatusPill key="s" status={selected.status} map={PROJECT_STATUS} />],
              [t("mer.projects.budget2"), fmtVnd(selected.budget)],
              ...(report ? [
                [t("mer.projects.taskProgress"),
                  `${report.completedTaskCount}/${report.taskCount} (${roundTo(report.progressPercent)}%)`],
                [t("mer.projects.loggedTime"), fmtHours(report.totalLoggedMinutes, t)],
                [t("mer.projects.labourCost"), fmtVnd(report.totalCost)],
                [t("mer.projects.remainingBudget"), fmtVnd(report.remainingBudget)],
              ] as [string, React.ReactNode][] : []),
              ...(profit ? [
                [t("mer.projects.grossProfit"),
                  `${fmtVnd(profit.grossProfit)} (${roundTo(profit.marginPercent)}%)`],
                [t("mer.projects.projectHealth"),
                  <StatusPill key="h" status={profit.health} map={RISK} />],
              ] as [string, React.ReactNode][] : []),
              ...(forecast ? [
                [t("mer.projects.scheduleRisk"),
                  <StatusPill key="r" status={forecast.risk} map={RISK} />],
              ] as [string, React.ReactNode][] : []),
            ]} />
            {report && (
              <div className="mt-2">
                <div className="d-flex justify-content-between fs-12 text-muted">
                  <span>{t("mer.projects.budgetUsed")}</span>
                  <span>{roundTo(report.budgetUsedPercent)}%</span>
                </div>
                <Progress value={Math.min(100, report.budgetUsedPercent)}
                  color={report.budgetUsedPercent > 100 ? "danger" : "primary"} />
              </div>
            )}
            <h6 className="mt-3">{t("mer.projects.milestones")}</h6>
            <Table responsive className="align-middle">
              <thead><tr>
                <th>{t("mer.projects.milestone")}</th>
                <th>{t("mer.projects.due")}</th>
                <th>{t("mer.projects.status")}</th>
                <th></th>
              </tr></thead>
              <tbody>
                {milestones.map(m => (
                  <tr key={m.id}><td>{m.name}</td><td>{fmtTime(m.dueDate)}</td>
                    <td><StatusPill status={m.status} map={TASK_STATUS} /></td>
                    <td>{m.status !== "done" && (
                      <Button size="sm" color="light" onClick={async () => {
                        try {
                          await completeMilestone(orgId, selected.id, m.id);
                          notifySuccess(t("mer.projects.milestoneCompleted"));
                          void openDetail(selected);
                        } catch (e) { notifyError(e); }
                      }}>{t("mer.projects.complete")}</Button>
                    )}</td></tr>
                ))}
                {milestones.length === 0 && (
                  <tr><td colSpan={4} className="text-muted">
                    {t("mer.projects.noMilestonesYet")}
                  </td></tr>)}
              </tbody>
            </Table>
            <div className="d-flex gap-2 flex-wrap align-items-end">
              <div style={{ minWidth: "min(240px, 100%)" }}>
                <ValidatedInput label={t("mer.projects.newMilestone")}
                  value={milestoneName} onChange={setMilestoneName} />
              </div>
              <Button color="light" className="mb-3" disabled={!milestoneName.trim()}
                onClick={async () => {
                  try {
                    await createMilestone(orgId, selected.id, { name: milestoneName.trim() });
                    setMilestoneName("");
                    notifySuccess(t("mer.projects.milestoneAdded"));
                    void openDetail(selected);
                  } catch (e) { notifyError(e); }
                }}>{t("mer.projects.addMilestone")}</Button>
              <div style={{ minWidth: "min(240px, 100%)" }}>
                <ValidatedInput label={t("mer.projects.newTask")}
                  value={taskTitle} onChange={setTaskTitle} />
              </div>
              <Button color="primary" className="mb-3" disabled={!taskTitle.trim()}
                onClick={async () => {
                  try {
                    await createTask(orgId, selected.id, { title: taskTitle.trim() });
                    setTaskTitle("");
                    notifySuccess(t("mer.projects.taskAdded"));
                    void load();
                  } catch (e) { notifyError(e); }
                }}>{t("mer.projects.addTask")}</Button>
            </div>
            {forecast && forecast.milestones.length > 0 && (
              <React.Fragment>
                <h6 className="mt-2">{t("mer.projects.milestoneForecast")}</h6>
                <Table responsive className="align-middle mb-0">
                  <thead><tr>
                    <th>{t("mer.projects.milestone")}</th>
                    <th>{t("mer.projects.risk")}</th>
                    <th>{t("mer.projects.forecastFinish")}</th>
                    <th>{t("mer.projects.recoverySuggestion")}</th>
                  </tr></thead>
                  <tbody>
                    {forecast.milestones.map((m, i) => (
                      <tr key={i}><td>{m.name}</td>
                        <td><StatusPill status={m.risk} map={RISK} /></td>
                        <td>{fmtTime(m.forecastCompletionAt)}</td>
                        <td className="fs-12">{m.recoveryActions[0] ? localizeRecordText(t, m.recoveryActions[0], "description") : "—"}</td></tr>
                    ))}
                  </tbody>
                </Table>
              </React.Fragment>
            )}
          </React.Fragment>
        )}
      </DetailModal>
      <ConfirmModal state={confirm} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Tasks ───────────────────────────────────────────────────────────────────
const TasksView = () => {
  const { t } = useTranslation();
  const data = useProjects();
  const { orgId, projects, tasks, loading, error, load, projectName } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<ProjectTask | null>(null);
  const [logs, setLogs] = useState<TimeLog[]>([]);
  const [timer, setTimer] = useState<TaskTimer | null>(null);
  const [workerCode, setWorkerCode] = useState("");
  const filtered = tasks.filter(t => (!status || t.status === status) &&
    matchesSearch(search, t.title, t.description, projectName(t.projectId)));

  const openDetail = async (t: ProjectTask) => {
    setSelected(t); setTimer(null);
    try { setLogs(newestFirst(await listTimeLogs(orgId, t.id))); }
    catch { setLogs([]); }
  };
  const changeStatus = async (tRow: ProjectTask, next: ProjectTask["status"]) => {
    try {
      await setTaskStatus(orgId, tRow.id, next);
      notifySuccess(t("mer.projects.taskStatusUpdated"));
      void load();
    } catch (e) { notifyError(e); }
  };

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard data={data} />
      <CrudDataTable
        title={t("mer.projects.tasks")} loading={loading} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.projects.searchTasksOrProjects")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.projects.addTask")}
        emptyTitle={t("mer.projects.noTasksYet")}
        onRowClick={t => void openDetail(t)} rowKey={t => t.id}
        toolbar={
          <Input type="select" style={{ width: 180 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={t("mer.projects.filterByStatus")}>
            <option value="">{t("mer.projects.allStatuses")}</option>
            {["todo", "in-progress", "done"].map(k => (
              <option key={k} value={k}>
                {t(TASK_STATUS[k as keyof typeof TASK_STATUS].labelKey)}
              </option>))}
          </Input>
        }
        columns={[
          { key: "title", header: t("mer.projects.task"), render: t => <span className="fw-medium">{t.title}</span> },
          { key: "project", header: t("mer.projects.project2"), render: t => projectName(t.projectId) },
          { key: "priority", header: t("mer.projects.priority"),
            render: tRow => <Badge color={PRIORITY[tRow.priority].color}>
              {t(PRIORITY[tRow.priority].labelKey)}</Badge> },
          { key: "due", header: t("mer.projects.due"), render: t => fmtTime(t.dueDate) },
          { key: "created", header: t("mer.projects.created"), render: t => fmtTime(t.createdAt) },
          { key: "status", header: t("mer.projects.status"), render: t => <StatusPill status={t.status} map={TASK_STATUS} /> },
          { key: "actions", header: "", render: tRow => (
            <CrudRowActions actions={[
              { label: t("mer.projects.start"), icon: "ri-play-line",
                hidden: tRow.status !== "todo", onClick: () => void changeStatus(tRow, "in-progress") },
              { label: t("mer.projects.markDone"), icon: "ri-check-line",
                hidden: tRow.status === "done", onClick: () => void changeStatus(tRow, "done") },
              { label: t("mer.projects.reopen"), icon: "ri-restart-line",
                hidden: tRow.status !== "done", onClick: () => void changeStatus(tRow, "todo") },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={t("mer.projects.addTask")}
        submitLabel={t("mer.projects.addTask")} onClose={() => setCreateOpen(false)}
        initialValues={{ projectId: projects[0]?.id ?? "", title: "", description: "",
          priority: "medium", dueDate: "", estimatedMinutes: "", assigneeCode: "" }}
        fields={[
          { name: "projectId", label: t("mer.projects.project2"), type: "select", required: true,
            options: projects.map(p => ({ value: p.id, label: `${p.code} · ${p.name}` })),
            validate: v => (v ? null : t("mer.projects.createAProjectFirst")) },
          { name: "title", label: t("mer.projects.taskTitle"), required: true },
          { name: "description", label: t("mer.projects.description"), type: "textarea" },
          { name: "priority", label: t("mer.projects.priority"), type: "select", col: 6,
            options: Object.entries(PRIORITY).map(([k, v]) => ({
              value: k, label: t(v.labelKey),
            })) },
          { name: "dueDate", label: t("mer.projects.dueDate"), type: "date", col: 6 },
          { name: "estimatedMinutes", label: t("mer.projects.estimateMinutes"),
            type: "number", min: 0, col: 6 },
          { name: "assigneeCode", label: t("mer.projects.assigneeStaffCode"), col: 6 },
        ]}
        onSubmit={async v => {
          await createTask(orgId, String(v.projectId), {
            title: String(v.title),
            description: String(v.description) || undefined,
            priority: String(v.priority) as ProjectTask["priority"],
            dueDate: v.dueDate ? new Date(String(v.dueDate)).getTime() : undefined,
            estimatedMinutes: v.estimatedMinutes ? Number(v.estimatedMinutes) : undefined,
            assigneeId: String(v.assigneeCode) || undefined,
          });
          notifySuccess(t("mer.projects.taskAdded")); void load();
        }} />
      <DetailModal isOpen={!!selected} title={selected?.title ?? ""}
        onClose={() => setSelected(null)} size="lg">
        {selected && (
          <React.Fragment>
            <DetailRows rows={[
              [t("mer.projects.project2"), projectName(selected.projectId)],
              [t("mer.projects.status"), <StatusPill key="s" status={selected.status} map={TASK_STATUS} />],
              [t("mer.projects.priority"), t(PRIORITY[selected.priority].labelKey)],
              [t("mer.projects.due"), fmtTime(selected.dueDate)],
              [t("mer.projects.estimate"),
                selected.estimatedMinutes ? fmtHours(selected.estimatedMinutes, t) : "—"],
              [t("mer.projects.description"), selected.description ?? "—"],
            ]} />
            <h6 className="mt-3">{t("mer.projects.timeLogs")}</h6>
            <Table responsive className="align-middle">
              <thead><tr>
                <th>{t("mer.projects.date")}</th>
                <th>{t("mer.projects.duration")}</th>
                <th className="text-end">{t("mer.projects.cost")}</th>
                <th>{t("mer.projects.note")}</th>
              </tr></thead>
              <tbody>
                {logs.map(l => (
                  <tr key={l.id}><td>{l.date}</td><td>{fmtHours(l.minutes, t)}</td>
                    <td className="text-end">{fmtVnd(l.cost)}</td><td>{l.note ?? "—"}</td></tr>
                ))}
                {logs.length === 0 && (
                  <tr><td colSpan={4} className="text-muted">
                    {t("mer.projects.noTimeLoggedYet")}
                  </td></tr>)}
              </tbody>
            </Table>
            <div className="d-flex gap-2 flex-wrap align-items-end">
              <div style={{ minWidth: 220 }}>
                <ValidatedInput label={t("mer.projects.workerStaffCode")}
                  value={workerCode} onChange={setWorkerCode} required
                  validate={v => (v.trim() ? null
                    : t("mer.projects.pleaseEnterTheStaffCode"))} />
              </div>
              {!timer ? (
                <Button color="primary" className="mb-3"
                  disabled={!workerCode.trim() || selected.status === "done"}
                  onClick={async () => {
                    try {
                      setTimer(await startTaskTimer(orgId, selected.id,
                        { workerId: workerCode.trim() }));
                      notifySuccess(t("mer.projects.timerStarted"));
                    } catch (e) { notifyError(e); }
                  }}>
                  <i className="ri-play-line me-1"></i>{t("mer.projects.startTimer")}
                </Button>
              ) : (
                <Button color="danger" className="mb-3"
                  onClick={async () => {
                    try {
                      const stopped = await stopTaskTimer(orgId, timer.id);
                      setTimer(null);
                      notifySuccess(t("mer.projects.timerStoppedAndTimeLogged", { v0: stopped.timer.minutes ? ` (${fmtHours(stopped.timer.minutes, t)})` : "" }));
                      void openDetail(selected);
                    } catch (e) { notifyError(e); }
                  }}>
                  <i className="ri-stop-line me-1"></i>{t("mer.projects.stopLogTime")}
                </Button>
              )}
              <Button color="light" className="mb-3"
                disabled={!workerCode.trim() || selected.status === "done"}
                onClick={async () => {
                  try {
                    await logTime(orgId, selected.id, {
                      workerId: workerCode.trim(), minutes: 60,
                      date: new Date().toISOString().slice(0, 10),
                    });
                    notifySuccess(t("mer.projects.logged1Hour"));
                    void openDetail(selected);
                  } catch (e) { notifyError(e); }
                }}>
                {t("mer.projects.log1Hour")}
              </Button>
            </div>
          </React.Fragment>
        )}
      </DetailModal>
    </React.Fragment>
  );
};

// ── Templates ───────────────────────────────────────────────────────────────
const TemplatesView = () => {
  const { t } = useTranslation();
  const data = useProjects();
  const { orgId, error, load } = data;
  const [templates, setTemplates] = useState<ProjectTemplate[]>([]);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [instantiating, setInstantiating] = useState<ProjectTemplate | null>(null);
  const loadTemplates = useCallback(async () => {
    try { setTemplates(newestFirst(await listProjectTemplates(orgId))); }
    catch (e) { notifyError(e, t("mer.projects.couldNotLoadProjectTemplates")); }
  }, [orgId]);
  useEffect(() => { void loadTemplates(); }, [loadTemplates]);
  const filtered = templates.filter(t => matchesSearch(search, t.code, t.name, t.workType));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard data={data} />
      <CrudDataTable
        title={t("mer.projects.projectTemplates")} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.projects.searchTemplates")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.projects.addTemplate")}
        emptyTitle={t("mer.projects.noProjectTemplatesYet")}
        rowKey={t => t.id}
        columns={[
          { key: "code", header: t("mer.projects.templateCode"), render: t => <span className="fw-medium">{t.code}</span> },
          { key: "name", header: t("mer.projects.template"), render: t => t.name },
          { key: "workType", header: t("mer.projects.workType"), render: t => t.workType },
          { key: "tasks", header: t("mer.projects.templateTasks"), render: t => t.tasks.length },
          { key: "budget", header: t("mer.projects.defaultBudget"),
            render: t => (t.defaultBudget ? fmtVnd(t.defaultBudget) : "—") },
          { key: "actions", header: "", render: tRow => (
            <CrudRowActions actions={[
              { label: t("mer.projects.createProjectFromTemplate"),
                icon: "ri-folder-add-line", onClick: () => setInstantiating(tRow) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={t("mer.projects.addProjectTemplate")}
        submitLabel={t("mer.projects.addTemplate")} onClose={() => setCreateOpen(false)}
        initialValues={{ code: "", name: "", workType: "", defaultBudget: "",
          milestoneName: "", taskTitle: "" }}
        fields={[
          { name: "code", label: t("mer.projects.templateCode"), required: true, col: 4, pattern: CODE_RE,
            patternMessage: t("mer.projects.codeMayContainLettersDigitsDotsAnd") },
          { name: "name", label: t("mer.projects.templateName"), required: true, col: 8 },
          { name: "workType", label: t("mer.projects.workType"), required: true, col: 6 },
          { name: "defaultBudget", label: t("mer.projects.defaultBudget2"),
            type: "number", min: 0, col: 6 },
          { name: "milestoneName", label: t("mer.projects.firstMilestone"), col: 6 },
          { name: "taskTitle", label: t("mer.projects.firstTask"), required: true, col: 6 },
        ]}
        onSubmit={async v => {
          await createProjectTemplate(orgId, {
            code: String(v.code), name: String(v.name), workType: String(v.workType),
            defaultBudget: v.defaultBudget ? Number(v.defaultBudget) : undefined,
            milestones: v.milestoneName ? [{ name: String(v.milestoneName) }] : [],
            tasks: [{ title: String(v.taskTitle) }],
          });
          notifySuccess(t("mer.projects.templateAdded"));
          void loadTemplates();
        }} />
      <CrudFormModal isOpen={!!instantiating}
        title={t("mer.projects.createProjectFromTemplate")}
        submitLabel={t("mer.projects.createProject")}
        onClose={() => setInstantiating(null)}
        initialValues={{ code: "", name: instantiating?.name ?? "", budget: "" }}
        fields={[
          { name: "code", label: t("mer.projects.newProjectCode"), required: true, col: 4, pattern: CODE_RE,
            patternMessage: t("mer.projects.codeMayContainLettersDigitsDotsAnd") },
          { name: "name", label: t("mer.projects.projectName"), required: true, col: 8 },
          { name: "budget", label: t("mer.projects.budget"), type: "number", min: 0, col: 6 },
        ]}
        onSubmit={async v => {
          if (!instantiating) return;
          await instantiateProjectTemplate(orgId, instantiating.id, {
            code: String(v.code), name: String(v.name),
            budget: v.budget ? Number(v.budget) : undefined,
          });
          notifySuccess(t("mer.projects.projectCreatedFromTemplate"));
          void load();
        }} />
    </React.Fragment>
  );
};

const ProjectsSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={t("mer.projects.projectsTasks")}
        pageTitle={t("mer.projects.operations")} />
      {section === "projects" && <ProjectsView />}
      {(section === "tasks" || section === "timers") && <TasksView />}
      {section === "templates" && <TemplatesView />}
    </div></div>
  );
};

export default ProjectsSection;
