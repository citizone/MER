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
  closeCycle,
  completeReview,
  createCommissionRule,
  createCycle,
  createGoal,
  createReview,
  deleteCommissionRule,
  getEmployeeHistory,
  getSalesKpi,
  listCommissionAccruals,
  listCommissionRules,
  listCycles,
  listGoals,
  listReviews,
  openCycle,
  perfOrgId,
  submitManagerReview,
  submitSelfAssessment,
  updateCommissionRule,
  type CommissionAccrual,
  type CommissionRule,
  type PerformanceGoal,
  type PerformanceReview,
  type ReviewCycle,
  type SalesKpi,
} from "@/lib/mer/performance";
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

const CYCLE_STATUS: Record<string, { label: string; color: string }> = {
  draft: { label: "Nháp", color: "warning" },
  open: { label: "Đang mở", color: "success" },
  closed: { label: "Đã đóng", color: "secondary" },
};

const REVIEW_STATUS: Record<string, { label: string; color: string }> = {
  draft: { label: "Nháp", color: "warning" },
  "self-submitted": { label: "Đã tự đánh giá", color: "info" },
  "manager-submitted": { label: "Quản lý đã đánh giá", color: "primary" },
  completed: { label: "Hoàn tất", color: "success" },
};

const RATING_LABEL: Record<string, string> = {
  outstanding: "Xuất sắc",
  good: "Tốt",
  meets: "Đạt yêu cầu",
  "needs-improvement": "Cần cải thiện",
};

// ── Review cycles ──────────────────────────────────────────────────────────
const CyclesView = () => {
  const orgId = perfOrgId();
  const [items, setItems] = useState<ReviewCycle[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [period, setPeriod] = useState("2027-Q1");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listCycles(orgId));
    } catch (e) {
      setError(errText(e, "Không tải được chu kỳ đánh giá."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      await createCycle(orgId, { name, period });
      setNotice("Đã tạo chu kỳ đánh giá.");
      setName("");
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được chu kỳ."));
    }
  };

  const act = async (fn: () => Promise<ReviewCycle>, ok: string) => {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(ok);
      void load();
    } catch (e) {
      setError(errText(e, "Thao tác chu kỳ thất bại."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Chu kỳ đánh giá hiệu suất</h5>
          <Row className="g-2 mb-3">
            <Col md={4}>
              <FormGroup className="mb-0">
                <Label>Tên chu kỳ</Label>
                <Input value={name} onChange={e => setName(e.target.value)} placeholder="Đánh giá Q1/2027…" />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Kỳ (period)</Label>
                <Input value={period} onChange={e => setPeriod(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!name || !period}>
                Tạo chu kỳ
              </Button>
            </Col>
          </Row>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Tên chu kỳ</th>
                  <th>Kỳ</th>
                  <th>Trạng thái</th>
                  <th>Bắt đầu</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map(c => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td>{c.period}</td>
                    <td>
                      <Badge color={CYCLE_STATUS[c.status]?.color ?? "secondary"}>
                        {CYCLE_STATUS[c.status]?.label ?? c.status}
                      </Badge>
                    </td>
                    <td>{c.startsAt ? fmtTime(c.startsAt) : "—"}</td>
                    <td className="text-nowrap">
                      {c.status === "draft" && (
                        <Button size="sm" color="success" onClick={() => void act(() => openCycle(orgId, c.id), "Đã mở chu kỳ.")}>
                          Mở chu kỳ
                        </Button>
                      )}
                      {c.status === "open" && (
                        <Button size="sm" color="secondary" onClick={() => void act(() => closeCycle(orgId, c.id), "Đã đóng chu kỳ.")}>
                          Đóng chu kỳ
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      Chưa có chu kỳ đánh giá nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Goals / KPIs ───────────────────────────────────────────────────────────
const GoalsView = () => {
  const orgId = perfOrgId();
  const [items, setItems] = useState<PerformanceGoal[]>([]);
  const [cycleFilter, setCycleFilter] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cycleId, setCycleId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [title, setTitle] = useState("");
  const [weight, setWeight] = useState("50");
  const [target, setTarget] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(
        await listGoals(orgId, {
          cycleId: cycleFilter || undefined,
          employeeId: employeeFilter || undefined,
        })
      );
    } catch (e) {
      setError(errText(e, "Không tải được mục tiêu."));
    } finally {
      setLoading(false);
    }
  }, [orgId, cycleFilter, employeeFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      await createGoal(orgId, {
        cycleId,
        employeeId,
        title,
        weight: Number(weight) || 1,
        target: target || undefined,
      });
      setNotice("Đã tạo mục tiêu.");
      setTitle("");
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được mục tiêu."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Mục tiêu / KPI cá nhân theo chu kỳ</h5>
          <p className="text-muted fs-13">
            Trọng số của các mục tiêu quyết định 70% điểm cuối kỳ (điểm quản lý chiếm
            30%); điểm tự đánh giá chỉ dùng cho buổi trao đổi, không tính vào điểm cuối.
          </p>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Chu kỳ (ID)</Label>
                <Input value={cycleId} onChange={e => setCycleId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Nhân viên (ID)</Label>
                <Input value={employeeId} onChange={e => setEmployeeId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Mục tiêu</Label>
                <Input value={title} onChange={e => setTitle(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={1}>
              <FormGroup className="mb-0">
                <Label>Trọng số</Label>
                <Input type="number" value={weight} onChange={e => setWeight(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Chỉ tiêu (target)</Label>
                <Input value={target} onChange={e => setTarget(e.target.value)} />
              </FormGroup>
            </Col>
          </Row>
          <Row className="g-2 mb-3">
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!cycleId || !employeeId || !title}>
                Tạo mục tiêu
              </Button>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Lọc theo chu kỳ (ID)</Label>
                <Input value={cycleFilter} onChange={e => setCycleFilter(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Lọc theo nhân viên (ID)</Label>
                <Input value={employeeFilter} onChange={e => setEmployeeFilter(e.target.value)} />
              </FormGroup>
            </Col>
          </Row>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Mục tiêu</th>
                  <th>Nhân viên</th>
                  <th>Chu kỳ</th>
                  <th>Trọng số</th>
                  <th>Chỉ tiêu</th>
                </tr>
              </thead>
              <tbody>
                {items.map(g => (
                  <tr key={g.id}>
                    <td>{g.title}</td>
                    <td>{g.employeeId}</td>
                    <td>{g.cycleId}</td>
                    <td>{g.weight}</td>
                    <td>{g.target ?? "—"}</td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      Chưa có mục tiêu nào khớp bộ lọc.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Reviews ────────────────────────────────────────────────────────────────
const ReviewsView = () => {
  const orgId = perfOrgId();
  const [page, setPage] = useState<PageResult<PerformanceReview> | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cycleId, setCycleId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [selfScore, setSelfScore] = useState<Record<string, string>>({});
  const [managerScore, setManagerScore] = useState<Record<string, string>>({});
  const [comment, setComment] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(await listReviews(orgId, {}, pageNo, 20));
    } catch (e) {
      setError(errText(e, "Không tải được phiếu đánh giá."));
    } finally {
      setLoading(false);
    }
  }, [orgId, pageNo]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      await createReview(orgId, { cycleId, employeeId });
      setNotice("Đã tạo phiếu đánh giá.");
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được phiếu đánh giá."));
    }
  };

  const act = async (fn: () => Promise<PerformanceReview>, ok: string) => {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(ok);
      void load();
    } catch (e) {
      setError(errText(e, "Thao tác đánh giá thất bại."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Phiếu đánh giá hiệu suất</h5>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Chu kỳ (ID)</Label>
                <Input value={cycleId} onChange={e => setCycleId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Nhân viên (ID)</Label>
                <Input value={employeeId} onChange={e => setEmployeeId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!cycleId || !employeeId}>
                Tạo phiếu
              </Button>
            </Col>
          </Row>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Nhân viên</th>
                  <th>Trạng thái</th>
                  <th>Điểm tự ĐG</th>
                  <th>Điểm quản lý</th>
                  <th>Điểm cuối / Xếp loại</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(r => (
                  <tr key={r.id}>
                    <td>{r.employeeId}</td>
                    <td>
                      <Badge color={REVIEW_STATUS[r.status]?.color ?? "secondary"}>
                        {REVIEW_STATUS[r.status]?.label ?? r.status}
                      </Badge>
                    </td>
                    <td>{r.selfScore ?? "—"}</td>
                    <td>{r.managerScore ?? "—"}</td>
                    <td>
                      {r.finalScore !== undefined
                        ? `${r.finalScore} · ${RATING_LABEL[r.rating ?? ""] ?? r.rating ?? ""}`
                        : "—"}
                    </td>
                    <td>
                      <div className="d-flex flex-column gap-1" style={{ minWidth: 260 }}>
                        {(r.status === "draft" || r.status === "self-submitted") && (
                          <div className="d-flex gap-1">
                            <Input
                              bsSize="sm"
                              type="number"
                              placeholder="Điểm tự ĐG"
                              style={{ maxWidth: 110 }}
                              value={selfScore[r.id] ?? ""}
                              onChange={e => setSelfScore(p => ({ ...p, [r.id]: e.target.value }))}
                            />
                            <Button
                              size="sm"
                              color="info"
                              onClick={() =>
                                void act(
                                  () =>
                                    submitSelfAssessment(orgId, r.id, {
                                      score: Number(selfScore[r.id]) || undefined,
                                      comment: comment[r.id] || undefined,
                                    }),
                                  "Đã nộp tự đánh giá."
                                )
                              }
                            >
                              Nộp tự ĐG
                            </Button>
                          </div>
                        )}
                        {(r.status === "self-submitted" || r.status === "manager-submitted") && (
                          <div className="d-flex gap-1">
                            <Input
                              bsSize="sm"
                              type="number"
                              placeholder="Điểm quản lý"
                              style={{ maxWidth: 110 }}
                              value={managerScore[r.id] ?? ""}
                              onChange={e => setManagerScore(p => ({ ...p, [r.id]: e.target.value }))}
                            />
                            <Button
                              size="sm"
                              color="primary"
                              onClick={() =>
                                void act(
                                  () =>
                                    submitManagerReview(orgId, r.id, {
                                      score: Number(managerScore[r.id]) || undefined,
                                      comment: comment[r.id] || undefined,
                                    }),
                                  "Đã nộp đánh giá của quản lý."
                                )
                              }
                            >
                              Nộp ĐG quản lý
                            </Button>
                          </div>
                        )}
                        {r.status !== "completed" && (
                          <div className="d-flex gap-1">
                            <Input
                              bsSize="sm"
                              placeholder="Nhận xét…"
                              value={comment[r.id] ?? ""}
                              onChange={e => setComment(p => ({ ...p, [r.id]: e.target.value }))}
                            />
                            <Button
                              size="sm"
                              color="success"
                              onClick={() =>
                                void act(() => completeReview(orgId, r.id), "Đã hoàn tất đánh giá và tính điểm cuối.")
                              }
                            >
                              Hoàn tất
                            </Button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      Chưa có phiếu đánh giá nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager page={page} onChange={setPageNo} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Employee history ───────────────────────────────────────────────────────
const EmployeesHistoryView = () => {
  const orgId = perfOrgId();
  const [employeeId, setEmployeeId] = useState("");
  const [history, setHistory] = useState<PerformanceReview[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setError(null);
    setHistory(null);
    try {
      setHistory(await getEmployeeHistory(orgId, employeeId));
    } catch (e) {
      setError(errText(e, "Không tải được lịch sử đánh giá."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Lịch sử đánh giá theo nhân viên</h5>
          <Row className="g-2 mb-3">
            <Col md={4}>
              <FormGroup className="mb-0">
                <Label>Nhân viên (ID)</Label>
                <Input value={employeeId} onChange={e => setEmployeeId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={() => void run()} disabled={!employeeId}>
                Xem lịch sử
              </Button>
            </Col>
          </Row>
          {history && (
            <Table responsive className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Chu kỳ</th>
                  <th>Điểm cuối</th>
                  <th>Xếp loại</th>
                  <th>Nhận xét quản lý</th>
                  <th>Hoàn tất lúc</th>
                </tr>
              </thead>
              <tbody>
                {history.map(r => (
                  <tr key={r.id}>
                    <td>{r.cycleId}</td>
                    <td>{r.finalScore ?? "—"}</td>
                    <td>{RATING_LABEL[r.rating ?? ""] ?? r.rating ?? "—"}</td>
                    <td>{r.managerComment ?? "—"}</td>
                    <td>{r.completedAt ? fmtTime(r.completedAt) : "—"}</td>
                  </tr>
                ))}
                {history.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      Nhân viên chưa có phiếu đánh giá hoàn tất nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Commission rules (settings) ────────────────────────────────────────────
const CommissionRulesView = () => {
  const orgId = perfOrgId();
  const [items, setItems] = useState<CommissionRule[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [ratePercent, setRatePercent] = useState("2");
  const [categoryId, setCategoryId] = useState("");
  const [minOrderTotal, setMinOrderTotal] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listCommissionRules(orgId));
    } catch (e) {
      setError(errText(e, "Không tải được luật hoa hồng."));
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setError(null);
    setNotice(null);
    try {
      await createCommissionRule(orgId, {
        name,
        ratePercent: Number(ratePercent) || 0,
        categoryId: categoryId || undefined,
        minOrderTotal: minOrderTotal ? Number(minOrderTotal) : undefined,
      });
      setNotice("Đã tạo luật hoa hồng.");
      setName("");
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được luật hoa hồng."));
    }
  };

  const toggle = async (rule: CommissionRule) => {
    setError(null);
    try {
      await updateCommissionRule(orgId, rule.id, { active: !rule.active });
      void load();
    } catch (e) {
      setError(errText(e, "Không cập nhật được luật hoa hồng."));
    }
  };

  const remove = async (id: string) => {
    setError(null);
    setNotice(null);
    try {
      await deleteCommissionRule(orgId, id);
      setNotice("Đã xoá luật hoa hồng.");
      void load();
    } catch (e) {
      setError(errText(e, "Không xoá được luật hoa hồng."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Luật hoa hồng bán hàng</h5>
          <p className="text-muted fs-13">
            Luật áp cho đơn POS hoàn tất: tỉ lệ % trên giá trị đơn, có thể giới hạn theo
            danh mục hoặc giá trị đơn tối thiểu. Hoa hồng phát sinh được gộp vào kỳ
            lương ở màn Nhân sự → Kỳ lương.
          </p>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Tên luật</Label>
                <Input value={name} onChange={e => setName(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Tỉ lệ (%)</Label>
                <Input type="number" value={ratePercent} onChange={e => setRatePercent(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Danh mục (ID, tuỳ chọn)</Label>
                <Input value={categoryId} onChange={e => setCategoryId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Đơn tối thiểu (tuỳ chọn)</Label>
                <Input type="number" value={minOrderTotal} onChange={e => setMinOrderTotal(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!name}>
                Tạo luật
              </Button>
            </Col>
          </Row>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Tên luật</th>
                  <th>Tỉ lệ</th>
                  <th>Danh mục</th>
                  <th>Đơn tối thiểu</th>
                  <th>Đang áp dụng</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map(r => (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td>{r.ratePercent}%</td>
                    <td>{r.categoryId ?? "Tất cả"}</td>
                    <td>{r.minOrderTotal ? fmtVnd(r.minOrderTotal) : "—"}</td>
                    <td>
                      <Badge color={r.active ? "success" : "secondary"}>
                        {r.active ? "Có" : "Không"}
                      </Badge>
                    </td>
                    <td className="text-nowrap">
                      <Button size="sm" color="light" className="me-1" onClick={() => void toggle(r)}>
                        {r.active ? "Tắt" : "Bật"}
                      </Button>
                      <Button size="sm" color="danger" outline onClick={() => void remove(r.id)}>
                        Xoá
                      </Button>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      Chưa có luật hoa hồng nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Commission accruals (logs) ─────────────────────────────────────────────
const CommissionAccrualsView = () => {
  const orgId = perfOrgId();
  const [page, setPage] = useState<PageResult<CommissionAccrual> | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [salespersonId, setSalespersonId] = useState("");
  const [period, setPeriod] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(
        await listCommissionAccruals(
          orgId,
          {
            salespersonId: salespersonId || undefined,
            period: period || undefined,
            status: (status || undefined) as CommissionAccrual["status"] | undefined,
          },
          pageNo,
          20
        )
      );
    } catch (e) {
      setError(errText(e, "Không tải được hoa hồng phát sinh."));
    } finally {
      setLoading(false);
    }
  }, [orgId, salespersonId, period, status, pageNo]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Hoa hồng phát sinh từ đơn POS</h5>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Nhân viên bán (ID)</Label>
                <Input
                  value={salespersonId}
                  onChange={e => {
                    setSalespersonId(e.target.value);
                    setPageNo(1);
                  }}
                />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Kỳ (YYYY-MM)</Label>
                <Input
                  value={period}
                  onChange={e => {
                    setPeriod(e.target.value);
                    setPageNo(1);
                  }}
                />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Trạng thái</Label>
                <Input
                  type="select"
                  value={status}
                  onChange={e => {
                    setStatus(e.target.value);
                    setPageNo(1);
                  }}
                >
                  <option value="">Tất cả</option>
                  <option value="accrued">Đã ghi nhận</option>
                  <option value="included-in-payroll">Đã vào kỳ lương</option>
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
                  <th>Nhân viên bán</th>
                  <th>Đơn hàng</th>
                  <th>Kỳ</th>
                  <th>Giá trị đơn</th>
                  <th>Tỉ lệ</th>
                  <th>Hoa hồng</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(a => (
                  <tr key={a.id}>
                    <td>{a.salespersonId}</td>
                    <td>{a.orderId}</td>
                    <td>{a.period}</td>
                    <td>{fmtVnd(a.orderTotal)}</td>
                    <td>{a.ratePercent}%</td>
                    <td>{fmtVnd(a.amount)}</td>
                    <td>
                      <Badge color={a.status === "accrued" ? "info" : "success"}>
                        {a.status === "accrued" ? "Đã ghi nhận" : "Đã vào kỳ lương"}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-muted">
                      Chưa có hoa hồng phát sinh nào khớp bộ lọc.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager page={page} onChange={setPageNo} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Sales KPI ──────────────────────────────────────────────────────────────
const SalespeopleView = () => {
  const orgId = perfOrgId();
  const [employeeId, setEmployeeId] = useState("");
  const [period, setPeriod] = useState("");
  const [kpi, setKpi] = useState<SalesKpi | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setError(null);
    setKpi(null);
    try {
      setKpi(await getSalesKpi(orgId, employeeId, period || undefined));
    } catch (e) {
      setError(errText(e, "Không tải được KPI bán hàng."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">KPI nhân viên bán hàng</h5>
          <Row className="g-2 mb-3">
            <Col md={4}>
              <FormGroup className="mb-0">
                <Label>Nhân viên bán (ID)</Label>
                <Input value={employeeId} onChange={e => setEmployeeId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Kỳ (YYYY-MM, tuỳ chọn)</Label>
                <Input value={period} onChange={e => setPeriod(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={() => void run()} disabled={!employeeId}>
                Xem KPI
              </Button>
            </Col>
          </Row>
          {kpi && (
            <Row className="g-3">
              <Col md={2}>
                <div className="border rounded p-3 text-center">
                  <div className="text-muted fs-13">Số đơn</div>
                  <div className="fs-4">{kpi.orderCount}</div>
                </div>
              </Col>
              <Col md={3}>
                <div className="border rounded p-3 text-center">
                  <div className="text-muted fs-13">Doanh số gộp</div>
                  <div className="fs-4">{fmtVnd(kpi.grossSales)}</div>
                </div>
              </Col>
              <Col md={3}>
                <div className="border rounded p-3 text-center">
                  <div className="text-muted fs-13">Hoa hồng tổng</div>
                  <div className="fs-4">{fmtVnd(kpi.commissionTotal)}</div>
                </div>
              </Col>
              <Col md={2}>
                <div className="border rounded p-3 text-center">
                  <div className="text-muted fs-13">Chờ vào lương</div>
                  <div className="fs-4">{fmtVnd(kpi.commissionPending)}</div>
                </div>
              </Col>
              <Col md={2}>
                <div className="border rounded p-3 text-center">
                  <div className="text-muted fs-13">Đã vào lương</div>
                  <div className="fs-4">{fmtVnd(kpi.commissionIncluded)}</div>
                </div>
              </Col>
            </Row>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const PerformanceSection = ({ section }: { section: string }) => {
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title="Hiệu suất & hoa hồng" pageTitle="Con người & Vận hành" />
          {section === "cycles" && <CyclesView />}
          {section === "goals" && <GoalsView />}
          {section === "reviews" && <ReviewsView />}
          {section === "employees" && <EmployeesHistoryView />}
          {section === "commission-rules" && <CommissionRulesView />}
          {section === "commission-accruals" && <CommissionAccrualsView />}
          {section === "salespeople" && <SalespeopleView />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default PerformanceSection;
