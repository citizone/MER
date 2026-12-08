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
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  createCheckIn,
  createDecision,
  createInitiative,
  createKeyResult,
  createObjective,
  deleteObjective,
  getCycleScorecard,
  listCheckIns,
  listDecisions,
  listInitiatives,
  listKeyResults,
  listObjectives,
  okrOrgId,
  reviewDecision,
  updateKeyResult,
  updateObjective,
  type CycleScorecard,
  type DecisionRecord,
  type KeyResult,
  type OkrCheckIn,
  type OkrInitiative,
  type OkrObjective,
} from "@/lib/mer/okr";

// ─────────────────────────────────────────────────────────────────────────────
// strategy-okr admin screens (frontend Phase 6 — FE-15).
// Submenus (from the generated menu map): objectives / key-results /
// cycles / decisions. Objectives form a tree (parentObjectiveId);
// key results carry check-ins; the cycle scorecard rolls KR progress
// up per objective and per cycle. "Cycles" here is the scorecard
// surface — cycle ids are free-form period labels (e.g. 2026-Q4).
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_BADGE: Record<string, string> = {
  draft: "secondary",
  active: "info",
  closed: "dark",
  planned: "secondary",
  "in-progress": "info",
  done: "success",
  dropped: "dark",
  open: "info",
  continued: "primary",
  adjusted: "warning",
  stopped: "danger",
};

const krProgress = (kr: KeyResult): number => {
  const span = kr.target - kr.baseline;
  if (span === 0) return 0;
  const raw =
    kr.direction === "increase"
      ? (kr.currentValue - kr.baseline) / span
      : (kr.baseline - kr.currentValue) / span;
  return Math.max(0, Math.min(1, raw));
};

const pct = (v: number): string => `${Math.round(v * 1000) / 10}%`;

const ObjectivesView = ({ onSelect }: { onSelect: (o: OkrObjective) => void }) => {
  const orgId = useOrgId(okrOrgId);
  const [page, setPage] = useState<PageResult<OkrObjective> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [cycleFilter, setCycleFilter] = useState("");
  const [form, setForm] = useState({
    cycleId: "2026-Q4",
    title: "",
    description: "",
    ownerId: "",
    parentObjectiveId: "",
    direction: "increase",
    weight: "1",
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listObjectives(orgId, cycleFilter ? { cycleId: cycleFilter } : {}, pageNum, 20));
    } catch (e) {
      setError(errText(e, "Không tải được mục tiêu."));
    }
  }, [orgId, cycleFilter, pageNum]);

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
          <h5 className="card-title mb-3">Tạo mục tiêu (Objective)</h5>
          <Row>
            <Col md={2}>
              <FormGroup>
                <Label>Chu kỳ</Label>
                <Input value={form.cycleId} onChange={e => setForm({ ...form, cycleId: e.target.value })} placeholder="2026-Q4" />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Tiêu đề</Label>
                <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Chủ sở hữu (id)</Label>
                <Input value={form.ownerId} onChange={e => setForm({ ...form, ownerId: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Mục tiêu cha (id, tuỳ chọn)</Label>
                <Input value={form.parentObjectiveId} onChange={e => setForm({ ...form, parentObjectiveId: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Hướng / trọng số</Label>
                <div className="d-flex gap-1">
                  <Input type="select" value={form.direction} onChange={e => setForm({ ...form, direction: e.target.value })}>
                    <option value="increase">Tăng</option>
                    <option value="decrease">Giảm</option>
                  </Input>
                  <Input type="number" value={form.weight} onChange={e => setForm({ ...form, weight: e.target.value })} />
                </div>
              </FormGroup>
            </Col>
            <Col md={1} className="d-flex align-items-end pb-3">
              <Button
                color="primary"
                disabled={busy || !form.title || !form.cycleId || !form.ownerId}
                onClick={() =>
                  void (async () => {
                    setBusy(true);
                    setError(null);
                    try {
                      await createObjective(orgId, {
                        cycleId: form.cycleId,
                        title: form.title,
                        description: form.description || undefined,
                        ownerId: form.ownerId,
                        parentObjectiveId: form.parentObjectiveId || undefined,
                        direction: form.direction as OkrObjective["direction"],
                        weight: Number(form.weight) || 1,
                      });
                      setSuccess("Đã tạo mục tiêu (trạng thái nháp).");
                      await load();
                    } catch (e) {
                      setError(errText(e, "Không tạo được mục tiêu."));
                    } finally {
                      setBusy(false);
                    }
                  })()
                }
              >
                {busy ? <Spinner size="sm" /> : "Tạo"}
              </Button>
            </Col>
          </Row>
          <FormGroup className="mb-0">
            <Label>Mô tả</Label>
            <Input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
          </FormGroup>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <div className="d-flex gap-2 align-items-end mb-3">
            <h5 className="card-title mb-0 flex-grow-1">Mục tiêu</h5>
            <FormGroup className="mb-0">
              <Label className="fs-12">Lọc theo chu kỳ</Label>
              <Input bsSize="sm" value={cycleFilter} onChange={e => { setCycleFilter(e.target.value); setPageNum(1); }} placeholder="2026-Q4" />
            </FormGroup>
          </div>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Tiêu đề</th>
                <th>Chu kỳ</th>
                <th>Chủ sở hữu</th>
                <th>Cha</th>
                <th>Trạng thái</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(o => (
                <tr key={o.id}>
                  <td className="fw-medium">
                    {o.title}
                    {o.description && <div className="text-muted fs-12">{o.description}</div>}
                  </td>
                  <td>{o.cycleId}</td>
                  <td className="fs-13">{o.ownerId}</td>
                  <td className="fs-12">{o.parentObjectiveId ?? "—"}</td>
                  <td>
                    <Badge color={STATUS_BADGE[o.status]}>{o.status}</Badge>
                  </td>
                  <td className="text-nowrap">
                    <Button size="sm" color="primary" outline onClick={() => onSelect(o)}>
                      KR & sáng kiến
                    </Button>{" "}
                    {o.status === "draft" && (
                      <Button
                        size="sm"
                        color="light"
                        onClick={() =>
                          void (async () => {
                            try {
                              await updateObjective(orgId, o.id, { status: "active" });
                              await load();
                            } catch (e) {
                              setError(errText(e, "Không kích hoạt được mục tiêu."));
                            }
                          })()
                        }
                      >
                        Kích hoạt
                      </Button>
                    )}{" "}
                    {o.status === "active" && (
                      <Button
                        size="sm"
                        color="dark"
                        outline
                        onClick={() =>
                          void (async () => {
                            try {
                              await updateObjective(orgId, o.id, { status: "closed" });
                              await load();
                            } catch (e) {
                              setError(errText(e, "Không đóng được mục tiêu."));
                            }
                          })()
                        }
                      >
                        Đóng
                      </Button>
                    )}{" "}
                    <Button
                      size="sm"
                      color="danger"
                      outline
                      onClick={() =>
                        void (async () => {
                          try {
                            await deleteObjective(orgId, o.id);
                            await load();
                          } catch (e) {
                            setError(errText(e, "Không xoá được mục tiêu."));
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

const KeyResultsView = ({ objective }: { objective: OkrObjective | null }) => {
  const orgId = useOrgId(okrOrgId);
  const [objectives, setObjectives] = useState<OkrObjective[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [keyResults, setKeyResults] = useState<KeyResult[]>([]);
  const [checkIns, setCheckIns] = useState<Record<string, OkrCheckIn[]>>({});
  const [initiatives, setInitiatives] = useState<OkrInitiative[]>([]);
  const [form, setForm] = useState({
    title: "",
    unit: "VND",
    direction: "increase",
    baseline: "0",
    target: "",
    currentValue: "0",
    weight: "1",
  });
  const [checkInForm, setCheckInForm] = useState<Record<string, { value: string; confidence: string; note: string }>>({});
  const [initiativeForm, setInitiativeForm] = useState({ title: "", ownerId: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listObjectives(orgId, {}, 1, 100)
      .then(p => {
        setObjectives(p.items);
        const initial = objective?.id ?? p.items[0]?.id ?? "";
        setSelectedId(initial);
      })
      .catch(() => undefined);
  }, [orgId, objective]);

  const loadDetail = useCallback(async () => {
    if (!selectedId) return;
    try {
      const krs = await listKeyResults(orgId, selectedId);
      setKeyResults(krs);
      setInitiatives(await listInitiatives(orgId, selectedId));
      const map: Record<string, OkrCheckIn[]> = {};
      for (const kr of krs) {
        map[kr.id] = await listCheckIns(orgId, kr.id);
      }
      setCheckIns(map);
    } catch (e) {
      setError(errText(e, "Không tải được KR của mục tiêu."));
    }
  }, [orgId, selectedId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <FormGroup style={{ maxWidth: 480 }}>
            <Label>Mục tiêu</Label>
            <Input type="select" value={selectedId} onChange={e => setSelectedId(e.target.value)}>
              {objectives.map(o => (
                <option key={o.id} value={o.id}>
                  {o.title} ({o.cycleId})
                </option>
              ))}
            </Input>
          </FormGroup>
          <h5 className="card-title mb-3">Thêm kết quả then chốt</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>Tiêu đề KR</Label>
                <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={1}>
              <FormGroup>
                <Label>Đơn vị</Label>
                <Input value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Hướng</Label>
                <Input type="select" value={form.direction} onChange={e => setForm({ ...form, direction: e.target.value })}>
                  <option value="increase">Tăng</option>
                  <option value="decrease">Giảm</option>
                </Input>
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Baseline / hiện tại / mục tiêu</Label>
                <div className="d-flex gap-1">
                  <Input type="number" value={form.baseline} onChange={e => setForm({ ...form, baseline: e.target.value })} />
                  <Input type="number" value={form.currentValue} onChange={e => setForm({ ...form, currentValue: e.target.value })} />
                  <Input type="number" value={form.target} onChange={e => setForm({ ...form, target: e.target.value })} />
                </div>
              </FormGroup>
            </Col>
            <Col md={1}>
              <FormGroup>
                <Label>Trọng số</Label>
                <Input type="number" value={form.weight} onChange={e => setForm({ ...form, weight: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end pb-3">
              <Button
                color="primary"
                disabled={busy || !form.title || !selectedId}
                onClick={() =>
                  void (async () => {
                    setBusy(true);
                    setError(null);
                    try {
                      await createKeyResult(orgId, selectedId, {
                        title: form.title,
                        unit: form.unit,
                        direction: form.direction as KeyResult["direction"],
                        baseline: Number(form.baseline) || 0,
                        target: Number(form.target) || 0,
                        currentValue: Number(form.currentValue) || 0,
                        weight: Number(form.weight) || 1,
                      });
                      setSuccess("Đã tạo KR.");
                      await loadDetail();
                    } catch (e) {
                      setError(errText(e, "Không tạo được KR."));
                    } finally {
                      setBusy(false);
                    }
                  })()
                }
              >
                {busy ? <Spinner size="sm" /> : "Tạo KR"}
              </Button>
            </Col>
          </Row>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Kết quả then chốt & check-in</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>KR</th>
                <th>Hiện tại / mục tiêu</th>
                <th>Tiến độ</th>
                <th>Check-in mới</th>
                <th>Lịch sử mục tiêu</th>
              </tr>
            </thead>
            <tbody>
              {keyResults.map(kr => {
                const ci = checkInForm[kr.id] ?? { value: "", confidence: "0.7", note: "" };
                return (
                  <tr key={kr.id}>
                    <td className="fw-medium">
                      {kr.title}
                      <div className="text-muted fs-12">
                        {(checkIns[kr.id] ?? []).length} lượt check-in
                        {(checkIns[kr.id] ?? [])[0] &&
                          ` · gần nhất ${fmtNum((checkIns[kr.id] ?? [])[0].value)} (${fmtTime((checkIns[kr.id] ?? [])[0].createdAt)})`}
                      </div>
                    </td>
                    <td>
                      {fmtNum(kr.currentValue)} / {fmtNum(kr.target)} {kr.unit}
                    </td>
                    <td style={{ minWidth: 130 }}>
                      <div className="d-flex align-items-center gap-2">
                        <div className="progress flex-grow-1" style={{ height: 6 }}>
                          <div className="progress-bar bg-primary" style={{ width: `${krProgress(kr) * 100}%` }} />
                        </div>
                        <span className="fs-13">{pct(krProgress(kr))}</span>
                      </div>
                    </td>
                    <td style={{ minWidth: 260 }}>
                      <div className="d-flex gap-1">
                        <Input
                          type="number"
                          bsSize="sm"
                          placeholder="Giá trị"
                          value={ci.value}
                          onChange={e => setCheckInForm({ ...checkInForm, [kr.id]: { ...ci, value: e.target.value } })}
                        />
                        <Input
                          type="number"
                          bsSize="sm"
                          placeholder="Tự tin 0–1"
                          value={ci.confidence}
                          onChange={e => setCheckInForm({ ...checkInForm, [kr.id]: { ...ci, confidence: e.target.value } })}
                        />
                        <Button
                          size="sm"
                          color="primary"
                          onClick={() =>
                            void (async () => {
                              try {
                                await createCheckIn(orgId, kr.id, {
                                  value: Number(ci.value) || 0,
                                  confidence: Number(ci.confidence) || 0,
                                  note: ci.note || undefined,
                                });
                                setSuccess("Đã ghi check-in.");
                                await loadDetail();
                              } catch (e) {
                                setError(errText(e, "Không ghi được check-in."));
                              }
                            })()
                          }
                        >
                          Ghi
                        </Button>
                      </div>
                    </td>
                    <td className="fs-12">
                      {kr.targetHistory.length === 0
                        ? "—"
                        : kr.targetHistory.map((h, i) => (
                            <div key={i}>
                              → {fmtNum(h.target)}: {h.reason}
                            </div>
                          ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Sáng kiến (initiatives) của mục tiêu</h5>
          <div className="d-flex gap-2 mb-3 flex-wrap">
            <Input style={{ maxWidth: 320 }} placeholder="Tên sáng kiến" value={initiativeForm.title} onChange={e => setInitiativeForm({ ...initiativeForm, title: e.target.value })} />
            <Input style={{ maxWidth: 200 }} placeholder="Chủ sở hữu (id)" value={initiativeForm.ownerId} onChange={e => setInitiativeForm({ ...initiativeForm, ownerId: e.target.value })} />
            <Button
              color="primary"
              disabled={!initiativeForm.title || !initiativeForm.ownerId || !selectedId}
              onClick={() =>
                void (async () => {
                  try {
                    await createInitiative(orgId, selectedId, {
                      title: initiativeForm.title,
                      ownerId: initiativeForm.ownerId,
                    });
                    setSuccess("Đã thêm sáng kiến.");
                    await loadDetail();
                  } catch (e) {
                    setError(errText(e, "Không thêm được sáng kiến."));
                  }
                })()
              }
            >
              Thêm sáng kiến
            </Button>
          </div>
          <Table hover className="align-middle mb-0">
            <thead>
              <tr>
                <th>Sáng kiến</th>
                <th>Chủ sở hữu</th>
                <th>Trạng thái</th>
                <th>Liên kết</th>
              </tr>
            </thead>
            <tbody>
              {initiatives.map(i => (
                <tr key={i.id}>
                  <td className="fw-medium">{i.title}</td>
                  <td className="fs-13">{i.ownerId}</td>
                  <td>
                    <Badge color={STATUS_BADGE[i.status]}>{i.status}</Badge>
                  </td>
                  <td className="fs-12">
                    {[i.linkedProjectId, i.linkedTaskId, i.linkedCampaignId].filter(Boolean).join(" · ") || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const CyclesView = () => {
  const orgId = useOrgId(okrOrgId);
  const [cycleId, setCycleId] = useState("2026-Q4");
  const [scorecard, setScorecard] = useState<CycleScorecard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <div className="d-flex gap-2 align-items-end mb-3">
            <FormGroup className="mb-0 flex-grow-1">
              <Label>Mã chu kỳ</Label>
              <Input value={cycleId} onChange={e => setCycleId(e.target.value)} placeholder="2026-Q4" />
            </FormGroup>
            <Button
              color="primary"
              disabled={busy || !cycleId}
              onClick={() =>
                void (async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    setScorecard(await getCycleScorecard(orgId, cycleId));
                  } catch (e) {
                    setError(errText(e, "Không tải được bảng điểm chu kỳ."));
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            >
              {busy ? <Spinner size="sm" /> : "Xem bảng điểm"}
            </Button>
          </div>
          {scorecard && (
            <React.Fragment>
              <h4 className="mb-1">Tiến độ chu kỳ: {pct(scorecard.progress)}</h4>
              <p className="text-muted fs-13">{scorecard.entries.length} mục tiêu trong chu kỳ {scorecard.cycleId}.</p>
              <Table hover responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Mục tiêu</th>
                    <th>Tiến độ</th>
                    <th>KR</th>
                    <th>Chi tiết KR</th>
                  </tr>
                </thead>
                <tbody>
                  {scorecard.entries.map(entry => (
                    <tr key={entry.objective.id}>
                      <td className="fw-medium">
                        {entry.objective.title}
                        <div className="text-muted fs-12">{entry.objective.ownerId}</div>
                      </td>
                      <td>{pct(entry.progress)}</td>
                      <td>{entry.keyResults.length}</td>
                      <td className="fs-12">
                        {entry.keyResults.map(kr => (
                          <div key={kr.id}>
                            {kr.title}: {pct(kr.progress)}
                            {kr.latestCheckIn && ` · check-in ${fmtTime(kr.latestCheckIn.createdAt)}`}
                          </div>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </React.Fragment>
          )}
          <p className="text-muted fs-13 mt-3 mb-0">
            Chu kỳ là nhãn kỳ (ví dụ 2026-Q4) gắn trên từng mục tiêu — bảng điểm tổng hợp tiến độ KR → mục tiêu → chu
            kỳ bằng một công thức duy nhất.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const DecisionsView = () => {
  const orgId = useOrgId(okrOrgId);
  const [page, setPage] = useState<PageResult<DecisionRecord> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [form, setForm] = useState({ title: "", ownerId: "", reviewCycle: "2026-Q4", hypothesis: "", kpiMetric: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listDecisions(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e, "Không tải được nhật ký quyết định."));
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
          <h5 className="card-title mb-3">Ghi quyết định chiến lược</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>Tiêu đề quyết định</Label>
                <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Chủ sở hữu</Label>
                <Input value={form.ownerId} onChange={e => setForm({ ...form, ownerId: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Kỳ rà soát</Label>
                <Input value={form.reviewCycle} onChange={e => setForm({ ...form, reviewCycle: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Chỉ số KPI liên quan</Label>
                <Input value={form.kpiMetric} onChange={e => setForm({ ...form, kpiMetric: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Giả thuyết</Label>
                <Input value={form.hypothesis} onChange={e => setForm({ ...form, hypothesis: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={busy || !form.title || !form.ownerId || !form.reviewCycle}
            onClick={() =>
              void (async () => {
                setBusy(true);
                setError(null);
                try {
                  await createDecision(orgId, {
                    title: form.title,
                    ownerId: form.ownerId,
                    reviewCycle: form.reviewCycle,
                    hypothesis: form.hypothesis || undefined,
                    kpiMetric: form.kpiMetric || undefined,
                  });
                  setSuccess("Đã ghi quyết định.");
                  await load();
                } catch (e) {
                  setError(errText(e, "Không ghi được quyết định."));
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : "Ghi quyết định"}
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Nhật ký quyết định</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Quyết định</th>
                <th>Kỳ rà soát</th>
                <th>Trạng thái</th>
                <th>Kết quả</th>
                <th>Rà soát</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(d => (
                <tr key={d.id}>
                  <td className="fw-medium">
                    {d.title}
                    {d.hypothesis && <div className="text-muted fs-12">{d.hypothesis}</div>}
                  </td>
                  <td>{d.reviewCycle}</td>
                  <td>
                    <Badge color={STATUS_BADGE[d.status]}>{d.status}</Badge>
                  </td>
                  <td>{d.outcome ?? "—"}</td>
                  <td className="text-nowrap">
                    {d.status === "open" && (
                      <React.Fragment>
                        <Button
                          size="sm"
                          color="success"
                          outline
                          onClick={() =>
                            void (async () => {
                              try {
                                await reviewDecision(orgId, d.id, { status: "continued", outcome: "achieved" });
                                await load();
                              } catch (e) {
                                setError(errText(e, "Không rà soát được quyết định."));
                              }
                            })()
                          }
                        >
                          Tiếp tục · đạt
                        </Button>{" "}
                        <Button
                          size="sm"
                          color="warning"
                          outline
                          onClick={() =>
                            void (async () => {
                              try {
                                await reviewDecision(orgId, d.id, { status: "adjusted" });
                                await load();
                              } catch (e) {
                                setError(errText(e, "Không rà soát được quyết định."));
                              }
                            })()
                          }
                        >
                          Điều chỉnh
                        </Button>{" "}
                        <Button
                          size="sm"
                          color="danger"
                          outline
                          onClick={() =>
                            void (async () => {
                              try {
                                await reviewDecision(orgId, d.id, { status: "stopped", outcome: "missed" });
                                await load();
                              } catch (e) {
                                setError(errText(e, "Không rà soát được quyết định."));
                              }
                            })()
                          }
                        >
                          Dừng · trượt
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

const OkrSection = ({ section }: { section: string }) => {
  const [selectedObjective, setSelectedObjective] = useState<OkrObjective | null>(null);
  const [active, setActive] = useState(section);

  useEffect(() => {
    setActive(section);
  }, [section]);

  const titles: Record<string, string> = {
    objectives: "Mục tiêu (Objectives)",
    "key-results": "Kết quả then chốt & check-in",
    cycles: "Bảng điểm chu kỳ",
    decisions: "Nhật ký quyết định",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={titles[active] ?? "Chiến lược & OKR"} pageTitle="Điều hành · OKR" />
        {active === "objectives" && (
          <ObjectivesView
            onSelect={o => {
              setSelectedObjective(o);
              setActive("key-results");
            }}
          />
        )}
        {active === "key-results" && <KeyResultsView objective={selectedObjective} />}
        {active === "cycles" && <CyclesView />}
        {active === "decisions" && <DecisionsView />}
      </div>
    </div>
  );
};

export default OkrSection;
