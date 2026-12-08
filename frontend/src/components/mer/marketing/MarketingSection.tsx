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
  activateCampaign,
  confirmReservation,
  createCampaign,
  createFlashItem,
  createVoucher,
  disableVoucher,
  endCampaign,
  evaluatePromotions,
  getCampaignBudgetLog,
  listCampaigns,
  listCarts,
  listFlashItems,
  listRedemptions,
  listReservations,
  listVouchers,
  marketingOrgId,
  pauseCampaign,
  recordCartActivity,
  recordUsage,
  redeemVoucher,
  releaseReservation,
  reserveFlashItem,
  runCartReminders,
  type CartSession,
  type FlashReservation,
  type FlashSaleItem,
  type PromoCampaign,
  type PromoRule,
  type PromotionEvaluation,
  type PromotionUsage,
  type Voucher,
  type VoucherRedemption,
} from "@/lib/mer/marketing";

// ─────────────────────────────────────────────────────────────────────────────
// marketing-automation admin screens (frontend Phase 5 — FE-14 part).
// Submenus: campaigns / vouchers / evaluate / flash-sales / carts /
// redemptions (voucher redemption log).
// ─────────────────────────────────────────────────────────────────────────────

const CAMPAIGN_BADGE: Record<PromoCampaign["status"], string> = {
  draft: "secondary",
  active: "success",
  paused: "warning",
  ended: "dark",
};

const CAMPAIGN_LABEL: Record<PromoCampaign["status"], string> = {
  draft: "Nháp",
  active: "Đang chạy",
  paused: "Tạm dừng",
  ended: "Đã kết thúc",
};

const ruleSummary = (rule: PromoRule): string => {
  switch (rule.kind) {
    case "percent":
      return `Giảm ${rule.percentOff ?? 0}%${rule.maxDiscount ? ` (tối đa ${fmtVnd(rule.maxDiscount)})` : ""}${rule.minSubtotal ? ` cho đơn ≥ ${fmtVnd(rule.minSubtotal)}` : ""}`;
    case "fixed":
      return `Giảm ${fmtVnd(rule.fixedOff ?? 0)}${rule.minSubtotal ? ` cho đơn ≥ ${fmtVnd(rule.minSubtotal)}` : ""}`;
    case "gift":
      return `Tặng ${rule.giftSku ?? "?"} ×${rule.giftQuantity ?? 1}`;
    case "bundle":
      return `Combo: ${(rule.bundleSkus ?? []).join(" + ")}`;
    case "payment-method":
      return `Theo phương thức thanh toán: ${rule.paymentMethod ?? "?"}`;
    default:
      return rule.kind;
  }
};

const CampaignsView = () => {
  const orgId = useOrgId(marketingOrgId);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<PromoCampaign> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [budgetLog, setBudgetLog] = useState<PageResult<PromotionUsage> | null>(null);
  const [budgetFor, setBudgetFor] = useState<PromoCampaign | null>(null);
  const [form, setForm] = useState({
    name: "",
    type: "promotion",
    channels: "pos",
    startsAt: "",
    endsAt: "",
    priority: "10",
    budgetCap: "",
    ruleKind: "percent",
    percentOff: "10",
    minSubtotal: "",
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(
        await listCampaigns(
          orgId,
          { status: (status || undefined) as PromoCampaign["status"] | undefined },
          pageNum,
          20
        )
      );
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, status, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await fn();
      setSuccess(message);
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (!orgId || !form.name || !form.startsAt || !form.endsAt) {
      setError("Cần tên chiến dịch và khoảng thời gian chạy.");
      return;
    }
    const rule: PromoRule =
      form.ruleKind === "fixed"
        ? {
            kind: "fixed",
            fixedOff: 100000,
            minSubtotal: form.minSubtotal ? Number(form.minSubtotal) : undefined,
          }
        : {
            kind: "percent",
            percentOff: Number(form.percentOff),
            minSubtotal: form.minSubtotal ? Number(form.minSubtotal) : undefined,
          };
    await act(
      () =>
        createCampaign(orgId, {
          name: form.name,
          type: form.type as PromoCampaign["type"],
          channels: form.channels
            .split(",")
            .map(c => c.trim())
            .filter(Boolean),
          startsAt: new Date(form.startsAt).getTime(),
          endsAt: new Date(form.endsAt).getTime(),
          priority: Number(form.priority),
          budgetCap: form.budgetCap ? Number(form.budgetCap) : undefined,
          rules: form.type === "promotion" ? [rule] : [],
        }),
      "Đã tạo chiến dịch (trạng thái nháp — bấm Kích hoạt để chạy)."
    );
  };

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={budgetFor ? 7 : 8}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3">
                <h5 className="card-title mb-0 flex-grow-1">Chiến dịch khuyến mãi</h5>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 160 }}
                  value={status}
                  onChange={e => {
                    setStatus(e.target.value);
                    setPageNum(1);
                  }}
                >
                  <option value="">Mọi trạng thái</option>
                  {Object.entries(CAMPAIGN_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Input>
              </div>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Chiến dịch</th>
                          <th>Kênh</th>
                          <th>Quy tắc</th>
                          <th>Ngân sách</th>
                          <th>Trạng thái</th>
                          <th style={{ width: 240 }}>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(c => (
                          <tr key={c.id}>
                            <td>
                              <span className="fw-medium">{c.name}</span>
                              <div className="text-muted fs-11">
                                {c.type === "flash-sale" ? "Flash sale" : "Khuyến mãi"} ·
                                Ưu tiên {c.priority}
                                {c.stackable ? " · cộng dồn được" : ""}
                              </div>
                              <div className="text-muted fs-11">
                                {fmtTime(c.startsAt)} → {fmtTime(c.endsAt)}
                              </div>
                            </td>
                            <td>{c.channels.join(", ") || "—"}</td>
                            <td className="fs-12">
                              {c.rules.length === 0
                                ? "—"
                                : c.rules.map(ruleSummary).join("; ")}
                            </td>
                            <td>
                              {c.budgetCap !== undefined ? (
                                <React.Fragment>
                                  {fmtVnd(c.budgetSpent)} / {fmtVnd(c.budgetCap)}
                                  {c.budgetExhaustedAt && (
                                    <Badge color="danger" className="ms-1">
                                      Hết ngân sách
                                    </Badge>
                                  )}
                                </React.Fragment>
                              ) : (
                                fmtVnd(c.budgetSpent)
                              )}
                            </td>
                            <td>
                              <Badge color={CAMPAIGN_BADGE[c.status]}>
                                {CAMPAIGN_LABEL[c.status]}
                              </Badge>
                            </td>
                            <td>
                              <div className="d-flex flex-wrap gap-1">
                                {c.status === "draft" && (
                                  <Button
                                    size="sm"
                                    color="success"
                                    outline
                                    disabled={busy}
                                    onClick={() =>
                                      void act(
                                        () => activateCampaign(orgId!, c.id),
                                        `Đã kích hoạt chiến dịch ${c.name}.`
                                      )
                                    }
                                  >
                                    Kích hoạt
                                  </Button>
                                )}
                                {c.status === "active" && (
                                  <Button
                                    size="sm"
                                    color="warning"
                                    outline
                                    disabled={busy}
                                    onClick={() =>
                                      void act(
                                        () => pauseCampaign(orgId!, c.id),
                                        `Đã tạm dừng chiến dịch ${c.name}.`
                                      )
                                    }
                                  >
                                    Tạm dừng
                                  </Button>
                                )}
                                {c.status === "paused" && (
                                  <Button
                                    size="sm"
                                    color="success"
                                    outline
                                    disabled={busy}
                                    onClick={() =>
                                      void act(
                                        () => activateCampaign(orgId!, c.id),
                                        `Đã chạy lại chiến dịch ${c.name}.`
                                      )
                                    }
                                  >
                                    Chạy lại
                                  </Button>
                                )}
                                {(c.status === "active" || c.status === "paused") && (
                                  <Button
                                    size="sm"
                                    color="danger"
                                    outline
                                    disabled={busy}
                                    onClick={() =>
                                      void act(
                                        () => endCampaign(orgId!, c.id),
                                        `Đã kết thúc chiến dịch ${c.name}.`
                                      )
                                    }
                                  >
                                    Kết thúc
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  color="info"
                                  outline
                                  disabled={busy}
                                  onClick={async () => {
                                    setBusy(true);
                                    try {
                                      setBudgetFor(c);
                                      setBudgetLog(
                                        await getCampaignBudgetLog(orgId!, c.id, 1, 20)
                                      );
                                    } catch (e) {
                                      setError(errText(e));
                                    } finally {
                                      setBusy(false);
                                    }
                                  }}
                                >
                                  Nhật ký ngân sách
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={6} className="text-muted">
                              Chưa có chiến dịch nào.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                  <Pager page={page} onChange={setPageNum} />
                </React.Fragment>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={budgetFor ? 5 : 4}>
          {budgetFor ? (
            <Card>
              <CardBody>
                <div className="d-flex align-items-center mb-3">
                  <h5 className="card-title mb-0 flex-grow-1">
                    Ngân sách — {budgetFor.name}
                  </h5>
                  <Button size="sm" close onClick={() => setBudgetFor(null)} />
                </div>
                <p className="fs-13">
                  Đã chi: <strong>{fmtVnd(budgetFor.budgetSpent)}</strong>
                  {budgetFor.budgetCap !== undefined &&
                    ` / trần ${fmtVnd(budgetFor.budgetCap)}`}
                </p>
                {!budgetLog ? (
                  <Spinner size="sm" />
                ) : budgetLog.items.length === 0 ? (
                  <p className="text-muted fs-13 mb-0">
                    Chưa có lần ghi nhận chi tiêu nào (POS/B2B ghi qua
                    record-usage sau khi chốt đơn).
                  </p>
                ) : (
                  <Table size="sm" className="align-middle mb-0">
                    <thead>
                      <tr>
                        <th>Đơn tham chiếu</th>
                        <th>Số tiền</th>
                        <th>Thời điểm</th>
                      </tr>
                    </thead>
                    <tbody>
                      {budgetLog.items.map(u => (
                        <tr key={u.id}>
                          <td>{u.orderReference}</td>
                          <td>{fmtVnd(u.amount)}</td>
                          <td>{fmtTime(u.recordedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
              </CardBody>
            </Card>
          ) : (
            <Card>
              <CardBody>
                <h5 className="card-title mb-3">Tạo chiến dịch</h5>
                <FormGroup>
                  <Label>Tên chiến dịch</Label>
                  <Input
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Loại</Label>
                  <Input
                    type="select"
                    value={form.type}
                    onChange={e => setForm({ ...form, type: e.target.value })}
                  >
                    <option value="promotion">Khuyến mãi (quy tắc giảm giá)</option>
                    <option value="flash-sale">Flash sale (giá sốc theo SKU)</option>
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Kênh áp dụng (cách nhau dấu phẩy)</Label>
                  <Input
                    value={form.channels}
                    onChange={e => setForm({ ...form, channels: e.target.value })}
                    placeholder="pos, online, b2b"
                  />
                </FormGroup>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Bắt đầu</Label>
                      <Input
                        type="datetime-local"
                        value={form.startsAt}
                        onChange={e => setForm({ ...form, startsAt: e.target.value })}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Kết thúc</Label>
                      <Input
                        type="datetime-local"
                        value={form.endsAt}
                        onChange={e => setForm({ ...form, endsAt: e.target.value })}
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Ưu tiên (số lớn chạy trước)</Label>
                      <Input
                        type="number"
                        value={form.priority}
                        onChange={e => setForm({ ...form, priority: e.target.value })}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Trần ngân sách (VNĐ, trống = không trần)</Label>
                      <Input
                        type="number"
                        value={form.budgetCap}
                        onChange={e => setForm({ ...form, budgetCap: e.target.value })}
                      />
                    </FormGroup>
                  </Col>
                </Row>
                {form.type === "promotion" && (
                  <React.Fragment>
                    <FormGroup>
                      <Label>Quy tắc chính</Label>
                      <Input
                        type="select"
                        value={form.ruleKind}
                        onChange={e => setForm({ ...form, ruleKind: e.target.value })}
                      >
                        <option value="percent">Giảm theo %</option>
                        <option value="fixed">Giảm số tiền cố định (100.000đ)</option>
                      </Input>
                    </FormGroup>
                    {form.ruleKind === "percent" && (
                      <FormGroup>
                        <Label>% giảm</Label>
                        <Input
                          type="number"
                          value={form.percentOff}
                          onChange={e =>
                            setForm({ ...form, percentOff: e.target.value })
                          }
                        />
                      </FormGroup>
                    )}
                    <FormGroup>
                      <Label>Đơn tối thiểu (VNĐ, trống = không yêu cầu)</Label>
                      <Input
                        type="number"
                        value={form.minSubtotal}
                        onChange={e =>
                          setForm({ ...form, minSubtotal: e.target.value })
                        }
                      />
                    </FormGroup>
                  </React.Fragment>
                )}
                <Button color="primary" disabled={busy} onClick={() => void submit()}>
                  Tạo chiến dịch
                </Button>
                <p className="text-muted fs-12 mt-3 mb-0">
                  Quy tắc nâng cao (tặng quà, combo, theo phương thức thanh toán,
                  theo phân khúc khách) được cấu hình qua API — công cụ đánh giá
                  ở mục &quot;Đánh giá KM&quot; dùng chung engine với POS/B2B.
                </p>
              </CardBody>
            </Card>
          )}
        </Col>
      </Row>
    </React.Fragment>
  );
};

const VouchersView = () => {
  const orgId = useOrgId(marketingOrgId);
  const [page, setPage] = useState<PageResult<Voucher> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    code: "",
    discountKind: "percent",
    percentOff: "15",
    fixedOff: "100000",
    maxUses: "500",
    minSubtotal: "",
  });
  const [redeem, setRedeem] = useState({ code: "", orderReference: "", discount: "" });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(await listVouchers(orgId, {}, pageNum, 20));
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await fn();
      setSuccess(message);
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Mã giảm giá (voucher)</h5>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Mã</th>
                          <th>Ưu đãi</th>
                          <th>Đã dùng</th>
                          <th>Trạng thái</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(v => (
                          <tr key={v.id}>
                            <td className="fw-medium font-monospace">{v.code}</td>
                            <td>
                              {v.discountKind === "percent"
                                ? `Giảm ${v.percentOff ?? 0}%`
                                : `Giảm ${fmtVnd(v.fixedOff ?? 0)}`}
                              {v.maxDiscount !== undefined &&
                                ` (tối đa ${fmtVnd(v.maxDiscount)})`}
                              {v.minSubtotal !== undefined && (
                                <div className="text-muted fs-11">
                                  Đơn ≥ {fmtVnd(v.minSubtotal)} · tối đa {v.perCustomerLimit} lần/khách
                                </div>
                              )}
                            </td>
                            <td>
                              {fmtNum(v.usedCount)} / {fmtNum(v.maxUses)}
                            </td>
                            <td>
                              <Badge color={v.status === "active" ? "success" : "dark"}>
                                {v.status === "active" ? "Đang dùng" : "Đã tắt"}
                              </Badge>
                            </td>
                            <td>
                              {v.status === "active" && (
                                <Button
                                  size="sm"
                                  color="danger"
                                  outline
                                  disabled={busy}
                                  onClick={() =>
                                    void act(
                                      () => disableVoucher(orgId!, v.id),
                                      `Đã tắt voucher ${v.code}.`
                                    )
                                  }
                                >
                                  Tắt mã
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={5} className="text-muted">
                              Chưa có voucher nào.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                  <Pager page={page} onChange={setPageNum} />
                </React.Fragment>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tạo voucher</h5>
              <FormGroup>
                <Label>Mã voucher</Label>
                <Input
                  value={form.code}
                  onChange={e => setForm({ ...form, code: e.target.value })}
                  placeholder="VD: TET2026"
                />
              </FormGroup>
              <FormGroup>
                <Label>Loại ưu đãi</Label>
                <Input
                  type="select"
                  value={form.discountKind}
                  onChange={e => setForm({ ...form, discountKind: e.target.value })}
                >
                  <option value="percent">Giảm theo %</option>
                  <option value="fixed">Giảm số tiền cố định</option>
                </Input>
              </FormGroup>
              {form.discountKind === "percent" ? (
                <FormGroup>
                  <Label>% giảm</Label>
                  <Input
                    type="number"
                    value={form.percentOff}
                    onChange={e => setForm({ ...form, percentOff: e.target.value })}
                  />
                </FormGroup>
              ) : (
                <FormGroup>
                  <Label>Số tiền giảm (VNĐ)</Label>
                  <Input
                    type="number"
                    value={form.fixedOff}
                    onChange={e => setForm({ ...form, fixedOff: e.target.value })}
                  />
                </FormGroup>
              )}
              <FormGroup>
                <Label>Tổng lượt dùng tối đa</Label>
                <Input
                  type="number"
                  value={form.maxUses}
                  onChange={e => setForm({ ...form, maxUses: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Đơn tối thiểu (VNĐ, trống = không yêu cầu)</Label>
                <Input
                  type="number"
                  value={form.minSubtotal}
                  onChange={e => setForm({ ...form, minSubtotal: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      createVoucher(orgId!, {
                        code: form.code,
                        discountKind: form.discountKind as Voucher["discountKind"],
                        percentOff:
                          form.discountKind === "percent"
                            ? Number(form.percentOff)
                            : undefined,
                        fixedOff:
                          form.discountKind === "fixed"
                            ? Number(form.fixedOff)
                            : undefined,
                        maxUses: Number(form.maxUses),
                        minSubtotal: form.minSubtotal
                          ? Number(form.minSubtotal)
                          : undefined,
                      }),
                    "Đã tạo voucher."
                  )
                }
              >
                Tạo voucher
              </Button>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Ghi nhận đổi voucher (redeem)</h5>
              <FormGroup>
                <Label>Mã voucher</Label>
                <Input
                  value={redeem.code}
                  onChange={e => setRedeem({ ...redeem, code: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Đơn tham chiếu</Label>
                <Input
                  value={redeem.orderReference}
                  onChange={e =>
                    setRedeem({ ...redeem, orderReference: e.target.value })
                  }
                />
              </FormGroup>
              <FormGroup>
                <Label>Số tiền đã giảm (VNĐ)</Label>
                <Input
                  type="number"
                  value={redeem.discount}
                  onChange={e => setRedeem({ ...redeem, discount: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      redeemVoucher(orgId!, {
                        code: redeem.code,
                        orderReference: redeem.orderReference,
                        discount: Number(redeem.discount),
                      }),
                    "Đã ghi nhận lượt đổi voucher — xem nhật ký ở mục Đổi voucher."
                  )
                }
              >
                Ghi nhận đổi
              </Button>
              <p className="text-muted fs-12 mt-3 mb-0">
                Redeem kiểm tra giới hạn tổng lượt và lượt/khách ở backend; vượt
                giới hạn sẽ bị từ chối.
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const EvaluateView = () => {
  const orgId = useOrgId(marketingOrgId);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PromotionEvaluation | null>(null);
  const [form, setForm] = useState({
    lines: "DT-XIAOMI-14:1:19990000",
    channel: "pos",
    paymentMethod: "cash",
    voucherCode: "",
  });
  const [usage, setUsage] = useState({ orderReference: "" });
  const [usageDone, setUsageDone] = useState<string | null>(null);

  const run = async () => {
    if (!orgId) return;
    const lines = form.lines
      .split("\n")
      .map(l => l.trim())
      .filter(Boolean)
      .map(l => {
        const [sku, quantity, unitPrice] = l.split(":");
        return {
          sku: (sku ?? "").trim(),
          quantity: Number(quantity ?? 0),
          unitPrice: Number(unitPrice ?? 0),
        };
      });
    setBusy(true);
    setError(null);
    try {
      setResult(
        await evaluatePromotions(orgId, {
          lines,
          channel: form.channel || undefined,
          paymentMethod: form.paymentMethod || undefined,
          voucherCode: form.voucherCode || undefined,
        })
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {usageDone && <SuccessNotice message={usageDone} />}
      <Row>
        <Col xl={6}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Thử đánh giá khuyến mãi</h5>
              <FormGroup>
                <Label>Giỏ hàng (mỗi dòng: SKU:số lượng:đơn giá)</Label>
                <Input
                  type="textarea"
                  rows={4}
                  value={form.lines}
                  onChange={e => setForm({ ...form, lines: e.target.value })}
                />
              </FormGroup>
              <Row>
                <Col md={4}>
                  <FormGroup>
                    <Label>Kênh</Label>
                    <Input
                      value={form.channel}
                      onChange={e => setForm({ ...form, channel: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={4}>
                  <FormGroup>
                    <Label>Thanh toán</Label>
                    <Input
                      value={form.paymentMethod}
                      onChange={e =>
                        setForm({ ...form, paymentMethod: e.target.value })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={4}>
                  <FormGroup>
                    <Label>Mã voucher</Label>
                    <Input
                      value={form.voucherCode}
                      onChange={e =>
                        setForm({ ...form, voucherCode: e.target.value })
                      }
                    />
                  </FormGroup>
                </Col>
              </Row>
              <Button color="primary" disabled={busy} onClick={() => void run()}>
                Đánh giá
              </Button>
              <p className="text-muted fs-12 mt-3 mb-0">
                Đây là đúng engine mà POS và B2B gọi khi chốt đơn: thứ tự ưu
                tiên, cộng dồn (stackable) và trần ngân sách được áp dụng giống
                hệt lúc bán thật. Đánh giá không ghi nhận chi tiêu.
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={6}>
          {result && (
            <Card>
              <CardBody>
                <h5 className="card-title mb-3">Kết quả đánh giá</h5>
                <Table size="sm" className="align-middle">
                  <tbody>
                    <tr>
                      <td>Tạm tính</td>
                      <td className="text-end fw-medium">{fmtVnd(result.subtotal)}</td>
                    </tr>
                    {result.discounts.map((d, i) => (
                      <tr key={i}>
                        <td>
                          − {d.campaignName}
                          {d.voucherCode && ` (voucher ${d.voucherCode})`}
                          <span className="text-muted"> · {d.ruleKind}</span>
                        </td>
                        <td className="text-end text-success">
                          −{fmtVnd(d.amount)}
                        </td>
                      </tr>
                    ))}
                    {result.gifts.map((g, i) => (
                      <tr key={`g${i}`}>
                        <td>Quà tặng: {g.sku} ×{g.quantity}</td>
                        <td className="text-end">—</td>
                      </tr>
                    ))}
                    <tr>
                      <td>Tổng giảm</td>
                      <td className="text-end fw-medium">
                        {fmtVnd(result.totalDiscount)}
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Khách phải trả</strong>
                      </td>
                      <td className="text-end">
                        <strong>{fmtVnd(result.payable)}</strong>
                      </td>
                    </tr>
                  </tbody>
                </Table>
                {result.discounts.length > 0 && (
                  <React.Fragment>
                    <FormGroup>
                      <Label>Ghi nhận chi tiêu cho đơn (record-usage)</Label>
                      <Input
                        placeholder="Mã đơn tham chiếu, VD: POS-2026-000123"
                        value={usage.orderReference}
                        onChange={e =>
                          setUsage({ orderReference: e.target.value })
                        }
                      />
                    </FormGroup>
                    <Button
                      size="sm"
                      color="primary"
                      disabled={busy || !usage.orderReference}
                      onClick={async () => {
                        setBusy(true);
                        setError(null);
                        try {
                          await recordUsage(orgId!, {
                            orderReference: usage.orderReference,
                            usages: result.discounts.map(d => ({
                              campaignId: d.campaignId,
                              amount: d.amount,
                            })),
                          });
                          setUsageDone(
                            `Đã ghi nhận chi tiêu ngân sách cho đơn ${usage.orderReference}.`
                          );
                        } catch (e) {
                          setError(errText(e));
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Ghi nhận vào ngân sách
                    </Button>
                  </React.Fragment>
                )}
              </CardBody>
            </Card>
          )}
        </Col>
      </Row>
    </React.Fragment>
  );
};

const FlashSalesView = () => {
  const orgId = useOrgId(marketingOrgId);
  const [campaigns, setCampaigns] = useState<PromoCampaign[]>([]);
  const [campaignId, setCampaignId] = useState("");
  const [items, setItems] = useState<PageResult<FlashSaleItem> | null>(null);
  const [reservations, setReservations] =
    useState<PageResult<FlashReservation> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ sku: "", campaignPrice: "", quota: "50" });
  const [reserve, setReserve] = useState({ quantity: "1", orderReference: "" });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const camps = await listCampaigns(orgId, { type: "flash-sale" }, 1, 100);
      setCampaigns(camps.items);
      const activeId = campaignId || camps.items[0]?.id || "";
      if (activeId) {
        setCampaignId(activeId);
        setItems(await listFlashItems(orgId, activeId, 1, 20));
      }
      setReservations(await listReservations(orgId, {}, 1, 20));
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, campaignId]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await fn();
      setSuccess(message);
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3">
                <h5 className="card-title mb-0 flex-grow-1">Mặt hàng flash sale</h5>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 260 }}
                  value={campaignId}
                  onChange={e => setCampaignId(e.target.value)}
                >
                  {campaigns.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Input>
              </div>
              {!items ? (
                <Spinner size="sm" />
              ) : (
                <div className="table-responsive">
                  <Table className="align-middle mb-0" hover>
                    <thead>
                      <tr>
                        <th>SKU</th>
                        <th>Giá flash</th>
                        <th>Hạn mức</th>
                        <th>Đang giữ</th>
                        <th>Đã bán</th>
                        <th style={{ width: 250 }}>Giữ chỗ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.items.map(item => (
                        <tr key={item.id}>
                          <td className="fw-medium">{item.sku}</td>
                          <td>{fmtVnd(item.campaignPrice)}</td>
                          <td>{fmtNum(item.quota)}</td>
                          <td>{fmtNum(item.reserved)}</td>
                          <td>
                            {fmtNum(item.sold)}
                            {item.soldOutNotified && (
                              <Badge color="danger" className="ms-1">
                                Hết hàng
                              </Badge>
                            )}
                          </td>
                          <td>
                            <div className="d-flex gap-1">
                              <Input
                                type="number"
                                bsSize="sm"
                                style={{ width: 70 }}
                                value={reserve.quantity}
                                onChange={e =>
                                  setReserve({ ...reserve, quantity: e.target.value })
                                }
                              />
                              <Input
                                bsSize="sm"
                                placeholder="Mã đơn"
                                value={reserve.orderReference}
                                onChange={e =>
                                  setReserve({
                                    ...reserve,
                                    orderReference: e.target.value,
                                  })
                                }
                              />
                              <Button
                                size="sm"
                                color="primary"
                                disabled={busy}
                                onClick={() =>
                                  void act(
                                    () =>
                                      reserveFlashItem(orgId!, item.id, {
                                        quantity: Number(reserve.quantity),
                                        orderReference: reserve.orderReference,
                                      }),
                                    `Đã giữ ${reserve.quantity} suất cho đơn ${reserve.orderReference}.`
                                  )
                                }
                              >
                                Giữ
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {items.items.length === 0 && (
                        <tr>
                          <td colSpan={6} className="text-muted">
                            Chiến dịch chưa có mặt hàng flash sale nào (hoặc chưa có
                            chiến dịch flash sale).
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </Table>
                </div>
              )}
              <h6 className="mt-4">Lượt giữ chỗ (reservations)</h6>
              {!reservations ? (
                <Spinner size="sm" />
              ) : reservations.items.length === 0 ? (
                <p className="text-muted fs-13 mb-0">Chưa có lượt giữ chỗ nào.</p>
              ) : (
                <Table size="sm" className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Đơn</th>
                      <th>Số lượng</th>
                      <th>Trạng thái</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {reservations.items.map(r => (
                      <tr key={r.id}>
                        <td>{r.orderReference}</td>
                        <td>{fmtNum(r.quantity)}</td>
                        <td>
                          <Badge
                            color={
                              r.status === "confirmed"
                                ? "success"
                                : r.status === "released"
                                  ? "dark"
                                  : "warning"
                            }
                          >
                            {r.status === "confirmed"
                              ? "Đã xác nhận mua"
                              : r.status === "released"
                                ? "Đã nhả"
                                : "Đang giữ"}
                          </Badge>
                        </td>
                        <td>
                          {r.status === "reserved" && (
                            <div className="d-flex gap-1">
                              <Button
                                size="sm"
                                color="success"
                                outline
                                disabled={busy}
                                onClick={() =>
                                  void act(
                                    () => confirmReservation(orgId!, r.id),
                                    "Đã xác nhận lượt giữ — số lượng chuyển thành đã bán."
                                  )
                                }
                              >
                                Xác nhận
                              </Button>
                              <Button
                                size="sm"
                                color="danger"
                                outline
                                disabled={busy}
                                onClick={() =>
                                  void act(
                                    () => releaseReservation(orgId!, r.id),
                                    "Đã nhả lượt giữ về hạn mức."
                                  )
                                }
                              >
                                Nhả giữ
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Thêm mặt hàng vào flash sale</h5>
              <FormGroup>
                <Label>SKU</Label>
                <Input
                  value={form.sku}
                  onChange={e => setForm({ ...form, sku: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Giá flash (VNĐ)</Label>
                <Input
                  type="number"
                  value={form.campaignPrice}
                  onChange={e => setForm({ ...form, campaignPrice: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Hạn mức (quota)</Label>
                <Input
                  type="number"
                  value={form.quota}
                  onChange={e => setForm({ ...form, quota: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy || !campaignId}
                onClick={() =>
                  void act(
                    () =>
                      createFlashItem(orgId!, campaignId, {
                        sku: form.sku,
                        campaignPrice: Number(form.campaignPrice),
                        quota: Number(form.quota),
                      }),
                    "Đã thêm mặt hàng flash sale."
                  )
                }
              >
                Thêm mặt hàng
              </Button>
              <p className="text-muted fs-12 mt-3 mb-0">
                Hạn mức được giữ nguyên tử (atomic) ở backend: giữ chỗ không bao
                giờ vượt quota, kể cả khi nhiều kênh bán đồng thời.
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const CartsView = () => {
  const orgId = useOrgId(marketingOrgId);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<CartSession> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    channel: "online",
    externalCartId: "",
    customerId: "",
    lines: "TAI-NGHE-X9:1:1290000",
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(
        await listCarts(
          orgId,
          { status: (status || undefined) as CartSession["status"] | undefined },
          pageNum,
          20
        )
      );
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, status, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3">
                <h5 className="card-title mb-0 flex-grow-1">Giỏ hàng bị bỏ (abandoned carts)</h5>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 150 }}
                  value={status}
                  onChange={e => {
                    setStatus(e.target.value);
                    setPageNum(1);
                  }}
                >
                  <option value="">Mọi trạng thái</option>
                  <option value="open">Đang mở</option>
                  <option value="converted">Đã chuyển đổi</option>
                  <option value="expired">Hết hạn</option>
                </Input>
                <Button
                  size="sm"
                  color="primary"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError(null);
                    try {
                      const reminded = await runCartReminders(orgId!, {});
                      setSuccess(
                        `Đã chạy nhắc giỏ: ${reminded.length} giỏ đủ điều kiện được nhắc.`
                      );
                      await load();
                    } catch (e) {
                      setError(errText(e));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Chạy nhắc giỏ
                </Button>
              </div>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Kênh / giỏ ngoài</th>
                          <th>Dòng hàng</th>
                          <th>Tổng</th>
                          <th>Hoạt động cuối</th>
                          <th>Đã nhắc</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(c => (
                          <tr key={c.id}>
                            <td>
                              {c.channel}
                              {c.externalCartId && (
                                <div className="text-muted fs-11">{c.externalCartId}</div>
                              )}
                            </td>
                            <td className="fs-12">
                              {c.lines
                                .map(l => `${l.sku} ×${l.quantity}`)
                                .join(", ")}
                            </td>
                            <td>{fmtVnd(c.total)}</td>
                            <td>{fmtTime(c.lastActivityAt)}</td>
                            <td>
                              {c.reminderCount} lần
                              {c.lastReminderAt && (
                                <div className="text-muted fs-11">
                                  {fmtTime(c.lastReminderAt)}
                                </div>
                              )}
                            </td>
                            <td>
                              <Badge
                                color={
                                  c.status === "converted"
                                    ? "success"
                                    : c.status === "expired"
                                      ? "dark"
                                      : "warning"
                                }
                              >
                                {c.status === "converted"
                                  ? "Đã chuyển đổi"
                                  : c.status === "expired"
                                    ? "Hết hạn"
                                    : "Đang mở"}
                              </Badge>
                              {c.convertedOrderReference && (
                                <div className="text-muted fs-11">
                                  → {c.convertedOrderReference}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={6} className="text-muted">
                              Chưa có giỏ nào được ghi nhận.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                  <Pager page={page} onChange={setPageNum} />
                </React.Fragment>
              )}
              <p className="text-muted fs-12 mt-3 mb-0">
                Nhắc giỏ có giới hạn: số lần tối đa, khoảng cách tối thiểu giữa
                hai lần nhắc và chỉ nhắc giỏ đã &quot;nguội&quot; đủ lâu — cấu
                hình qua API run-reminders.
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Ghi nhận hoạt động giỏ (từ kênh bán)</h5>
              <FormGroup>
                <Label>Kênh</Label>
                <Input
                  value={form.channel}
                  onChange={e => setForm({ ...form, channel: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>ID giỏ ở kênh ngoài</Label>
                <Input
                  value={form.externalCartId}
                  onChange={e => setForm({ ...form, externalCartId: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>ID khách hàng (tuỳ chọn)</Label>
                <Input
                  value={form.customerId}
                  onChange={e => setForm({ ...form, customerId: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Dòng hàng (mỗi dòng: SKU:số lượng:đơn giá)</Label>
                <Input
                  type="textarea"
                  rows={3}
                  value={form.lines}
                  onChange={e => setForm({ ...form, lines: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  setSuccess(null);
                  try {
                    await recordCartActivity(orgId!, {
                      channel: form.channel,
                      externalCartId: form.externalCartId || undefined,
                      customerId: form.customerId || undefined,
                      lines: form.lines
                        .split("\n")
                        .map(l => l.trim())
                        .filter(Boolean)
                        .map(l => {
                          const [sku, quantity, unitPrice] = l.split(":");
                          return {
                            sku: (sku ?? "").trim(),
                            quantity: Number(quantity ?? 0),
                            unitPrice: Number(unitPrice ?? 0),
                          };
                        }),
                    });
                    setSuccess("Đã ghi nhận hoạt động giỏ.");
                    await load();
                  } catch (e) {
                    setError(errText(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Ghi nhận
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const RedemptionsView = () => {
  const orgId = useOrgId(marketingOrgId);
  const [page, setPage] = useState<PageResult<VoucherRedemption> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const [redemptions, voucherPage] = await Promise.all([
        listRedemptions(orgId, {}, pageNum, 20),
        listVouchers(orgId, {}, 1, 100),
      ]);
      setPage(redemptions);
      setVouchers(voucherPage.items);
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Nhật ký đổi voucher</h5>
          {!page ? (
            <Spinner size="sm" />
          ) : (
            <React.Fragment>
              <div className="table-responsive">
                <Table className="align-middle mb-0" hover>
                  <thead>
                    <tr>
                      <th>Voucher</th>
                      <th>Khách hàng</th>
                      <th>Đơn tham chiếu</th>
                      <th>Số tiền giảm</th>
                      <th>Thời điểm</th>
                    </tr>
                  </thead>
                  <tbody>
                    {page.items.map(r => (
                      <tr key={r.id}>
                        <td className="fw-medium font-monospace">
                          {vouchers.find(v => v.id === r.voucherId)?.code ??
                            r.voucherId.slice(0, 8)}
                        </td>
                        <td>
                          {r.customerId ? r.customerId.slice(0, 8) + "…" : "Khách lẻ"}
                        </td>
                        <td>{r.orderReference}</td>
                        <td>{fmtVnd(r.discount)}</td>
                        <td>{fmtTime(r.redeemedAt)}</td>
                      </tr>
                    ))}
                    {page.items.length === 0 && (
                      <tr>
                        <td colSpan={5} className="text-muted">
                          Chưa có lượt đổi voucher nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              </div>
              <Pager page={page} onChange={setPageNum} />
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const MarketingSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    campaigns: "Chiến dịch khuyến mãi",
    vouchers: "Voucher / mã giảm giá",
    evaluate: "Đánh giá khuyến mãi",
    "flash-sales": "Flash sale",
    carts: "Giỏ hàng bị bỏ",
    redemptions: "Nhật ký đổi voucher",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? "Marketing tự động"}
          pageTitle="Tăng trưởng · Marketing"
        />
        {section === "campaigns" && <CampaignsView />}
        {section === "vouchers" && <VouchersView />}
        {section === "evaluate" && <EvaluateView />}
        {section === "flash-sales" && <FlashSalesView />}
        {section === "carts" && <CartsView />}
        {section === "redemptions" && <RedemptionsView />}
      </div>
    </div>
  );
};

export default MarketingSection;
