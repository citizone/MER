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
  acceptValuation,
  collectValuation,
  createSubsidy,
  createValuation,
  expireOverdueValuations,
  getTradeInConfig,
  listSubsidies,
  listValuations,
  tradeInOrgId,
  updateTradeInConfig,
  TRADE_IN_GRADES,
  type TradeInConditionGrade,
  type TradeInConfig,
  type TradeInSubsidyRule,
  type TradeInValuation,
  type TradeInValuationStatus,
} from "@/lib/mer/tradeIn";

// ─────────────────────────────────────────────────────────────────────────────
// trade-in screens (frontend Phase 6 — FEA-12, backend GAP-03).
// Submenus (from the generated menu map): valuations /
// condition-grades / subsidies.
// - valuations: quote → accept against a sale → collect the used
//   device within the window (buy-first-collect-later); collecting
//   books the device into stock as a used unit through the
//   inventory ledger under its used SKU.
// - condition-grades: the grade factor table (A 0.85 / B 0.70 /
//   C 0.50 / D 0.30 by default), the loyalty-tier bonus cap and the
//   collection window — one config record, edited in place.
// - subsidies: target-model subsidy rules (create + list; the
//   backend exposes no update/delete for rules).
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_BADGE: Record<TradeInValuationStatus, string> = {
  quoted: "info",
  accepted: "warning",
  collected: "success",
  expired: "secondary",
  cancelled: "danger",
};

const GRADE_LABEL: Record<TradeInConditionGrade, string> = {
  A: "A — như mới",
  B: "B — tốt",
  C: "C — trung bình",
  D: "D — kém",
};

const ValuationsView = () => {
  const orgId = useOrgId(tradeInOrgId);
  const [page, setPage] = useState<PageResult<TradeInValuation> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [form, setForm] = useState({
    customerId: "",
    deviceModel: "",
    deviceSerial: "",
    conditionGrade: "B" as TradeInConditionGrade,
    basePrice: "",
    targetModel: "",
    salePrice: "",
    warehouseId: "",
  });
  const [acceptForm, setAcceptForm] = useState({ orderReference: "", salePrice: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(
        await listValuations(
          orgId,
          statusFilter ? { status: statusFilter as TradeInValuationStatus } : {},
          pageNum,
          20
        )
      );
    } catch (e) {
      setError(errText(e, "Không tải được định giá thu cũ."));
    }
  }, [orgId, pageNum, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<TradeInValuation>, okMessage: string) => {
    setError(null);
    setSuccess(null);
    try {
      await fn();
      setSuccess(okMessage);
      await load();
    } catch (e) {
      setError(errText(e, "Thao tác thất bại."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Định giá máy cũ mới</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>Model máy cũ</Label>
                <Input value={form.deviceModel} onChange={e => setForm({ ...form, deviceModel: e.target.value })} placeholder="iPhone 12" />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Serial</Label>
                <Input value={form.deviceSerial} onChange={e => setForm({ ...form, deviceSerial: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Tình trạng</Label>
                <Input type="select" value={form.conditionGrade} onChange={e => setForm({ ...form, conditionGrade: e.target.value as TradeInConditionGrade })}>
                  {TRADE_IN_GRADES.map(g => (
                    <option key={g} value={g}>
                      {GRADE_LABEL[g]}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Giá gốc (đ)</Label>
                <Input type="number" value={form.basePrice} onChange={e => setForm({ ...form, basePrice: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Khách hàng (customerId, tuỳ chọn)</Label>
                <Input value={form.customerId} onChange={e => setForm({ ...form, customerId: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Model máy mới (để áp trợ giá)</Label>
                <Input value={form.targetModel} onChange={e => setForm({ ...form, targetModel: e.target.value })} placeholder="Xiaomi 14" />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Giá bán máy mới (đ)</Label>
                <Input type="number" value={form.salePrice} onChange={e => setForm({ ...form, salePrice: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Kho nhập máy cũ (warehouseId)</Label>
                <Input value={form.warehouseId} onChange={e => setForm({ ...form, warehouseId: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={busy || !form.deviceModel || !form.basePrice}
            onClick={() =>
              void (async () => {
                setBusy(true);
                setError(null);
                setSuccess(null);
                try {
                  const v = await createValuation(orgId, {
                    customerId: form.customerId || undefined,
                    deviceModel: form.deviceModel,
                    deviceSerial: form.deviceSerial || undefined,
                    conditionGrade: form.conditionGrade,
                    basePrice: Number(form.basePrice),
                    targetModel: form.targetModel || undefined,
                    salePrice: form.salePrice ? Number(form.salePrice) : undefined,
                    warehouseId: form.warehouseId || undefined,
                  });
                  setSuccess(
                    `Đã định giá ${v.deviceModel}: thu ${fmtVnd(v.tradeInValue)} (hệ số ${v.conditionFactor})` +
                      (v.tierBonusAmount ? ` + thưởng hạng ${fmtVnd(v.tierBonusAmount)}` : "") +
                      (v.subsidyAmount ? ` + trợ giá ${fmtVnd(v.subsidyAmount)}` : "") +
                      ` = khấu trừ ${fmtVnd(v.totalDeduction)}.`
                  );
                  await load();
                } catch (e) {
                  setError(errText(e, "Không tạo được định giá."));
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : "Định giá"}
          </Button>{" "}
          <Button
            color="secondary"
            outline
            onClick={() =>
              void (async () => {
                setError(null);
                try {
                  const r = await expireOverdueValuations(orgId);
                  setSuccess(`Đã quét hết hạn: ${JSON.stringify(r)}`);
                  await load();
                } catch (e) {
                  setError(errText(e, "Không quét được định giá quá hạn."));
                }
              })()
            }
          >
            Quét hết hạn thu máy
          </Button>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <h5 className="card-title mb-0">Định giá thu cũ</h5>
            <div className="d-flex gap-2 align-items-center">
              <Input
                value={acceptForm.orderReference}
                onChange={e => setAcceptForm({ ...acceptForm, orderReference: e.target.value })}
                placeholder="Mã đơn bán (khi chốt)"
                style={{ maxWidth: 200 }}
              />
              <Input
                type="number"
                value={acceptForm.salePrice}
                onChange={e => setAcceptForm({ ...acceptForm, salePrice: e.target.value })}
                placeholder="Giá bán (khi chốt)"
                style={{ maxWidth: 160 }}
              />
              <Input
                type="select"
                style={{ maxWidth: 180 }}
                value={statusFilter}
                onChange={e => {
                  setStatusFilter(e.target.value);
                  setPageNum(1);
                }}
              >
                <option value="">Tất cả trạng thái</option>
                {(Object.keys(STATUS_BADGE) as TradeInValuationStatus[]).map(s => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Input>
            </div>
          </div>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Máy cũ</th>
                <th>Hạng</th>
                <th className="text-end">Giá thu</th>
                <th className="text-end">Thưởng hạng + trợ giá</th>
                <th className="text-end">Khấu trừ / còn trả</th>
                <th>Hạn thu máy</th>
                <th>Trạng thái</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(v => (
                <tr key={v.id}>
                  <td>
                    <span className="fw-medium">{v.deviceModel}</span>
                    <div className="text-muted fs-12">
                      {v.deviceSerial ?? "—"} · SKU cũ <code>{v.usedSkuCode}</code>
                      {v.targetModel ? ` · lên đời ${v.targetModel}` : ""}
                      {v.orderReference ? ` · đơn ${v.orderReference}` : ""}
                    </div>
                  </td>
                  <td>
                    <Badge color="secondary">{v.conditionGrade}</Badge>{" "}
                    <span className="fs-12">×{v.conditionFactor}</span>
                  </td>
                  <td className="text-end">{fmtVnd(v.tradeInValue)}</td>
                  <td className="text-end fs-13">
                    {fmtVnd(v.tierBonusAmount)}
                    {v.tier ? ` (${v.tier} +${v.tierBonusPercent}%)` : ""} + {fmtVnd(v.subsidyAmount)}
                  </td>
                  <td className="text-end">
                    <span className="fw-medium">{fmtVnd(v.totalDeduction)}</span>
                    {v.amountDue !== undefined && <div className="text-muted fs-12">còn trả {fmtVnd(v.amountDue)}</div>}
                  </td>
                  <td className="fs-13">{fmtTime(v.collectionDeadline)}</td>
                  <td>
                    <Badge color={STATUS_BADGE[v.status]}>{v.status}</Badge>
                    {v.collectedMovementId && <div className="text-muted fs-12">phiếu nhập {v.collectedMovementId}</div>}
                  </td>
                  <td className="text-nowrap">
                    {v.status === "quoted" && (
                      <Button
                        size="sm"
                        color="primary"
                        outline
                        onClick={() =>
                          void act(
                            () =>
                              acceptValuation(orgId, v.id, {
                                orderReference: acceptForm.orderReference || undefined,
                                salePrice: acceptForm.salePrice ? Number(acceptForm.salePrice) : undefined,
                              }),
                            `Đã chốt định giá cho đơn ${acceptForm.orderReference || v.orderReference || ""} — khách mang máy cũ tới trong hạn thu.`
                          )
                        }
                      >
                        Chốt với đơn bán
                      </Button>
                    )}{" "}
                    {v.status === "accepted" && (
                      <Button
                        size="sm"
                        color="success"
                        outline
                        onClick={() =>
                          void act(
                            () => collectValuation(orgId, v.id, { warehouseId: form.warehouseId || v.warehouseId }),
                            "Đã thu máy cũ — máy đã nhập kho hàng cũ qua sổ kho (used SKU)."
                          )
                        }
                      >
                        Thu máy & nhập kho cũ
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          <p className="text-muted fs-13 mt-3 mb-0">
            Luồng mua trước – thu máy sau: chốt định giá gắn với đơn bán, khách mang máy cũ tới trong cửa sổ thu
            (mặc định 3 ngày); khi thu, máy được nhập kho dưới SKU hàng cũ qua sổ kho của module Tồn kho. Định giá
            quá hạn được quét sang trạng thái expired.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ConditionGradesView = () => {
  const orgId = useOrgId(tradeInOrgId);
  const [config, setConfig] = useState<TradeInConfig | null>(null);
  const [factors, setFactors] = useState<Record<TradeInConditionGrade, string>>({ A: "", B: "", C: "", D: "" });
  const [cap, setCap] = useState("");
  const [windowDays, setWindowDays] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const apply = useCallback((c: TradeInConfig) => {
    setConfig(c);
    setFactors({
      A: String(c.conditionFactors.A),
      B: String(c.conditionFactors.B),
      C: String(c.conditionFactors.C),
      D: String(c.conditionFactors.D),
    });
    setCap(String(c.tierBonusCap));
    setWindowDays(String(c.collectionWindowDays));
  }, []);

  useEffect(() => {
    if (!orgId) return;
    getTradeInConfig(orgId)
      .then(apply)
      .catch(e => setError(errText(e, "Không tải được cấu hình hạng tình trạng.")));
  }, [orgId, apply]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Hệ số hạng tình trạng & chính sách thu cũ</h5>
          <Row>
            {TRADE_IN_GRADES.map(g => (
              <Col key={g} md={3}>
                <FormGroup>
                  <Label>{GRADE_LABEL[g]} — hệ số</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={factors[g]}
                    onChange={e => setFactors({ ...factors, [g]: e.target.value })}
                  />
                </FormGroup>
              </Col>
            ))}
            <Col md={4}>
              <FormGroup>
                <Label>Trần thưởng hạng khách (đ)</Label>
                <Input type="number" value={cap} onChange={e => setCap(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup>
                <Label>Cửa sổ thu máy (ngày)</Label>
                <Input type="number" value={windowDays} onChange={e => setWindowDays(e.target.value)} />
              </FormGroup>
            </Col>
          </Row>
          <Button
            color="primary"
            disabled={busy || !config}
            onClick={() =>
              void (async () => {
                setBusy(true);
                setError(null);
                setSuccess(null);
                try {
                  const updated = await updateTradeInConfig(orgId, {
                    conditionFactors: {
                      A: Number(factors.A),
                      B: Number(factors.B),
                      C: Number(factors.C),
                      D: Number(factors.D),
                    },
                    tierBonusCap: Number(cap),
                    collectionWindowDays: Number(windowDays),
                  });
                  apply(updated);
                  setSuccess("Đã lưu cấu hình thu cũ.");
                } catch (e) {
                  setError(errText(e, "Không lưu được cấu hình."));
                } finally {
                  setBusy(false);
                }
              })()
            }
          >
            {busy ? <Spinner size="sm" /> : "Lưu cấu hình"}
          </Button>
          {config && (
            <p className="text-muted fs-13 mt-3 mb-0">
              Giá thu = giá gốc × hệ số hạng. Thưởng hạng: gold +3% / platinum +5% trên giá thu, trần{" "}
              {fmtVnd(config.tierBonusCap)} mỗi định giá. Cập nhật lần cuối {fmtTime(config.updatedAt)} · các định
              giá đã chốt giữ nguyên hệ số tại thời điểm định giá (hệ số được chụp vào từng định giá).
            </p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const SubsidiesView = () => {
  const orgId = useOrgId(tradeInOrgId);
  const [subsidies, setSubsidies] = useState<TradeInSubsidyRule[]>([]);
  const [form, setForm] = useState({ targetModelPattern: "", subsidyAmount: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setSubsidies(await listSubsidies(orgId));
    } catch (e) {
      setError(errText(e, "Không tải được quy tắc trợ giá."));
    }
  }, [orgId]);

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
          <h5 className="card-title mb-3">Quy tắc trợ giá theo model đích</h5>
          <div className="d-flex gap-2 mb-3 flex-wrap">
            <Input
              value={form.targetModelPattern}
              onChange={e => setForm({ ...form, targetModelPattern: e.target.value })}
              placeholder="Mẫu model đích, VD: Xiaomi 14"
              style={{ maxWidth: 320 }}
            />
            <Input
              type="number"
              value={form.subsidyAmount}
              onChange={e => setForm({ ...form, subsidyAmount: e.target.value })}
              placeholder="Số tiền trợ giá (đ)"
              style={{ maxWidth: 220 }}
            />
            <Button
              color="primary"
              disabled={busy || !form.targetModelPattern || !form.subsidyAmount}
              onClick={() =>
                void (async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    await createSubsidy(orgId, {
                      targetModelPattern: form.targetModelPattern,
                      subsidyAmount: Number(form.subsidyAmount),
                    });
                    setSuccess("Đã thêm quy tắc trợ giá.");
                    setForm({ targetModelPattern: "", subsidyAmount: "" });
                    await load();
                  } catch (e) {
                    setError(errText(e, "Không thêm được quy tắc trợ giá."));
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            >
              {busy ? <Spinner size="sm" /> : "Thêm quy tắc"}
            </Button>
          </div>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Mẫu model đích</th>
                <th className="text-end">Trợ giá</th>
                <th>Tạo lúc</th>
              </tr>
            </thead>
            <tbody>
              {subsidies.map(s => (
                <tr key={s.id}>
                  <td className="fw-medium">{s.targetModelPattern}</td>
                  <td className="text-end">{fmtVnd(s.subsidyAmount)}</td>
                  <td className="fs-13">{fmtTime(s.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="text-muted fs-13 mt-3 mb-0">
            Khi model máy mới khách mua khớp mẫu của một quy tắc, số trợ giá được cộng vào tổng khấu trừ của định
            giá. API hiện chỉ hỗ trợ tạo và liệt kê quy tắc (không sửa/xoá) — cần đổi trợ giá thì tạo quy tắc mới
            với mẫu cụ thể hơn. Đang có: {fmtNum(subsidies.length)} quy tắc.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const TradeInSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    valuations: "Định giá thu cũ",
    "condition-grades": "Hạng tình trạng & chính sách",
    subsidies: "Trợ giá lên đời",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={titles[section] ?? "Thu cũ đổi mới"} pageTitle="Bán hàng · Thu cũ" />
        {section === "valuations" && <ValuationsView />}
        {section === "condition-grades" && <ConditionGradesView />}
        {section === "subsidies" && <SubsidiesView />}
      </div>
    </div>
  );
};

export default TradeInSection;
