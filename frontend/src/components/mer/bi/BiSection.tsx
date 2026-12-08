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
  KPI_KINDS,
  addBudgetLine,
  biOrgId,
  createBudget,
  createKpi,
  createScenario,
  createWidget,
  deleteBudget,
  deleteKpi,
  deleteScenario,
  deleteWidget,
  getBudget,
  getBudgetVariance,
  getKpiValue,
  listBudgets,
  listKpis,
  listScenarios,
  listWidgets,
  projectScenario,
  updateBudget,
  updateWidget,
  type Budget,
  type BudgetVariance,
  type BudgetWithLines,
  type DashboardWidget,
  type KpiDefinition,
  type KpiKind,
  type KpiValue,
  type Scenario,
  type ScenarioProjection,
} from "@/lib/mer/bi";

// ─────────────────────────────────────────────────────────────────────────────
// bi-budgeting admin screens (frontend Phase 6 — FE-15).
// Submenus (from the generated menu map): budgets / scenarios / kpis /
// widgets. BI reads metrics through the reporting metrics surface and
// the ledger through accounting's public surface — it never reads
// another module's store directly.
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_BADGE: Record<string, string> = {
  draft: "secondary",
  active: "success",
  closed: "dark",
};

const BudgetsView = () => {
  const orgId = useOrgId(biOrgId);
  const [page, setPage] = useState<PageResult<Budget> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [selected, setSelected] = useState<BudgetWithLines | null>(null);
  const [variance, setVariance] = useState<BudgetVariance | null>(null);
  const [form, setForm] = useState({ name: "", period: "2026-12", varianceThresholdPct: "10" });
  const [lineForm, setLineForm] = useState({ accountCode: "", amount: "", category: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listBudgets(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, "Không tải được ngân sách."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const open = async (budget: Budget) => {
    setError(null);
    try {
      setSelected(await getBudget(orgId, budget.id));
      setVariance(await getBudgetVariance(orgId, budget.id));
    } catch (e) {
      setError(errText(e, "Không mở được chi tiết ngân sách."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tạo ngân sách</h5>
          <Row>
            <Col md={4}>
              <FormGroup>
                <Label>Tên ngân sách</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Kỳ (YYYY-MM)</Label>
                <Input value={form.period} onChange={e => setForm({ ...form, period: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Ngưỡng lệch cảnh báo (%)</Label>
                <Input type="number" value={form.varianceThresholdPct} onChange={e => setForm({ ...form, varianceThresholdPct: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end pb-3">
              <Button
                color="primary"
                disabled={busy || !form.name || !form.period}
                onClick={() =>
                  void (async () => {
                    setBusy(true);
                    setError(null);
                    try {
                      await createBudget(orgId, {
                        name: form.name,
                        period: form.period,
                        varianceThresholdPct: Number(form.varianceThresholdPct) || 10,
                      });
                      setSuccess("Đã tạo ngân sách (bản nháp).");
                      await load();
                    } catch (e) {
                      setError(errText(e, "Không tạo được ngân sách."));
                    } finally {
                      setBusy(false);
                    }
                  })()
                }
              >
                {busy ? <Spinner size="sm" /> : "Tạo ngân sách"}
              </Button>
            </Col>
          </Row>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Ngân sách</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Tên</th>
                <th>Kỳ</th>
                <th>Phiên bản</th>
                <th>Ngưỡng lệch</th>
                <th>Trạng thái</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(b => (
                <tr key={b.id}>
                  <td className="fw-medium">{b.name}</td>
                  <td>{b.period}</td>
                  <td>v{b.version}</td>
                  <td>{b.varianceThresholdPct}%</td>
                  <td>
                    <Badge color={STATUS_BADGE[b.status]}>{b.status}</Badge>
                  </td>
                  <td className="text-nowrap">
                    <Button size="sm" color="primary" outline onClick={() => void open(b)}>
                      Chi tiết & lệch
                    </Button>{" "}
                    {b.status === "draft" && (
                      <Button
                        size="sm"
                        color="light"
                        onClick={() =>
                          void (async () => {
                            try {
                              await updateBudget(orgId, b.id, { status: "active" });
                              await load();
                            } catch (e) {
                              setError(errText(e, "Không kích hoạt được ngân sách."));
                            }
                          })()
                        }
                      >
                        Kích hoạt
                      </Button>
                    )}{" "}
                    <Button
                      size="sm"
                      color="danger"
                      outline
                      onClick={() =>
                        void (async () => {
                          try {
                            await deleteBudget(orgId, b.id);
                            await load();
                          } catch (e) {
                            setError(errText(e, "Không xoá được ngân sách."));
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
      {selected && (
        <Card>
          <CardBody>
            <div className="d-flex justify-content-between align-items-start mb-3">
              <h5 className="card-title mb-0">
                {selected.name} — dòng ngân sách & độ lệch
              </h5>
              <Button size="sm" color="light" onClick={() => { setSelected(null); setVariance(null); }}>
                Đóng
              </Button>
            </div>
            <div className="d-flex gap-2 mb-3 flex-wrap">
              <Input style={{ maxWidth: 160 }} placeholder="Mã tài khoản" value={lineForm.accountCode} onChange={e => setLineForm({ ...lineForm, accountCode: e.target.value })} />
              <Input style={{ maxWidth: 160 }} type="number" placeholder="Số tiền (đ)" value={lineForm.amount} onChange={e => setLineForm({ ...lineForm, amount: e.target.value })} />
              <Input style={{ maxWidth: 180 }} placeholder="Nhóm (tuỳ chọn)" value={lineForm.category} onChange={e => setLineForm({ ...lineForm, category: e.target.value })} />
              <Button
                color="primary"
                disabled={!lineForm.accountCode}
                onClick={() =>
                  void (async () => {
                    try {
                      await addBudgetLine(orgId, selected.id, {
                        accountCode: lineForm.accountCode,
                        amount: Number(lineForm.amount) || 0,
                        category: lineForm.category || undefined,
                      });
                      setSuccess("Đã thêm dòng ngân sách.");
                      await open(selected);
                    } catch (e) {
                      setError(errText(e, "Không thêm được dòng ngân sách."));
                    }
                  })()
                }
              >
                Thêm dòng
              </Button>
            </div>
            <Table hover responsive className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Tài khoản</th>
                  <th>Nhóm</th>
                  <th className="text-end">Ngân sách</th>
                  <th className="text-end">Thực tế</th>
                  <th className="text-end">Lệch</th>
                  <th>Vượt ngưỡng</th>
                </tr>
              </thead>
              <tbody>
                {(variance?.lines ?? []).map(l => (
                  <tr key={l.accountCode}>
                    <td>
                      <code>{l.accountCode}</code>
                    </td>
                    <td>{l.category ?? "—"}</td>
                    <td className="text-end">{fmtVnd(l.budgetAmount)}</td>
                    <td className="text-end">{fmtVnd(l.actualAmount)}</td>
                    <td className={`text-end ${l.variance < 0 ? "text-danger" : ""}`}>
                      {fmtVnd(l.variance)}
                      {l.variancePct !== null ? ` (${l.variancePct}%)` : ""}
                    </td>
                    <td>
                      {l.breached ? <Badge color="danger">Vượt</Badge> : <Badge color="success">Trong ngưỡng</Badge>}
                    </td>
                  </tr>
                ))}
                {(variance?.lines ?? []).length === 0 &&
                  selected.lines.map(l => (
                    <tr key={l.id}>
                      <td>
                        <code>{l.accountCode}</code>
                      </td>
                      <td>{l.category ?? "—"}</td>
                      <td className="text-end">{fmtVnd(l.amount)}</td>
                      <td className="text-end">—</td>
                      <td className="text-end">—</td>
                      <td>—</td>
                    </tr>
                  ))}
              </tbody>
            </Table>
            {variance && (
              <p className="text-muted fs-13 mt-3 mb-0">
                Tổng ngân sách {fmtVnd(variance.totalBudget)} · thực tế {fmtVnd(variance.totalActual)} · lệch{" "}
                {fmtVnd(variance.totalVariance)} · đánh giá lúc {fmtTime(variance.evaluatedAt)}. Thực tế đọc từ sổ cái
                của module Kế toán qua bề mặt công khai.
              </p>
            )}
          </CardBody>
        </Card>
      )}
    </React.Fragment>
  );
};

const ScenariosView = () => {
  const orgId = useOrgId(biOrgId);
  const [page, setPage] = useState<PageResult<Scenario> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [projection, setProjection] = useState<ScenarioProjection | null>(null);
  const [form, setForm] = useState({ budgetId: "", name: "", revenueGrowthPct: "5", costGrowthPct: "3" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listScenarios(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, "Không tải được kịch bản."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
    listBudgets(orgId, 1, 100)
      .then(p => {
        setBudgets(p.items);
        if (p.items[0]) setForm(f => ({ ...f, budgetId: p.items[0].id }));
      })
      .catch(() => undefined);
  }, [load, orgId]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tạo kịch bản dự phóng</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>Ngân sách gốc</Label>
                <Input type="select" value={form.budgetId} onChange={e => setForm({ ...form, budgetId: e.target.value })}>
                  {budgets.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.period})
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Tên kịch bản</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Tăng trưởng doanh thu / chi phí (%)</Label>
                <div className="d-flex gap-1">
                  <Input type="number" value={form.revenueGrowthPct} onChange={e => setForm({ ...form, revenueGrowthPct: e.target.value })} />
                  <Input type="number" value={form.costGrowthPct} onChange={e => setForm({ ...form, costGrowthPct: e.target.value })} />
                </div>
              </FormGroup>
            </Col>
            <Col md={3} className="d-flex align-items-end pb-3">
              <Button
                color="primary"
                disabled={busy || !form.name || !form.budgetId}
                onClick={() =>
                  void (async () => {
                    setBusy(true);
                    setError(null);
                    try {
                      await createScenario(orgId, {
                        budgetId: form.budgetId,
                        name: form.name,
                        revenueGrowthPct: Number(form.revenueGrowthPct) || 0,
                        costGrowthPct: Number(form.costGrowthPct) || 0,
                        accountAdjustments: [],
                      });
                      setSuccess("Đã tạo kịch bản.");
                      await load();
                    } catch (e) {
                      setError(errText(e, "Không tạo được kịch bản."));
                    } finally {
                      setBusy(false);
                    }
                  })()
                }
              >
                {busy ? <Spinner size="sm" /> : "Tạo kịch bản"}
              </Button>
            </Col>
          </Row>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Kịch bản</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Tên</th>
                <th>Doanh thu</th>
                <th>Chi phí</th>
                <th>Điều chỉnh TK</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(s => (
                <tr key={s.id}>
                  <td className="fw-medium">{s.name}</td>
                  <td>{s.revenueGrowthPct >= 0 ? "+" : ""}{s.revenueGrowthPct}%</td>
                  <td>{s.costGrowthPct >= 0 ? "+" : ""}{s.costGrowthPct}%</td>
                  <td>{s.accountAdjustments.length}</td>
                  <td className="text-nowrap">
                    <Button
                      size="sm"
                      color="primary"
                      outline
                      onClick={() =>
                        void (async () => {
                          try {
                            setProjection(await projectScenario(orgId, s.id));
                          } catch (e) {
                            setError(errText(e, "Không dự phóng được kịch bản."));
                          }
                        })()
                      }
                    >
                      Dự phóng
                    </Button>{" "}
                    <Button
                      size="sm"
                      color="danger"
                      outline
                      onClick={() =>
                        void (async () => {
                          try {
                            await deleteScenario(orgId, s.id);
                            await load();
                          } catch (e) {
                            setError(errText(e, "Không xoá được kịch bản."));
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
          {projection && (
            <React.Fragment>
              <h6 className="mt-3">Kết quả dự phóng — kỳ {projection.period}</h6>
              <Table size="sm" className="align-middle mb-2">
                <thead>
                  <tr>
                    <th>Tài khoản</th>
                    <th>Cơ sở</th>
                    <th className="text-end">Gốc</th>
                    <th className="text-end">Dự phóng</th>
                    <th className="text-end">% áp dụng</th>
                  </tr>
                </thead>
                <tbody>
                  {projection.lines.map(l => (
                    <tr key={l.accountCode}>
                      <td>
                        <code>{l.accountCode}</code>
                      </td>
                      <td>{l.basis}</td>
                      <td className="text-end">{fmtVnd(l.baseAmount)}</td>
                      <td className="text-end fw-medium">{fmtVnd(l.projectedAmount)}</td>
                      <td className="text-end">{l.appliedPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <p className="fs-13 mb-0">
                Tổng gốc {fmtVnd(projection.totalBase)} → dự phóng {fmtVnd(projection.totalProjected)}.
              </p>
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const KpisView = () => {
  const orgId = useOrgId(biOrgId);
  const [page, setPage] = useState<PageResult<KpiDefinition> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [values, setValues] = useState<Record<string, KpiValue>>({});
  const [form, setForm] = useState({ key: "", name: "", kind: "sales.total" as KpiKind, accountCode: "", target: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      const p = await listKpis(orgId, pageNum, 20);
      setPage(p);
      const loaded: Record<string, KpiValue> = {};
      for (const def of p.items) {
        try {
          loaded[def.key] = await getKpiValue(orgId, def.key);
        } catch {
          // A KPI whose source is unavailable shows its quality state in
          // the detail panel instead of breaking the whole list.
        }
      }
      setValues(loaded);
    } catch (e) {
      setError(errText(e, "Không tải được KPI."));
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
          <h5 className="card-title mb-3">Định nghĩa KPI</h5>
          <Row>
            <Col md={2}>
              <FormGroup>
                <Label>Khoá KPI</Label>
                <Input value={form.key} onChange={e => setForm({ ...form, key: e.target.value })} placeholder="doanh-thu-thang" />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Tên</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Loại chỉ số nguồn</Label>
                <Input type="select" value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value as KpiKind })}>
                  {KPI_KINDS.map(k => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Tài khoản (nếu ledger)</Label>
                <Input value={form.accountCode} onChange={e => setForm({ ...form, accountCode: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Mục tiêu</Label>
                <Input type="number" value={form.target} onChange={e => setForm({ ...form, target: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={busy || !form.key || !form.name}
            onClick={() =>
              void (async () => {
                setBusy(true);
                setError(null);
                try {
                  await createKpi(orgId, {
                    key: form.key,
                    name: form.name,
                    kind: form.kind,
                    accountCode: form.accountCode || undefined,
                    unit: form.kind === "ledger.balance" || form.kind === "sales.total" ? "VND" : "count",
                    target: form.target ? Number(form.target) : undefined,
                  });
                  setSuccess("Đã tạo định nghĩa KPI.");
                  await load();
                } catch (e) {
                  setError(errText(e, "Không tạo được KPI."));
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : "Tạo KPI"}
          </Button>
        </CardBody>
      </Card>
      <Row>
        {(page?.items ?? []).map(def => {
          const v = values[def.key];
          return (
            <Col key={def.id} md={6} xl={4} className="mb-3">
              <Card className="mb-0 h-100">
                <CardBody>
                  <div className="d-flex justify-content-between align-items-start">
                    <p className="text-muted fs-13 mb-1">
                      {def.key} · {def.kind}
                    </p>
                    <Button
                      size="sm"
                      color="danger"
                      outline
                      onClick={() =>
                        void (async () => {
                          try {
                            await deleteKpi(orgId, def.key);
                            await load();
                          } catch (e) {
                            setError(errText(e, "Không xoá được KPI."));
                          }
                        })()
                      }
                    >
                      Xoá
                    </Button>
                  </div>
                  <h6 className="mb-2">{def.name}</h6>
                  {v ? (
                    <React.Fragment>
                      <h4 className="mb-1">{def.unit === "VND" ? fmtVnd(v.value) : fmtNum(v.value)}</h4>
                      <p className="fs-13 mb-1">
                        Kỳ {v.period}
                        {v.target !== undefined && (
                          <> · mục tiêu {def.unit === "VND" ? fmtVnd(v.target) : fmtNum(v.target)}</>
                        )}
                        {v.deltaPct !== null && (
                          <span className={v.deltaPct >= 0 ? "text-success" : "text-danger"}>
                            {" "}· {v.deltaPct >= 0 ? "▲" : "▼"} {Math.abs(v.deltaPct)}% so {v.previousPeriod}
                          </span>
                        )}
                      </p>
                      <p className="text-muted fs-12 mb-0">
                        Độ tươi {v.quality.freshnessMinutes} phút · phủ {v.quality.coveragePct}% ·{" "}
                        {v.quality.sources.map(s => `${s.name}: ${s.status}`).join(" · ")}
                        {v.quality.reconciliation &&
                          ` · đối chiếu sổ cái: ${v.quality.reconciliation.reconciled ? "khớp" : "lệch"}`}
                      </p>
                    </React.Fragment>
                  ) : (
                    <p className="text-muted fs-13 mb-0">Chưa tính được giá trị kỳ này.</p>
                  )}
                </CardBody>
              </Card>
            </Col>
          );
        })}
      </Row>
      <Pager page={page} onChange={setPageNum} />
    </React.Fragment>
  );
};

const WidgetsView = () => {
  const orgId = useOrgId(biOrgId);
  const [page, setPage] = useState<PageResult<DashboardWidget> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [kpis, setKpis] = useState<KpiDefinition[]>([]);
  const [form, setForm] = useState({ role: "owner", type: "kpi", title: "", kpiKey: "", position: "1" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listWidgets(orgId, {}, pageNum, 20));
    } catch (e) {
      setError(errText(e, "Không tải được widget."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
    listKpis(orgId, 1, 100)
      .then(p => {
        setKpis(p.items);
        if (p.items[0]) setForm(f => ({ ...f, kpiKey: p.items[0].key }));
      })
      .catch(() => undefined);
  }, [load, orgId]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Thêm widget dashboard</h5>
          <Row>
            <Col md={2}>
              <FormGroup>
                <Label>Vai trò</Label>
                <Input value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Loại</Label>
                <Input type="select" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                  {["kpi", "chart", "table"].map(t => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Tiêu đề</Label>
                <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>KPI liên kết</Label>
                <Input type="select" value={form.kpiKey} onChange={e => setForm({ ...form, kpiKey: e.target.value })}>
                  <option value="">— Không —</option>
                  {kpis.map(k => (
                    <option key={k.id} value={k.key}>
                      {k.key} — {k.name}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Vị trí</Label>
                <Input type="number" value={form.position} onChange={e => setForm({ ...form, position: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={busy || !form.title || !form.role}
            onClick={() =>
              void (async () => {
                setBusy(true);
                setError(null);
                try {
                  await createWidget(orgId, {
                    role: form.role,
                    type: form.type as DashboardWidget["type"],
                    title: form.title,
                    kpiKey: form.kpiKey || undefined,
                    position: Number(form.position) || 1,
                  });
                  setSuccess("Đã thêm widget.");
                  await load();
                } catch (e) {
                  setError(errText(e, "Không thêm được widget."));
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : "Thêm widget"}
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Widget theo vai trò</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Vị trí</th>
                <th>Tiêu đề</th>
                <th>Vai trò</th>
                <th>Loại</th>
                <th>KPI</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(w => (
                <tr key={w.id}>
                  <td>{w.position}</td>
                  <td className="fw-medium">{w.title}</td>
                  <td>{w.role}</td>
                  <td>{w.type}</td>
                  <td className="fs-12">{w.kpiKey ?? "—"}</td>
                  <td className="text-nowrap">
                    <Button
                      size="sm"
                      color="light"
                      onClick={() =>
                        void (async () => {
                          try {
                            await updateWidget(orgId, w.id, { position: w.position + 1 });
                            await load();
                          } catch (e) {
                            setError(errText(e, "Không cập nhật được widget."));
                          }
                        })()
                      }
                    >
                      Xuống 1 vị trí
                    </Button>{" "}
                    <Button
                      size="sm"
                      color="danger"
                      outline
                      onClick={() =>
                        void (async () => {
                          try {
                            await deleteWidget(orgId, w.id);
                            await load();
                          } catch (e) {
                            setError(errText(e, "Không xoá được widget."));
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

const BiSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    budgets: "Ngân sách & độ lệch",
    scenarios: "Kịch bản dự phóng",
    kpis: "KPI",
    widgets: "Widget dashboard",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={titles[section] ?? "BI & Ngân sách"} pageTitle="Vận hành · BI" />
        {section === "budgets" && <BudgetsView />}
        {section === "scenarios" && <ScenariosView />}
        {section === "kpis" && <KpisView />}
        {section === "widgets" && <WidgetsView />}
      </div>
    </div>
  );
};

export default BiSection;
