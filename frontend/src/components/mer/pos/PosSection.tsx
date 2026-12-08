"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  Form,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import type { PageResult } from "@/lib/mer/api";
import {
  cancelBuildOrder,
  closeShift,
  createBuyBack,
  getBuildOrder,
  getComboAvailability,
  getDisplayState,
  getOrder,
  getReceipt,
  getUpsellSuggestions,
  listBuildOrders,
  listBuyBacks,
  listOrderExchanges,
  listOrderReturns,
  listOrders,
  listShifts,
  openShift,
  posOrgId,
  type BuildOrderStatus,
  type ComboAvailability,
  type OrderDisplayState,
  type OrderReceipt,
  type PosBuildOrder,
  type PosBuyBack,
  type PosExchange,
  type PosOrder,
  type PosReturn,
  type Shift,
  type ShiftStatus,
  type UpsellSuggestion,
} from "@/lib/mer/pos";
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

// ─────────────────────────────────────────────────────────────────────────────
// pos-sales screens (frontend Phase 2, FE-07). One dispatcher per
// module, one component per submenu — the catalog-inventory pattern.
// Orders are READ-ONLY here: checkout runs on the POS terminal through
// the transactional pipeline (stock + accounting + CRM in one call);
// the admin inspects orders, receipts, returns/exchanges and the
// customer-display state. Shifts, buy-backs and build orders carry
// their management actions.
// ─────────────────────────────────────────────────────────────────────────────

const PAGE_TITLE = "POS — Bán hàng tại quầy";

const ORDER_STATUS: Record<PosOrder["status"], { label: string; color: string }> = {
  completed: { label: "Hoàn tất", color: "success" },
  "partially-returned": { label: "Trả một phần", color: "warning" },
  returned: { label: "Đã trả toàn bộ", color: "secondary" },
};

const PAYMENT_LABELS: Record<string, string> = {
  cash: "Tiền mặt",
  "bank-transfer": "Chuyển khoản",
  card: "Thẻ",
};

function OrderLinesTable({ order }: { order: PosOrder }) {
  return (
    <Table className="table-striped align-middle mb-0">
      <thead>
        <tr>
          <th>SKU</th>
          <th>Tên</th>
          <th className="text-end">SL</th>
          <th className="text-end">Đơn giá</th>
          <th className="text-end">Giảm</th>
          <th className="text-end">Thành tiền</th>
        </tr>
      </thead>
      <tbody>
        {order.lines.map((line, i) => (
          <tr key={`${line.sku}-${i}`}>
            <td>
              <code>{line.sku}</code>
              {line.lineType && line.lineType !== "goods" && (
                <Badge color="info" className="ms-2">
                  {line.lineType === "agency-collection" ? "Thu hộ" : "Dịch vụ số"}
                </Badge>
              )}
            </td>
            <td>{line.name || "—"}</td>
            <td className="text-end">{line.quantity}</td>
            <td className="text-end">{fmtVnd(line.unitPrice)}</td>
            <td className="text-end">{fmtVnd(line.discountAmount)}</td>
            <td className="text-end">{fmtVnd(line.lineTotal)}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

// ── Orders (functions, read-only) ──────────────────────────────────────────
function OrdersSection() {
  const orgId = useOrgId(posOrgId);
  const [shiftId, setShiftId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<PosOrder> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [returns, setReturns] = useState<PosReturn[]>([]);
  const [exchanges, setExchanges] = useState<PosExchange[]>([]);
  const [display, setDisplay] = useState<OrderDisplayState | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    listOrders(
      orgId,
      { shiftId: shiftId || undefined, customerId: customerId || undefined },
      page,
      20
    )
      .then(setResult)
      .catch(e => setError(errText(e, "Không tải được danh sách đơn POS.")))
      .finally(() => setLoading(false));
  }, [orgId, shiftId, customerId, page]);

  useEffect(load, [load]);

  const openDetail = (orderId: string) => {
    setSelectedId(orderId);
    setDetailError(null);
    Promise.all([
      getReceipt(orgId, orderId),
      listOrderReturns(orgId, orderId),
      listOrderExchanges(orgId, orderId),
      getDisplayState(orgId, orderId),
    ])
      .then(([r, ret, exc, disp]) => {
        setReceipt(r);
        setReturns(ret);
        setExchanges(exc);
        setDisplay(disp);
      })
      .catch(e => setDetailError(errText(e, "Không tải được chi tiết đơn.")));
  };

  const rows = result?.items ?? [];

  return (
    <React.Fragment>
      <BreadCrumb title="Đơn hàng" pageTitle={PAGE_TITLE} />
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <Input
                value={shiftId}
                onChange={e => { setShiftId(e.target.value); setPage(1); }}
                placeholder="Lọc theo mã ca (shiftId)…"
              />
            </Col>
            <Col md={3}>
              <Input
                value={customerId}
                onChange={e => { setCustomerId(e.target.value); setPage(1); }}
                placeholder="Lọc theo mã khách hàng…"
              />
            </Col>
            <Col md={2}>
              <Button color="primary" onClick={load} disabled={loading}>
                {loading ? <Spinner size="sm" /> : "Tải lại"}
              </Button>
            </Col>
            <Col md={4} className="text-muted fs-13 align-self-center">
              Màn hình chỉ đọc — thanh toán diễn ra tại quầy POS qua
              pipeline giao dịch của backend.
            </Col>
          </Row>
          <Table className="table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Mã đơn</th>
                <th>Khách hàng</th>
                <th>Thanh toán</th>
                <th>Trạng thái</th>
                <th className="text-end">Tổng tiền</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(o => (
                <tr key={o.id} className={o.id === selectedId ? "table-active" : ""}>
                  <td>{fmtTime(o.createdAt)}</td>
                  <td>
                    <code>{o.id.slice(0, 8)}…</code>
                  </td>
                  <td>
                    <code>{o.customerId.slice(0, 8)}…</code>
                  </td>
                  <td>{PAYMENT_LABELS[o.paymentMethod] || o.paymentMethod}</td>
                  <td>
                    <Badge color={ORDER_STATUS[o.status].color}>
                      {ORDER_STATUS[o.status].label}
                    </Badge>
                  </td>
                  <td className="text-end">{fmtVnd(o.total)}</td>
                  <td className="text-end">
                    <Button size="sm" color="light" onClick={() => openDetail(o.id)}>
                      Chi tiết
                    </Button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && !loading && (
                <tr>
                  <td colSpan={7} className="text-center text-muted">
                    Không có đơn nào khớp bộ lọc.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <Pager page={result} onChange={setPage} />
        </CardBody>
      </Card>

      {selectedId && (
        <Card>
          <CardBody>
            <h5 className="card-title mb-3">
              Chi tiết đơn <code>{selectedId}</code>
            </h5>
            <ErrorNotice error={detailError} />
            {receipt && (
              <React.Fragment>
                <Row className="mb-3">
                  <Col md={3}>
                    <div className="text-muted fs-13">Tạm tính</div>
                    <div className="fw-semibold">{fmtVnd(receipt.order.subtotal)}</div>
                  </Col>
                  <Col md={3}>
                    <div className="text-muted fs-13">Giảm giá</div>
                    <div className="fw-semibold">{fmtVnd(receipt.order.discountTotal)}</div>
                  </Col>
                  <Col md={3}>
                    <div className="text-muted fs-13">
                      VAT ({Math.round(receipt.order.vatRate * 100)}%)
                    </div>
                    <div className="fw-semibold">{fmtVnd(receipt.order.vatAmount)}</div>
                  </Col>
                  <Col md={3}>
                    <div className="text-muted fs-13">Tổng thanh toán</div>
                    <div className="fw-semibold">{fmtVnd(receipt.order.total)}</div>
                  </Col>
                </Row>
                <OrderLinesTable order={receipt.order} />
                <p className="text-muted mt-3 mb-0 fs-13">
                  Ca bán: <code>{receipt.shift.id}</code> · thu ngân{" "}
                  {receipt.shift.cashierId} · correlation{" "}
                  <code>{receipt.order.correlationId}</code>
                  {display &&
                    ` · màn hình khách (POS-DEVICE-01) cập nhật lúc ${fmtTime(display.updatedAt)}`}
                </p>
              </React.Fragment>
            )}
            {returns.length > 0 && (
              <React.Fragment>
                <h6 className="mt-4">Phiếu trả hàng ({returns.length})</h6>
                <Table className="table-striped align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Dòng trả</th>
                      <th>Lý do</th>
                      <th className="text-end">Hoàn tiền</th>
                    </tr>
                  </thead>
                  <tbody>
                    {returns.map(r => (
                      <tr key={r.id}>
                        <td>{fmtTime(r.createdAt)}</td>
                        <td>
                          {r.lines.map(l => `${l.sku} ×${l.quantity}`).join(", ")}
                        </td>
                        <td>{r.reason}</td>
                        <td className="text-end">{fmtVnd(r.refundTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </React.Fragment>
            )}
            {exchanges.length > 0 && (
              <React.Fragment>
                <h6 className="mt-4">Phiếu đổi hàng ({exchanges.length})</h6>
                <Table className="table-striped align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Cửa sổ chính sách</th>
                      <th className="text-end">Chênh lệch</th>
                      <th>Kết toán</th>
                    </tr>
                  </thead>
                  <tbody>
                    {exchanges.map(x => (
                      <tr key={x.id}>
                        <td>{fmtTime(x.createdAt)}</td>
                        <td>{x.policyWindowDays} ngày</td>
                        <td className="text-end">{fmtVnd(x.priceDifference)}</td>
                        <td>
                          {x.settlement === "customer-pays"
                            ? "Khách trả thêm"
                            : x.settlement === "refund-due"
                              ? "Hoàn khách"
                              : "Ngang giá"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </React.Fragment>
            )}
          </CardBody>
        </Card>
      )}
    </React.Fragment>
  );
}

// ── Shifts (functions + management actions) ────────────────────────────────
function ShiftsSection() {
  const orgId = useOrgId(posOrgId);
  const [cashierId, setCashierId] = useState("");
  const [status, setStatus] = useState<"" | ShiftStatus>("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<Shift> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [newCashier, setNewCashier] = useState("");
  const [openingCash, setOpeningCash] = useState("2000000");
  const [employeeId, setEmployeeId] = useState("");
  const [closingCash, setClosingCash] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError(null);
    listShifts(
      orgId,
      { cashierId: cashierId || undefined, status: status || undefined },
      page,
      20
    )
      .then(setResult)
      .catch(e => setError(errText(e, "Không tải được danh sách ca.")));
  }, [orgId, cashierId, status, page]);

  useEffect(load, [load]);

  const submitOpen = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await openShift(orgId, {
        cashierId: newCashier,
        openingCash: Number(openingCash),
        employeeId: employeeId || undefined,
      });
      setNotice("Đã mở ca mới.");
      setNewCashier("");
      load();
    } catch (err) {
      setError(errText(err, "Không mở được ca (kiểm tra điều kiện ca HRM nếu có employeeId)."));
    } finally {
      setBusy(false);
    }
  };

  const close = async (shift: Shift) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await closeShift(orgId, shift.id, {
        closingCash: closingCash[shift.id]
          ? Number(closingCash[shift.id])
          : undefined,
      });
      setNotice(`Đã đóng ca ${shift.id.slice(0, 8)}…`);
      load();
    } catch (err) {
      setError(errText(err, "Không đóng được ca."));
    } finally {
      setBusy(false);
    }
  };

  const rows = result?.items ?? [];

  return (
    <React.Fragment>
      <BreadCrumb title="Ca bán hàng" pageTitle={PAGE_TITLE} />
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col lg={8}>
          <Card>
            <CardBody>
              <Row className="g-2 mb-3">
                <Col md={5}>
                  <Input
                    value={cashierId}
                    onChange={e => { setCashierId(e.target.value); setPage(1); }}
                    placeholder="Lọc theo thu ngân…"
                  />
                </Col>
                <Col md={4}>
                  <Input
                    type="select"
                    value={status}
                    onChange={e => { setStatus(e.target.value as "" | ShiftStatus); setPage(1); }}
                  >
                    <option value="">Mọi trạng thái</option>
                    <option value="open">Đang mở</option>
                    <option value="closed">Đã đóng</option>
                  </Input>
                </Col>
                <Col md={3}>
                  <Button color="primary" onClick={load}>
                    Tải lại
                  </Button>
                </Col>
              </Row>
              <Table className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>Thu ngân</th>
                    <th>Mở lúc</th>
                    <th>Trạng thái</th>
                    <th className="text-end">Tiền đầu ca</th>
                    <th className="text-end">Tiền dự kiến</th>
                    <th className="text-end">Chốt ca</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(s => (
                    <tr key={s.id}>
                      <td>{s.cashierId}</td>
                      <td>{fmtTime(s.openedAt)}</td>
                      <td>
                        <Badge color={s.status === "open" ? "success" : "secondary"}>
                          {s.status === "open" ? "Đang mở" : "Đã đóng"}
                        </Badge>
                      </td>
                      <td className="text-end">{fmtVnd(s.openingCash)}</td>
                      <td className="text-end">{fmtVnd(s.expectedCash)}</td>
                      <td className="text-end">
                        {s.status === "closed" ? (
                          fmtVnd(s.closingCash)
                        ) : (
                          <Input
                            type="number"
                            min={0}
                            placeholder="Tiền thực đếm"
                            value={closingCash[s.id] || ""}
                            onChange={e =>
                              setClosingCash(prev => ({ ...prev, [s.id]: e.target.value }))
                            }
                          />
                        )}
                      </td>
                      <td className="text-end">
                        {s.status === "open" && (
                          <Button size="sm" color="warning" disabled={busy} onClick={() => close(s)}>
                            Đóng ca
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center text-muted">
                        Không có ca nào khớp bộ lọc.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
              <Pager page={result} onChange={setPage} />
            </CardBody>
          </Card>
        </Col>
        <Col lg={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Mở ca mới</h5>
              <Form onSubmit={submitOpen}>
                <FormGroup>
                  <Label>Thu ngân (cashierId)</Label>
                  <Input
                    value={newCashier}
                    onChange={e => setNewCashier(e.target.value)}
                    required
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Tiền đầu ca (VND)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={openingCash}
                    onChange={e => setOpeningCash(e.target.value)}
                    required
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Nhân viên HRM (employeeId, tuỳ chọn)</Label>
                  <Input
                    value={employeeId}
                    onChange={e => setEmployeeId(e.target.value)}
                    placeholder="Có thì backend kiểm tra điều kiện ca"
                  />
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : "Mở ca"}
                </Button>
              </Form>
              <p className="text-muted mt-3 mb-0 fs-13">
                POST /orgs/:orgId/pos/shifts · quyền{" "}
                <code>pos-sales.manage</code>
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

// ── Buy-backs (functions) ──────────────────────────────────────────────────
function BuyBacksSection() {
  const orgId = useOrgId(posOrgId);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<PosBuyBack> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [warehouseId, setWarehouseId] = useState("");
  const [sku, setSku] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [amount, setAmount] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError(null);
    listBuyBacks(orgId, {}, page, 20)
      .then(setResult)
      .catch(e => setError(errText(e, "Không tải được danh sách mua lại.")));
  }, [orgId, page]);

  useEffect(load, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createBuyBack(orgId, {
        warehouseId,
        sku,
        quantity: Number(quantity),
        amount: Number(amount),
        customerId: customerId || undefined,
      });
      setNotice("Đã ghi phiếu mua lại; máy được nhập vào tồn kho theo mã phiếu.");
      setSku("");
      setAmount("");
      load();
    } catch (err) {
      setError(errText(err, "Không ghi được phiếu mua lại."));
    } finally {
      setBusy(false);
    }
  };

  const rows = result?.items ?? [];

  return (
    <React.Fragment>
      <BreadCrumb title="Mua lại / đổi trả tại quầy" pageTitle={PAGE_TITLE} />
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col lg={8}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Phiếu mua lại (GAP-12)</h5>
              <Table className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>SKU</th>
                    <th className="text-end">SL</th>
                    <th>Kho nhập</th>
                    <th className="text-end">Số tiền trả khách</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(b => (
                    <tr key={b.id}>
                      <td>{fmtTime(b.createdAt)}</td>
                      <td>
                        <code>{b.sku}</code>
                      </td>
                      <td className="text-end">{b.quantity}</td>
                      <td>
                        <code>{b.warehouseId.slice(0, 8)}…</code>
                      </td>
                      <td className="text-end">{fmtVnd(b.amount)}</td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center text-muted">
                        Chưa có phiếu mua lại nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
              <Pager page={result} onChange={setPage} />
            </CardBody>
          </Card>
        </Col>
        <Col lg={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Ghi phiếu mua lại</h5>
              <Form onSubmit={submit}>
                <FormGroup>
                  <Label>Kho nhập (warehouseId)</Label>
                  <Input value={warehouseId} onChange={e => setWarehouseId(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>SKU máy thu lại</Label>
                  <Input value={sku} onChange={e => setSku(e.target.value)} placeholder="USED-IP13-128-BLU" required />
                </FormGroup>
                <Row>
                  <Col md={4}>
                    <FormGroup>
                      <Label>Số lượng</Label>
                      <Input type="number" min={1} value={quantity} onChange={e => setQuantity(e.target.value)} required />
                    </FormGroup>
                  </Col>
                  <Col md={8}>
                    <FormGroup>
                      <Label>Số tiền trả khách (VND)</Label>
                      <Input type="number" min={0} value={amount} onChange={e => setAmount(e.target.value)} required />
                    </FormGroup>
                  </Col>
                </Row>
                <FormGroup>
                  <Label>Khách hàng (customerId, tuỳ chọn)</Label>
                  <Input value={customerId} onChange={e => setCustomerId(e.target.value)} />
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : "Ghi phiếu"}
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

// ── Product tools (functions) ──────────────────────────────────────────────
function ProductsSection() {
  const orgId = useOrgId(posOrgId);
  const [productId, setProductId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [suggestions, setSuggestions] = useState<UpsellSuggestion[] | null>(null);
  const [combo, setCombo] = useState<ComboAvailability | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const runUpsell = async () => {
    setBusy(true);
    setError(null);
    try {
      setSuggestions(
        await getUpsellSuggestions(orgId, productId, {
          warehouseId: warehouseId || undefined,
          limit: 10,
        })
      );
    } catch (e) {
      setError(errText(e, "Không lấy được gợi ý bán kèm."));
    } finally {
      setBusy(false);
    }
  };

  const runCombo = async () => {
    setBusy(true);
    setError(null);
    try {
      setCombo(await getComboAvailability(orgId, productId, warehouseId));
    } catch (e) {
      setError(errText(e, "Không kiểm tra được tồn combo."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb title="Sản phẩm" pageTitle={PAGE_TITLE} />
      <MockNotice />
      <ErrorNotice error={error} />
      <Row>
        <Col lg={6}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Gợi ý bán kèm (POS-UPSELL-01)</h5>
              <Form
                onSubmit={e => {
                  e.preventDefault();
                  runUpsell();
                }}
              >
                <FormGroup>
                  <Label>Mã sản phẩm (productId)</Label>
                  <Input value={productId} onChange={e => setProductId(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>Kho (warehouseId, tuỳ chọn — để xem tồn khả dụng)</Label>
                  <Input value={warehouseId} onChange={e => setWarehouseId(e.target.value)} />
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : "Lấy gợi ý"}
                </Button>
              </Form>
              {suggestions && (
                <Table className="table-striped align-middle mt-3 mb-0">
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>Tên</th>
                      <th>Lý do</th>
                      <th className="text-end">Khả dụng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {suggestions.map(s => (
                      <tr key={s.productId}>
                        <td>
                          <code>{s.sku}</code>
                        </td>
                        <td>{s.name}</td>
                        <td>
                          {s.reason === "same-category"
                            ? "Cùng danh mục"
                            : s.reason === "same-brand"
                              ? "Cùng thương hiệu"
                              : "Cùng danh mục + thương hiệu"}
                        </td>
                        <td className="text-end">{s.available ?? "—"}</td>
                      </tr>
                    ))}
                    {suggestions.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-center text-muted">
                          Không có gợi ý cho sản phẩm này.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col lg={6}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tồn combo tại kho (PIM-02)</h5>
              <Form
                onSubmit={e => {
                  e.preventDefault();
                  runCombo();
                }}
              >
                <FormGroup>
                  <Label>Mã combo (productId)</Label>
                  <Input value={productId} onChange={e => setProductId(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>Kho (warehouseId)</Label>
                  <Input value={warehouseId} onChange={e => setWarehouseId(e.target.value)} required />
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : "Kiểm tra"}
                </Button>
              </Form>
              {combo && (
                <p className="mt-3 mb-0">
                  Số combo còn bán được tại kho:{" "}
                  <strong>{combo.available}</strong>
                  {combo.limitingComponents &&
                    combo.limitingComponents.length > 0 &&
                    ` · linh kiện giới hạn: ${combo.limitingComponents
                      .map(c => `${c.sku} (tồn ${c.available}, cần ${c.required}/combo)`)
                      .join(", ")}`}
                </p>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

// ── Build orders (functions, GAP-16) ───────────────────────────────────────
const BUILD_STATUS: Record<BuildOrderStatus, { label: string; color: string }> = {
  reserved: { label: "Đã giữ linh kiện", color: "info" },
  completed: { label: "Đã hoàn thành", color: "success" },
  cancelled: { label: "Đã huỷ", color: "secondary" },
};

function BuildOrdersSection() {
  const orgId = useOrgId(posOrgId);
  const [status, setStatus] = useState<"" | BuildOrderStatus>("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<PosBuildOrder> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selected, setSelected] = useState<PosBuildOrder | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError(null);
    listBuildOrders(orgId, { status: status || undefined }, page, 20)
      .then(setResult)
      .catch(e => setError(errText(e, "Không tải được danh sách đơn lắp ráp.")));
  }, [orgId, status, page]);

  useEffect(load, [load]);

  const openDetail = (id: string) => {
    getBuildOrder(orgId, id)
      .then(setSelected)
      .catch(e => setError(errText(e, "Không tải được chi tiết đơn lắp ráp.")));
  };

  const cancel = async (id: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await cancelBuildOrder(orgId, id);
      setSelected(updated);
      setNotice("Đã huỷ đơn lắp ráp; giữ chỗ linh kiện đã được giải phóng.");
      load();
    } catch (e) {
      setError(errText(e, "Không huỷ được đơn lắp ráp."));
    } finally {
      setBusy(false);
    }
  };

  const rows = result?.items ?? [];

  return (
    <React.Fragment>
      <BreadCrumb title="Đơn lắp ráp (Build-to-order)" pageTitle={PAGE_TITLE} />
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <Input
                type="select"
                value={status}
                onChange={e => { setStatus(e.target.value as "" | BuildOrderStatus); setPage(1); }}
              >
                <option value="">Mọi trạng thái</option>
                <option value="reserved">Đã giữ linh kiện</option>
                <option value="completed">Đã hoàn thành</option>
                <option value="cancelled">Đã huỷ</option>
              </Input>
            </Col>
            <Col md={2}>
              <Button color="primary" onClick={load}>
                Tải lại
              </Button>
            </Col>
          </Row>
          <Table className="table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Sản phẩm lắp ráp</th>
                <th>Trạng thái</th>
                <th className="text-end">Giá linh kiện</th>
                <th className="text-end">Phí lắp</th>
                <th className="text-end">Tổng</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(b => (
                <tr key={b.id} className={selected?.id === b.id ? "table-active" : ""}>
                  <td>{fmtTime(b.createdAt)}</td>
                  <td>
                    {b.buildProductName} <code>({b.buildProductSku})</code>
                  </td>
                  <td>
                    <Badge color={BUILD_STATUS[b.status].color}>
                      {BUILD_STATUS[b.status].label}
                    </Badge>
                  </td>
                  <td className="text-end">{fmtVnd(b.componentsTotal)}</td>
                  <td className="text-end">{fmtVnd(b.assemblyFee)}</td>
                  <td className="text-end">{fmtVnd(b.totalPrice)}</td>
                  <td className="text-end">
                    <Button size="sm" color="light" onClick={() => openDetail(b.id)}>
                      Chi tiết
                    </Button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-muted">
                    Không có đơn lắp ráp nào khớp bộ lọc.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <Pager page={result} onChange={setPage} />
        </CardBody>
      </Card>
      {selected && (
        <Card>
          <CardBody>
            <div className="d-flex justify-content-between align-items-start">
              <h5 className="card-title mb-3">
                Linh kiện của {selected.buildProductName} ×{selected.quantity}
              </h5>
              {selected.status === "reserved" && (
                <Button size="sm" color="danger" disabled={busy} onClick={() => cancel(selected.id)}>
                  Huỷ đơn &amp; giải phóng giữ chỗ
                </Button>
              )}
            </div>
            <Table className="table-striped align-middle mb-0">
              <thead>
                <tr>
                  <th>Vị trí (slot)</th>
                  <th>SKU</th>
                  <th className="text-end">SL / máy</th>
                  <th className="text-end">Đơn giá</th>
                  <th className="text-end">Bảo hành (tháng)</th>
                </tr>
              </thead>
              <tbody>
                {selected.components.map(c => (
                  <tr key={`${c.slotKey}-${c.sku}`}>
                    <td>{c.slotKey}</td>
                    <td>
                      <code>{c.sku}</code>
                    </td>
                    <td className="text-end">{c.quantity}</td>
                    <td className="text-end">{fmtVnd(c.unitPrice)}</td>
                    <td className="text-end">{c.warrantyMonths ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <p className="text-muted mt-3 mb-0 fs-13">
              Hoàn thành đơn (xuất linh kiện + ghi đơn bán + đăng ký serial
              bảo hành) chạy tại quầy qua pipeline checkout — màn hình này
              chỉ theo dõi và huỷ giữ chỗ.
              {selected.orderId && ` Đơn bán: ${selected.orderId}.`}
              {selected.unitSerial && ` Serial máy: ${selected.unitSerial}.`}
            </p>
          </CardBody>
        </Card>
      )}
    </React.Fragment>
  );
}

// ── Dispatcher ─────────────────────────────────────────────────────────────
export default function PosSection({ section }: { section: string }) {
  switch (section) {
    case "orders":
      return <OrdersSection />;
    case "shifts":
      return <ShiftsSection />;
    case "buy-backs":
      return <BuyBacksSection />;
    case "products":
      return <ProductsSection />;
    case "build-orders":
      return <BuildOrdersSection />;
    default:
      return <OrdersSection />;
  }
}
