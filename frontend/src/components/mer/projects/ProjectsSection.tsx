"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  completeMilestone,
  completeProject,
  createMilestone,
  createProject,
  createTask,
  getProjectReport,
  listMilestones,
  listProjects,
  listTasks,
  listTimeLogs,
  logTime,
  prjOrgId,
  setTaskStatus,
  type Milestone,
  type Project,
  type ProjectReport,
  type ProjectTask,
  type TimeLog,
} from "@/lib/mer/projects";
import type { PageResult } from "@/lib/mer/api";
import {
  ErrorNotice,
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  fmtVnd,
} from "@/components/mer/shared";

const fmtDate = (ms?: number) =>
  ms ? new Date(ms).toLocaleDateString("vi-VN") : "—";

const toMs = (value: string): number | undefined => {
  if (!value) return undefined;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};

const today = () => new Date().toISOString().slice(0, 10);

const PROJECT_STATUS: Record<string, { label: string; color: string }> = {
  planned: { label: "Đã lên kế hoạch", color: "secondary" },
  active: { label: "Đang thực hiện", color: "info" },
  completed: { label: "Hoàn thành", color: "success" },
  cancelled: { label: "Đã huỷ", color: "danger" },
};

const TASK_STATUS: Record<string, { label: string; color: string }> = {
  todo: { label: "Chưa làm", color: "warning" },
  "in-progress": { label: "Đang làm", color: "info" },
  done: { label: "Hoàn thành", color: "success" },
};

const PRIORITY_LABEL: Record<string, string> = {
  low: "Thấp",
  medium: "Trung bình",
  high: "Cao",
  urgent: "Khẩn",
};

// ── Projects (+ milestones + budget report) ────────────────────────────────
const ProjectsView = () => {
  const orgId = prjOrgId();
  const [page, setPage] = useState<PageResult<Project> | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [budget, setBudget] = useState("");
  const [hourlyRate, setHourlyRate] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<Project | null>(null);
  const [report, setReport] = useState<ProjectReport | null>(null);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [msName, setMsName] = useState("");
  const [msDue, setMsDue] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(await listProjects(orgId, { search: search || undefined }, pageNo, 20));
    } catch (e) {
      setError(errText(e, "Không tải được dự án."));
    } finally {
      setLoading(false);
    }
  }, [orgId, search, pageNo]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      await createProject(orgId, {
        code,
        name,
        budget: Number(budget) || 0,
        hourlyRate: hourlyRate ? Number(hourlyRate) : undefined,
        description: description || undefined,
      });
      setNotice("Đã tạo dự án.");
      setCode("");
      setName("");
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được dự án."));
    }
  };

  const openProject = async (p: Project) => {
    setSelected(p);
    setError(null);
    try {
      const [rep, ms] = await Promise.all([
        getProjectReport(orgId, p.id),
        listMilestones(orgId, p.id),
      ]);
      setReport(rep);
      setMilestones(ms);
    } catch (e) {
      setError(errText(e, "Không tải được chi tiết dự án."));
    }
  };

  const addMilestone = async () => {
    if (!selected) return;
    setError(null);
    setNotice(null);
    try {
      await createMilestone(orgId, selected.id, {
        name: msName,
        dueDate: toMs(msDue),
      });
      setNotice("Đã thêm mốc dự án.");
      setMsName("");
      setMilestones(await listMilestones(orgId, selected.id));
    } catch (e) {
      setError(errText(e, "Không thêm được mốc dự án."));
    }
  };

  const finishMilestone = async (m: Milestone) => {
    if (!selected) return;
    setError(null);
    try {
      await completeMilestone(orgId, selected.id, m.id);
      setMilestones(await listMilestones(orgId, selected.id));
    } catch (e) {
      setError(errText(e, "Không hoàn thành được mốc dự án."));
    }
  };

  const finishProject = async (p: Project) => {
    setError(null);
    setNotice(null);
    try {
      const done = await completeProject(orgId, p.id);
      setSelected(done);
      setNotice("Đã hoàn thành dự án (mọi công việc đều đã xong).");
      void load();
    } catch (e) {
      setError(errText(e, "Chưa thể hoàn thành dự án — còn công việc chưa xong."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Dự án</h5>
          <Row className="g-2 mb-3">
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Mã dự án</Label>
                <Input value={code} onChange={e => setCode(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Tên dự án</Label>
                <Input value={name} onChange={e => setName(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Ngân sách</Label>
                <Input type="number" value={budget} onChange={e => setBudget(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Đơn giá giờ mặc định</Label>
                <Input type="number" value={hourlyRate} onChange={e => setHourlyRate(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Mô tả</Label>
                <Input value={description} onChange={e => setDescription(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={1} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!code || !name}>
                Tạo
              </Button>
            </Col>
          </Row>
          <FormGroup className="mb-3" style={{ maxWidth: 320 }}>
            <Label>Tìm kiếm (tên / mã)</Label>
            <Input
              value={search}
              onChange={e => {
                setSearch(e.target.value);
                setPageNo(1);
              }}
            />
          </FormGroup>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Mã</th>
                  <th>Tên dự án</th>
                  <th>Ngân sách</th>
                  <th>Trạng thái</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(p => (
                  <tr key={p.id}>
                    <td>{p.code}</td>
                    <td>
                      <Button color="link" className="p-0" onClick={() => void openProject(p)}>
                        {p.name}
                      </Button>
                    </td>
                    <td>{fmtVnd(p.budget)}</td>
                    <td>
                      <Badge color={PROJECT_STATUS[p.status]?.color ?? "secondary"}>
                        {PROJECT_STATUS[p.status]?.label ?? p.status}
                      </Badge>
                    </td>
                    <td>
                      {(p.status === "planned" || p.status === "active") && (
                        <Button size="sm" color="success" outline onClick={() => void finishProject(p)}>
                          Hoàn thành
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      Chưa có dự án nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager page={page} onChange={setPageNo} />
        </CardBody>
      </Card>

      {selected && report && (
        <Card className="mt-3">
          <CardBody>
            <h5 className="card-title mb-3">
              {selected.code} — {selected.name}
            </h5>
            <Row className="g-3 mb-3">
              <Col md={2}>
                <div className="border rounded p-3 text-center">
                  <div className="text-muted fs-13">Tiến độ công việc</div>
                  <div className="fs-4">{report.progressPercent}%</div>
                  <div className="text-muted fs-12">
                    {report.completedTaskCount}/{report.taskCount} việc xong
                  </div>
                </div>
              </Col>
              <Col md={2}>
                <div className="border rounded p-3 text-center">
                  <div className="text-muted fs-13">Giờ đã ghi</div>
                  <div className="fs-4">{(report.totalLoggedMinutes / 60).toFixed(1)}h</div>
                </div>
              </Col>
              <Col md={3}>
                <div className="border rounded p-3 text-center">
                  <div className="text-muted fs-13">Chi phí nhân công</div>
                  <div className="fs-4">{fmtVnd(report.totalCost)}</div>
                </div>
              </Col>
              <Col md={2}>
                <div className="border rounded p-3 text-center">
                  <div className="text-muted fs-13">Đã dùng ngân sách</div>
                  <div className="fs-4">{report.budgetUsedPercent}%</div>
                </div>
              </Col>
              <Col md={3}>
                <div className="border rounded p-3 text-center">
                  <div className="text-muted fs-13">Ngân sách còn lại</div>
                  <div className="fs-4">{fmtVnd(report.remainingBudget)}</div>
                </div>
              </Col>
            </Row>
            <h6>Mốc dự án (milestones)</h6>
            <Row className="g-2 mb-3">
              <Col md={4}>
                <FormGroup className="mb-0">
                  <Label>Tên mốc</Label>
                  <Input value={msName} onChange={e => setMsName(e.target.value)} />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup className="mb-0">
                  <Label>Hạn</Label>
                  <Input type="date" value={msDue} onChange={e => setMsDue(e.target.value)} />
                </FormGroup>
              </Col>
              <Col md={2} className="d-flex align-items-end">
                <Button color="primary" onClick={() => void addMilestone()} disabled={!msName}>
                  Thêm mốc
                </Button>
              </Col>
            </Row>
            <Table responsive className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Mốc</th>
                  <th>Hạn</th>
                  <th>Trạng thái</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {milestones.map(m => (
                  <tr key={m.id}>
                    <td>{m.name}</td>
                    <td>{fmtDate(m.dueDate)}</td>
                    <td>
                      <Badge color={m.status === "done" ? "success" : "warning"}>
                        {m.status === "done" ? "Đã đạt" : "Chưa đạt"}
                      </Badge>
                    </td>
                    <td>
                      {m.status === "open" && (
                        <Button size="sm" color="success" outline onClick={() => void finishMilestone(m)}>
                          Đánh dấu đạt
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {milestones.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-muted">
                      Dự án chưa có mốc nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </CardBody>
        </Card>
      )}
    </React.Fragment>
  );
};

// ── Tasks + time logs (cost rollup lives in the project report) ────────────
const TasksView = () => {
  const orgId = prjOrgId();
  const [page, setPage] = useState<PageResult<ProjectTask> | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [projectFilter, setProjectFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [priority, setPriority] = useState("medium");
  const [estimatedMinutes, setEstimatedMinutes] = useState("");
  const [selectedTask, setSelectedTask] = useState<ProjectTask | null>(null);
  const [logs, setLogs] = useState<TimeLog[]>([]);
  const [logMinutes, setLogMinutes] = useState("60");
  const [logDate, setLogDate] = useState(today());
  const [logWorker, setLogWorker] = useState("");
  const [logNote, setLogNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(
        await listTasks(
          orgId,
          {
            projectId: projectFilter || undefined,
            status: (statusFilter || undefined) as ProjectTask["status"] | undefined,
          },
          pageNo,
          20
        )
      );
    } catch (e) {
      setError(errText(e, "Không tải được công việc."));
    } finally {
      setLoading(false);
    }
  }, [orgId, projectFilter, statusFilter, pageNo]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      await createTask(orgId, projectId, {
        title,
        assigneeId: assigneeId || undefined,
        priority: priority as ProjectTask["priority"],
        estimatedMinutes: estimatedMinutes ? Number(estimatedMinutes) : undefined,
      });
      setNotice("Đã tạo công việc.");
      setTitle("");
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được công việc."));
    }
  };

  const changeStatus = async (task: ProjectTask, status: ProjectTask["status"]) => {
    setError(null);
    setNotice(null);
    try {
      await setTaskStatus(orgId, task.id, status);
      setNotice("Đã cập nhật trạng thái công việc.");
      void load();
    } catch (e) {
      setError(errText(e, "Không cập nhật được trạng thái."));
    }
  };

  const openTask = async (task: ProjectTask) => {
    setSelectedTask(task);
    setLogWorker(task.assigneeId ?? "");
    setError(null);
    try {
      setLogs(await listTimeLogs(orgId, task.id));
    } catch (e) {
      setError(errText(e, "Không tải được nhật ký thời gian."));
    }
  };

  const addLog = async () => {
    if (!selectedTask) return;
    setError(null);
    setNotice(null);
    try {
      await logTime(orgId, selectedTask.id, {
        workerId: logWorker,
        minutes: Number(logMinutes) || 0,
        date: logDate,
        note: logNote || undefined,
      });
      setNotice("Đã ghi thời gian (chi phí được cộng dồn vào ngân sách dự án).");
      setLogs(await listTimeLogs(orgId, selectedTask.id));
    } catch (e) {
      setError(errText(e, "Không ghi được thời gian — công việc đã hoàn thành không nhận thêm nhật ký."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Công việc & nhật ký thời gian</h5>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Dự án (ID) — khi tạo việc</Label>
                <Input value={projectId} onChange={e => setProjectId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Tên công việc</Label>
                <Input value={title} onChange={e => setTitle(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Người phụ trách (ID nhân viên)</Label>
                <Input value={assigneeId} onChange={e => setAssigneeId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Ưu tiên</Label>
                <Input type="select" value={priority} onChange={e => setPriority(e.target.value)}>
                  {Object.entries(PRIORITY_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={1}>
              <FormGroup className="mb-0">
                <Label>Ước tính (phút)</Label>
                <Input type="number" value={estimatedMinutes} onChange={e => setEstimatedMinutes(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={1} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!projectId || !title}>
                Tạo
              </Button>
            </Col>
          </Row>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Lọc theo dự án (ID)</Label>
                <Input
                  value={projectFilter}
                  onChange={e => {
                    setProjectFilter(e.target.value);
                    setPageNo(1);
                  }}
                />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Lọc trạng thái</Label>
                <Input
                  type="select"
                  value={statusFilter}
                  onChange={e => {
                    setStatusFilter(e.target.value);
                    setPageNo(1);
                  }}
                >
                  <option value="">Tất cả</option>
                  {Object.entries(TASK_STATUS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
          </Row>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Công việc</th>
                  <th>Người phụ trách</th>
                  <th>Ưu tiên</th>
                  <th>Hạn</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(t => (
                  <tr key={t.id}>
                    <td>
                      <Button color="link" className="p-0" onClick={() => void openTask(t)}>
                        {t.title}
                      </Button>
                    </td>
                    <td>{t.assigneeId ?? "—"}</td>
                    <td>{PRIORITY_LABEL[t.priority] ?? t.priority}</td>
                    <td>{fmtDate(t.dueDate)}</td>
                    <td>
                      <Badge color={TASK_STATUS[t.status]?.color ?? "secondary"}>
                        {TASK_STATUS[t.status]?.label ?? t.status}
                      </Badge>
                    </td>
                    <td className="text-nowrap">
                      {t.status === "todo" && (
                        <Button size="sm" color="info" onClick={() => void changeStatus(t, "in-progress")}>
                          Bắt đầu
                        </Button>
                      )}
                      {t.status === "in-progress" && (
                        <Button size="sm" color="success" onClick={() => void changeStatus(t, "done")}>
                          Hoàn thành
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      Chưa có công việc nào khớp bộ lọc.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager page={page} onChange={setPageNo} />
        </CardBody>
      </Card>

      {selectedTask && (
        <Card className="mt-3">
          <CardBody>
            <h5 className="card-title mb-3">Nhật ký thời gian — {selectedTask.title}</h5>
            <Row className="g-2 mb-3">
              <Col md={3}>
                <FormGroup className="mb-0">
                  <Label>Người làm (ID)</Label>
                  <Input value={logWorker} onChange={e => setLogWorker(e.target.value)} />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup className="mb-0">
                  <Label>Số phút</Label>
                  <Input type="number" value={logMinutes} onChange={e => setLogMinutes(e.target.value)} />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup className="mb-0">
                  <Label>Ngày</Label>
                  <Input type="date" value={logDate} onChange={e => setLogDate(e.target.value)} />
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup className="mb-0">
                  <Label>Ghi chú</Label>
                  <Input value={logNote} onChange={e => setLogNote(e.target.value)} />
                </FormGroup>
              </Col>
              <Col md={2} className="d-flex align-items-end">
                <Button color="primary" onClick={() => void addLog()} disabled={!logWorker}>
                  Ghi thời gian
                </Button>
              </Col>
            </Row>
            <Table responsive className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Ngày</th>
                  <th>Người làm</th>
                  <th>Phút</th>
                  <th>Đơn giá giờ (chốt tại thời điểm ghi)</th>
                  <th>Chi phí</th>
                  <th>Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {logs.map(l => (
                  <tr key={l.id}>
                    <td>{l.date}</td>
                    <td>{l.workerId}</td>
                    <td>{l.minutes}</td>
                    <td>{fmtVnd(l.hourlyRate)}</td>
                    <td>{fmtVnd(l.cost)}</td>
                    <td>{l.note ?? "—"}</td>
                  </tr>
                ))}
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      Chưa có nhật ký thời gian nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
            <p className="text-muted fs-13 mt-2 mb-0">
              Tổng chi phí của các nhật ký này cộng dồn vào báo cáo ngân sách của dự án
              (màn Dự án → chọn dự án).
            </p>
          </CardBody>
        </Card>
      )}
    </React.Fragment>
  );
};

const ProjectsSection = ({ section }: { section: string }) => {
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title="Dự án & công việc" pageTitle="Vận hành" />
          {section === "projects" && <ProjectsView />}
          {section === "tasks" && <TasksView />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default ProjectsSection;
