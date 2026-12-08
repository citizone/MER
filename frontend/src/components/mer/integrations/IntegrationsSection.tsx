"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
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
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  cancelEInvoice,
  createBatch,
  createPayment,
  createProvider,
  createRegister,
  draftEInvoice,
  failPayment,
  getEInvoiceByNumber,
  integrationsOrgId,
  issueEInvoice,
  listBatches,
  listEInvoices,
  listPayments,
  listProviders,
  listRegisters,
  reconcilePayments,
  refundPayment,
  replaceEInvoice,
  retryBatch,
  settlePayment,
  updateProvider,
  type CashRegister,
  type CashRegisterBatch,
  type EInvoice,
  type PaymentTransaction,
  type ProviderConfig,
  type ReconciliationReport,
} from "@/lib/mer/integrations";

// ─────────────────────────────────────────────────────────────────────────────
// integrations-invoicing admin screens (frontend Phase 5 — completes
// FE-09 with Phase 3's accounting + finance-receivables).
// Submenus: payments / einvoices / cash-registers / providers.
// ─────────────────────────────────────────────────────────────────────────────

const PAYMENT_BADGE: Record<PaymentTransaction["status"], string> = {
  pending: "secondary",
  succeeded: "success",
  failed: "danger",
  refunded: "info",
};

const PAYMENT_LABEL: Record<PaymentTransaction["status"], string> = {
  pending: "Đang chờ",
  succeeded: "Thành công",
  failed: "Thất bại",
  refunded: "Đã hoàn tiền",
};

const PaymentsView = () => {
  const orgId = useOrgId(integrationsOrgId);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<PaymentTransaction> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refunds, setRefunds] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    provider: "vnpay",
    method: "qr",
    amount: "",
    providerReference: "",
    referenceId: "",
  });
  const [recon, setRecon] = useState({ provider: "vnpay", lines: "" });
  const [report, setReport] = useState<ReconciliationReport | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(
        await listPayments(
          orgId,
          { status: (status || undefined) as PaymentTransaction["status"] | undefined },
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

  const runReconcile = async () => {
    if (!orgId) return;
    const lines = recon.lines
      .split("\n")
      .map(l => l.trim())
      .filter(Boolean)
      .map(l => {
        const [providerReference, amount] = l.split(":");
        return {
          providerReference: (providerReference ?? "").trim(),
          amount: Number(amount ?? 0),
        };
      });
    setBusy(true);
    setError(null);
    try {
      setReport(await reconcilePayments(orgId, { provider: recon.provider, lines }));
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
                <h5 className="card-title mb-0 flex-grow-1">Giao dịch thanh toán</h5>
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
                  {Object.entries(PAYMENT_LABEL).map(([value, label]) => (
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
                          <th>Số GD</th>
                          <th>Cổng / phương thức</th>
                          <th>Số tiền</th>
                          <th>Tham chiếu cổng</th>
                          <th>Trạng thái</th>
                          <th style={{ width: 280 }}>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(p => (
                          <tr key={p.id}>
                            <td className="fw-medium">{p.number}</td>
                            <td>
                              {p.provider} · {p.method}
                              {p.referenceId && (
                                <div className="text-muted fs-11">
                                  {p.referenceType ?? "đơn"}: {p.referenceId}
                                </div>
                              )}
                            </td>
                            <td>
                              {fmtVnd(p.amount)}
                              {p.refundedAmount > 0 && (
                                <div className="text-info fs-11">
                                  Đã hoàn {fmtVnd(p.refundedAmount)}
                                </div>
                              )}
                            </td>
                            <td className="font-monospace fs-12">{p.providerReference}</td>
                            <td>
                              <Badge color={PAYMENT_BADGE[p.status]}>
                                {PAYMENT_LABEL[p.status]}
                              </Badge>
                              {p.failureReason && (
                                <div className="text-danger fs-11">{p.failureReason}</div>
                              )}
                            </td>
                            <td>
                              <div className="d-flex flex-wrap gap-1 align-items-center">
                                {p.status === "pending" && (
                                  <React.Fragment>
                                    <Button
                                      size="sm"
                                      color="success"
                                      outline
                                      disabled={busy}
                                      onClick={() =>
                                        void act(
                                          () => settlePayment(orgId!, p.id),
                                          `Giao dịch ${p.number} đã quyết toán.`
                                        )
                                      }
                                    >
                                      Quyết toán
                                    </Button>
                                    <Button
                                      size="sm"
                                      color="danger"
                                      outline
                                      disabled={busy}
                                      onClick={() =>
                                        void act(
                                          () =>
                                            failPayment(
                                              orgId!,
                                              p.id,
                                              "Cổng từ chối giao dịch"
                                            ),
                                          `Đã đánh dấu thất bại: ${p.number}.`
                                        )
                                      }
                                    >
                                      Báo lỗi
                                    </Button>
                                  </React.Fragment>
                                )}
                                {p.status === "succeeded" && (
                                  <React.Fragment>
                                    <Input
                                      type="number"
                                      bsSize="sm"
                                      style={{ width: 120 }}
                                      placeholder="Số tiền hoàn"
                                      value={refunds[p.id] ?? ""}
                                      onChange={e =>
                                        setRefunds({ ...refunds, [p.id]: e.target.value })
                                      }
                                    />
                                    <Button
                                      size="sm"
                                      color="info"
                                      outline
                                      disabled={busy}
                                      onClick={() =>
                                        void act(
                                          () =>
                                            refundPayment(
                                              orgId!,
                                              p.id,
                                              Number(refunds[p.id] ?? 0)
                                            ),
                                          `Đã hoàn tiền cho giao dịch ${p.number}.`
                                        )
                                      }
                                    >
                                      Hoàn tiền
                                    </Button>
                                  </React.Fragment>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={6} className="text-muted">
                              Chưa có giao dịch nào.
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
              <h5 className="card-title mb-3">Ghi giao dịch mới (từ cổng)</h5>
              <Row>
                <Col md={6}>
                  <FormGroup>
                    <Label>Cổng</Label>
                    <Input
                      value={form.provider}
                      onChange={e => setForm({ ...form, provider: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label>Phương thức</Label>
                    <Input
                      type="select"
                      value={form.method}
                      onChange={e => setForm({ ...form, method: e.target.value })}
                    >
                      <option value="card">Thẻ</option>
                      <option value="qr">QR</option>
                      <option value="wallet">Ví điện tử</option>
                      <option value="bank-transfer">Chuyển khoản</option>
                    </Input>
                  </FormGroup>
                </Col>
              </Row>
              <FormGroup>
                <Label>Số tiền (VNĐ)</Label>
                <Input
                  type="number"
                  value={form.amount}
                  onChange={e => setForm({ ...form, amount: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Mã tham chiếu của cổng</Label>
                <Input
                  value={form.providerReference}
                  onChange={e =>
                    setForm({ ...form, providerReference: e.target.value })
                  }
                />
              </FormGroup>
              <FormGroup>
                <Label>Mã đơn liên quan (tuỳ chọn)</Label>
                <Input
                  value={form.referenceId}
                  onChange={e => setForm({ ...form, referenceId: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      createPayment(orgId!, {
                        provider: form.provider,
                        method: form.method as PaymentTransaction["method"],
                        amount: Number(form.amount),
                        providerReference: form.providerReference,
                        referenceType: form.referenceId ? "pos-order" : undefined,
                        referenceId: form.referenceId || undefined,
                      }),
                    "Đã ghi giao dịch (trạng thái đang chờ quyết toán)."
                  )
                }
              >
                Ghi giao dịch
              </Button>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Đối soát sao kê cổng</h5>
              <FormGroup>
                <Label>Cổng</Label>
                <Input
                  value={recon.provider}
                  onChange={e => setRecon({ ...recon, provider: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Dòng sao kê (mỗi dòng: mã tham chiếu:số tiền)</Label>
                <Input
                  type="textarea"
                  rows={4}
                  value={recon.lines}
                  onChange={e => setRecon({ ...recon, lines: e.target.value })}
                  placeholder="VNP-1412009912:2590000"
                />
              </FormGroup>
              <Button color="primary" disabled={busy} onClick={() => void runReconcile()}>
                Đối soát
              </Button>
              {report && (
                <div className="mt-3 fs-13">
                  <p className="mb-1">
                    Khớp: <strong>{report.matched}</strong> · Có ở sao kê, thiếu ở
                    hệ thống: <strong>{report.missingInSystem.length}</strong> · Có
                    ở hệ thống, thiếu ở sao kê:{" "}
                    <strong>{report.missingAtProvider.length}</strong> · Lệch số
                    tiền: <strong>{report.amountMismatches.length}</strong>
                  </p>
                  {report.amountMismatches.map(m => (
                    <p key={m.providerReference} className="text-danger mb-1">
                      {m.providerReference}: hệ thống {fmtVnd(m.systemAmount)} ≠
                      cổng {fmtVnd(m.providerAmount)}
                    </p>
                  ))}
                  <p className="text-muted fs-12 mb-0">
                    Đối soát chỉ báo cáo chênh lệch — không tự ghi bút toán điều
                    chỉnh; kế toán xử lý thủ công theo báo cáo này.
                  </p>
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const EINVOICE_BADGE: Record<EInvoice["status"], string> = {
  draft: "secondary",
  issued: "success",
  cancelled: "dark",
  replaced: "info",
};

const EINVOICE_LABEL: Record<EInvoice["status"], string> = {
  draft: "Nháp",
  issued: "Đã phát hành",
  cancelled: "Đã huỷ",
  replaced: "Đã bị thay thế",
};

const EInvoicesView = () => {
  const orgId = useOrgId(integrationsOrgId);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<EInvoice> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    sourceType: "pos-order",
    sourceId: "",
    buyerName: "",
    buyerTaxCode: "",
    subtotal: "",
    vatAmount: "",
  });
  const [lookupNumber, setLookupNumber] = useState("");
  const [lookedUp, setLookedUp] = useState<EInvoice | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(
        await listEInvoices(
          orgId,
          { status: (status || undefined) as EInvoice["status"] | undefined },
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
                <h5 className="card-title mb-0 flex-grow-1">Hoá đơn điện tử</h5>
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
                  {Object.entries(EINVOICE_LABEL).map(([value, label]) => (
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
                          <th>Số hoá đơn</th>
                          <th>Nguồn</th>
                          <th>Người mua</th>
                          <th>Tổng tiền</th>
                          <th>Nhà cung cấp</th>
                          <th>Trạng thái</th>
                          <th style={{ width: 220 }}>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(inv => (
                          <tr key={inv.id}>
                            <td className="fw-medium">
                              {inv.invoiceNumber ?? "(nháp)"}
                              <div className="text-muted fs-11">
                                Ký hiệu {inv.series}
                              </div>
                            </td>
                            <td>
                              {inv.sourceType}
                              <div className="text-muted fs-11">{inv.sourceId}</div>
                            </td>
                            <td>
                              {inv.buyerName ?? "—"}
                              {inv.buyerTaxCode && (
                                <div className="text-muted fs-11">
                                  MST {inv.buyerTaxCode}
                                </div>
                              )}
                            </td>
                            <td>
                              {fmtVnd(inv.total)}
                              <div className="text-muted fs-11">
                                trước thuế {fmtVnd(inv.subtotal)} + VAT{" "}
                                {fmtVnd(inv.vatAmount)}
                              </div>
                            </td>
                            <td>
                              {inv.provider}
                              {inv.providerInvoiceId && (
                                <div className="text-muted fs-11">
                                  {inv.providerInvoiceId}
                                </div>
                              )}
                            </td>
                            <td>
                              <Badge color={EINVOICE_BADGE[inv.status]}>
                                {EINVOICE_LABEL[inv.status]}
                              </Badge>
                              {inv.issuedAt && (
                                <div className="text-muted fs-11">
                                  {fmtTime(inv.issuedAt)}
                                </div>
                              )}
                            </td>
                            <td>
                              <div className="d-flex flex-wrap gap-1">
                                {inv.status === "draft" && (
                                  <Button
                                    size="sm"
                                    color="success"
                                    outline
                                    disabled={busy}
                                    onClick={() =>
                                      void act(
                                        () => issueEInvoice(orgId!, inv.id),
                                        "Đã phát hành hoá đơn qua nhà cung cấp."
                                      )
                                    }
                                  >
                                    Phát hành
                                  </Button>
                                )}
                                {inv.status === "issued" && (
                                  <React.Fragment>
                                    <Button
                                      size="sm"
                                      color="info"
                                      outline
                                      disabled={busy}
                                      onClick={() =>
                                        void act(
                                          () => replaceEInvoice(orgId!, inv.id),
                                          "Đã tạo hoá đơn thay thế (bản nháp) — phát hành bản mới để hoàn tất."
                                        )
                                      }
                                    >
                                      Thay thế
                                    </Button>
                                    <Button
                                      size="sm"
                                      color="danger"
                                      outline
                                      disabled={busy}
                                      onClick={() =>
                                        void act(
                                          () => cancelEInvoice(orgId!, inv.id),
                                          "Đã huỷ hoá đơn."
                                        )
                                      }
                                    >
                                      Huỷ
                                    </Button>
                                  </React.Fragment>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={7} className="text-muted">
                              Chưa có hoá đơn điện tử nào.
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
              <h5 className="card-title mb-3">Lập nháp từ chứng từ bán</h5>
              <FormGroup>
                <Label>Loại nguồn</Label>
                <Input
                  type="select"
                  value={form.sourceType}
                  onChange={e => setForm({ ...form, sourceType: e.target.value })}
                >
                  <option value="pos-order">Đơn POS</option>
                  <option value="b2b-invoice">Hoá đơn B2B</option>
                  <option value="finance-document">Chứng từ tài chính</option>
                </Input>
              </FormGroup>
              <FormGroup>
                <Label>Mã chứng từ nguồn</Label>
                <Input
                  value={form.sourceId}
                  onChange={e => setForm({ ...form, sourceId: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Tên người mua</Label>
                <Input
                  value={form.buyerName}
                  onChange={e => setForm({ ...form, buyerName: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Mã số thuế người mua</Label>
                <Input
                  value={form.buyerTaxCode}
                  onChange={e => setForm({ ...form, buyerTaxCode: e.target.value })}
                />
              </FormGroup>
              <Row>
                <Col md={6}>
                  <FormGroup>
                    <Label>Tiền trước thuế (trống = lấy từ nguồn)</Label>
                    <Input
                      type="number"
                      value={form.subtotal}
                      onChange={e => setForm({ ...form, subtotal: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label>Tiền VAT</Label>
                    <Input
                      type="number"
                      value={form.vatAmount}
                      onChange={e => setForm({ ...form, vatAmount: e.target.value })}
                    />
                  </FormGroup>
                </Col>
              </Row>
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      draftEInvoice(orgId!, {
                        sourceType: form.sourceType as EInvoice["sourceType"],
                        sourceId: form.sourceId,
                        buyerName: form.buyerName || undefined,
                        buyerTaxCode: form.buyerTaxCode || undefined,
                        subtotal: form.subtotal ? Number(form.subtotal) : undefined,
                        vatAmount: form.vatAmount ? Number(form.vatAmount) : undefined,
                      }),
                    "Đã lập nháp hoá đơn điện tử."
                  )
                }
              >
                Lập nháp
              </Button>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tra cứu theo số hoá đơn</h5>
              <div className="d-flex gap-2">
                <Input
                  value={lookupNumber}
                  onChange={e => setLookupNumber(e.target.value)}
                  placeholder="VD: 0000123"
                />
                <Button
                  color="primary"
                  disabled={busy || !lookupNumber}
                  onClick={async () => {
                    setBusy(true);
                    setError(null);
                    try {
                      setLookedUp(await getEInvoiceByNumber(orgId!, lookupNumber));
                    } catch (e) {
                      setError(errText(e));
                      setLookedUp(null);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Tra cứu
                </Button>
              </div>
              {lookedUp && (
                <p className="fs-13 mt-3 mb-0">
                  Hoá đơn <strong>{lookedUp.invoiceNumber}</strong> (ký hiệu{" "}
                  {lookedUp.series}) — {EINVOICE_LABEL[lookedUp.status]}, tổng{" "}
                  {fmtVnd(lookedUp.total)}, nguồn {lookedUp.sourceType}{" "}
                  {lookedUp.sourceId}.
                </p>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const CashRegistersView = () => {
  const orgId = useOrgId(integrationsOrgId);
  const [registers, setRegisters] = useState<CashRegister[]>([]);
  const [registerId, setRegisterId] = useState("");
  const [batches, setBatches] = useState<PageResult<CashRegisterBatch> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ code: "", name: "", warehouseId: "" });
  const [period, setPeriod] = useState({ periodStart: "", periodEnd: "" });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const regs = await listRegisters(orgId, 1, 100);
      setRegisters(regs.items);
      const activeId = registerId || regs.items[0]?.id || "";
      if (activeId) {
        setRegisterId(activeId);
        setBatches(await listBatches(orgId, activeId, 1, 20));
      }
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, registerId]);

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
                <h5 className="card-title mb-0 flex-grow-1">
                  Máy tính tiền & lô truyền dữ liệu thuế
                </h5>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 260 }}
                  value={registerId}
                  onChange={e => setRegisterId(e.target.value)}
                >
                  {registers.map(r => (
                    <option key={r.id} value={r.id}>
                      {r.code} — {r.name}
                    </option>
                  ))}
                </Input>
              </div>
              {registers.length === 0 ? (
                <p className="text-muted">Chưa đăng ký máy tính tiền nào.</p>
              ) : (
                <React.Fragment>
                  <p className="fs-13">
                    {registers
                      .filter(r => r.id === registerId)
                      .map(r => (
                        <span key={r.id}>
                          Kho: {r.warehouseId.slice(0, 8)}… · Nhà cung cấp{" "}
                          {r.provider} · Ký hiệu {r.series} ·{" "}
                          <Badge color={r.status === "active" ? "success" : "secondary"}>
                            {r.status === "active" ? "Đang hoạt động" : "Ngừng"}
                          </Badge>
                        </span>
                      ))}
                  </p>
                  <h6>Lô dữ liệu đã truyền</h6>
                  {!batches ? (
                    <Spinner size="sm" />
                  ) : batches.items.length === 0 ? (
                    <p className="text-muted fs-13">Chưa có lô nào cho máy này.</p>
                  ) : (
                    <div className="table-responsive">
                      <Table size="sm" className="align-middle mb-0">
                        <thead>
                          <tr>
                            <th>Số lô</th>
                            <th>Kỳ</th>
                            <th>Số đơn</th>
                            <th>Tổng tiền</th>
                            <th>Trạng thái</th>
                            <th></th>
                          </tr>
                        </thead>
                        <tbody>
                          {batches.items.map(b => (
                            <tr key={b.id}>
                              <td className="fw-medium">{b.number}</td>
                              <td>
                                {b.periodStart} → {b.periodEnd}
                              </td>
                              <td>{b.orderCount}</td>
                              <td>{fmtVnd(b.total)}</td>
                              <td>
                                <Badge
                                  color={b.status === "transmitted" ? "success" : "danger"}
                                >
                                  {b.status === "transmitted" ? "Đã truyền" : "Lỗi truyền"}
                                </Badge>
                                <div className="text-muted fs-11">
                                  {b.attempts} lần thử
                                  {b.providerReference && ` · ${b.providerReference}`}
                                  {b.lastError && (
                                    <span className="text-danger"> · {b.lastError}</span>
                                  )}
                                </div>
                              </td>
                              <td>
                                {b.status === "failed" && (
                                  <Button
                                    size="sm"
                                    color="warning"
                                    outline
                                    disabled={busy}
                                    onClick={() =>
                                      void act(
                                        () => retryBatch(orgId!, b.id),
                                        `Đã truyền lại lô ${b.number}.`
                                      )
                                    }
                                  >
                                    Truyền lại
                                  </Button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </div>
                  )}
                  <h6 className="mt-4">Tạo lô theo kỳ</h6>
                  <div className="d-flex gap-2 align-items-end">
                    <div>
                      <Label>Từ ngày</Label>
                      <Input
                        type="date"
                        value={period.periodStart}
                        onChange={e =>
                          setPeriod({ ...period, periodStart: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label>Đến ngày</Label>
                      <Input
                        type="date"
                        value={period.periodEnd}
                        onChange={e => setPeriod({ ...period, periodEnd: e.target.value })}
                      />
                    </div>
                    <Button
                      color="primary"
                      disabled={busy || !registerId}
                      onClick={() =>
                        void act(
                          () => createBatch(orgId!, registerId, period),
                          "Đã tạo và truyền lô dữ liệu của kỳ."
                        )
                      }
                    >
                      Tạo & truyền lô
                    </Button>
                  </div>
                </React.Fragment>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Đăng ký máy tính tiền</h5>
              <FormGroup>
                <Label>Mã máy</Label>
                <Input
                  value={form.code}
                  onChange={e => setForm({ ...form, code: e.target.value })}
                  placeholder="VD: CR-02"
                />
              </FormGroup>
              <FormGroup>
                <Label>Tên máy</Label>
                <Input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>ID kho/điểm bán</Label>
                <Input
                  value={form.warehouseId}
                  onChange={e => setForm({ ...form, warehouseId: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      createRegister(orgId!, {
                        code: form.code,
                        name: form.name,
                        warehouseId: form.warehouseId,
                      }),
                    "Đã đăng ký máy tính tiền."
                  )
                }
              >
                Đăng ký máy
              </Button>
              <p className="text-muted fs-12 mt-3 mb-0">
                Mỗi lô tổng hợp toàn bộ hoá đơn bán lẻ của kỳ từ POS; truyền lỗi
                được giữ lại với lý do và số lần thử để truyền lại, không mất dữ
                liệu.
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const ProvidersView = () => {
  const orgId = useOrgId(integrationsOrgId);
  const [page, setPage] = useState<PageResult<ProviderConfig> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    kind: "payment",
    provider: "",
    displayName: "",
    settings: "{}",
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(await listProviders(orgId, {}, pageNum, 20));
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
      <Alert color="warning">
        Màn hình này chỉ lưu <strong>thiết lập không nhạy cảm</strong> của nhà
        cung cấp (mã điểm bán, ký hiệu hoá đơn…). Khoá API/mật khẩu thuộc kho
        bí mật của nền tảng (platform secret store) — tuyệt đối không nhập vào
        đây.
      </Alert>
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Nhà cung cấp tích hợp</h5>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Loại</th>
                          <th>Nhà cung cấp</th>
                          <th>Tên hiển thị</th>
                          <th>Thiết lập</th>
                          <th>Trạng thái</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(p => (
                          <tr key={p.id}>
                            <td>
                              <Badge color={p.kind === "payment" ? "primary" : "info"}>
                                {p.kind === "payment" ? "Thanh toán" : "Hoá đơn ĐT"}
                              </Badge>
                            </td>
                            <td className="fw-medium">{p.provider}</td>
                            <td>{p.displayName}</td>
                            <td className="font-monospace fs-11">
                              {Object.keys(p.settings).length > 0
                                ? Object.entries(p.settings)
                                    .map(([k, v]) => `${k}=${String(v)}`)
                                    .join(", ")
                                : "—"}
                            </td>
                            <td>
                              <Badge color={p.active ? "success" : "secondary"}>
                                {p.active ? "Đang bật" : "Đã tắt"}
                              </Badge>
                            </td>
                            <td>
                              <Button
                                size="sm"
                                color={p.active ? "warning" : "success"}
                                outline
                                disabled={busy}
                                onClick={() =>
                                  void act(
                                    () =>
                                      updateProvider(orgId!, p.id, {
                                        active: !p.active,
                                      }),
                                    `Đã ${p.active ? "tắt" : "bật"} nhà cung cấp ${p.displayName}.`
                                  )
                                }
                              >
                                {p.active ? "Tắt" : "Bật"}
                              </Button>
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={6} className="text-muted">
                              Chưa cấu hình nhà cung cấp nào.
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
              <h5 className="card-title mb-3">Thêm nhà cung cấp</h5>
              <FormGroup>
                <Label>Loại tích hợp</Label>
                <Input
                  type="select"
                  value={form.kind}
                  onChange={e => setForm({ ...form, kind: e.target.value })}
                >
                  <option value="payment">Cổng thanh toán</option>
                  <option value="einvoice">Hoá đơn điện tử</option>
                </Input>
              </FormGroup>
              <FormGroup>
                <Label>Mã nhà cung cấp</Label>
                <Input
                  value={form.provider}
                  onChange={e => setForm({ ...form, provider: e.target.value })}
                  placeholder="VD: vnpay, momo, misa-meinvoice"
                />
              </FormGroup>
              <FormGroup>
                <Label>Tên hiển thị</Label>
                <Input
                  value={form.displayName}
                  onChange={e => setForm({ ...form, displayName: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Thiết lập (JSON, không chứa bí mật)</Label>
                <Input
                  type="textarea"
                  rows={3}
                  value={form.settings}
                  onChange={e => setForm({ ...form, settings: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() => {
                  let settings: Record<string, unknown> = {};
                  try {
                    settings = JSON.parse(form.settings) as Record<string, unknown>;
                  } catch {
                    setError("Thiết lập phải là JSON hợp lệ.");
                    return;
                  }
                  void act(
                    () =>
                      createProvider(orgId!, {
                        kind: form.kind as ProviderConfig["kind"],
                        provider: form.provider,
                        displayName: form.displayName,
                        settings,
                      }),
                    "Đã thêm nhà cung cấp."
                  );
                }}
              >
                Thêm nhà cung cấp
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const IntegrationsSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    payments: "Cổng thanh toán & đối soát",
    einvoices: "Hoá đơn điện tử",
    "cash-registers": "Máy tính tiền (kết nối thuế)",
    providers: "Nhà cung cấp tích hợp",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? "Tích hợp & hoá đơn"}
          pageTitle="Tài chính · Tích hợp & hoá đơn"
        />
        {section === "payments" && <PaymentsView />}
        {section === "einvoices" && <EInvoicesView />}
        {section === "cash-registers" && <CashRegistersView />}
        {section === "providers" && <ProvidersView />}
      </div>
    </div>
  );
};

export default IntegrationsSection;
