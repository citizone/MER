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
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  cancelTicket,
  closeTable,
  completeTicket,
  createArea,
  createTable,
  fnbOrgId,
  listAreas,
  listOrders,
  listRecipes,
  listTables,
  listTickets,
  openOrder,
  startTicket,
  upsertRecipe,
  type DiningArea,
  type DiningTable,
  type FnbOrder,
  type KitchenTicket,
  type Recipe,
} from "@/lib/mer/fnb";

// ─────────────────────────────────────────────────────────────────────────────
// fnb-kitchen admin screens (frontend Phase 5 — Industry, FE-13).
// Submenus: orders / tickets / recipes / areas / tables.
// ─────────────────────────────────────────────────────────────────────────────

const OrdersView = () => {
  const orgId = useOrgId(fnbOrgId);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<FnbOrder> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    tableId: "",
    shiftId: "",
    warehouseId: "",
    customerId: "",
    paymentMethod: "cash",
    lines: "PHO-BO:2:85000",
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const [orders, tbls] = await Promise.all([
        listOrders(
          orgId,
          { status: (status || undefined) as FnbOrder["status"] | undefined },
          pageNum,
          20
        ),
        listTables(orgId, {}, 1, 100),
      ]);
      setPage(orders);
      setTables(tbls.items);
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, status, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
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
    if (!form.tableId || !form.shiftId || !form.warehouseId || lines.length === 0) {
      setError("Cần chọn bàn, nhập ca (shift ID), kho và ít nhất một dòng món.");
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await openOrder(orgId, {
        tableId: form.tableId,
        shiftId: form.shiftId,
        warehouseId: form.warehouseId,
        customerId: form.customerId || undefined,
        lines,
        paymentMethod: form.paymentMethod,
      });
      setSuccess("Đã mở order — POS đã ghi nhận doanh thu và phiếu bếp đã được tạo.");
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
        <Col xl={8}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3">
                <h5 className="card-title mb-0 flex-grow-1">Order tại bàn</h5>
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
                  <option value="open">Đang mở</option>
                  <option value="closed">Đã đóng</option>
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
                          <th>Bàn</th>
                          <th>Order POS</th>
                          <th>Tổng tiền</th>
                          <th>Phiếu bếp</th>
                          <th>Trạng thái</th>
                          <th>Đóng lúc</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(o => (
                          <tr key={o.id}>
                            <td className="fw-medium">
                              {tables.find(t => t.id === o.tableId)?.code ??
                                o.tableId.slice(0, 8)}
                            </td>
                            <td className="font-monospace fs-12">
                              {o.posOrderId.slice(0, 8)}…
                            </td>
                            <td>{fmtVnd(o.total)}</td>
                            <td>{o.ticketIds.length} phiếu</td>
                            <td>
                              <Badge color={o.status === "open" ? "info" : "secondary"}>
                                {o.status === "open" ? "Đang mở" : "Đã đóng"}
                              </Badge>
                            </td>
                            <td>{o.closedAt ? fmtTime(o.closedAt) : "—"}</td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={6} className="text-muted">
                              Chưa có order nào.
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
                Doanh thu và giá vốn được ghi một lần duy nhất ở POS; module
                F&amp;B chỉ giữ liên kết order ↔ bàn ↔ phiếu bếp. Đóng bàn ở
                mục &quot;Bàn&quot; sẽ đóng order đang mở của bàn đó.
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Mở order mới</h5>
              <FormGroup>
                <Label>Bàn</Label>
                <Input
                  type="select"
                  value={form.tableId}
                  onChange={e => setForm({ ...form, tableId: e.target.value })}
                >
                  <option value="">— Chọn bàn trống —</option>
                  {tables
                    .filter(t => t.status === "free")
                    .map(t => (
                      <option key={t.id} value={t.id}>
                        {t.code} ({t.seats} chỗ)
                      </option>
                    ))}
                </Input>
              </FormGroup>
              <FormGroup>
                <Label>ID ca bán hàng (POS shift)</Label>
                <Input
                  value={form.shiftId}
                  onChange={e => setForm({ ...form, shiftId: e.target.value })}
                  placeholder="UUID ca đang mở"
                />
              </FormGroup>
              <FormGroup>
                <Label>ID kho xuất nguyên liệu</Label>
                <Input
                  value={form.warehouseId}
                  onChange={e => setForm({ ...form, warehouseId: e.target.value })}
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
                <Label>Phương thức thanh toán</Label>
                <Input
                  type="select"
                  value={form.paymentMethod}
                  onChange={e => setForm({ ...form, paymentMethod: e.target.value })}
                >
                  <option value="cash">Tiền mặt</option>
                  <option value="card">Thẻ</option>
                  <option value="qr">QR</option>
                  <option value="wallet">Ví điện tử</option>
                </Input>
              </FormGroup>
              <FormGroup>
                <Label>Món (mỗi dòng: SKU:số lượng:đơn giá)</Label>
                <Input
                  type="textarea"
                  rows={3}
                  value={form.lines}
                  onChange={e => setForm({ ...form, lines: e.target.value })}
                />
              </FormGroup>
              <Button color="primary" disabled={busy} onClick={() => void submit()}>
                Mở order
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const TICKET_BADGE: Record<KitchenTicket["status"], string> = {
  queued: "secondary",
  cooking: "warning",
  served: "success",
  cancelled: "dark",
};

const TICKET_LABEL: Record<KitchenTicket["status"], string> = {
  queued: "Chờ chế biến",
  cooking: "Đang nấu",
  served: "Đã phục vụ",
  cancelled: "Đã huỷ",
};

const TicketsView = () => {
  const orgId = useOrgId(fnbOrgId);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<KitchenTicket> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const [tickets, tbls] = await Promise.all([
        listTickets(
          orgId,
          { status: (status || undefined) as KitchenTicket["status"] | undefined },
          pageNum,
          20
        ),
        listTables(orgId, {}, 1, 100),
      ]);
      setPage(tickets);
      setTables(tbls.items);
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
      <Card>
        <CardBody>
          <div className="d-flex align-items-center gap-2 mb-3">
            <h5 className="card-title mb-0 flex-grow-1">Phiếu bếp (KDS)</h5>
            <Input
              type="select"
              bsSize="sm"
              style={{ width: 170 }}
              value={status}
              onChange={e => {
                setStatus(e.target.value);
                setPageNum(1);
              }}
            >
              <option value="">Mọi trạng thái</option>
              {Object.entries(TICKET_LABEL).map(([value, label]) => (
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
                      <th>Số phiếu</th>
                      <th>Bàn</th>
                      <th>Món</th>
                      <th>Trạng thái</th>
                      <th style={{ width: 260 }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {page.items.map(t => (
                      <tr key={t.id}>
                        <td className="fw-medium">{t.number}</td>
                        <td>
                          {tables.find(x => x.id === t.tableId)?.code ??
                            t.tableId.slice(0, 8)}
                        </td>
                        <td>
                          {t.lines.map(l => `${l.dishSku} ×${l.quantity}`).join(", ")}
                        </td>
                        <td>
                          <Badge color={TICKET_BADGE[t.status]}>
                            {TICKET_LABEL[t.status]}
                          </Badge>
                          {t.servedAt && (
                            <div className="text-muted fs-11">
                              {fmtTime(t.servedAt)}
                            </div>
                          )}
                        </td>
                        <td>
                          <div className="d-flex flex-wrap gap-1">
                            {t.status === "queued" && (
                              <Button
                                size="sm"
                                color="warning"
                                outline
                                disabled={busy}
                                onClick={() =>
                                  void act(
                                    () => startTicket(orgId!, t.id),
                                    `Đã bắt đầu nấu phiếu ${t.number}.`
                                  )
                                }
                              >
                                Bắt đầu nấu
                              </Button>
                            )}
                            {t.status === "cooking" && (
                              <Button
                                size="sm"
                                color="success"
                                outline
                                disabled={busy}
                                onClick={() =>
                                  void act(
                                    () => completeTicket(orgId!, t.id),
                                    `Phiếu ${t.number} đã phục vụ.`
                                  )
                                }
                              >
                                Đã phục vụ
                              </Button>
                            )}
                            {(t.status === "queued" || t.status === "cooking") && (
                              <Button
                                size="sm"
                                color="danger"
                                outline
                                disabled={busy}
                                onClick={() =>
                                  void act(
                                    () => cancelTicket(orgId!, t.id),
                                    `Đã huỷ phiếu ${t.number}.`
                                  )
                                }
                              >
                                Huỷ phiếu
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {page.items.length === 0 && (
                      <tr>
                        <td colSpan={5} className="text-muted">
                          Chưa có phiếu bếp nào.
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

const RecipesView = () => {
  const orgId = useOrgId(fnbOrgId);
  const [page, setPage] = useState<PageResult<Recipe> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ dishSku: "", ingredients: "BEEF-RAW:0.15" });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(await listRecipes(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    if (!orgId || !form.dishSku) {
      setError("Cần nhập SKU món.");
      return;
    }
    const ingredients = form.ingredients
      .split("\n")
      .map(l => l.trim())
      .filter(Boolean)
      .map(l => {
        const [sku, quantity] = l.split(":");
        return { sku: (sku ?? "").trim(), quantity: Number(quantity ?? 0) };
      });
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await upsertRecipe(orgId, form.dishSku, ingredients);
      setSuccess(`Đã lưu định lượng cho món ${form.dishSku}.`);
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
              <h5 className="card-title mb-3">Định lượng món (recipe/BOM)</h5>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Món (SKU)</th>
                          <th>Nguyên liệu cho 1 phần</th>
                          <th>Cập nhật</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(r => (
                          <tr key={r.dishSku}>
                            <td className="fw-medium">{r.dishSku}</td>
                            <td>
                              {r.ingredients
                                .map(i => `${i.sku} ×${i.quantity}`)
                                .join(", ")}
                            </td>
                            <td>{fmtTime(r.updatedAt)}</td>
                            <td>
                              <Button
                                size="sm"
                                color="primary"
                                outline
                                onClick={() =>
                                  setForm({
                                    dishSku: r.dishSku,
                                    ingredients: r.ingredients
                                      .map(i => `${i.sku}:${i.quantity}`)
                                      .join("\n"),
                                  })
                                }
                              >
                                Sửa
                              </Button>
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={4} className="text-muted">
                              Chưa có định lượng nào.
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
                Định lượng là cơ sở để kho đối chiếu hao hụt nguyên liệu lý
                thuyết theo số phần đã bán.
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tạo / cập nhật định lượng</h5>
              <FormGroup>
                <Label>SKU món</Label>
                <Input
                  value={form.dishSku}
                  onChange={e => setForm({ ...form, dishSku: e.target.value })}
                  placeholder="VD: PHO-BO"
                />
              </FormGroup>
              <FormGroup>
                <Label>Nguyên liệu (mỗi dòng: SKU:số lượng cho 1 phần)</Label>
                <Input
                  type="textarea"
                  rows={4}
                  value={form.ingredients}
                  onChange={e => setForm({ ...form, ingredients: e.target.value })}
                />
              </FormGroup>
              <Button color="primary" disabled={busy} onClick={() => void submit()}>
                Lưu định lượng
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const TablesView = () => {
  const orgId = useOrgId(fnbOrgId);
  const [areas, setAreas] = useState<DiningArea[]>([]);
  const [page, setPage] = useState<PageResult<DiningTable> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [areaName, setAreaName] = useState("");
  const [form, setForm] = useState({ areaId: "", code: "", seats: "4" });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const [ars, tbls] = await Promise.all([
        listAreas(orgId, 1, 100),
        listTables(orgId, {}, pageNum, 20),
      ]);
      setAreas(ars.items);
      setPage(tbls);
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
              <h5 className="card-title mb-3">Bàn theo khu vực</h5>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Mã bàn</th>
                          <th>Khu vực</th>
                          <th>Số chỗ</th>
                          <th>Trạng thái</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(t => (
                          <tr key={t.id}>
                            <td className="fw-medium">{t.code}</td>
                            <td>
                              {areas.find(a => a.id === t.areaId)?.name ??
                                t.areaId.slice(0, 8)}
                            </td>
                            <td>{t.seats}</td>
                            <td>
                              <Badge
                                color={
                                  t.status === "occupied"
                                    ? "warning"
                                    : t.status === "reserved"
                                      ? "info"
                                      : "success"
                                }
                              >
                                {t.status === "occupied"
                                  ? "Đang có khách"
                                  : t.status === "reserved"
                                    ? "Đã đặt trước"
                                    : "Trống"}
                              </Badge>
                            </td>
                            <td>
                              {t.status === "occupied" && (
                                <Button
                                  size="sm"
                                  color="primary"
                                  outline
                                  disabled={busy}
                                  onClick={() =>
                                    void act(
                                      () => closeTable(orgId!, t.id),
                                      `Đã đóng bàn ${t.code} và order liên quan.`
                                    )
                                  }
                                >
                                  Đóng bàn
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={5} className="text-muted">
                              Chưa có bàn nào.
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
              <h5 className="card-title mb-3">Khu vực</h5>
              <div className="d-flex flex-wrap gap-1 mb-3">
                {areas.map(a => (
                  <Badge key={a.id} color="light" className="text-dark fs-12">
                    {a.name}
                  </Badge>
                ))}
                {areas.length === 0 && (
                  <span className="text-muted">Chưa có khu vực.</span>
                )}
              </div>
              <div className="d-flex gap-2 mb-4">
                <Input
                  value={areaName}
                  onChange={e => setAreaName(e.target.value)}
                  placeholder="Tên khu vực mới"
                />
                <Button
                  color="primary"
                  disabled={busy || !areaName}
                  onClick={() =>
                    void act(async () => {
                      await createArea(orgId!, areaName);
                      setAreaName("");
                    }, "Đã thêm khu vực.")
                  }
                >
                  Thêm
                </Button>
              </div>
              <h5 className="card-title mb-3">Thêm bàn</h5>
              <FormGroup>
                <Label>Khu vực</Label>
                <Input
                  type="select"
                  value={form.areaId}
                  onChange={e => setForm({ ...form, areaId: e.target.value })}
                >
                  <option value="">— Chọn khu vực —</option>
                  {areas.map(a => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Input>
              </FormGroup>
              <FormGroup>
                <Label>Mã bàn</Label>
                <Input
                  value={form.code}
                  onChange={e => setForm({ ...form, code: e.target.value })}
                  placeholder="VD: T05"
                />
              </FormGroup>
              <FormGroup>
                <Label>Số chỗ</Label>
                <Input
                  type="number"
                  value={form.seats}
                  onChange={e => setForm({ ...form, seats: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      createTable(orgId!, {
                        areaId: form.areaId,
                        code: form.code,
                        seats: Number(form.seats),
                      }),
                    "Đã thêm bàn."
                  )
                }
              >
                Thêm bàn
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const AreasView = () => {
  const orgId = useOrgId(fnbOrgId);
  const [page, setPage] = useState<PageResult<DiningArea> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const [ars, tbls] = await Promise.all([
        listAreas(orgId, pageNum, 20),
        listTables(orgId, {}, 1, 200),
      ]);
      setPage(ars);
      setTables(tbls.items);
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
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Khu vực phục vụ</h5>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Khu vực</th>
                          <th>Số bàn</th>
                          <th>Đang có khách</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(a => {
                          const mine = tables.filter(t => t.areaId === a.id);
                          return (
                            <tr key={a.id}>
                              <td className="fw-medium">{a.name}</td>
                              <td>{mine.length}</td>
                              <td>
                                {mine.filter(t => t.status === "occupied").length}
                              </td>
                            </tr>
                          );
                        })}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={3} className="text-muted">
                              Chưa có khu vực nào.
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
              <h5 className="card-title mb-3">Thêm khu vực</h5>
              <FormGroup>
                <Label>Tên khu vực</Label>
                <Input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="VD: Tầng 2 — ngoài trời"
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy || !name}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    await createArea(orgId!, name);
                    setSuccess("Đã thêm khu vực.");
                    setName("");
                    await load();
                  } catch (e) {
                    setError(errText(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Thêm khu vực
              </Button>
              <p className="text-muted fs-12 mt-3 mb-0">
                Quản lý bàn (thêm bàn, đóng bàn) nằm ở mục &quot;Bàn&quot;.
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const FnbSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    orders: "Order tại bàn",
    tickets: "Phiếu bếp",
    recipes: "Định lượng món",
    areas: "Khu vực phục vụ",
    tables: "Sơ đồ bàn",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? "F&B & bếp"}
          pageTitle="Ngành · F&B & bếp"
        />
        {section === "orders" && <OrdersView />}
        {section === "tickets" && <TicketsView />}
        {section === "recipes" && <RecipesView />}
        {section === "areas" && <AreasView />}
        {section === "tables" && <TablesView />}
      </div>
    </div>
  );
};

export default FnbSection;
