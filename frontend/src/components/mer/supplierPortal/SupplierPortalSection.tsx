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
import {
  confirmPurchaseOrder,
  createAccount,
  createAsn,
  deactivateAccount,
  getOwnPayables,
  listAccounts,
  listDocuments,
  listOwnAsns,
  listOwnConfirmations,
  listOwnNotifications,
  listOwnPurchaseOrders,
  supplierPortalOrgId,
  updateDocumentStatus,
  uploadDocument,
  type AsnNotice,
  type PayableStatement,
  type PoConfirmation,
  type SupplierAccount,
  type SupplierDocument,
  type SupplierNotification,
} from "@/lib/mer/supplierPortal";
import type { PurchaseOrder } from "@/lib/mer/purchasing";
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

const STATUS_LABEL: Record<string, string> = {
  draft: "Nháp",
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  partially_received: "Nhận một phần",
  received: "Đã nhận đủ",
  cancelled: "Đã huỷ",
  uploaded: "Mới tải lên",
  verified: "Đã xác minh",
  rejected: "Bị từ chối",
  announced: "Đã thông báo",
  full: "Xác nhận đủ hàng",
  partial: "Xác nhận một phần",
  reschedule: "Xin dời lịch giao",
  open: "Đang mở",
  partial_doc: "Đã trả một phần",
  paid: "Đã thanh toán",
};

const statusColor = (status: string): string => {
  switch (status) {
    case "verified":
    case "received":
    case "paid":
      return "success";
    case "rejected":
    case "cancelled":
      return "danger";
    case "approved":
    case "announced":
      return "info";
    default:
      return "warning";
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Supplier portal — ADMIN side. The portal is a restricted
// self-service surface: every supplier-facing read or write is scoped
// by the portal account link (user → supplier), never by a
// client-supplied supplier id (SUP-01 isolation). These screens
// therefore ask for the portal user's id exactly where the API does,
// and keep tenant-admin operations (accounts, document verification)
// separate from supplier-scoped previews.
// ─────────────────────────────────────────────────────────────────────────────

const PortalUserBar = ({
  userId,
  setUserId,
}: {
  userId: string;
  setUserId: (value: string) => void;
}) => (
  <FormGroup style={{ maxWidth: 420 }}>
    <Label>Mã người dùng cổng NCC (userId của tài khoản portal)</Label>
    <Input
      value={userId}
      onChange={e => setUserId(e.target.value)}
      placeholder="Ví dụ: u-portal-0001 — để trống sẽ không tải được dữ liệu"
    />
  </FormGroup>
);

const AccountsView = () => {
  const orgId = supplierPortalOrgId();
  const [accounts, setAccounts] = useState<SupplierAccount[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [supplierFilter, setSupplierFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [userId, setUserId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listAccounts(
        orgId,
        { supplierId: supplierFilter || undefined },
        page,
        pageSize
      );
      setAccounts(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, supplierFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createAccount(orgId, {
        userId,
        supplierId,
        displayName: displayName || undefined,
        email: email || undefined,
      });
      setUserId("");
      setNotice(
        "Đã liên kết tài khoản portal — người dùng này từ nay chỉ thấy dữ liệu của đúng nhà cung cấp đã liên kết."
      );
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const deactivate = async (account: SupplierAccount) => {
    setError(null);
    setNotice(null);
    try {
      await deactivateAccount(orgId, account.id);
      setNotice("Đã vô hiệu hoá tài khoản portal.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h5 className="card-title mb-0">Tài khoản cổng nhà cung cấp</h5>
                <Input
                  bsSize="sm"
                  style={{ width: 240 }}
                  value={supplierFilter}
                  onChange={e => {
                    setSupplierFilter(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Lọc theo mã nhà cung cấp…"
                />
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Người dùng (userId)</th>
                      <th>Nhà cung cấp</th>
                      <th>Tên hiển thị</th>
                      <th>Email</th>
                      <th>Trạng thái</th>
                      <th style={{ width: 120 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map(a => (
                      <tr key={a.id}>
                        <td className="fw-medium">{a.userId}</td>
                        <td>{a.supplierId}</td>
                        <td>{a.displayName ?? "—"}</td>
                        <td>{a.email ?? "—"}</td>
                        <td>
                          <Badge color={a.active ? "success" : "secondary"}>
                            {a.active ? "Đang hoạt động" : "Đã vô hiệu"}
                          </Badge>
                        </td>
                        <td>
                          {a.active && (
                            <Button
                              size="sm"
                              color="danger"
                              outline
                              onClick={() => void deactivate(a)}
                            >
                              Vô hiệu hoá
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {accounts.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-muted">
                          Chưa có tài khoản portal nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              )}
              <Pager
                page={{
                  items: [],
                  page: page,
                  total: total,
                  pageSize: pageSize,
                  totalPages: Math.max(1, Math.ceil(total / pageSize)),
                }}
                onChange={setPage}
              />
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">Liên kết tài khoản portal</h5>
              <p className="text-muted">
                Một tài khoản đăng nhập chỉ liên kết đúng một nhà cung cấp.
                Việc liên kết quyết định toàn bộ dữ liệu người dùng được thấy
                trên cổng — không có tham số nhà cung cấp nào được tin từ phía
                client.
              </p>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Mã người dùng (userId)</Label>
                  <Input
                    required
                    value={userId}
                    onChange={e => setUserId(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Mã nhà cung cấp (supplierId của purchasing)</Label>
                  <Input
                    required
                    value={supplierId}
                    onChange={e => setSupplierId(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Tên hiển thị</Label>
                  <Input
                    value={displayName}
                    onChange={e => setDisplayName(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Email liên hệ</Label>
                  <Input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                  />
                </FormGroup>
                <Button color="primary" type="submit">
                  Liên kết tài khoản
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const PurchaseOrdersView = () => {
  const orgId = supplierPortalOrgId();
  const [userId, setUserId] = useState("");
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [confirmOrderId, setConfirmOrderId] = useState("");
  const [mode, setMode] = useState("full");
  const [newDate, setNewDate] = useState("");
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    if (!userId) {
      setOrders([]);
      setTotal(0);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await listOwnPurchaseOrders(
        orgId,
        userId,
        { status: statusFilter || undefined },
        page,
        pageSize
      );
      setOrders(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, userId, statusFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const confirm = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await confirmPurchaseOrder(orgId, confirmOrderId, {
        userId,
        mode: mode as "full" | "partial" | "reschedule",
        newExpectedDate: newDate
          ? (Date.parse(newDate) || undefined)
          : undefined,
        reason: reason || undefined,
      });
      setNotice("Đã ghi xác nhận của nhà cung cấp cho đơn mua.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title">Đơn mua của nhà cung cấp (góc nhìn portal)</h5>
          <PortalUserBar userId={userId} setUserId={setUserId} />
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <FormGroup className="mb-0">
              <Label>Trạng thái</Label>
              <Input
                type="select"
                bsSize="sm"
                value={statusFilter}
                onChange={e => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Tất cả</option>
                {["draft", "pending", "approved", "partially_received", "received", "cancelled"].map(s => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </Input>
            </FormGroup>
          </div>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Số PO</th>
                  <th>Kho nhận</th>
                  <th>Ngày dự kiến</th>
                  <th>Dòng hàng</th>
                  <th className="text-end">Tổng tiền</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {orders.map(o => (
                  <tr
                    key={o.id}
                    onClick={() => setConfirmOrderId(o.id)}
                    style={{ cursor: "pointer" }}
                  >
                    <td className="fw-medium">{o.number}</td>
                    <td>{o.warehouseId}</td>
                    <td>{fmtDate(o.expectedDate)}</td>
                    <td>
                      {o.lines
                        .map(l => `${l.sku} × ${l.quantity}`)
                        .join(", ")}
                    </td>
                    <td className="text-end">{fmtVnd(o.total)}</td>
                    <td>
                      <Badge color={statusColor(o.status)}>
                        {STATUS_LABEL[o.status] ?? o.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {orders.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      {userId
                        ? "Nhà cung cấp này chưa có đơn mua nào khớp bộ lọc."
                        : "Nhập userId của tài khoản portal để xem đơn của đúng nhà cung cấp đó."}
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager
            page={{
              items: [],
              page: page,
              total: total,
              pageSize: pageSize,
              totalPages: Math.max(1, Math.ceil(total / pageSize)),
            }}
            onChange={setPage}
          />
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h5 className="card-title">Ghi xác nhận thay nhà cung cấp (hỗ trợ)</h5>
          <p className="text-muted">
            Thao tác này đi qua đúng endpoint của portal với userId ở trên —
            nhà cung cấp chỉ xác nhận được đơn của chính mình.
          </p>
          <Form onSubmit={confirm}>
            <Row>
              <Col md={4}>
                <FormGroup>
                  <Label>Mã đơn mua (bấm vào một dòng ở bảng trên)</Label>
                  <Input
                    required
                    value={confirmOrderId}
                    onChange={e => setConfirmOrderId(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>Hình thức xác nhận</Label>
                  <Input
                    type="select"
                    value={mode}
                    onChange={e => setMode(e.target.value)}
                  >
                    <option value="full">Đủ hàng, đúng hẹn</option>
                    <option value="partial">Chỉ giao một phần</option>
                    <option value="reschedule">Xin dời lịch giao</option>
                  </Input>
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>Ngày giao mới</Label>
                  <Input
                    type="date"
                    value={newDate}
                    onChange={e => setNewDate(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>Lý do</Label>
                  <Input
                    value={reason}
                    onChange={e => setReason(e.target.value)}
                  />
                </FormGroup>
              </Col>
            </Row>
            <Button color="primary" type="submit">
              Ghi xác nhận
            </Button>
          </Form>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const AsnView = () => {
  const orgId = supplierPortalOrgId();
  const [userId, setUserId] = useState("");
  const [asns, setAsns] = useState<AsnNotice[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [orderId, setOrderId] = useState("");
  const [packageCount, setPackageCount] = useState("1");
  const [sku, setSku] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [lot, setLot] = useState("");
  const [arrival, setArrival] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    if (!userId) {
      setAsns([]);
      setTotal(0);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await listOwnAsns(orgId, userId, {}, page, pageSize);
      setAsns(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, userId, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createAsn(orgId, {
        userId,
        purchaseOrderId: orderId,
        packageCount: Number(packageCount) || 0,
        lines: [
          {
            sku,
            quantity: Number(quantity) || 0,
            lot: lot || undefined,
          },
        ],
        expectedArrivalDate: arrival
          ? Date.parse(arrival) || undefined
          : undefined,
        note: note || undefined,
      });
      setNotice(
        "Đã gửi ASN — purchasing nhận được phiếu nhập nháp tương ứng để kho chuẩn bị đối chiếu."
      );
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <h5 className="card-title">Thông báo giao hàng trước (ASN)</h5>
              <PortalUserBar userId={userId} setUserId={setUserId} />
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Số ASN</th>
                      <th>Đơn mua</th>
                      <th>Số kiện</th>
                      <th>Dòng hàng</th>
                      <th>Dự kiến đến</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {asns.map(a => (
                      <tr key={a.id}>
                        <td className="fw-medium">{a.number}</td>
                        <td>{a.purchaseOrderId}</td>
                        <td>{a.packageCount}</td>
                        <td>
                          {a.lines
                            .map(l => `${l.sku} × ${l.quantity}${l.lot ? ` (lô ${l.lot})` : ""}`)
                            .join(", ")}
                        </td>
                        <td>{fmtDate(a.expectedArrivalDate)}</td>
                        <td>
                          <Badge color={statusColor(a.status)}>
                            {STATUS_LABEL[a.status] ?? a.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {asns.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-muted">
                          {userId
                            ? "Chưa có ASN nào."
                            : "Nhập userId để xem ASN của nhà cung cấp."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              )}
              <Pager
                page={{
                  items: [],
                  page: page,
                  total: total,
                  pageSize: pageSize,
                  totalPages: Math.max(1, Math.ceil(total / pageSize)),
                }}
                onChange={setPage}
              />
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">Tạo ASN thay nhà cung cấp (hỗ trợ)</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Mã đơn mua</Label>
                  <Input
                    required
                    value={orderId}
                    onChange={e => setOrderId(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Số kiện hàng</Label>
                  <Input
                    type="number"
                    min={1}
                    value={packageCount}
                    onChange={e => setPackageCount(e.target.value)}
                  />
                </FormGroup>
                <Row>
                  <Col md={7}>
                    <FormGroup>
                      <Label>SKU</Label>
                      <Input
                        required
                        value={sku}
                        onChange={e => setSku(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={5}>
                    <FormGroup>
                      <Label>Số lượng</Label>
                      <Input
                        type="number"
                        min={0}
                        value={quantity}
                        onChange={e => setQuantity(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <FormGroup>
                  <Label>Lô hàng</Label>
                  <Input value={lot} onChange={e => setLot(e.target.value)} />
                </FormGroup>
                <FormGroup>
                  <Label>Dự kiến đến kho</Label>
                  <Input
                    type="date"
                    value={arrival}
                    onChange={e => setArrival(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Ghi chú</Label>
                  <Input value={note} onChange={e => setNote(e.target.value)} />
                </FormGroup>
                <Button color="primary" type="submit">
                  Gửi ASN
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const DocumentsView = () => {
  const orgId = supplierPortalOrgId();
  const [userId, setUserId] = useState("");
  const [documents, setDocuments] = useState<SupplierDocument[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<Record<string, string>>({});

  const [kind, setKind] = useState("invoice");
  const [fileName, setFileName] = useState("");
  const [contentType, setContentType] = useState("application/pdf");
  const [sizeBytes, setSizeBytes] = useState("");
  const [docOrderId, setDocOrderId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listDocuments(
        orgId,
        {
          userId: userId || undefined,
          status: statusFilter || undefined,
        },
        page,
        pageSize
      );
      setDocuments(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, userId, statusFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const upload = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await uploadDocument(orgId, {
        userId,
        kind: kind as SupplierDocument["kind"],
        fileName,
        contentType,
        sizeBytes: Number(sizeBytes) || 0,
        purchaseOrderId: docOrderId || undefined,
      });
      setFileName("");
      setNotice("Đã ghi nhận chứng từ của nhà cung cấp (metadata).");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const setStatus = async (
    doc: SupplierDocument,
    status: "verified" | "rejected"
  ) => {
    setError(null);
    setNotice(null);
    try {
      await updateDocumentStatus(orgId, doc.id, {
        status,
        note: statusNote[doc.id] || undefined,
      });
      setNotice(
        status === "verified"
          ? "Đã xác minh chứng từ — nhà cung cấp nhận được thông báo."
          : "Đã từ chối chứng từ — nhà cung cấp nhận được thông báo kèm lý do."
      );
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title">Chứng từ nhà cung cấp</h5>
          <p className="text-muted">
            Portal lưu metadata chứng từ (tên file, loại, dung lượng); nội dung
            file sống ở kho lưu trữ tài liệu của tenant. Phía tenant là bên duy
            nhất đổi trạng thái xác minh.
          </p>
          <div className="d-flex flex-wrap gap-3 align-items-end mb-3">
            <PortalUserBar userId={userId} setUserId={setUserId} />
            <FormGroup>
              <Label>Trạng thái</Label>
              <Input
                type="select"
                bsSize="sm"
                value={statusFilter}
                onChange={e => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Tất cả</option>
                <option value="uploaded">Mới tải lên</option>
                <option value="verified">Đã xác minh</option>
                <option value="rejected">Bị từ chối</option>
              </Input>
            </FormGroup>
          </div>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Tên file</th>
                  <th>Loại</th>
                  <th>Nhà cung cấp</th>
                  <th>Đơn mua</th>
                  <th className="text-end">Dung lượng</th>
                  <th>Trạng thái</th>
                  <th style={{ width: 280 }}>Xác minh (phía tenant)</th>
                </tr>
              </thead>
              <tbody>
                {documents.map(d => (
                  <tr key={d.id}>
                    <td className="fw-medium">{d.fileName}</td>
                    <td>{d.kind}</td>
                    <td>{d.supplierId}</td>
                    <td>{d.purchaseOrderId ?? "—"}</td>
                    <td className="text-end">
                      {(d.sizeBytes / 1024).toFixed(1)} KB
                    </td>
                    <td>
                      <Badge color={statusColor(d.status)}>
                        {STATUS_LABEL[d.status] ?? d.status}
                      </Badge>
                      {d.statusNote ? (
                        <div className="text-muted small">{d.statusNote}</div>
                      ) : null}
                    </td>
                    <td>
                      {d.status === "uploaded" && (
                        <div className="d-flex gap-1">
                          <Input
                            bsSize="sm"
                            placeholder="Ghi chú…"
                            value={statusNote[d.id] ?? ""}
                            onChange={e =>
                              setStatusNote({
                                ...statusNote,
                                [d.id]: e.target.value,
                              })
                            }
                          />
                          <Button
                            size="sm"
                            color="success"
                            onClick={() => void setStatus(d, "verified")}
                          >
                            Đạt
                          </Button>
                          <Button
                            size="sm"
                            color="danger"
                            outline
                            onClick={() => void setStatus(d, "rejected")}
                          >
                            Từ chối
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {documents.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-muted">
                      Chưa có chứng từ nào khớp bộ lọc.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager
            page={{
              items: [],
              page: page,
              total: total,
              pageSize: pageSize,
              totalPages: Math.max(1, Math.ceil(total / pageSize)),
            }}
            onChange={setPage}
          />
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h5 className="card-title">Ghi nhận chứng từ thay nhà cung cấp (hỗ trợ)</h5>
          <Form onSubmit={upload}>
            <Row>
              <Col md={2}>
                <FormGroup>
                  <Label>Loại chứng từ</Label>
                  <Input
                    type="select"
                    value={kind}
                    onChange={e => setKind(e.target.value)}
                  >
                    <option value="invoice">Hoá đơn</option>
                    <option value="delivery-note">Phiếu giao hàng</option>
                    <option value="quality-certificate">Chứng nhận chất lượng</option>
                    <option value="other">Khác</option>
                  </Input>
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>Tên file</Label>
                  <Input
                    required
                    value={fileName}
                    onChange={e => setFileName(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>Định dạng</Label>
                  <Input
                    value={contentType}
                    onChange={e => setContentType(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>Dung lượng (bytes)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={sizeBytes}
                    onChange={e => setSizeBytes(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>Mã đơn mua liên quan</Label>
                  <Input
                    value={docOrderId}
                    onChange={e => setDocOrderId(e.target.value)}
                  />
                </FormGroup>
              </Col>
            </Row>
            <Button color="primary" type="submit">
              Ghi nhận chứng từ
            </Button>
          </Form>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const PayablesView = () => {
  const orgId = supplierPortalOrgId();
  const [userId, setUserId] = useState("");
  const [statement, setStatement] = useState<PayableStatement | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      setStatement(await getOwnPayables(orgId, userId));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">Sao kê công nợ của nhà cung cấp</h5>
          <p className="text-muted">
            Sao kê được đọc trực tiếp từ sổ phải trả của finance-receivables —
            portal không giữ bản sao công nợ riêng.
          </p>
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <PortalUserBar userId={userId} setUserId={setUserId} />
            <Button color="primary" className="mb-3" onClick={() => void run()}>
              Xem sao kê
            </Button>
          </div>
          {loading && <Spinner size="sm" />}
          {statement && (
            <React.Fragment>
              <Row className="mb-3">
                <Col md={4}>
                  <Card className="bg-warning text-white">
                    <CardBody>
                      <p className="mb-1">Tổng còn phải trả NCC</p>
                      <h5 className="mb-0">{fmtVnd(statement.totalOutstanding)}</h5>
                    </CardBody>
                  </Card>
                </Col>
                <Col md={4}>
                  <Card className="bg-light">
                    <CardBody>
                      <p className="text-muted mb-1">Tổng đã thanh toán</p>
                      <h5 className="mb-0">{fmtVnd(statement.totalPaid)}</h5>
                    </CardBody>
                  </Card>
                </Col>
              </Row>
              <Table responsive hover className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Chứng từ</th>
                    <th>Nguồn</th>
                    <th>Ngày phát sinh</th>
                    <th>Hạn thanh toán</th>
                    <th className="text-end">Tổng</th>
                    <th className="text-end">Đã trả</th>
                    <th className="text-end">Còn nợ</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {statement.documents.map(d => (
                    <tr key={d.documentId}>
                      <td>{d.documentId}</td>
                      <td>
                        {d.sourceType} · {d.sourceId}
                      </td>
                      <td>{fmtDate(d.issueDate)}</td>
                      <td>{fmtDate(d.expectedPaymentDate)}</td>
                      <td className="text-end">{fmtVnd(d.total)}</td>
                      <td className="text-end">{fmtVnd(d.paidAmount)}</td>
                      <td className="text-end">{fmtVnd(d.outstanding)}</td>
                      <td>
                        <Badge color={statusColor(d.status)}>
                          {STATUS_LABEL[d.status] ?? d.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {statement.documents.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-muted">
                        Nhà cung cấp này chưa có chứng từ phải trả nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ConfirmationsView = () => {
  const orgId = supplierPortalOrgId();
  const [userId, setUserId] = useState("");
  const [confirmations, setConfirmations] = useState<PoConfirmation[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) {
      setConfirmations([]);
      setTotal(0);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await listOwnConfirmations(orgId, userId, {}, page, pageSize);
      setConfirmations(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, userId, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">Nhật ký xác nhận đơn mua</h5>
          <PortalUserBar userId={userId} setUserId={setUserId} />
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Đơn mua</th>
                  <th>Hình thức</th>
                  <th>Dòng xác nhận</th>
                  <th>Ngày giao mới</th>
                  <th>Lý do</th>
                </tr>
              </thead>
              <tbody>
                {confirmations.map(c => (
                  <tr key={c.id}>
                    <td>{fmtTime(c.createdAt)}</td>
                    <td>{c.purchaseOrderId}</td>
                    <td>
                      <Badge color="info">
                        {STATUS_LABEL[c.mode] ?? c.mode}
                      </Badge>
                    </td>
                    <td>
                      {c.lines.map(l => `${l.sku} × ${l.quantity}`).join(", ") || "—"}
                    </td>
                    <td>{fmtDate(c.newExpectedDate)}</td>
                    <td>{c.reason ?? "—"}</td>
                  </tr>
                ))}
                {confirmations.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      {userId
                        ? "Chưa có xác nhận nào."
                        : "Nhập userId để xem nhật ký xác nhận."}
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager
            page={{
              items: [],
              page: page,
              total: total,
              pageSize: pageSize,
              totalPages: Math.max(1, Math.ceil(total / pageSize)),
            }}
            onChange={setPage}
          />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const NotificationsView = () => {
  const orgId = supplierPortalOrgId();
  const [userId, setUserId] = useState("");
  const [notifications, setNotifications] = useState<SupplierNotification[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const KIND_LABEL: Record<string, string> = {
    "order-issued": "Đơn mua phát hành",
    "goods-received": "Đã nhận hàng",
    "document-status": "Trạng thái chứng từ",
    "payment-made": "Đã thanh toán",
  };

  const load = useCallback(async () => {
    if (!userId) {
      setNotifications([]);
      setTotal(0);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await listOwnNotifications(orgId, userId, page, pageSize);
      setNotifications(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, userId, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">Thông báo tới nhà cung cấp</h5>
          <p className="text-muted">
            Thông báo được tạo từ các sự kiện thật trên backbone: đơn mua được
            duyệt/phát hành, hàng đã nhận, chứng từ đổi trạng thái và thanh toán
            đã thực hiện (SUP-06).
          </p>
          <PortalUserBar userId={userId} setUserId={setUserId} />
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Loại</th>
                  <th>Tham chiếu</th>
                  <th>Nội dung</th>
                </tr>
              </thead>
              <tbody>
                {notifications.map(n => (
                  <tr key={n.id}>
                    <td>{fmtTime(n.createdAt)}</td>
                    <td>
                      <Badge color="primary">
                        {KIND_LABEL[n.kind] ?? n.kind}
                      </Badge>
                    </td>
                    <td>{n.referenceId}</td>
                    <td>{n.message}</td>
                  </tr>
                ))}
                {notifications.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-muted">
                      {userId
                        ? "Chưa có thông báo nào."
                        : "Nhập userId để xem thông báo của nhà cung cấp."}
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
          <Pager
            page={{
              items: [],
              page: page,
              total: total,
              pageSize: pageSize,
              totalPages: Math.max(1, Math.ceil(total / pageSize)),
            }}
            onChange={setPage}
          />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const SupplierPortalSection = ({ section }: { section: string }) => {
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title="Cổng nhà cung cấp (quản trị)" pageTitle="Chuỗi cung ứng" />
          {section === "accounts" && <AccountsView />}
          {section === "purchase-orders" && <PurchaseOrdersView />}
          {section === "asn" && <AsnView />}
          {section === "documents" && <DocumentsView />}
          {section === "payables" && <PayablesView />}
          {section === "confirmations" && <ConfirmationsView />}
          {section === "notifications" && <NotificationsView />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default SupplierPortalSection;
