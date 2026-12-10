"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge, Button, Input, Progress, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { CrudDataTable, CrudRowActions } from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal } from "@/components/mer/shared/CrudFormModal";
import { CrudToastContainer, notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import { ErrorNotice, errText, fmtTime, fmtVnd } from "@/components/mer/shared";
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
  CODE_RE, ConfirmModal, DetailModal, DetailRows, KpiDashboard, L, StatusPill,
  ValidatedInput, countBy, matchQuery, newestFirst, sumBy, useLang,
  type ConfirmState, type Lang,
} from "../documents/bizKit";

// Projects & tasks: project CRUD with budget report / forecast /
// profitability in the detail popup, milestones, task workflow with
// time logs and one-touch timer, project templates. Project code is the
// business identifier shown; people are entered by staff code and never
// rendered back as raw ids.

const PROJECT_STATUS = {
  planned: { vi: "Đã lên kế hoạch", en: "Planned", color: "secondary" as const },
  active: { vi: "Đang triển khai", en: "Active", color: "primary" as const },
  completed: { vi: "Đã hoàn thành", en: "Completed", color: "success" as const },
  cancelled: { vi: "Đã huỷ", en: "Cancelled", color: "danger" as const },
};
const TASK_STATUS = {
  todo: { vi: "Chưa làm", en: "To do", color: "secondary" as const },
  "in-progress": { vi: "Đang làm", en: "In progress", color: "info" as const },
  done: { vi: "Đã xong", en: "Done", color: "success" as const },
  open: { vi: "Đang mở", en: "Open", color: "warning" as const },
};
const PRIORITY: Record<string, { vi: string; en: string; color: "secondary" | "info" | "warning" | "danger" }> = {
  low: { vi: "Thấp", en: "Low", color: "secondary" },
  medium: { vi: "Trung bình", en: "Medium", color: "info" },
  high: { vi: "Cao", en: "High", color: "warning" },
  urgent: { vi: "Khẩn cấp", en: "Urgent", color: "danger" },
};
const RISK: Record<string, { vi: string; en: string; color: "success" | "info" | "warning" | "danger" | "secondary" }> = {
  done: { vi: "Đã xong", en: "Done", color: "success" },
  "on-track": { vi: "Đúng tiến độ", en: "On track", color: "info" },
  "at-risk": { vi: "Có nguy cơ trễ", en: "At risk", color: "warning" },
  late: { vi: "Đã trễ", en: "Late", color: "danger" },
  "no-due-date": { vi: "Chưa có hạn", en: "No due date", color: "secondary" },
  healthy: { vi: "Lành mạnh", en: "Healthy", color: "success" },
  watch: { vi: "Cần theo dõi", en: "Watch", color: "warning" },
  "loss-making": { vi: "Đang lỗ", en: "Loss-making", color: "danger" },
};
const fmtHours = (minutes: number) =>
  `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}p` : ""}`;

function useProjects(lang: Lang) {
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
      setError(errText(e, L(lang, "Không tải được dự án.", "Could not load projects.")));
    } finally { setLoading(false); }
  }, [orgId, lang]);
  useEffect(() => { void load(); }, [load]);
  const projectName = useCallback(
    (id: string) => {
      const p = projects.find(x => x.id === id);
      return p ? `${p.code} · ${p.name}` : "—";
    }, [projects]);
  return { orgId, projects, tasks, loading, error, load, projectName };
}
type ProjectsData = ReturnType<typeof useProjects>;

function Dashboard({ lang, data }: { lang: Lang; data: ProjectsData }) {
  const byStatus = countBy(data.tasks, t => t.status);
  const overdue = data.tasks.filter(
    t => t.status !== "done" && t.dueDate && t.dueDate < Date.now()).length;
  return (
    <KpiDashboard
      kpis={[
        { label: L(lang, "Dự án", "Projects"), value: data.projects.length, icon: "ri-folder-line", color: "primary" },
        { label: L(lang, "Đang triển khai", "Active"),
          value: data.projects.filter(p => p.status === "active").length, icon: "ri-play-circle-line", color: "info" },
        { label: L(lang, "Công việc quá hạn", "Overdue tasks"), value: overdue, icon: "ri-alarm-warning-line", color: "danger" },
        { label: L(lang, "Tổng ngân sách", "Total budget"),
          value: fmtVnd(sumBy(data.projects, p => p.budget)), icon: "ri-money-dollar-circle-line", color: "success" },
      ]}
      chartTitle={L(lang, "Công việc theo trạng thái", "Tasks by status")}
      chart={["todo", "in-progress", "done"].map(k => ({
        label: L(lang, TASK_STATUS[k as keyof typeof TASK_STATUS].vi,
          TASK_STATUS[k as keyof typeof TASK_STATUS].en),
        value: byStatus.get(k) ?? 0,
      }))}
    />
  );
}

// ── Projects ────────────────────────────────────────────────────────────────
const ProjectsView = () => {
  const lang = useLang();
  const data = useProjects(lang);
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
  const filtered = projects.filter(p => (!status || p.status === status) &&
    matchQuery(search, p.code, p.name, p.description));

  const openDetail = async (p: Project) => {
    setSelected(p);
    setReport(null); setForecast(null); setProfit(null);
    try {
      const [ms, rep, fc, pf] = await Promise.all([
        listMilestones(orgId, p.id), getProjectReport(orgId, p.id),
        getProjectForecast(orgId, p.id), getProjectProfitability(orgId, p.id),
      ]);
      setMilestones(newestFirst(ms)); setReport(rep); setForecast(fc); setProfit(pf);
    } catch (e) { notifyError(e, L(lang, "Không tải được chi tiết dự án.", "Could not load project detail.")); }
  };

  const fields = (isEdit: boolean) => [
    { name: "code", label: L(lang, "Mã dự án", "Project code"), required: true, col: 4,
      disabled: isEdit, pattern: CODE_RE,
      patternMessage: L(lang, "Mã chỉ gồm chữ, số, dấu chấm/gạch.", "Code may contain letters, digits, dots and dashes.") },
    { name: "name", label: L(lang, "Tên dự án", "Project name"), required: true, col: 8 },
    { name: "description", label: L(lang, "Mô tả", "Description"), type: "textarea" as const },
    { name: "budget", label: L(lang, "Ngân sách (₫)", "Budget (₫)"), type: "number" as const, required: true, min: 0, col: 6 },
    { name: "hourlyRate", label: L(lang, "Đơn giá giờ công (₫)", "Hourly rate (₫)"), type: "number" as const, min: 0, col: 6 },
    { name: "startsAt", label: L(lang, "Ngày bắt đầu", "Start date"), type: "date" as const, col: 6 },
    { name: "endsAt", label: L(lang, "Ngày kết thúc dự kiến", "Planned end date"), type: "date" as const, col: 6,
      validate: (v: string, values: Record<string, string | boolean>) =>
        v && values.startsAt && v < String(values.startsAt)
          ? L(lang, "Ngày kết thúc phải sau ngày bắt đầu.", "End date must be after start date.") : null },
    ...(isEdit ? [{ name: "status", label: L(lang, "Trạng thái", "Status"),
      type: "select" as const, col: 6,
      options: Object.entries(PROJECT_STATUS).map(([k, v]) => ({
        value: k, label: L(lang, v.vi, v.en),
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
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Dự án", "Projects")} loading={loading} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm mã, tên dự án…", "Search project code or name…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Thêm dự án", "Add project")}
        emptyTitle={L(lang, "Chưa có dự án nào", "No projects yet")}
        onRowClick={p => void openDetail(p)} rowKey={p => p.id}
        toolbar={
          <Input type="select" style={{ width: 200 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={L(lang, "Lọc trạng thái", "Filter by status")}>
            <option value="">{L(lang, "Mọi trạng thái", "All statuses")}</option>
            {Object.entries(PROJECT_STATUS).map(([k, v]) => (
              <option key={k} value={k}>{L(lang, v.vi, v.en)}</option>))}
          </Input>
        }
        columns={[
          { key: "code", header: L(lang, "Mã dự án", "Code"), render: p => <span className="fw-medium">{p.code}</span> },
          { key: "name", header: L(lang, "Tên dự án", "Project"), render: p => p.name },
          { key: "tasks", header: L(lang, "Công việc", "Tasks"),
            render: p => tasks.filter(t => t.projectId === p.id).length },
          { key: "budget", header: L(lang, "Ngân sách", "Budget"), render: p => fmtVnd(p.budget) },
          { key: "created", header: L(lang, "Tạo lúc", "Created"), render: p => fmtTime(p.createdAt) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: p => <StatusPill status={p.status} map={PROJECT_STATUS} lang={lang} /> },
          { key: "actions", header: "", render: p => (
            <CrudRowActions actions={[
              { label: L(lang, "Xem chi tiết", "View detail"), icon: "ri-eye-fill", onClick: () => void openDetail(p) },
              { label: L(lang, "Sửa", "Edit"), icon: "ri-pencil-fill", onClick: () => setEditing(p) },
              { label: L(lang, "Hoàn thành dự án", "Complete project"), icon: "ri-checkbox-circle-line",
                hidden: p.status === "completed" || p.status === "cancelled",
                onClick: () => setConfirm({
                  title: L(lang, "Hoàn thành dự án?", "Complete project?"),
                  message: L(lang,
                    `Dự án ${p.code} chỉ hoàn thành khi mọi công việc đã xong.`,
                    `Project ${p.code} completes only when every task is done.`),
                  confirmLabel: L(lang, "Hoàn thành", "Complete"),
                  onConfirm: async () => {
                    await completeProject(orgId, p.id);
                    notifySuccess(L(lang, "Đã hoàn thành dự án.", "Project completed."));
                    void load();
                  },
                }) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={L(lang, "Thêm dự án", "Add project")}
        submitLabel={L(lang, "Thêm dự án", "Add project")} onClose={() => setCreateOpen(false)}
        initialValues={{ code: "", name: "", description: "", budget: "", hourlyRate: "", startsAt: "", endsAt: "" }}
        fields={fields(false)}
        onSubmit={async v => {
          await createProject(orgId, toBody(v));
          notifySuccess(L(lang, "Đã thêm dự án.", "Project added.")); void load();
        }} />
      <CrudFormModal isOpen={!!editing} title={L(lang, "Sửa dự án", "Edit project")}
        submitLabel={L(lang, "Lưu thay đổi", "Save changes")} onClose={() => setEditing(null)}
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
          notifySuccess(L(lang, "Đã cập nhật dự án.", "Project updated.")); void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${selected.code} · ${selected.name}` : ""}
        onClose={() => setSelected(null)} size="xl">
        {selected && (
          <React.Fragment>
            <DetailRows rows={[
              [L(lang, "Trạng thái", "Status"), <StatusPill key="s" status={selected.status} map={PROJECT_STATUS} lang={lang} />],
              [L(lang, "Ngân sách", "Budget"), fmtVnd(selected.budget)],
              ...(report ? [
                [L(lang, "Tiến độ công việc", "Task progress"),
                  `${report.completedTaskCount}/${report.taskCount} (${Math.round(report.progressPercent)}%)`],
                [L(lang, "Giờ công đã ghi", "Logged time"), fmtHours(report.totalLoggedMinutes)],
                [L(lang, "Chi phí nhân công", "Labour cost"), fmtVnd(report.totalCost)],
                [L(lang, "Ngân sách còn lại", "Remaining budget"), fmtVnd(report.remainingBudget)],
              ] as [string, React.ReactNode][] : []),
              ...(profit ? [
                [L(lang, "Lợi nhuận gộp", "Gross profit"),
                  `${fmtVnd(profit.grossProfit)} (${Math.round(profit.marginPercent)}%)`],
                [L(lang, "Sức khỏe dự án", "Project health"),
                  <StatusPill key="h" status={profit.health} map={RISK} lang={lang} />],
              ] as [string, React.ReactNode][] : []),
              ...(forecast ? [
                [L(lang, "Rủi ro tiến độ", "Schedule risk"),
                  <StatusPill key="r" status={forecast.risk} map={RISK} lang={lang} />],
              ] as [string, React.ReactNode][] : []),
            ]} />
            {report && (
              <div className="mt-2">
                <div className="d-flex justify-content-between fs-12 text-muted">
                  <span>{L(lang, "Ngân sách đã dùng", "Budget used")}</span>
                  <span>{Math.round(report.budgetUsedPercent)}%</span>
                </div>
                <Progress value={Math.min(100, report.budgetUsedPercent)}
                  color={report.budgetUsedPercent > 100 ? "danger" : "primary"} />
              </div>
            )}
            <h6 className="mt-3">{L(lang, "Mốc dự án", "Milestones")}</h6>
            <Table responsive className="align-middle">
              <thead><tr>
                <th>{L(lang, "Mốc", "Milestone")}</th>
                <th>{L(lang, "Hạn", "Due")}</th>
                <th>{L(lang, "Trạng thái", "Status")}</th>
                <th></th>
              </tr></thead>
              <tbody>
                {milestones.map(m => (
                  <tr key={m.id}><td>{m.name}</td><td>{fmtTime(m.dueDate)}</td>
                    <td><StatusPill status={m.status} map={TASK_STATUS} lang={lang} /></td>
                    <td>{m.status !== "done" && (
                      <Button size="sm" color="light" onClick={async () => {
                        try {
                          await completeMilestone(orgId, selected.id, m.id);
                          notifySuccess(L(lang, "Đã hoàn thành mốc dự án.", "Milestone completed."));
                          void openDetail(selected);
                        } catch (e) { notifyError(e); }
                      }}>{L(lang, "Hoàn thành", "Complete")}</Button>
                    )}</td></tr>
                ))}
                {milestones.length === 0 && (
                  <tr><td colSpan={4} className="text-muted">
                    {L(lang, "Chưa có mốc dự án nào.", "No milestones yet.")}
                  </td></tr>)}
              </tbody>
            </Table>
            <div className="d-flex gap-2 flex-wrap align-items-end">
              <div style={{ minWidth: 240 }}>
                <ValidatedInput label={L(lang, "Tên mốc mới", "New milestone")}
                  value={milestoneName} onChange={setMilestoneName} />
              </div>
              <Button color="light" className="mb-3" disabled={!milestoneName.trim()}
                onClick={async () => {
                  try {
                    await createMilestone(orgId, selected.id, { name: milestoneName.trim() });
                    setMilestoneName("");
                    notifySuccess(L(lang, "Đã thêm mốc dự án.", "Milestone added."));
                    void openDetail(selected);
                  } catch (e) { notifyError(e); }
                }}>{L(lang, "Thêm mốc", "Add milestone")}</Button>
              <div style={{ minWidth: 240 }}>
                <ValidatedInput label={L(lang, "Công việc mới", "New task")}
                  value={taskTitle} onChange={setTaskTitle} />
              </div>
              <Button color="primary" className="mb-3" disabled={!taskTitle.trim()}
                onClick={async () => {
                  try {
                    await createTask(orgId, selected.id, { title: taskTitle.trim() });
                    setTaskTitle("");
                    notifySuccess(L(lang, "Đã thêm công việc.", "Task added."));
                    void load();
                  } catch (e) { notifyError(e); }
                }}>{L(lang, "Thêm công việc", "Add task")}</Button>
            </div>
            {forecast && forecast.milestones.length > 0 && (
              <React.Fragment>
                <h6 className="mt-2">{L(lang, "Dự báo theo mốc", "Milestone forecast")}</h6>
                <Table responsive className="align-middle mb-0">
                  <thead><tr>
                    <th>{L(lang, "Mốc", "Milestone")}</th>
                    <th>{L(lang, "Rủi ro", "Risk")}</th>
                    <th>{L(lang, "Dự kiến xong", "Forecast finish")}</th>
                    <th>{L(lang, "Gợi ý khắc phục", "Recovery suggestion")}</th>
                  </tr></thead>
                  <tbody>
                    {forecast.milestones.map((m, i) => (
                      <tr key={i}><td>{m.name}</td>
                        <td><StatusPill status={m.risk} map={RISK} lang={lang} /></td>
                        <td>{fmtTime(m.forecastCompletionAt)}</td>
                        <td className="fs-12">{m.recoveryActions[0]?.description ?? "—"}</td></tr>
                    ))}
                  </tbody>
                </Table>
              </React.Fragment>
            )}
          </React.Fragment>
        )}
      </DetailModal>
      <ConfirmModal state={confirm} lang={lang} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Tasks ───────────────────────────────────────────────────────────────────
const TasksView = () => {
  const lang = useLang();
  const data = useProjects(lang);
  const { orgId, projects, tasks, loading, error, load, projectName } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<ProjectTask | null>(null);
  const [logs, setLogs] = useState<TimeLog[]>([]);
  const [timer, setTimer] = useState<TaskTimer | null>(null);
  const [workerCode, setWorkerCode] = useState("");
  const filtered = tasks.filter(t => (!status || t.status === status) &&
    matchQuery(search, t.title, t.description, projectName(t.projectId)));

  const openDetail = async (t: ProjectTask) => {
    setSelected(t); setTimer(null);
    try { setLogs(newestFirst(await listTimeLogs(orgId, t.id))); }
    catch { setLogs([]); }
  };
  const changeStatus = async (t: ProjectTask, next: ProjectTask["status"]) => {
    try {
      await setTaskStatus(orgId, t.id, next);
      notifySuccess(L(lang, "Đã cập nhật trạng thái công việc.", "Task status updated."));
      void load();
    } catch (e) { notifyError(e); }
  };

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Công việc", "Tasks")} loading={loading} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm công việc, dự án…", "Search tasks or projects…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Thêm công việc", "Add task")}
        emptyTitle={L(lang, "Chưa có công việc nào", "No tasks yet")}
        onRowClick={t => void openDetail(t)} rowKey={t => t.id}
        toolbar={
          <Input type="select" style={{ width: 180 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={L(lang, "Lọc trạng thái", "Filter by status")}>
            <option value="">{L(lang, "Mọi trạng thái", "All statuses")}</option>
            {["todo", "in-progress", "done"].map(k => (
              <option key={k} value={k}>
                {L(lang, TASK_STATUS[k as keyof typeof TASK_STATUS].vi,
                  TASK_STATUS[k as keyof typeof TASK_STATUS].en)}
              </option>))}
          </Input>
        }
        columns={[
          { key: "title", header: L(lang, "Công việc", "Task"), render: t => <span className="fw-medium">{t.title}</span> },
          { key: "project", header: L(lang, "Dự án", "Project"), render: t => projectName(t.projectId) },
          { key: "priority", header: L(lang, "Ưu tiên", "Priority"),
            render: t => <Badge color={PRIORITY[t.priority].color}>
              {L(lang, PRIORITY[t.priority].vi, PRIORITY[t.priority].en)}</Badge> },
          { key: "due", header: L(lang, "Hạn", "Due"), render: t => fmtTime(t.dueDate) },
          { key: "created", header: L(lang, "Tạo lúc", "Created"), render: t => fmtTime(t.createdAt) },
          { key: "status", header: L(lang, "Trạng thái", "Status"), render: t => <StatusPill status={t.status} map={TASK_STATUS} lang={lang} /> },
          { key: "actions", header: "", render: t => (
            <CrudRowActions actions={[
              { label: L(lang, "Bắt đầu làm", "Start"), icon: "ri-play-line",
                hidden: t.status !== "todo", onClick: () => void changeStatus(t, "in-progress") },
              { label: L(lang, "Đánh dấu xong", "Mark done"), icon: "ri-check-line",
                hidden: t.status === "done", onClick: () => void changeStatus(t, "done") },
              { label: L(lang, "Mở lại", "Reopen"), icon: "ri-restart-line",
                hidden: t.status !== "done", onClick: () => void changeStatus(t, "todo") },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={L(lang, "Thêm công việc", "Add task")}
        submitLabel={L(lang, "Thêm công việc", "Add task")} onClose={() => setCreateOpen(false)}
        initialValues={{ projectId: projects[0]?.id ?? "", title: "", description: "",
          priority: "medium", dueDate: "", estimatedMinutes: "", assigneeCode: "" }}
        fields={[
          { name: "projectId", label: L(lang, "Dự án", "Project"), type: "select", required: true,
            options: projects.map(p => ({ value: p.id, label: `${p.code} · ${p.name}` })),
            validate: v => (v ? null : L(lang, "Hãy tạo dự án trước.", "Create a project first.")) },
          { name: "title", label: L(lang, "Tên công việc", "Task title"), required: true },
          { name: "description", label: L(lang, "Mô tả", "Description"), type: "textarea" },
          { name: "priority", label: L(lang, "Ưu tiên", "Priority"), type: "select", col: 6,
            options: Object.entries(PRIORITY).map(([k, v]) => ({
              value: k, label: L(lang, v.vi, v.en),
            })) },
          { name: "dueDate", label: L(lang, "Hạn hoàn thành", "Due date"), type: "date", col: 6 },
          { name: "estimatedMinutes", label: L(lang, "Ước lượng (phút)", "Estimate (minutes)"),
            type: "number", min: 0, col: 6 },
          { name: "assigneeCode", label: L(lang, "Mã nhân viên phụ trách", "Assignee staff code"), col: 6 },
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
          notifySuccess(L(lang, "Đã thêm công việc.", "Task added.")); void load();
        }} />
      <DetailModal isOpen={!!selected} title={selected?.title ?? ""}
        onClose={() => setSelected(null)} size="lg">
        {selected && (
          <React.Fragment>
            <DetailRows rows={[
              [L(lang, "Dự án", "Project"), projectName(selected.projectId)],
              [L(lang, "Trạng thái", "Status"), <StatusPill key="s" status={selected.status} map={TASK_STATUS} lang={lang} />],
              [L(lang, "Ưu tiên", "Priority"), L(lang, PRIORITY[selected.priority].vi, PRIORITY[selected.priority].en)],
              [L(lang, "Hạn", "Due"), fmtTime(selected.dueDate)],
              [L(lang, "Ước lượng", "Estimate"),
                selected.estimatedMinutes ? fmtHours(selected.estimatedMinutes) : "—"],
              [L(lang, "Mô tả", "Description"), selected.description ?? "—"],
            ]} />
            <h6 className="mt-3">{L(lang, "Giờ công đã ghi", "Time logs")}</h6>
            <Table responsive className="align-middle">
              <thead><tr>
                <th>{L(lang, "Ngày", "Date")}</th>
                <th>{L(lang, "Thời lượng", "Duration")}</th>
                <th className="text-end">{L(lang, "Chi phí", "Cost")}</th>
                <th>{L(lang, "Ghi chú", "Note")}</th>
              </tr></thead>
              <tbody>
                {logs.map(l => (
                  <tr key={l.id}><td>{l.date}</td><td>{fmtHours(l.minutes)}</td>
                    <td className="text-end">{fmtVnd(l.cost)}</td><td>{l.note ?? "—"}</td></tr>
                ))}
                {logs.length === 0 && (
                  <tr><td colSpan={4} className="text-muted">
                    {L(lang, "Chưa ghi giờ công nào.", "No time logged yet.")}
                  </td></tr>)}
              </tbody>
            </Table>
            <div className="d-flex gap-2 flex-wrap align-items-end">
              <div style={{ minWidth: 220 }}>
                <ValidatedInput label={L(lang, "Mã nhân viên thực hiện", "Worker staff code")}
                  value={workerCode} onChange={setWorkerCode} required
                  validate={v => (v.trim() ? null
                    : L(lang, "Vui lòng nhập mã nhân viên.", "Please enter the staff code."))} />
              </div>
              {!timer ? (
                <Button color="primary" className="mb-3"
                  disabled={!workerCode.trim() || selected.status === "done"}
                  onClick={async () => {
                    try {
                      setTimer(await startTaskTimer(orgId, selected.id,
                        { workerId: workerCode.trim() }));
                      notifySuccess(L(lang, "Đã bắt đầu bấm giờ.", "Timer started."));
                    } catch (e) { notifyError(e); }
                  }}>
                  <i className="ri-play-line me-1"></i>{L(lang, "Bấm giờ", "Start timer")}
                </Button>
              ) : (
                <Button color="danger" className="mb-3"
                  onClick={async () => {
                    try {
                      const stopped = await stopTaskTimer(orgId, timer.id);
                      setTimer(null);
                      notifySuccess(L(lang,
                        `Đã dừng bấm giờ${stopped.timer.minutes ? ` (${fmtHours(stopped.timer.minutes)})` : ""} và ghi giờ công.`,
                        "Timer stopped and time logged."));
                      void openDetail(selected);
                    } catch (e) { notifyError(e); }
                  }}>
                  <i className="ri-stop-line me-1"></i>{L(lang, "Dừng & ghi giờ", "Stop & log time")}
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
                    notifySuccess(L(lang, "Đã ghi 1 giờ công.", "Logged 1 hour."));
                    void openDetail(selected);
                  } catch (e) { notifyError(e); }
                }}>
                {L(lang, "Ghi nhanh 1 giờ", "Log 1 hour")}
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
  const lang = useLang();
  const data = useProjects(lang);
  const { orgId, error, load } = data;
  const [templates, setTemplates] = useState<ProjectTemplate[]>([]);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [instantiating, setInstantiating] = useState<ProjectTemplate | null>(null);
  const loadTemplates = useCallback(async () => {
    try { setTemplates(newestFirst(await listProjectTemplates(orgId))); }
    catch (e) { notifyError(e, L(lang, "Không tải được mẫu dự án.", "Could not load project templates.")); }
  }, [orgId, lang]);
  useEffect(() => { void loadTemplates(); }, [loadTemplates]);
  const filtered = templates.filter(t => matchQuery(search, t.code, t.name, t.workType));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard lang={lang} data={data} />
      <CrudDataTable
        title={L(lang, "Mẫu dự án", "Project templates")} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={L(lang, "Tìm mẫu dự án…", "Search templates…")}
        onAdd={() => setCreateOpen(true)} addLabel={L(lang, "Thêm mẫu", "Add template")}
        emptyTitle={L(lang, "Chưa có mẫu dự án nào", "No project templates yet")}
        rowKey={t => t.id}
        columns={[
          { key: "code", header: L(lang, "Mã mẫu", "Template code"), render: t => <span className="fw-medium">{t.code}</span> },
          { key: "name", header: L(lang, "Tên mẫu", "Template"), render: t => t.name },
          { key: "workType", header: L(lang, "Loại công việc", "Work type"), render: t => t.workType },
          { key: "tasks", header: L(lang, "Công việc mẫu", "Template tasks"), render: t => t.tasks.length },
          { key: "budget", header: L(lang, "Ngân sách mặc định", "Default budget"),
            render: t => (t.defaultBudget ? fmtVnd(t.defaultBudget) : "—") },
          { key: "actions", header: "", render: t => (
            <CrudRowActions actions={[
              { label: L(lang, "Tạo dự án từ mẫu", "Create project from template"),
                icon: "ri-folder-add-line", onClick: () => setInstantiating(t) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={L(lang, "Thêm mẫu dự án", "Add project template")}
        submitLabel={L(lang, "Thêm mẫu", "Add template")} onClose={() => setCreateOpen(false)}
        initialValues={{ code: "", name: "", workType: "", defaultBudget: "",
          milestoneName: "", taskTitle: "" }}
        fields={[
          { name: "code", label: L(lang, "Mã mẫu", "Template code"), required: true, col: 4, pattern: CODE_RE,
            patternMessage: L(lang, "Mã chỉ gồm chữ, số, dấu chấm/gạch.", "Code may contain letters, digits, dots and dashes.") },
          { name: "name", label: L(lang, "Tên mẫu", "Template name"), required: true, col: 8 },
          { name: "workType", label: L(lang, "Loại công việc", "Work type"), required: true, col: 6 },
          { name: "defaultBudget", label: L(lang, "Ngân sách mặc định (₫)", "Default budget (₫)"),
            type: "number", min: 0, col: 6 },
          { name: "milestoneName", label: L(lang, "Mốc đầu tiên", "First milestone"), col: 6 },
          { name: "taskTitle", label: L(lang, "Công việc đầu tiên", "First task"), required: true, col: 6 },
        ]}
        onSubmit={async v => {
          await createProjectTemplate(orgId, {
            code: String(v.code), name: String(v.name), workType: String(v.workType),
            defaultBudget: v.defaultBudget ? Number(v.defaultBudget) : undefined,
            milestones: v.milestoneName ? [{ name: String(v.milestoneName) }] : [],
            tasks: [{ title: String(v.taskTitle) }],
          });
          notifySuccess(L(lang, "Đã thêm mẫu dự án.", "Template added."));
          void loadTemplates();
        }} />
      <CrudFormModal isOpen={!!instantiating}
        title={L(lang, "Tạo dự án từ mẫu", "Create project from template")}
        submitLabel={L(lang, "Tạo dự án", "Create project")}
        onClose={() => setInstantiating(null)}
        initialValues={{ code: "", name: instantiating?.name ?? "", budget: "" }}
        fields={[
          { name: "code", label: L(lang, "Mã dự án mới", "New project code"), required: true, col: 4, pattern: CODE_RE,
            patternMessage: L(lang, "Mã chỉ gồm chữ, số, dấu chấm/gạch.", "Code may contain letters, digits, dots and dashes.") },
          { name: "name", label: L(lang, "Tên dự án", "Project name"), required: true, col: 8 },
          { name: "budget", label: L(lang, "Ngân sách (₫)", "Budget (₫)"), type: "number", min: 0, col: 6 },
        ]}
        onSubmit={async v => {
          if (!instantiating) return;
          await instantiateProjectTemplate(orgId, instantiating.id, {
            code: String(v.code), name: String(v.name),
            budget: v.budget ? Number(v.budget) : undefined,
          });
          notifySuccess(L(lang, "Đã tạo dự án từ mẫu.", "Project created from template."));
          void load();
        }} />
    </React.Fragment>
  );
};

const ProjectsSection = ({ section }: { section: string }) => {
  const lang = useLang();
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={L(lang, "Dự án & công việc", "Projects & tasks")}
        pageTitle={L(lang, "Vận hành", "Operations")} />
      {section === "projects" && <ProjectsView />}
      {(section === "tasks" || section === "timers") && <TasksView />}
      {section === "templates" && <TemplatesView />}
    </div></div>
  );
};

export default ProjectsSection;
