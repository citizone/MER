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
  acceptQuotation,
  b2bOrgId,
  createOrderFromQuotation,
  createQuotation,
  deliverOrder,
  getQuotation,
  issueInvoice,
  listInvoices,
  listOrders,
  listPriceList,
  listQuotations,
  sendQuotation,
  setPriceListEntry,
  type B2bInvoice,
  type B2bLine,
  type B2bOrder,
  type B2bPriceListEntry,
  type Quotation,
} from "@/lib/mer/b2b";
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

const QUOTE_STATUS: Record<string, { label: string; color: string }> = {
  draft: { label: "Nháp", color: "warning" },
  sent: { label: "Đã gửi khách", color: "info" },
  accepted: { label: "Khách đã chấp nhận", color: "success" },
  expired: { label: "Hết hạn", color: "secondary" },
};

const ORDER_STATUS: Record<string, { label: string; color: string }> = {
  confirmed: { label: "Đã xác nhận", color: "info" },
  delivered: { label: "Đã giao hàng", color: "primary" },
  invoiced: { label: "Đã xuất hoá đơn", color: "warning" },
  "partially-paid": { label: "Thanh toán một phần", color: "warning" },
  paid: { label: "Đã thanh toán", color: "success" },
  cancelled: { label: "Đã huỷ", color: "danger" },
};

const INVOICE_STATUS: Record<string, { label: string; color: string }> = {
  issued: { label: "Đã phát hành", color: "info" },
  "partially-paid": { label: "Thanh toán một phần", color: "warning" },
  paid: { label: "Đã thanh toán", color: "success" },
};

const linesText = (lines: B2bLine[]) =>
  lines.map(l => `${l.sku} × ${l.quantity} @ ${fmtVnd(l.unitPrice)}`).join("; ");

// ── Segment price list (settings) ──────────────────────────────────────────
const PriceListView = () => {
  const orgId = b2bOrgId();
  const [page, setPage] = useState<PageResult<B2bPriceListEntry> | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [skuFilter, setSkuFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sku, setSku] = useState("");
  const [segmentId, setSegmentId] = useState("");
  const [unitPrice, setUnitPrice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(await listPriceList(orgId, skuFilter ? { sku: skuFilter } : {}, pageNo, 20));
    } catch (e) {
      setError(errText(e, "Không tải được bảng giá sỉ."));
    } finally {
      setLoading(false);
    }
  }, [orgId, skuFilter, pageNo]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    setError(null);
    setNotice(null);
    try {
      await setPriceListEntry(orgId, {
        sku,
        segmentId: segmentId || null,
        unitPrice: Number(unitPrice) || 0,
      });
      setNotice("Đã lưu giá sỉ.");
      void load();
    } catch (e) {
      setError(errText(e, "Không lưu được giá sỉ."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Bảng giá theo phân khúc khách hàng</h5>
          <p className="text-muted fs-13">
            Giá theo phân khúc (lấy từ phân khúc CRM của khách) ghi đè giá mặc định
            (phân khúc trống) khi lập báo giá mà không nhập giá tay. Hạn mức tín dụng
            và công nợ của khách B2B được quản ở module Tài chính & công nợ
            (chứng từ phải thu), không nằm trong module B2B này.
          </p>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>SKU</Label>
                <Input value={sku} onChange={e => setSku(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Phân khúc (ID — để trống = giá mặc định)</Label>
                <Input value={segmentId} onChange={e => setSegmentId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Đơn giá</Label>
                <Input type="number" value={unitPrice} onChange={e => setUnitPrice(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={save} disabled={!sku || !unitPrice}>
                Lưu giá
              </Button>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Lọc theo SKU</Label>
                <Input
                  value={skuFilter}
                  onChange={e => {
                    setSkuFilter(e.target.value);
                    setPageNo(1);
                  }}
                />
              </FormGroup>
            </Col>
          </Row>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Phân khúc</th>
                  <th>Đơn giá</th>
                  <th>Cập nhật</th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(p => (
                  <tr key={p.id}>
                    <td>{p.sku}</td>
                    <td>{p.segmentId ?? "Mặc định (mọi khách)"}</td>
                    <td>{fmtVnd(p.unitPrice)}</td>
                    <td>{fmtTime(p.updatedAt)}</td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-muted">
                      Chưa có dòng giá nào.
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

// ── Quotations ─────────────────────────────────────────────────────────────
const QuotationsView = () => {
  const orgId = b2bOrgId();
  const [page, setPage] = useState<PageResult<Quotation> | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [linesJson, setLinesJson] = useState(
    '[{"sku":"IP15-128-BLK","quantity":50}]'
  );
  const [validityDays, setValidityDays] = useState("30");
  const [selected, setSelected] = useState<Quotation | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(await listQuotations(orgId, {}, pageNo, 20));
    } catch (e) {
      setError(errText(e, "Không tải được báo giá."));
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
      const q = await createQuotation(orgId, {
        customerId,
        warehouseId,
        lines: JSON.parse(linesJson || "[]"),
        validityDays: Number(validityDays) || 30,
      });
      setNotice(`Đã tạo báo giá ${q.number} — tổng ${fmtVnd(q.total)}.`);
      setSelected(q);
      void load();
    } catch (e) {
      setError(errText(e, "Không tạo được báo giá (kiểm tra JSON dòng hàng / giá theo phân khúc)."));
    }
  };

  const act = async (fn: () => Promise<Quotation>, ok: string) => {
    setError(null);
    setNotice(null);
    try {
      const q = await fn();
      setSelected(q);
      setNotice(ok);
      void load();
    } catch (e) {
      setError(errText(e, "Thao tác báo giá thất bại."));
    }
  };

  const toOrder = async (q: Quotation) => {
    setError(null);
    setNotice(null);
    try {
      const order = await createOrderFromQuotation(orgId, q.id);
      setNotice(`Đã tạo đơn B2B ${order.number} từ báo giá ${q.number}.`);
    } catch (e) {
      setError(errText(e, "Không tạo được đơn từ báo giá (báo giá phải còn hạn và chưa hết hiệu lực)."));
    }
  };

  const openQuote = async (id: string) => {
    setError(null);
    try {
      setSelected(await getQuotation(orgId, id));
    } catch (e) {
      setError(errText(e, "Không tải được chi tiết báo giá."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Báo giá B2B</h5>
          <Row className="g-2 mb-3">
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Khách hàng (ID)</Label>
                <Input value={customerId} onChange={e => setCustomerId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup className="mb-0">
                <Label>Kho xuất (ID)</Label>
                <Input value={warehouseId} onChange={e => setWarehouseId(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup className="mb-0">
                <Label>Hiệu lực (ngày)</Label>
                <Input type="number" value={validityDays} onChange={e => setValidityDays(e.target.value)} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={create} disabled={!customerId || !warehouseId}>
                Tạo báo giá
              </Button>
            </Col>
          </Row>
          <FormGroup className="mb-3">
            <Label>Dòng hàng (JSON: sku, quantity, unitPrice?, vatRate? — bỏ trống unitPrice để lấy giá theo phân khúc)</Label>
            <Input
              type="textarea"
              rows={2}
              value={linesJson}
              onChange={e => setLinesJson(e.target.value)}
            />
          </FormGroup>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Số báo giá</th>
                  <th>Khách hàng</th>
                  <th>Dòng hàng</th>
                  <th>Tổng (gồm VAT)</th>
                  <th>Hiệu lực đến</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(q => (
                  <tr key={q.id}>
                    <td>
                      <Button color="link" className="p-0" onClick={() => void openQuote(q.id)}>
                        {q.number}
                      </Button>
                    </td>
                    <td>{q.customerId}</td>
                    <td className="fs-12">{linesText(q.lines)}</td>
                    <td>{fmtVnd(q.total)}</td>
                    <td>{fmtDate(q.validUntil)}</td>
                    <td>
                      <Badge color={QUOTE_STATUS[q.status]?.color ?? "secondary"}>
                        {QUOTE_STATUS[q.status]?.label ?? q.status}
                      </Badge>
                    </td>
                    <td className="text-nowrap">
                      {q.status === "draft" && (
                        <Button size="sm" color="info" className="me-1" onClick={() => void act(() => sendQuotation(orgId, q.id), "Đã gửi báo giá cho khách.")}>
                          Gửi khách
                        </Button>
                      )}
                      {q.status === "sent" && (
                        <Button size="sm" color="success" className="me-1" onClick={() => void act(() => acceptQuotation(orgId, q.id), "Đã ghi nhận khách chấp nhận báo giá.")}>
                          Khách chấp nhận
                        </Button>
                      )}
                      {q.status === "accepted" && (
                        <Button size="sm" color="primary" onClick={() => void toOrder(q)}>
                          Tạo đơn B2B
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-muted">
                      Chưa có báo giá nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager page={page} onChange={setPageNo} />
          {selected && (
            <p className="text-muted fs-13 mt-3 mb-0">
              Báo giá {selected.number}: tiền hàng {fmtVnd(selected.subtotal)} · VAT{" "}
              {fmtVnd(selected.vatAmount)} · tổng {fmtVnd(selected.total)}
              {selected.sentAt ? ` · đã gửi ${fmtTime(selected.sentAt)}` : ""}
              {selected.acceptedAt ? ` · chấp nhận ${fmtTime(selected.acceptedAt)}` : ""}
            </p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

// ── Orders ─────────────────────────────────────────────────────────────────
const OrdersView = () => {
  const orgId = b2bOrgId();
  const [page, setPage] = useState<PageResult<B2bOrder> | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dueDays, setDueDays] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(
        await listOrders(
          orgId,
          statusFilter ? { status: statusFilter as B2bOrder["status"] } : {},
          pageNo,
          20
        )
      );
    } catch (e) {
      setError(errText(e, "Không tải được đơn B2B."));
    } finally {
      setLoading(false);
    }
  }, [orgId, statusFilter, pageNo]);

  useEffect(() => {
    void load();
  }, [load]);

  const deliver = async (o: B2bOrder) => {
    setError(null);
    setNotice(null);
    try {
      await deliverOrder(orgId, o.id);
      setNotice(`Đã giao đơn ${o.number} — tồn kho đã xuất qua sổ kho.`);
      void load();
    } catch (e) {
      setError(errText(e, "Không giao được đơn (kiểm tra tồn kho)."));
    }
  };

  const invoice = async (o: B2bOrder) => {
    setError(null);
    setNotice(null);
    try {
      const inv = await issueInvoice(orgId, o.id, Number(dueDays[o.id]) || 30);
      setNotice(
        `Đã xuất hoá đơn ${inv.number}, hạn thanh toán ${fmtDate(inv.dueDate)} — công nợ phải thu nằm ở module Tài chính & công nợ.`
      );
      void load();
    } catch (e) {
      setError(errText(e, "Không xuất được hoá đơn (đơn phải đã giao hàng)."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Đơn hàng B2B</h5>
          <FormGroup className="mb-3" style={{ maxWidth: 240 }}>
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
              {Object.entries(ORDER_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Input>
          </FormGroup>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Số đơn</th>
                  <th>Khách hàng</th>
                  <th>Dòng hàng</th>
                  <th>Tổng</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(o => (
                  <tr key={o.id}>
                    <td>{o.number}</td>
                    <td>{o.customerId}</td>
                    <td className="fs-12">{linesText(o.lines)}</td>
                    <td>{fmtVnd(o.total)}</td>
                    <td>
                      <Badge color={ORDER_STATUS[o.status]?.color ?? "secondary"}>
                        {ORDER_STATUS[o.status]?.label ?? o.status}
                      </Badge>
                    </td>
                    <td className="text-nowrap">
                      {o.status === "confirmed" && (
                        <Button size="sm" color="primary" onClick={() => void deliver(o)}>
                          Giao hàng
                        </Button>
                      )}
                      {o.status === "delivered" && (
                        <div className="d-flex gap-1">
                          <Input
                            bsSize="sm"
                            type="number"
                            placeholder="Hạn TT (ngày)"
                            style={{ maxWidth: 110 }}
                            value={dueDays[o.id] ?? "30"}
                            onChange={e => setDueDays(p => ({ ...p, [o.id]: e.target.value }))}
                          />
                          <Button size="sm" color="warning" onClick={() => void invoice(o)}>
                            Xuất hoá đơn
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      Chưa có đơn B2B nào.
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

// ── Invoices ───────────────────────────────────────────────────────────────
const InvoicesView = () => {
  const orgId = b2bOrgId();
  const [page, setPage] = useState<PageResult<B2bInvoice> | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [customerFilter, setCustomerFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPage(
        await listInvoices(
          orgId,
          customerFilter ? { customerId: customerFilter } : {},
          pageNo,
          20
        )
      );
    } catch (e) {
      setError(errText(e, "Không tải được hoá đơn B2B."));
    } finally {
      setLoading(false);
    }
  }, [orgId, customerFilter, pageNo]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Hoá đơn B2B & hạn thanh toán</h5>
          <p className="text-muted fs-13">
            Trạng thái thanh toán của hoá đơn được đồng bộ từ sự kiện thanh toán của
            module Tài chính & công nợ — nơi chứng từ phải thu, hạn mức và nhắc nợ
            thực tế được quản lý.
          </p>
          <FormGroup className="mb-3" style={{ maxWidth: 320 }}>
            <Label>Lọc theo khách hàng (ID)</Label>
            <Input
              value={customerFilter}
              onChange={e => {
                setCustomerFilter(e.target.value);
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
                  <th>Số hoá đơn</th>
                  <th>Khách hàng</th>
                  <th>Tiền hàng</th>
                  <th>VAT</th>
                  <th>Tổng</th>
                  <th>Hạn thanh toán</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {(page?.items ?? []).map(i => (
                  <tr key={i.id}>
                    <td>{i.number}</td>
                    <td>{i.customerId}</td>
                    <td>{fmtVnd(i.subtotal)}</td>
                    <td>{fmtVnd(i.vatAmount)}</td>
                    <td>{fmtVnd(i.total)}</td>
                    <td>{fmtDate(i.dueDate)}</td>
                    <td>
                      <Badge color={INVOICE_STATUS[i.status]?.color ?? "secondary"}>
                        {INVOICE_STATUS[i.status]?.label ?? i.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {(page?.items ?? []).length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-muted">
                      Chưa có hoá đơn nào.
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

const B2bSection = ({ section }: { section: string }) => {
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title="Bán buôn B2B" pageTitle="Bán hàng" />
          {section === "price-list" && <PriceListView />}
          {section === "quotations" && <QuotationsView />}
          {section === "orders" && <OrdersView />}
          {section === "invoices" && <InvoicesView />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default B2bSection;
