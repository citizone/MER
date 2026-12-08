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
  approveOrder,
  cancelOrder,
  createOrder,
  createSupplier,
  getOrder,
  listDraftReceipts,
  listOrders,
  listReceipts,
  listSuppliers,
  purOrgId,
  receiveGoods,
  updateSupplier,
  type DraftGoodsReceipt,
  type GoodsReceipt,
  type PurchaseOrder,
  type Supplier,
} from "@/lib/mer/purchasing";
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

const toMs = (value: string): number | undefined => {
  if (!value) return undefined;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};

const STATUS_LABEL: Record<string, string> = {
  draft: "Nháp",
  approved: "Đã duyệt",
  "partially-received": "Nhận một phần",
  received: "Đã nhận đủ",
  cancelled: "Đã huỷ",
};

const statusColor = (status: string): string => {
  switch (status) {
    case "received":
      return "success";
    case "approved":
      return "info";
    case "partially-received":
      return "primary";
    case "cancelled":
      return "secondary";
    default:
      return "warning";
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Purchasing — suppliers, purchase orders and goods receipts. A
// purchase order is the commitment; a goods receipt is the fact.
// Receipts move stock only through the catalog-inventory ledger and
// announce pur.goods-received, from which finance derives the
// payable. Draft receipts are prepared from supplier ASNs and move
// nothing until confirmed through the regular receipt flow.
// ─────────────────────────────────────────────────────────────────────────────

const SuppliersView = () => {
  const orgId = purOrgId();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [taxCode, setTaxCode] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [paymentTermDays, setPaymentTermDays] = useState("30");
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [editName, setEditName] = useState("");
  const [editTaxCode, setEditTaxCode] = useState("");
  const [editContact, setEditContact] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editTerm, setEditTerm] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listSuppliers(
        orgId,
        { search: search || undefined },
        page,
        pageSize
      );
      setSuppliers(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, search, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createSupplier(orgId, {
        code,
        name,
        taxCode: taxCode || undefined,
        contactName: contactName || undefined,
        phone: phone || undefined,
        email: email || undefined,
        address: address || undefined,
        paymentTermDays: Number(paymentTermDays) || undefined,
      });
      setCode("");
      setName("");
      setNotice("Đã thêm nhà cung cấp.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const saveEdit = async () => {
    if (!editing) return;
    setError(null);
    try {
      await updateSupplier(orgId, editing.id, {
        name: editName,
        taxCode: editTaxCode || undefined,
        contactName: editContact || undefined,
        phone: editPhone || undefined,
        email: editEmail || undefined,
        address: editAddress || undefined,
        paymentTermDays: editTerm ? Number(editTerm) : undefined,
      });
      setEditing(null);
      setNotice("Đã cập nhật nhà cung cấp.");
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
                <h5 className="card-title mb-0">Nhà cung cấp</h5>
                <Input
                  bsSize="sm"
                  style={{ width: 240 }}
                  value={search}
                  onChange={e => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Tìm theo mã / tên…"
                />
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Mã NCC</th>
                      <th>Tên</th>
                      <th>MST</th>
                      <th>Liên hệ</th>
                      <th>Hạn thanh toán</th>
                      <th>Trạng thái</th>
                      <th style={{ width: 90 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {suppliers.map(s => (
                      <tr key={s.id}>
                        <td className="fw-medium">{s.code}</td>
                        <td>{s.name}</td>
                        <td>{s.taxCode ?? "—"}</td>
                        <td>
                          {s.contactName ?? ""}
                          {s.phone ? ` · ${s.phone}` : ""}
                        </td>
                        <td>{s.paymentTermDays} ngày</td>
                        <td>
                          <Badge color={s.active ? "success" : "secondary"}>
                            {s.active ? "Đang giao dịch" : "Ngừng"}
                          </Badge>
                        </td>
                        <td>
                          <Button
                            size="sm"
                            color="light"
                            onClick={() => {
                              setEditing(s);
                              setEditName(s.name);
                              setEditTaxCode(s.taxCode ?? "");
                              setEditContact(s.contactName ?? "");
                              setEditPhone(s.phone ?? "");
                              setEditEmail(s.email ?? "");
                              setEditAddress(s.address ?? "");
                              setEditTerm(String(s.paymentTermDays));
                            }}
                          >
                            Sửa
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {suppliers.length === 0 && (
                      <tr>
                        <td colSpan={7} className="text-muted">
                          Chưa có nhà cung cấp nào.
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
              {editing && (
                <div className="border rounded p-3 mt-3">
                  <h6>Sửa nhà cung cấp {editing.code}</h6>
                  <Row>
                    <Col md={4}>
                      <FormGroup>
                        <Label>Tên</Label>
                        <Input
                          value={editName}
                          onChange={e => setEditName(e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup>
                        <Label>Mã số thuế</Label>
                        <Input
                          value={editTaxCode}
                          onChange={e => setEditTaxCode(e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup>
                        <Label>Hạn thanh toán (ngày)</Label>
                        <Input
                          type="number"
                          min={0}
                          value={editTerm}
                          onChange={e => setEditTerm(e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup>
                        <Label>Người liên hệ</Label>
                        <Input
                          value={editContact}
                          onChange={e => setEditContact(e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup>
                        <Label>Điện thoại</Label>
                        <Input
                          value={editPhone}
                          onChange={e => setEditPhone(e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup>
                        <Label>Email</Label>
                        <Input
                          value={editEmail}
                          onChange={e => setEditEmail(e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={8}>
                      <FormGroup>
                        <Label>Địa chỉ</Label>
                        <Input
                          value={editAddress}
                          onChange={e => setEditAddress(e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={4} className="d-flex align-items-end gap-2">
                      <Button color="primary" size="sm" onClick={() => void saveEdit()}>
                        Lưu
                      </Button>
                      <Button size="sm" onClick={() => setEditing(null)}>
                        Huỷ
                      </Button>
                    </Col>
                  </Row>
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">Thêm nhà cung cấp</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Mã NCC</Label>
                  <Input
                    required
                    value={code}
                    onChange={e => setCode(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Tên nhà cung cấp</Label>
                  <Input
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Mã số thuế</Label>
                  <Input
                    value={taxCode}
                    onChange={e => setTaxCode(e.target.value)}
                  />
                </FormGroup>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Người liên hệ</Label>
                      <Input
                        value={contactName}
                        onChange={e => setContactName(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Điện thoại</Label>
                      <Input
                        value={phone}
                        onChange={e => setPhone(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <FormGroup>
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Địa chỉ</Label>
                  <Input
                    value={address}
                    onChange={e => setAddress(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Hạn thanh toán (ngày)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={paymentTermDays}
                    onChange={e => setPaymentTermDays(e.target.value)}
                  />
                </FormGroup>
                <Button color="primary" type="submit">
                  Thêm nhà cung cấp
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

interface DraftOrderLine {
  sku: string;
  quantity: string;
  unitCost: string;
  vatRate: string;
}

const OrdersView = () => {
  const orgId = purOrgId();
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [statusFilter, setStatusFilter] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [selected, setSelected] = useState<PurchaseOrder | null>(null);
  const [receiveQty, setReceiveQty] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [supplierId, setSupplierId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [orderNote, setOrderNote] = useState("");
  const [lines, setLines] = useState<DraftOrderLine[]>([
    { sku: "", quantity: "1", unitCost: "", vatRate: "0.1" },
  ]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listOrders(
        orgId,
        {
          status: (statusFilter || undefined) as PurchaseOrder["status"] | undefined,
          supplierId: supplierFilter || undefined,
        },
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
  }, [orgId, statusFilter, supplierFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    listSuppliers(orgId, {}, 1, 100)
      .then(r => setSuppliers(r.items))
      .catch(() => undefined);
  }, [orgId]);

  const open = async (order: PurchaseOrder) => {
    setError(null);
    try {
      const fresh = await getOrder(orgId, order.id);
      setSelected(fresh);
      const qty: Record<string, string> = {};
      for (const line of fresh.lines) {
        qty[line.sku] = String(line.quantity - line.receivedQuantity);
      }
      setReceiveQty(qty);
    } catch (e) {
      setError(errText(e));
    }
  };

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await createOrder(orgId, {
        supplierId,
        warehouseId,
        expectedDate: toMs(expectedDate),
        note: orderNote || undefined,
        lines: lines
          .filter(l => l.sku)
          .map(l => ({
            sku: l.sku,
            quantity: Number(l.quantity) || 0,
            unitCost: Number(l.unitCost) || 0,
            vatRate: Number(l.vatRate) || 0,
          })),
      });
      setLines([{ sku: "", quantity: "1", unitCost: "", vatRate: "0.1" }]);
      setOrderNote("");
      setNotice("Đã tạo đơn mua hàng (nháp).");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(message);
      if (selected) await open(selected);
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const receive = async () => {
    if (!selected) return;
    const receiveLines = selected.lines
      .map(l => ({
        sku: l.sku,
        quantity: Number(receiveQty[l.sku] ?? 0) || 0,
      }))
      .filter(l => l.quantity > 0);
    await act(
      () => receiveGoods(orgId, selected.id, receiveLines),
      "Đã ghi phiếu nhập kho — tồn kho cập nhật qua sổ catalog-inventory và chứng từ phải trả được finance ghi nhận từ sự kiện pur.goods-received."
    );
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title">Đơn mua hàng (PO)</h5>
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
                {Object.keys(STATUS_LABEL).map(s => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </Input>
            </FormGroup>
            <FormGroup className="mb-0">
              <Label>Nhà cung cấp</Label>
              <Input
                type="select"
                bsSize="sm"
                value={supplierFilter}
                onChange={e => {
                  setSupplierFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Tất cả</option>
                {suppliers.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name}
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
                  <th>Nhà cung cấp</th>
                  <th>Kho nhận</th>
                  <th>Ngày dự kiến</th>
                  <th className="text-end">Tổng tiền</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {orders.map(o => (
                  <tr
                    key={o.id}
                    onClick={() => void open(o)}
                    style={{ cursor: "pointer" }}
                  >
                    <td className="fw-medium">{o.number}</td>
                    <td>
                      {suppliers.find(s => s.id === o.supplierId)?.name ?? o.supplierId}
                    </td>
                    <td>{o.warehouseId}</td>
                    <td>{fmtDate(o.expectedDate)}</td>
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
                      Chưa có đơn mua hàng nào.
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
          {selected && (
            <div className="border rounded p-3 mt-3">
              <div className="d-flex flex-wrap justify-content-between align-items-center">
                <h6 className="mb-0">
                  {selected.number} — Tổng {fmtVnd(selected.total)} (trước thuế{" "}
                  {fmtVnd(selected.subtotal)}, VAT {fmtVnd(selected.vatAmount)})
                </h6>
                <div className="d-flex gap-1">
                  {selected.status === "draft" && (
                    <Button
                      size="sm"
                      color="success"
                      onClick={() =>
                        void act(
                          () => approveOrder(orgId, selected.id),
                          "Đã duyệt đơn mua hàng."
                        )
                      }
                    >
                      Duyệt PO
                    </Button>
                  )}
                  {selected.status !== "received" &&
                    selected.status !== "cancelled" && (
                      <Button
                        size="sm"
                        color="light"
                        onClick={() =>
                          void act(
                            () => cancelOrder(orgId, selected.id),
                            "Đã huỷ đơn mua hàng."
                          )
                        }
                      >
                        Huỷ PO
                      </Button>
                    )}
                  <Button size="sm" onClick={() => setSelected(null)}>
                    Đóng
                  </Button>
                </div>
              </div>
              <Table responsive size="sm" className="align-middle mt-2">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th className="text-end">Đặt</th>
                    <th className="text-end">Đã nhận</th>
                    <th className="text-end">Đơn giá</th>
                    <th className="text-end">VAT</th>
                    <th style={{ width: 150 }}>Nhận đợt này</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.lines.map(line => (
                    <tr key={line.sku}>
                      <td>{line.sku}</td>
                      <td className="text-end">{line.quantity}</td>
                      <td className="text-end">{line.receivedQuantity}</td>
                      <td className="text-end">{fmtVnd(line.unitCost)}</td>
                      <td className="text-end">{(line.vatRate * 100).toFixed(0)}%</td>
                      <td>
                        <Input
                          type="number"
                          min={0}
                          bsSize="sm"
                          value={receiveQty[line.sku] ?? ""}
                          onChange={e =>
                            setReceiveQty({
                              ...receiveQty,
                              [line.sku]: e.target.value,
                            })
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              {(selected.status === "approved" ||
                selected.status === "partially-received") && (
                <Button color="primary" size="sm" onClick={() => void receive()}>
                  Ghi phiếu nhập kho
                </Button>
              )}
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h5 className="card-title">Tạo đơn mua hàng</h5>
          <Form onSubmit={create}>
            <Row>
              <Col md={4}>
                <FormGroup>
                  <Label>Nhà cung cấp</Label>
                  <Input
                    type="select"
                    required
                    value={supplierId}
                    onChange={e => setSupplierId(e.target.value)}
                  >
                    <option value="">— Chọn NCC —</option>
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.code} — {s.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
              <Col md={4}>
                <FormGroup>
                  <Label>Mã kho nhận</Label>
                  <Input
                    required
                    value={warehouseId}
                    onChange={e => setWarehouseId(e.target.value)}
                    placeholder="warehouse id…"
                  />
                </FormGroup>
              </Col>
              <Col md={4}>
                <FormGroup>
                  <Label>Ngày dự kiến nhận</Label>
                  <Input
                    type="date"
                    value={expectedDate}
                    onChange={e => setExpectedDate(e.target.value)}
                  />
                </FormGroup>
              </Col>
            </Row>
            {lines.map((line, idx) => (
              <Row key={idx} className="align-items-end">
                <Col md={4}>
                  <FormGroup>
                    <Label>SKU {idx + 1}</Label>
                    <Input
                      value={line.sku}
                      onChange={e => {
                        const next = [...lines];
                        next[idx] = { ...next[idx], sku: e.target.value };
                        setLines(next);
                      }}
                    />
                  </FormGroup>
                </Col>
                <Col md={2}>
                  <FormGroup>
                    <Label>Số lượng</Label>
                    <Input
                      type="number"
                      min={0}
                      value={line.quantity}
                      onChange={e => {
                        const next = [...lines];
                        next[idx] = { ...next[idx], quantity: e.target.value };
                        setLines(next);
                      }}
                    />
                  </FormGroup>
                </Col>
                <Col md={2}>
                  <FormGroup>
                    <Label>Đơn giá nhập</Label>
                    <Input
                      type="number"
                      min={0}
                      value={line.unitCost}
                      onChange={e => {
                        const next = [...lines];
                        next[idx] = { ...next[idx], unitCost: e.target.value };
                        setLines(next);
                      }}
                    />
                  </FormGroup>
                </Col>
                <Col md={2}>
                  <FormGroup>
                    <Label>VAT</Label>
                    <Input
                      type="select"
                      value={line.vatRate}
                      onChange={e => {
                        const next = [...lines];
                        next[idx] = { ...next[idx], vatRate: e.target.value };
                        setLines(next);
                      }}
                    >
                      <option value="0">0%</option>
                      <option value="0.05">5%</option>
                      <option value="0.08">8%</option>
                      <option value="0.1">10%</option>
                    </Input>
                  </FormGroup>
                </Col>
                <Col md={2}>
                  <FormGroup>
                    <Button
                      size="sm"
                      color="light"
                      disabled={lines.length <= 1}
                      onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                    >
                      Xoá dòng
                    </Button>
                  </FormGroup>
                </Col>
              </Row>
            ))}
            <div className="d-flex flex-wrap gap-2 align-items-center">
              <Button
                size="sm"
                color="light"
                onClick={() =>
                  setLines([
                    ...lines,
                    { sku: "", quantity: "1", unitCost: "", vatRate: "0.1" },
                  ])
                }
              >
                + Thêm dòng
              </Button>
              <Input
                className="w-auto"
                placeholder="Ghi chú đơn…"
                value={orderNote}
                onChange={e => setOrderNote(e.target.value)}
              />
              <Button color="primary" type="submit" className="ms-auto">
                Tạo PO
              </Button>
            </div>
          </Form>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ReceiptsView = () => {
  const orgId = purOrgId();
  const [receipts, setReceipts] = useState<GoodsReceipt[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [orderFilter, setOrderFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listReceipts(
        orgId,
        { purchaseOrderId: orderFilter || undefined },
        page,
        pageSize
      );
      setReceipts(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, orderFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">Phiếu nhập kho</h5>
          <FormGroup className="mb-3" style={{ maxWidth: 320 }}>
            <Label>Lọc theo mã đơn mua</Label>
            <Input
              value={orderFilter}
              onChange={e => {
                setOrderFilter(e.target.value);
                setPage(1);
              }}
              placeholder="purchase order id…"
            />
          </FormGroup>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Thời gian nhận</th>
                  <th>Đơn mua</th>
                  <th>Kho</th>
                  <th>Dòng hàng</th>
                  <th className="text-end">Tổng phiếu</th>
                </tr>
              </thead>
              <tbody>
                {receipts.map(r => (
                  <tr key={r.id}>
                    <td>{fmtTime(r.createdAt)}</td>
                    <td>{r.purchaseOrderId}</td>
                    <td>{r.warehouseId}</td>
                    <td>
                      {r.lines
                        .map(l => `${l.sku} × ${l.quantity} @ ${fmtVnd(l.unitCost)}`)
                        .join(", ")}
                    </td>
                    <td className="text-end">{fmtVnd(r.total)}</td>
                  </tr>
                ))}
                {receipts.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-muted">
                      Chưa có phiếu nhập nào.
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

const DraftReceiptsView = () => {
  const orgId = purOrgId();
  const [drafts, setDrafts] = useState<DraftGoodsReceipt[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [orderFilter, setOrderFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listDraftReceipts(
        orgId,
        { purchaseOrderId: orderFilter || undefined },
        page,
        pageSize
      );
      setDrafts(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, orderFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">Phiếu nhập nháp (từ ASN của nhà cung cấp)</h5>
          <p className="text-muted">
            Khi nhà cung cấp gửi ASN trên cổng supplier-portal, hệ thống chuẩn
            bị sẵn phiếu nhập nháp để kho đối chiếu khi hàng đến. Phiếu nháp
            không làm thay đổi tồn kho — số lượng thực nhận được xác nhận tại
            màn hình Đơn mua hàng qua luồng nhập kho chính thức.
          </p>
          <FormGroup className="mb-3" style={{ maxWidth: 320 }}>
            <Label>Lọc theo mã đơn mua</Label>
            <Input
              value={orderFilter}
              onChange={e => {
                setOrderFilter(e.target.value);
                setPage(1);
              }}
              placeholder="purchase order id…"
            />
          </FormGroup>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Thời gian tạo</th>
                  <th>ASN</th>
                  <th>Đơn mua</th>
                  <th>Kho</th>
                  <th>Dòng hàng (kèm lô / hạn dùng)</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {drafts.map(d => (
                  <tr key={d.id}>
                    <td>{fmtTime(d.createdAt)}</td>
                    <td>{d.asnId}</td>
                    <td>{d.purchaseOrderId}</td>
                    <td>{d.warehouseId}</td>
                    <td>
                      {d.lines
                        .map(
                          l =>
                            `${l.sku} × ${l.quantity}${l.lot ? ` (lô ${l.lot})` : ""}${l.expiryDate ? ` · HSD ${fmtDate(l.expiryDate)}` : ""}`
                        )
                        .join(", ")}
                    </td>
                    <td>
                      <Badge color="warning">Nháp</Badge>
                    </td>
                  </tr>
                ))}
                {drafts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      Chưa có phiếu nhập nháp nào.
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

const PurchasingSection = ({ section }: { section: string }) => {
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title="Mua hàng" pageTitle="Chuỗi cung ứng" />
          {section === "suppliers" && <SuppliersView />}
          {section === "orders" && <OrdersView />}
          {section === "receipts" && <ReceiptsView />}
          {section === "draft-receipts" && <DraftReceiptsView />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default PurchasingSection;
