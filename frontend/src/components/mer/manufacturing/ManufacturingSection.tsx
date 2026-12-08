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
  fmtNum,
  fmtTime,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  cancelOrder,
  completeOrder,
  createOrder,
  listBoms,
  listOrders,
  manufacturingOrgId,
  recordQc,
  resolveHold,
  startOrder,
  upsertBom,
  type Bom,
  type HoldDisposition,
  type ProductionOrder,
} from "@/lib/mer/manufacturing";

// ─────────────────────────────────────────────────────────────────────────────
// manufacturing-quality admin screens (frontend Phase 5 — Industry,
// FE-13). Submenus: orders / boms.
// ─────────────────────────────────────────────────────────────────────────────

const ORDER_BADGE: Record<ProductionOrder["status"], string> = {
  planned: "secondary",
  "in-progress": "info",
  completed: "success",
  cancelled: "dark",
};

const ORDER_LABEL: Record<ProductionOrder["status"], string> = {
  planned: "Đã lên kế hoạch",
  "in-progress": "Đang sản xuất",
  completed: "Hoàn thành",
  cancelled: "Đã huỷ",
};

const QC_BADGE: Record<ProductionOrder["qcStatus"], string> = {
  pending: "secondary",
  passed: "success",
  "quality-hold": "danger",
};

const QC_LABEL: Record<ProductionOrder["qcStatus"], string> = {
  pending: "Chưa QC",
  passed: "QC đạt",
  "quality-hold": "Giữ chất lượng (hold)",
};

const OrdersView = () => {
  const orgId = useOrgId(manufacturingOrgId);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<ProductionOrder> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [boms, setBoms] = useState<Bom[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<ProductionOrder | null>(null);
  const [form, setForm] = useState({ bomId: "", warehouseId: "", plannedQuantity: "100" });
  const [qcForm, setQcForm] = useState({
    criteria: "Ngoại quan:pass\nTrọng lượng:pass",
    checkedBy: "",
  });
  const [produced, setProduced] = useState("");

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const [orders, bomPage] = await Promise.all([
        listOrders(
          orgId,
          { status: (status || undefined) as ProductionOrder["status"] | undefined },
          pageNum,
          20
        ),
        listBoms(orgId, {}, 1, 100),
      ]);
      setPage(orders);
      setBoms(bomPage.items);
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
      const result = (await fn()) as ProductionOrder | undefined;
      if (result && typeof result === "object" && "id" in result) {
        setSelected(result);
      }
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
        <Col xl={selected ? 7 : 8}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3">
                <h5 className="card-title mb-0 flex-grow-1">Lệnh sản xuất</h5>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 180 }}
                  value={status}
                  onChange={e => {
                    setStatus(e.target.value);
                    setPageNum(1);
                  }}
                >
                  <option value="">Mọi trạng thái</option>
                  {Object.entries(ORDER_LABEL).map(([value, label]) => (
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
                          <th>Số lệnh</th>
                          <th>Sản phẩm</th>
                          <th>Kế hoạch</th>
                          <th>Đã sản xuất</th>
                          <th>Trạng thái</th>
                          <th>QC</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(o => (
                          <tr
                            key={o.id}
                            onClick={() => setSelected(o)}
                            style={{ cursor: "pointer" }}
                            className={selected?.id === o.id ? "table-active" : ""}
                          >
                            <td className="fw-medium">{o.number}</td>
                            <td>{o.productSku}</td>
                            <td>{fmtNum(o.plannedQuantity)}</td>
                            <td>
                              {o.producedQuantity !== undefined
                                ? fmtNum(o.producedQuantity)
                                : "—"}
                              {o.lossQuantity !== undefined && o.lossQuantity > 0 && (
                                <span className="text-danger">
                                  {" "}
                                  (hao hụt {fmtNum(o.lossQuantity)})
                                </span>
                              )}
                            </td>
                            <td>
                              <Badge color={ORDER_BADGE[o.status]}>
                                {ORDER_LABEL[o.status]}
                              </Badge>
                            </td>
                            <td>
                              <Badge color={QC_BADGE[o.qcStatus]}>
                                {QC_LABEL[o.qcStatus]}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={6} className="text-muted">
                              Chưa có lệnh sản xuất nào.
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
                Bấm vào một lệnh để xem chi tiết QC và thao tác. Lệnh chỉ hoàn
                thành được khi QC đạt (hoặc hold đã được xử lý chấp nhận).
              </p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tạo lệnh sản xuất</h5>
              <Row>
                <Col md={5}>
                  <FormGroup>
                    <Label>Định mức (BOM)</Label>
                    <Input
                      type="select"
                      value={form.bomId}
                      onChange={e => setForm({ ...form, bomId: e.target.value })}
                    >
                      <option value="">— Chọn BOM —</option>
                      {boms.map(b => (
                        <option key={b.id} value={b.id}>
                          {b.productSku}
                        </option>
                      ))}
                    </Input>
                  </FormGroup>
                </Col>
                <Col md={4}>
                  <FormGroup>
                    <Label>ID kho sản xuất</Label>
                    <Input
                      value={form.warehouseId}
                      onChange={e =>
                        setForm({ ...form, warehouseId: e.target.value })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={3}>
                  <FormGroup>
                    <Label>Số lượng kế hoạch</Label>
                    <Input
                      type="number"
                      value={form.plannedQuantity}
                      onChange={e =>
                        setForm({ ...form, plannedQuantity: e.target.value })
                      }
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
                      createOrder(orgId!, {
                        bomId: form.bomId,
                        warehouseId: form.warehouseId,
                        plannedQuantity: Number(form.plannedQuantity),
                      }),
                    "Đã tạo lệnh sản xuất."
                  )
                }
              >
                Tạo lệnh
              </Button>
            </CardBody>
          </Card>
        </Col>
        {selected && (
          <Col xl={5}>
            <Card>
              <CardBody>
                <div className="d-flex align-items-center mb-3">
                  <h5 className="card-title mb-0 flex-grow-1">
                    {selected.number} — {selected.productSku}
                  </h5>
                  <Button size="sm" close onClick={() => setSelected(null)} />
                </div>
                <p className="mb-1">
                  Trạng thái:{" "}
                  <Badge color={ORDER_BADGE[selected.status]}>
                    {ORDER_LABEL[selected.status]}
                  </Badge>{" "}
                  QC:{" "}
                  <Badge color={QC_BADGE[selected.qcStatus]}>
                    {QC_LABEL[selected.qcStatus]}
                  </Badge>
                </p>
                <p className="text-muted fs-12">
                  Kho: {selected.warehouseId.slice(0, 8)}… · Kế hoạch{" "}
                  {fmtNum(selected.plannedQuantity)}
                  {selected.startedAt && ` · Bắt đầu ${fmtTime(selected.startedAt)}`}
                  {selected.completedAt &&
                    ` · Hoàn thành ${fmtTime(selected.completedAt)}`}
                </p>
                <div className="d-flex flex-wrap gap-1 mb-3">
                  {selected.status === "planned" && (
                    <Button
                      size="sm"
                      color="info"
                      disabled={busy}
                      onClick={() =>
                        void act(
                          () => startOrder(orgId!, selected.id),
                          "Đã bắt đầu sản xuất — nguyên liệu đã xuất theo BOM."
                        )
                      }
                    >
                      Bắt đầu sản xuất
                    </Button>
                  )}
                  {selected.status !== "completed" &&
                    selected.status !== "cancelled" && (
                      <Button
                        size="sm"
                        color="danger"
                        outline
                        disabled={busy}
                        onClick={() =>
                          void act(
                            () => cancelOrder(orgId!, selected.id),
                            "Đã huỷ lệnh sản xuất."
                          )
                        }
                      >
                        Huỷ lệnh
                      </Button>
                    )}
                </div>
                <h6>Lịch sử QC</h6>
                {selected.qcChecks.length === 0 && (
                  <p className="text-muted fs-12">Chưa có lần kiểm tra nào.</p>
                )}
                {selected.qcChecks.map((check, i) => (
                  <div key={i} className="border rounded p-2 mb-2">
                    <Badge color={check.result === "pass" ? "success" : "danger"}>
                      {check.result === "pass" ? "Đạt" : "Không đạt"}
                    </Badge>{" "}
                    <span className="text-muted fs-12">
                      {fmtTime(check.checkedAt)}
                      {check.checkedBy && ` · ${check.checkedBy}`}
                    </span>
                    <ul className="mb-0 mt-1 fs-13">
                      {check.criteria.map((c, j) => (
                        <li key={j}>
                          {c.name}:{" "}
                          <strong>{c.result === "pass" ? "Đạt" : "Không đạt"}</strong>
                          {c.notes && ` — ${c.notes}`}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                {selected.status === "in-progress" && (
                  <React.Fragment>
                    <h6 className="mt-3">Ghi nhận QC</h6>
                    <FormGroup>
                      <Label>Tiêu chí (mỗi dòng: Tên:pass hoặc Tên:fail)</Label>
                      <Input
                        type="textarea"
                        rows={3}
                        value={qcForm.criteria}
                        onChange={e =>
                          setQcForm({ ...qcForm, criteria: e.target.value })
                        }
                      />
                    </FormGroup>
                    <FormGroup>
                      <Label>Người kiểm tra</Label>
                      <Input
                        value={qcForm.checkedBy}
                        onChange={e =>
                          setQcForm({ ...qcForm, checkedBy: e.target.value })
                        }
                      />
                    </FormGroup>
                    <Button
                      size="sm"
                      color="primary"
                      disabled={busy}
                      onClick={() =>
                        void act(
                          () =>
                            recordQc(orgId!, selected.id, {
                              criteria: qcForm.criteria
                                .split("\n")
                                .map(l => l.trim())
                                .filter(Boolean)
                                .map(l => {
                                  const [name, result] = l.split(":");
                                  return {
                                    name: (name ?? "").trim(),
                                    result:
                                      (result ?? "").trim() === "fail"
                                        ? ("fail" as const)
                                        : ("pass" as const),
                                  };
                                }),
                              checkedBy: qcForm.checkedBy || undefined,
                            }),
                          "Đã ghi nhận kết quả QC."
                        )
                      }
                    >
                      Ghi nhận QC
                    </Button>
                  </React.Fragment>
                )}
                {selected.qcStatus === "quality-hold" && (
                  <React.Fragment>
                    <Alert color="danger" className="mt-3 py-2">
                      Lệnh đang bị giữ chất lượng — sản phẩm chưa được nhập kho
                      bán. Chọn hướng xử lý:
                    </Alert>
                    <div className="d-flex gap-1">
                      {(
                        [
                          ["accept", "Chấp nhận (miễn QC)"],
                          ["rework", "Làm lại (rework)"],
                          ["scrap", "Huỷ bỏ (scrap)"],
                        ] as [HoldDisposition, string][]
                      ).map(([value, label]) => (
                        <Button
                          key={value}
                          size="sm"
                          color={value === "scrap" ? "danger" : "warning"}
                          outline
                          disabled={busy}
                          onClick={() =>
                            void act(
                              () => resolveHold(orgId!, selected.id, value),
                              `Đã xử lý hold: ${label}.`
                            )
                          }
                        >
                          {label}
                        </Button>
                      ))}
                    </div>
                  </React.Fragment>
                )}
                {selected.status === "in-progress" &&
                  selected.qcStatus === "passed" && (
                    <React.Fragment>
                      <h6 className="mt-3">Hoàn thành lệnh</h6>
                      <div className="d-flex gap-2">
                        <Input
                          type="number"
                          placeholder="Số lượng thực tế sản xuất"
                          value={produced}
                          onChange={e => setProduced(e.target.value)}
                        />
                        <Button
                          color="success"
                          disabled={busy || !produced}
                          onClick={() =>
                            void act(
                              () =>
                                completeOrder(orgId!, selected.id, Number(produced)),
                              "Đã hoàn thành lệnh — thành phẩm đã nhập kho."
                            )
                          }
                        >
                          Hoàn thành
                        </Button>
                      </div>
                    </React.Fragment>
                  )}
              </CardBody>
            </Card>
          </Col>
        )}
      </Row>
    </React.Fragment>
  );
};

const BomsView = () => {
  const orgId = useOrgId(manufacturingOrgId);
  const [page, setPage] = useState<PageResult<Bom> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ productSku: "", lines: "CA-THU-RAW:0.6" });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(await listBoms(orgId, {}, pageNum, 20));
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    if (!orgId || !form.productSku) {
      setError("Cần nhập SKU sản phẩm.");
      return;
    }
    const lines = form.lines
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
      await upsertBom(orgId, form.productSku, lines);
      setSuccess(`Đã lưu BOM cho ${form.productSku}.`);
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
              <h5 className="card-title mb-3">Định mức sản xuất (BOM)</h5>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Sản phẩm</th>
                          <th>Nguyên liệu cho 1 thành phẩm</th>
                          <th>Trạng thái</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(b => (
                          <tr key={b.id}>
                            <td className="fw-medium">{b.productSku}</td>
                            <td>
                              {b.lines.map(l => `${l.sku} ×${l.quantity}`).join(", ")}
                            </td>
                            <td>
                              <Badge color={b.active ? "success" : "secondary"}>
                                {b.active ? "Đang dùng" : "Ngừng dùng"}
                              </Badge>
                            </td>
                            <td>
                              <Button
                                size="sm"
                                color="primary"
                                outline
                                onClick={() =>
                                  setForm({
                                    productSku: b.productSku,
                                    lines: b.lines
                                      .map(l => `${l.sku}:${l.quantity}`)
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
                              Chưa có BOM nào.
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
              <h5 className="card-title mb-3">Tạo / cập nhật BOM</h5>
              <FormGroup>
                <Label>SKU sản phẩm</Label>
                <Input
                  value={form.productSku}
                  onChange={e => setForm({ ...form, productSku: e.target.value })}
                  placeholder="VD: CHA-CA-500G"
                />
              </FormGroup>
              <FormGroup>
                <Label>Dòng nguyên liệu (mỗi dòng: SKU:số lượng)</Label>
                <Input
                  type="textarea"
                  rows={4}
                  value={form.lines}
                  onChange={e => setForm({ ...form, lines: e.target.value })}
                />
              </FormGroup>
              <Button color="primary" disabled={busy} onClick={() => void submit()}>
                Lưu BOM
              </Button>
              <p className="text-muted fs-12 mt-3 mb-0">
                Mỗi sản phẩm có một BOM đang hiệu lực; lưu lại cùng SKU sẽ thay
                thế định mức cũ (upsert).
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const ManufacturingSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    orders: "Lệnh sản xuất & QC",
    boms: "Định mức sản xuất (BOM)",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? "Sản xuất & chất lượng"}
          pageTitle="Ngành · Sản xuất & QC"
        />
        {section === "orders" && <OrdersView />}
        {section === "boms" && <BomsView />}
      </div>
    </div>
  );
};

export default ManufacturingSection;
