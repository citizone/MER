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
  ErrorNotice,
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  METRIC_KEYS,
  acknowledgeAlert,
  createAlertRule,
  createDefinition,
  createSchedule,
  deleteAlertRule,
  deleteDefinition,
  deleteSchedule,
  escalateAlert,
  evaluateAlerts,
  getSuggestionQuality,
  listAlertInstances,
  listAlertRules,
  listDefinitions,
  listMetrics,
  listPurchaseSuggestions,
  listRuns,
  listSchedules,
  reportingOrgId,
  resolveAlert,
  runDueSchedules,
  runReport,
  suggestionFeedback,
  updateAlertRule,
  updateDefinition,
  updateSchedule,
  type AlertInstance,
  type AlertRule,
  type MetricKey,
  type MetricSnapshot,
  type PurchaseSuggestion,
  type ReportDefinition,
  type ReportRun,
  type ScheduledReport,
  type SuggestionQuality,
} from "@/lib/mer/reporting";

// ─────────────────────────────────────────────────────────────────────────────
// reporting-alerts admin screens (frontend Phase 6 — FE-15).
// Submenus: reports / metrics / purchase-suggestions /
// suggestion-quality / definitions / schedules / alert-rules /
// runs / alerts. The module owns no business data: every figure is
// computed live through the owning modules and carries source refs.
// ─────────────────────────────────────────────────────────────────────────────

const SEVERITY_BADGE: Record<string, string> = {
  info: "info",
  warning: "warning",
  critical: "danger",
};

const ALERT_STATUS_BADGE: Record<string, string> = {
  open: "danger",
  acknowledged: "info",
  escalated: "warning",
  resolved: "success",
};

const fmtMetric = (metric: string, value: number): string =>
  metric.startsWith("sales.") || metric === "ledger.balance" || metric === "purchasing.openValue"
    ? fmtVnd(value)
    : fmtNum(value);

const DefinitionsView = ({ onRun }: { onRun?: (d: ReportDefinition) => void }) => {
  const orgId = useOrgId(reportingOrgId);
  const [page, setPage] = useState<PageResult<ReportDefinition> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ code: "", name: "", category: "sales", metric: "sales.total" as MetricKey, windowDays: "7", dashboard: false });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listDefinitions(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, "Không tải được định nghĩa báo cáo."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await createDefinition(orgId, {
        code: form.code,
        name: form.name,
        category: form.category,
        metric: form.metric,
        windowDays: Number(form.windowDays) || 7,
        dashboard: form.dashboard,
      });
      setSuccess("Đã tạo định nghĩa báo cáo.");
      await load();
    } catch (e) {
      setError(errText(e, "Không tạo được định nghĩa."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tạo định nghĩa báo cáo</h5>
          <Row>
            <Col md={2}>
              <FormGroup>
                <Label>Mã</Label>
                <Input value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} placeholder="RPT-…" />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Tên</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Nhóm</Label>
                <Input value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Chỉ số</Label>
                <Input type="select" value={form.metric} onChange={e => setForm({ ...form, metric: e.target.value as MetricKey })}>
                  {METRIC_KEYS.map(m => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Cửa sổ (ngày)</Label>
                <Input type="number" value={form.windowDays} onChange={e => setForm({ ...form, windowDays: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <div className="d-flex gap-3 align-items-center">
            <Button color="primary" disabled={busy || !form.code || !form.name} onClick={() => void create()}>
              {busy ? <Spinner size="sm" /> : "Tạo định nghĩa"}
            </Button>
            <FormGroup check className="mb-0">
              <Input type="checkbox" checked={form.dashboard} onChange={e => setForm({ ...form, dashboard: e.target.checked })} />{" "}
              <Label check>Ghim lên dashboard cửa hàng</Label>
            </FormGroup>
          </div>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Định nghĩa báo cáo</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Tên</th>
                <th>Chỉ số</th>
                <th>Cửa sổ</th>
                <th>Dashboard</th>
                <th>Đang bật</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(d => (
                <tr key={d.id}>
                  <td>
                    <code>{d.code}</code>
                  </td>
                  <td className="fw-medium">{d.name}</td>
                  <td className="fs-12">{d.metric}</td>
                  <td>{d.windowDays} ngày</td>
                  <td>{d.dashboard ? "Có" : "—"}</td>
                  <td>
                    <Badge color={d.active ? "success" : "secondary"}>{d.active ? "Bật" : "Tắt"}</Badge>
                  </td>
                  <td className="text-nowrap">
                    <Button size="sm" color="primary" outline onClick={() => onRun?.(d)}>
                      Chạy
                    </Button>{" "}
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void (async () => {
                          try {
                            await updateDefinition(orgId, d.id, { active: !d.active });
                            await load();
                          } catch (e) {
                            setError(errText(e, "Không cập nhật được định nghĩa."));
                          }
                        })()
                      }
                    >
                      {d.active ? "Tắt" : "Bật"}
                    </Button>{" "}
                    <Button
                      size="sm"
                      color="danger"
                      outline
                      onClick={() =>
                        void (async () => {
                          try {
                            await deleteDefinition(orgId, d.id);
                            await load();
                          } catch (e) {
                            setError(errText(e, "Không xoá được định nghĩa."));
                          }
                        })()
                      }
                    >
                      Xoá
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ReportsView = () => {
  const orgId = useOrgId(reportingOrgId);
  const [definitions, setDefinitions] = useState<ReportDefinition[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [lastRun, setLastRun] = useState<ReportRun | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!orgId) return;
    listDefinitions(orgId, 1, 100)
      .then(p => {
        setDefinitions(p.items);
        if (p.items[0]) setSelectedId(p.items[0].id);
      })
      .catch(e => setError(errText(e, "Không tải được định nghĩa báo cáo.")));
  }, [orgId]);

  const run = async (definitionId: string) => {
    setBusy(true);
    setError(null);
    try {
      setLastRun(await runReport(orgId, definitionId));
    } catch (e) {
      setError(errText(e, "Không chạy được báo cáo."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Chạy báo cáo</h5>
          <div className="d-flex gap-2 align-items-end flex-wrap">
            <FormGroup className="mb-0 flex-grow-1">
              <Label>Định nghĩa</Label>
              <Input type="select" value={selectedId} onChange={e => setSelectedId(e.target.value)}>
                {definitions.map(d => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </Input>
            </FormGroup>
            <Button color="primary" disabled={busy || !selectedId} onClick={() => void run(selectedId)}>
              {busy ? <Spinner size="sm" /> : "Chạy báo cáo"}
            </Button>
          </div>
          {lastRun && (
            <div className="mt-4">
              <h4 className="mb-1">{fmtMetric(lastRun.metric, lastRun.value)}</h4>
              <p className="text-muted fs-13">
                {lastRun.metric} · {fmtTime(lastRun.from)} → {fmtTime(lastRun.to)} · nguồn:{" "}
                {lastRun.sourceRefs.length} chứng từ
              </p>
              <Table size="sm" className="align-middle" style={{ maxWidth: 480 }}>
                <thead>
                  <tr>
                    <th>Ngày / lát cắt</th>
                    <th className="text-end">Giá trị</th>
                  </tr>
                </thead>
                <tbody>
                  {lastRun.breakdown.map(row => (
                    <tr key={row.key}>
                      <td>{row.key}</td>
                      <td className="text-end">{fmtMetric(lastRun.metric, row.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <FormGroup>
                <Label className="fs-12">CSV (DATA-10)</Label>
                <Input type="textarea" rows={3} readOnly value={lastRun.csv} />
              </FormGroup>
            </div>
          )}
        </CardBody>
      </Card>
      <DefinitionsView
        onRun={d => {
          setSelectedId(d.id);
          void run(d.id);
        }}
      />
    </React.Fragment>
  );
};

const RunsView = () => {
  const orgId = useOrgId(reportingOrgId);
  const [page, setPage] = useState<PageResult<ReportRun> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listRuns(orgId, pageNum, 20)
      .then(setPage)
      .catch(e => setError(errText(e, "Không tải được lịch sử chạy.")));
  }, [orgId, pageNum]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Lịch sử chạy báo cáo</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Chỉ số</th>
                <th>Khoảng</th>
                <th className="text-end">Giá trị</th>
                <th>Nguồn</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(r => (
                <tr key={r.id}>
                  <td className="fs-13">{fmtTime(r.createdAt)}</td>
                  <td className="fs-12">{r.metric}</td>
                  <td className="fs-13">
                    {fmtTime(r.from)} → {fmtTime(r.to)}
                  </td>
                  <td className="text-end fw-medium">{fmtMetric(r.metric, r.value)}</td>
                  <td className="fs-12">{r.sourceRefs.length} chứng từ</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const MetricsView = () => {
  const orgId = useOrgId(reportingOrgId);
  const [metrics, setMetrics] = useState<MetricSnapshot[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listMetrics(orgId)
      .then(setMetrics)
      .catch(e => setError(errText(e, "Không tải được chỉ số.")));
  }, [orgId]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Row>
        {metrics.map(m => (
          <Col key={m.id} md={6} xl={3} className="mb-3">
            <Card className="mb-0 h-100">
              <CardBody>
                <p className="text-muted fs-13 mb-1">{m.metric}</p>
                <h4 className="mb-1">{fmtMetric(m.metric, m.value)}</h4>
                <p className="text-muted fs-12 mb-0">
                  Tính lúc {fmtTime(m.computedAt)}
                  {m.warehouseId ? ` · kho ${m.warehouseId}` : ""}
                  {m.accountCode ? ` · TK ${m.accountCode}` : ""}
                </p>
              </CardBody>
            </Card>
          </Col>
        ))}
        {metrics.length === 0 && (
          <Col>
            <p className="text-muted">Chưa có snapshot chỉ số nào.</p>
          </Col>
        )}
      </Row>
    </React.Fragment>
  );
};

const SchedulesView = () => {
  const orgId = useOrgId(reportingOrgId);
  const [page, setPage] = useState<PageResult<ScheduledReport> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [definitions, setDefinitions] = useState<ReportDefinition[]>([]);
  const [form, setForm] = useState({ definitionId: "", name: "", frequency: "daily", channel: "email", recipients: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listSchedules(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, "Không tải được lịch báo cáo."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
    listDefinitions(orgId, 1, 100)
      .then(p => {
        setDefinitions(p.items);
        if (p.items[0]) setForm(f => ({ ...f, definitionId: p.items[0].id }));
      })
      .catch(() => undefined);
  }, [load, orgId]);

  const create = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await createSchedule(orgId, {
        definitionId: form.definitionId,
        name: form.name,
        frequency: form.frequency as ScheduledReport["frequency"],
        channel: form.channel as ScheduledReport["channel"],
        recipients: form.recipients.split(",").map(s => s.trim()).filter(Boolean),
      });
      setSuccess("Đã tạo lịch gửi báo cáo.");
      await load();
    } catch (e) {
      setError(errText(e, "Không tạo được lịch."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tạo lịch gửi báo cáo (DATA-10)</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>Định nghĩa</Label>
                <Input type="select" value={form.definitionId} onChange={e => setForm({ ...form, definitionId: e.target.value })}>
                  {definitions.map(d => (
                    <option key={d.id} value={d.id}>
                      {d.code} — {d.name}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Tên lịch</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Tần suất</Label>
                <Input type="select" value={form.frequency} onChange={e => setForm({ ...form, frequency: e.target.value })}>
                  <option value="daily">Hằng ngày</option>
                  <option value="weekly">Hằng tuần</option>
                </Input>
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Kênh</Label>
                <Input type="select" value={form.channel} onChange={e => setForm({ ...form, channel: e.target.value })}>
                  {["in-app", "email", "sms", "zalo"].map(c => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Người nhận (dấu phẩy)</Label>
                <Input value={form.recipients} onChange={e => setForm({ ...form, recipients: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <div className="d-flex gap-2">
            <Button color="primary" disabled={busy || !form.name || !form.definitionId} onClick={() => void create()}>
              {busy ? <Spinner size="sm" /> : "Tạo lịch"}
            </Button>
            <Button
              color="light"
              disabled={busy}
              onClick={() =>
                void (async () => {
                  try {
                    await runDueSchedules(orgId);
                    setSuccess("Đã chạy các lịch tới hạn.");
                    await load();
                  } catch (e) {
                    setError(errText(e, "Không chạy được lịch tới hạn."));
                  }
                })()
              }
            >
              Chạy lịch tới hạn ngay
            </Button>
          </div>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Lịch báo cáo tự động</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Tên</th>
                <th>Tần suất</th>
                <th>Kênh</th>
                <th>Lần chạy tới</th>
                <th>Lượt gửi</th>
                <th>Đang bật</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(s => (
                <tr key={s.id}>
                  <td className="fw-medium">{s.name}</td>
                  <td>{s.frequency === "daily" ? "Hằng ngày" : "Hằng tuần"}</td>
                  <td>{s.channel}</td>
                  <td className="fs-13">{fmtTime(s.nextRunAt)}</td>
                  <td>{s.deliveryLog.length}</td>
                  <td>
                    <Badge color={s.active ? "success" : "secondary"}>{s.active ? "Bật" : "Tắt"}</Badge>
                  </td>
                  <td className="text-nowrap">
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void (async () => {
                          try {
                            await updateSchedule(orgId, s.id, { active: !s.active });
                            await load();
                          } catch (e) {
                            setError(errText(e, "Không cập nhật được lịch."));
                          }
                        })()
                      }
                    >
                      {s.active ? "Tắt" : "Bật"}
                    </Button>{" "}
                    <Button
                      size="sm"
                      color="danger"
                      outline
                      onClick={() =>
                        void (async () => {
                          try {
                            await deleteSchedule(orgId, s.id);
                            await load();
                          } catch (e) {
                            setError(errText(e, "Không xoá được lịch."));
                          }
                        })()
                      }
                    >
                      Xoá
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const AlertRulesView = () => {
  const orgId = useOrgId(reportingOrgId);
  const [page, setPage] = useState<PageResult<AlertRule> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({
    name: "",
    metric: "inventory.lowStockCount" as MetricKey,
    mode: "threshold",
    operator: "gt",
    threshold: "10",
    severity: "warning",
    channel: "in-app",
    cooldownMinutes: "240",
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listAlertRules(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, "Không tải được luật cảnh báo."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await createAlertRule(orgId, {
        name: form.name,
        metric: form.metric,
        mode: form.mode as AlertRule["mode"],
        operator: form.operator as AlertRule["operator"],
        threshold: Number(form.threshold) || 0,
        severity: form.severity as AlertRule["severity"],
        channel: form.channel as AlertRule["channel"],
        cooldownMinutes: Number(form.cooldownMinutes) || 60,
        windowDays: 1,
        recipients: [],
      });
      setSuccess("Đã tạo luật cảnh báo.");
      await load();
    } catch (e) {
      setError(errText(e, "Không tạo được luật cảnh báo."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tạo luật cảnh báo</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>Tên luật</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Chỉ số</Label>
                <Input type="select" value={form.metric} onChange={e => setForm({ ...form, metric: e.target.value as MetricKey })}>
                  {METRIC_KEYS.map(m => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Chế độ</Label>
                <Input type="select" value={form.mode} onChange={e => setForm({ ...form, mode: e.target.value })}>
                  <option value="threshold">Ngưỡng</option>
                  <option value="anomaly">Bất thường</option>
                </Input>
              </FormGroup>
            </Col>
            <Col md={1}>
              <FormGroup>
                <Label>Toán tử</Label>
                <Input type="select" value={form.operator} onChange={e => setForm({ ...form, operator: e.target.value })}>
                  {["gt", "gte", "lt", "lte"].map(op => (
                    <option key={op} value={op}>
                      {op}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={1}>
              <FormGroup>
                <Label>Ngưỡng</Label>
                <Input type="number" value={form.threshold} onChange={e => setForm({ ...form, threshold: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Mức độ / kênh / hồi chiêu (phút)</Label>
                <div className="d-flex gap-1">
                  <Input type="select" value={form.severity} onChange={e => setForm({ ...form, severity: e.target.value })}>
                    {["info", "warning", "critical"].map(s => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Input>
                  <Input type="select" value={form.channel} onChange={e => setForm({ ...form, channel: e.target.value })}>
                    {["in-app", "email", "sms", "zalo"].map(c => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Input>
                  <Input type="number" value={form.cooldownMinutes} onChange={e => setForm({ ...form, cooldownMinutes: e.target.value })} />
                </div>
              </FormGroup>
            </Col>
          </Row>
          <Button color="primary" disabled={busy || !form.name} onClick={() => void create()}>
            {busy ? <Spinner size="sm" /> : "Tạo luật"}
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Luật cảnh báo</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Tên</th>
                <th>Chỉ số</th>
                <th>Điều kiện</th>
                <th>Mức độ</th>
                <th>Đang bật</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(r => (
                <tr key={r.id}>
                  <td className="fw-medium">{r.name}</td>
                  <td className="fs-12">{r.metric}</td>
                  <td className="fs-13">
                    {r.mode === "anomaly"
                      ? `bất thường ≥ ${r.deviationPct ?? "—"}%`
                      : `${r.operator} ${fmtNum(r.threshold)}`}
                  </td>
                  <td>
                    <Badge color={SEVERITY_BADGE[r.severity]}>{r.severity}</Badge>
                  </td>
                  <td>
                    <Badge color={r.active ? "success" : "secondary"}>{r.active ? "Bật" : "Tắt"}</Badge>
                  </td>
                  <td className="text-nowrap">
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void (async () => {
                          try {
                            await updateAlertRule(orgId, r.id, { active: !r.active });
                            await load();
                          } catch (e) {
                            setError(errText(e, "Không cập nhật được luật."));
                          }
                        })()
                      }
                    >
                      {r.active ? "Tắt" : "Bật"}
                    </Button>{" "}
                    <Button
                      size="sm"
                      color="danger"
                      outline
                      onClick={() =>
                        void (async () => {
                          try {
                            await deleteAlertRule(orgId, r.id);
                            await load();
                          } catch (e) {
                            setError(errText(e, "Không xoá được luật."));
                          }
                        })()
                      }
                    >
                      Xoá
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const AlertsView = () => {
  const orgId = useOrgId(reportingOrgId);
  const [page, setPage] = useState<PageResult<AlertInstance> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(
        await listAlertInstances(
          orgId,
          { status: (statusFilter || undefined) as AlertInstance["status"] },
          pageNum,
          20
        )
      );
    } catch (e) {
      setError(errText(e, "Không tải được cảnh báo."));
    }
  }, [orgId, statusFilter, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (label: string, run: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await run();
      setSuccess(label);
      await load();
    } catch (e) {
      setError(errText(e, "Thao tác thất bại."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
            <h5 className="card-title mb-0 flex-grow-1">Cảnh báo</h5>
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 170 }}
              value={statusFilter}
              onChange={e => {
                setStatusFilter(e.target.value);
                setPageNum(1);
              }}
            >
              <option value="">Mọi trạng thái</option>
              {["open", "acknowledged", "escalated", "resolved"].map(s => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Input>
            <Button
              size="sm"
              color="primary"
              disabled={busy}
              onClick={() => void act("Đã đánh giá lại toàn bộ luật cảnh báo.", () => evaluateAlerts(orgId))}
            >
              Đánh giá ngay
            </Button>
          </div>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Chỉ số</th>
                <th>Giá trị / ngưỡng</th>
                <th>Mức độ</th>
                <th>Trạng thái</th>
                <th>Số lần</th>
                <th>Lần cuối</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(i => (
                <tr key={i.id}>
                  <td className="fs-12">{i.metric}</td>
                  <td className="fs-13">
                    {fmtMetric(i.metric, i.value)} / {fmtMetric(i.metric, i.limit)}
                  </td>
                  <td>
                    <Badge color={SEVERITY_BADGE[i.severity]}>{i.severity}</Badge>
                  </td>
                  <td>
                    <Badge color={ALERT_STATUS_BADGE[i.status]}>{i.status}</Badge>
                    {i.reopenedCount > 0 && (
                      <span className="text-muted fs-12"> · mở lại {i.reopenedCount}</span>
                    )}
                  </td>
                  <td>{i.occurrenceCount}</td>
                  <td className="fs-13">{fmtTime(i.lastSeenAt)}</td>
                  <td className="text-nowrap">
                    {i.status !== "resolved" && (
                      <React.Fragment>
                        <Button size="sm" color="light" disabled={busy} onClick={() => void act("Đã tiếp nhận cảnh báo.", () => acknowledgeAlert(orgId, i.id))}>
                          Tiếp nhận
                        </Button>{" "}
                        <Button size="sm" color="light" disabled={busy} onClick={() => void act("Đã leo thang cảnh báo.", () => escalateAlert(orgId, i.id))}>
                          Leo thang
                        </Button>{" "}
                        <Button size="sm" color="success" outline disabled={busy} onClick={() => void act("Đã xử lý xong cảnh báo.", () => resolveAlert(orgId, i.id))}>
                          Xử lý xong
                        </Button>
                      </React.Fragment>
                    )}
                  </td>
                </tr>
              ))}
              {(page?.items ?? []).length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-muted py-4">
                    Không có cảnh báo nào.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          <p className="text-muted fs-13 mt-3 mb-0">
            Cảnh báo được gộp theo luật + đối tượng (dedupe): các lần vi phạm lặp lại cộng dồn vào cùng một cảnh báo thay vì tạo thẻ mới.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const SuggestionsView = () => {
  const orgId = useOrgId(reportingOrgId);
  const [page, setPage] = useState<PageResult<PurchaseSuggestion> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listPurchaseSuggestions(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, "Không tải được gợi ý nhập hàng."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Gợi ý nhập hàng (DATA-05)</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Nhu cầu</th>
                <th>Tồn</th>
                <th>Đang về (đúng hạn / trễ)</th>
                <th>An toàn</th>
                <th>Gợi ý</th>
                <th>Trạng thái</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(s => (
                <tr key={s.id}>
                  <td>
                    <code>{s.sku}</code>
                    <div className="text-muted fs-12">{s.explanation}</div>
                  </td>
                  <td>{fmtNum(s.demandUnits)} / {s.windowDays} ngày</td>
                  <td>{fmtNum(s.onHand)}</td>
                  <td>
                    {fmtNum(s.inTransitOnTime)} / {fmtNum(s.inTransitLate)}
                  </td>
                  <td>{fmtNum(s.safetyStock)}</td>
                  <td className="fw-bold">{fmtNum(s.suggestedQuantity)}</td>
                  <td>
                    <Badge color={s.status === "open" ? "info" : s.status === "accepted" ? "success" : "secondary"}>
                      {s.status}
                    </Badge>
                  </td>
                  <td className="text-nowrap">
                    {s.status === "open" && (
                      <React.Fragment>
                        <Button
                          size="sm"
                          color="success"
                          outline
                          onClick={() =>
                            void (async () => {
                              try {
                                await suggestionFeedback(orgId, s.id, { status: "accepted" });
                                setSuccess("Đã chấp nhận gợi ý.");
                                await load();
                              } catch (e) {
                                setError(errText(e, "Không ghi nhận được phản hồi."));
                              }
                            })()
                          }
                        >
                          Chấp nhận
                        </Button>{" "}
                        <Button
                          size="sm"
                          color="light"
                          onClick={() =>
                            void (async () => {
                              try {
                                await suggestionFeedback(orgId, s.id, { status: "rejected" });
                                setSuccess("Đã từ chối gợi ý.");
                                await load();
                              } catch (e) {
                                setError(errText(e, "Không ghi nhận được phản hồi."));
                              }
                            })()
                          }
                        >
                          Từ chối
                        </Button>
                      </React.Fragment>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const QualityView = () => {
  const orgId = useOrgId(reportingOrgId);
  const [quality, setQuality] = useState<SuggestionQuality | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    getSuggestionQuality(orgId)
      .then(setQuality)
      .catch(e => setError(errText(e, "Không tải được chất lượng gợi ý.")));
  }, [orgId]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Chất lượng gợi ý nhập hàng (DATA-08)</h5>
          {quality && (
            <Row>
              {[
                ["Tổng gợi ý", fmtNum(quality.total)],
                ["Đang mở", fmtNum(quality.open)],
                ["Đã chấp nhận", fmtNum(quality.accepted)],
                ["Đã từ chối", fmtNum(quality.rejected)],
                ["Tỷ lệ chấp nhận", `${Math.round(quality.acceptanceRate * 1000) / 10}%`],
                ["Độ lệch trung bình", `${quality.meanDeviationPct}%`],
              ].map(([label, value]) => (
                <Col key={label} md={4} xl={2} className="mb-3">
                  <p className="text-muted fs-13 mb-1">{label}</p>
                  <h4 className="mb-0">{value}</h4>
                </Col>
              ))}
            </Row>
          )}
          <p className="text-muted fs-13 mb-0">
            Độ lệch đo |số thực đặt − số gợi ý| / số gợi ý trên các gợi ý đã có quyết định — dùng để hiệu chỉnh thuật toán gợi ý.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ReportingSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    reports: "Chạy báo cáo",
    metrics: "Chỉ số (metrics)",
    "purchase-suggestions": "Gợi ý nhập hàng",
    "suggestion-quality": "Chất lượng gợi ý",
    definitions: "Định nghĩa báo cáo",
    schedules: "Lịch báo cáo tự động",
    "alert-rules": "Luật cảnh báo",
    runs: "Lịch sử chạy báo cáo",
    alerts: "Cảnh báo",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? "Báo cáo & Cảnh báo"}
          pageTitle="Vận hành · Báo cáo"
        />
        {section === "reports" && <ReportsView />}
        {section === "metrics" && <MetricsView />}
        {section === "purchase-suggestions" && <SuggestionsView />}
        {section === "suggestion-quality" && <QualityView />}
        {section === "definitions" && <DefinitionsView />}
        {section === "schedules" && <SchedulesView />}
        {section === "alert-rules" && <AlertRulesView />}
        {section === "runs" && <RunsView />}
        {section === "alerts" && <AlertsView />}
      </div>
    </div>
  );
};

export default ReportingSection;
