"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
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
import { USE_MOCK } from "@/lib/mer/api";
import {
  adjustStock,
  createWarehouse,
  inventoryOrgId,
  issueStock,
  listBalances,
  listBalancesByCondition,
  listMovements,
  listWarehouses,
  receiveStock,
  releaseReservation,
  reserveStock,
  setThreshold,
  transferStock,
  type ConditionStockReport,
  type StockBalance,
  type StockMovement,
  type Warehouse,
} from "@/lib/mer/inventory";

// ─────────────────────────────────────────────────────────────────────────────
// catalog-inventory screens — the REFERENCE implementation for the
// frontend module waves. Every submenu of the module (from
// src/config/module-menus.ts) renders a real screen here, wired to the
// ARCH-03 API through src/lib/mer/inventory.ts (with the foundation's
// NEXT_PUBLIC_USE_MOCK fixture fallback). Later waves copy this pattern:
// one dispatcher per module, one component per submenu kind.
// ─────────────────────────────────────────────────────────────────────────────

const fmtTime = (ms: number) =>
  new Date(ms).toLocaleString("vi-VN", { hour12: false });

function useOrgId() {
  const [orgId] = useState<string>(() => inventoryOrgId());
  return orgId;
}

function MockNotice() {
  if (!USE_MOCK) return null;
  return (
    <Alert color="info" className="py-2">
      Đang ở chế độ <strong>mock</strong> (NEXT_PUBLIC_USE_MOCK=true): dữ liệu
      mẫu cục bộ, không gọi API thật.
    </Alert>
  );
}

function ErrorNotice({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <Alert color="danger" className="py-2">
      {error}
    </Alert>
  );
}

function useWarehouses(orgId: string) {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    listWarehouses(orgId)
      .then(setWarehouses)
      .catch(e => setError(e?.message || "Không tải được danh sách kho."));
  }, [orgId]);
  useEffect(reload, [reload]);
  return { warehouses, error, reload };
}

const warehouseName = (warehouses: Warehouse[], id: string) =>
  warehouses.find(w => w.id === id)?.name || id;

// ── Warehouses (functions) ─────────────────────────────────────────────────
function WarehousesSection() {
  const orgId = useOrgId();
  const { warehouses, error, reload } = useWarehouses(orgId);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      await createWarehouse(orgId, { code, name });
      setCode("");
      setName("");
      setSaved(true);
      reload();
    } catch (err: any) {
      setSaveError(err?.message || "Không tạo được kho.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb title="Kho hàng" pageTitle="Tồn kho" />
      <MockNotice />
      <ErrorNotice error={error} />
      <Row>
        <Col lg={8}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Danh sách kho</h5>
              <Table className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>Mã kho</th>
                    <th>Tên kho</th>
                    <th>Trạng thái</th>
                    <th>Ngày tạo</th>
                  </tr>
                </thead>
                <tbody>
                  {warehouses.map(w => (
                    <tr key={w.id}>
                      <td>
                        <code>{w.code}</code>
                      </td>
                      <td>{w.name}</td>
                      <td>
                        <Badge color={w.active ? "success" : "secondary"}>
                          {w.active ? "Đang hoạt động" : "Ngừng"}
                        </Badge>
                      </td>
                      <td>{fmtTime(w.createdAt)}</td>
                    </tr>
                  ))}
                  {warehouses.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-center text-muted">
                        Chưa có kho nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </Col>
        <Col lg={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tạo kho mới</h5>
              {saved && (
                <Alert color="success" className="py-2">
                  Đã tạo kho.
                </Alert>
              )}
              <ErrorNotice error={saveError} />
              <Form onSubmit={submit}>
                <FormGroup>
                  <Label for="wh-code">Mã kho</Label>
                  <Input
                    id="wh-code"
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    placeholder="KHO-HCM-02"
                    required
                  />
                </FormGroup>
                <FormGroup>
                  <Label for="wh-name">Tên kho</Label>
                  <Input
                    id="wh-name"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Kho chi nhánh…"
                    required
                  />
                </FormGroup>
                <Button color="primary" type="submit" disabled={saving}>
                  {saving ? <Spinner size="sm" /> : "Tạo kho"}
                </Button>
              </Form>
              <p className="text-muted mt-3 mb-0 fs-13">
                POST /orgs/:orgId/inventory/warehouses ·
                quyền <code>catalog-inventory.manage</code>
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

// ── Balances (functions) ───────────────────────────────────────────────────
function BalancesSection() {
  const orgId = useOrgId();
  const { warehouses } = useWarehouses(orgId);
  const [warehouseId, setWarehouseId] = useState("");
  const [sku, setSku] = useState("");
  const [rows, setRows] = useState<StockBalance[]>([]);
  const [condition, setCondition] = useState<ConditionStockReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      listBalances(orgId, {
        warehouseId: warehouseId || undefined,
        sku: sku || undefined,
      }),
      listBalancesByCondition(orgId, warehouseId || undefined),
    ])
      .then(([b, c]) => {
        setRows(b);
        setCondition(c);
      })
      .catch(e => setError(e?.message || "Không tải được số dư tồn."))
      .finally(() => setLoading(false));
  }, [orgId, warehouseId, sku]);

  useEffect(load, [load]);

  return (
    <React.Fragment>
      <BreadCrumb title="Số dư tồn kho" pageTitle="Tồn kho" />
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <Row className="g-2 mb-3">
            <Col md={4}>
              <Input
                type="select"
                value={warehouseId}
                onChange={e => setWarehouseId(e.target.value)}
              >
                <option value="">Tất cả kho</option>
                {warehouses.map(w => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Input>
            </Col>
            <Col md={4}>
              <Input
                value={sku}
                onChange={e => setSku(e.target.value)}
                placeholder="Lọc theo SKU…"
              />
            </Col>
            <Col md={2}>
              <Button color="primary" onClick={load} disabled={loading}>
                {loading ? <Spinner size="sm" /> : "Tải lại"}
              </Button>
            </Col>
          </Row>
          <Table className="table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Kho</th>
                <th className="text-end">Tồn thực</th>
                <th className="text-end">Đã giữ chỗ</th>
                <th className="text-end">Khả dụng</th>
                <th className="text-end">Ngưỡng thấp</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b, i) => (
                <tr key={`${b.warehouseId}-${b.sku}-${i}`}>
                  <td>
                    <code>{b.sku}</code>
                  </td>
                  <td>{warehouseName(warehouses, b.warehouseId)}</td>
                  <td className="text-end">{b.onHand}</td>
                  <td className="text-end">{b.reserved}</td>
                  <td className="text-end">
                    {b.lowStockThreshold !== undefined &&
                    b.available <= b.lowStockThreshold ? (
                      <span className="text-danger fw-semibold">
                        {b.available}
                      </span>
                    ) : (
                      b.available
                    )}
                  </td>
                  <td className="text-end">{b.lowStockThreshold ?? "—"}</td>
                </tr>
              ))}
              {rows.length === 0 && !loading && (
                <tr>
                  <td colSpan={6} className="text-center text-muted">
                    Không có số dư nào khớp bộ lọc.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </CardBody>
      </Card>
      {condition && (
        <Card>
          <CardBody>
            <h5 className="card-title mb-2">
              Tồn theo tình trạng hàng (GAP-13)
            </h5>
            <p className="text-muted mb-0">
              Hàng mới: tồn {condition.totals.new.onHand} · khả dụng{" "}
              {condition.totals.new.available}. Hàng đã qua sử dụng: tồn{" "}
              {condition.totals.used.onHand} · khả dụng{" "}
              {condition.totals.used.available}. Chi tiết{" "}
              {condition.rows.length} dòng từ{" "}
              <code>GET /inventory/balances/by-condition</code>.
            </p>
          </CardBody>
        </Card>
      )}
    </React.Fragment>
  );
}

// ── Movements (logs + tracking) ────────────────────────────────────────────
const MOVEMENT_LABELS: Record<string, string> = {
  receipt: "Nhập kho",
  issue: "Xuất kho",
  adjustment: "Điều chỉnh",
  "transfer-out": "Chuyển đi",
  "transfer-in": "Chuyển đến",
  return: "Trả hàng",
  reserve: "Giữ chỗ",
  release: "Huỷ giữ chỗ",
};

function MovementsSection() {
  const orgId = useOrgId();
  const { warehouses } = useWarehouses(orgId);
  const [warehouseId, setWarehouseId] = useState("");
  const [sku, setSku] = useState("");
  const [rows, setRows] = useState<StockMovement[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    listMovements(orgId, {
      warehouseId: warehouseId || undefined,
      sku: sku || undefined,
    })
      .then(setRows)
      .catch(e => setError(e?.message || "Không tải được biến động kho."));
  }, [orgId, warehouseId, sku]);

  useEffect(load, [load]);

  return (
    <React.Fragment>
      <BreadCrumb title="Biến động kho" pageTitle="Tồn kho" />
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <Row className="g-2 mb-3">
            <Col md={4}>
              <Input
                type="select"
                value={warehouseId}
                onChange={e => setWarehouseId(e.target.value)}
              >
                <option value="">Tất cả kho</option>
                {warehouses.map(w => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Input>
            </Col>
            <Col md={4}>
              <Input
                value={sku}
                onChange={e => setSku(e.target.value)}
                placeholder="Lọc theo SKU…"
              />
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
                <th>Loại</th>
                <th>SKU</th>
                <th>Kho</th>
                <th className="text-end">Δ tồn</th>
                <th className="text-end">Δ giữ chỗ</th>
                <th>Tham chiếu</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(m => (
                <tr key={m.id}>
                  <td>{fmtTime(m.createdAt)}</td>
                  <td>{MOVEMENT_LABELS[m.type] || m.type}</td>
                  <td>
                    <code>{m.sku}</code>
                  </td>
                  <td>{warehouseName(warehouses, m.warehouseId)}</td>
                  <td className="text-end">{m.quantityDelta}</td>
                  <td className="text-end">{m.reservedDelta}</td>
                  <td>
                    {m.referenceId ? (
                      <span>
                        {m.referenceType}: <code>{m.referenceId}</code>
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-muted">
                    Chưa có biến động nào. Sổ kho là append-only — mọi thay
                    đổi tồn đều xuất hiện tại đây.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <p className="text-muted mt-3 mb-0 fs-13">
            Nhật ký hệ thống đầy đủ (mọi module) nằm ở{" "}
            <a href="/modules/audit-activity/audit-logs">
              Nhật ký &amp; Audit
            </a>
            .
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── Stock actions (receipts / issues / adjustments / transfers / reservations)
type ActionKind = "receipts" | "issues" | "adjustments" | "transfers" | "reservations";

const ACTION_META: Record<
  ActionKind,
  { title: string; endpoint: string; submitLabel: string }
> = {
  receipts: {
    title: "Nhập kho",
    endpoint: "POST /orgs/:orgId/inventory/receipts",
    submitLabel: "Ghi phiếu nhập",
  },
  issues: {
    title: "Xuất kho",
    endpoint: "POST /orgs/:orgId/inventory/issues",
    submitLabel: "Ghi phiếu xuất",
  },
  adjustments: {
    title: "Điều chỉnh tồn",
    endpoint: "POST /orgs/:orgId/inventory/adjustments",
    submitLabel: "Ghi điều chỉnh",
  },
  transfers: {
    title: "Chuyển kho",
    endpoint: "POST /orgs/:orgId/inventory/transfers",
    submitLabel: "Chuyển kho",
  },
  reservations: {
    title: "Giữ chỗ tồn kho",
    endpoint: "POST /orgs/:orgId/inventory/reservations (+ /release)",
    submitLabel: "Giữ chỗ",
  },
};

function StockActionSection({ kind }: { kind: ActionKind }) {
  const orgId = useOrgId();
  const { warehouses } = useWarehouses(orgId);
  const meta = ACTION_META[kind];
  const [warehouseId, setWarehouseId] = useState("");
  const [toWarehouseId, setToWarehouseId] = useState("");
  const [sku, setSku] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [delta, setDelta] = useState("0");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    if (!warehouseId && warehouses.length > 0) setWarehouseId(warehouses[0].id);
    if (!toWarehouseId && warehouses.length > 1) setToWarehouseId(warehouses[1].id);
  }, [warehouses, warehouseId, toWarehouseId]);

  const run = async (mode: "main" | "release") => {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const qty = Number(quantity);
      if (kind === "transfers") {
        await transferStock(orgId, {
          fromWarehouseId: warehouseId,
          toWarehouseId,
          sku,
          quantity: qty,
        });
      } else if (kind === "receipts") {
        await receiveStock(orgId, { warehouseId, sku, quantity: qty, reason: reason || undefined });
      } else if (kind === "issues") {
        await issueStock(orgId, { warehouseId, sku, quantity: qty, reason: reason || undefined });
      } else if (kind === "adjustments") {
        await adjustStock(orgId, {
          warehouseId,
          sku,
          quantity: qty,
          delta: Number(delta),
          reason: reason || undefined,
        });
      } else if (kind === "reservations" && mode === "release") {
        await releaseReservation(orgId, { warehouseId, sku, quantity: qty, reason: reason || undefined });
      } else {
        await reserveStock(orgId, { warehouseId, sku, quantity: qty, reason: reason || undefined });
      }
      setDone("Đã ghi nhận. Kiểm tra kết quả ở mục Biến động kho.");
    } catch (e: any) {
      setError(e?.message || "Thao tác thất bại.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb title={meta.title} pageTitle="Tồn kho" />
      <MockNotice />
      <Card>
        <CardBody>
          {done && (
            <Alert color="success" className="py-2">
              {done}
            </Alert>
          )}
          <ErrorNotice error={error} />
          <Form
            onSubmit={e => {
              e.preventDefault();
              run("main");
            }}
          >
            <Row>
              <Col md={4}>
                <FormGroup>
                  <Label>{kind === "transfers" ? "Từ kho" : "Kho"}</Label>
                  <Input
                    type="select"
                    value={warehouseId}
                    onChange={e => setWarehouseId(e.target.value)}
                    required
                  >
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
              {kind === "transfers" && (
                <Col md={4}>
                  <FormGroup>
                    <Label>Đến kho</Label>
                    <Input
                      type="select"
                      value={toWarehouseId}
                      onChange={e => setToWarehouseId(e.target.value)}
                      required
                    >
                      {warehouses.map(w => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </Input>
                  </FormGroup>
                </Col>
              )}
              <Col md={4}>
                <FormGroup>
                  <Label>SKU</Label>
                  <Input
                    value={sku}
                    onChange={e => setSku(e.target.value)}
                    placeholder="IP15-128-BLK"
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>Số lượng</Label>
                  <Input
                    type="number"
                    min={0}
                    value={quantity}
                    onChange={e => setQuantity(e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
              {kind === "adjustments" && (
                <Col md={2}>
                  <FormGroup>
                    <Label>Delta (+/-)</Label>
                    <Input
                      type="number"
                      value={delta}
                      onChange={e => setDelta(e.target.value)}
                      required
                    />
                  </FormGroup>
                </Col>
              )}
              {kind !== "transfers" && (
                <Col md={6}>
                  <FormGroup>
                    <Label>Lý do</Label>
                    <Input
                      value={reason}
                      onChange={e => setReason(e.target.value)}
                      placeholder="Không bắt buộc"
                    />
                  </FormGroup>
                </Col>
              )}
            </Row>
            <div className="d-flex gap-2">
              <Button color="primary" type="submit" disabled={busy}>
                {busy ? <Spinner size="sm" /> : meta.submitLabel}
              </Button>
              {kind === "reservations" && (
                <Button
                  color="secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => run("release")}
                >
                  Huỷ giữ chỗ
                </Button>
              )}
            </div>
          </Form>
          <p className="text-muted mt-3 mb-0 fs-13">
            <code>{meta.endpoint}</code> · quyền{" "}
            <code>catalog-inventory.manage</code>. Mọi thao tác ghi một dòng
            vào sổ biến động kho (append-only).
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── Thresholds (settings) ──────────────────────────────────────────────────
function ThresholdsSection() {
  const orgId = useOrgId();
  const { warehouses } = useWarehouses(orgId);
  const [warehouseId, setWarehouseId] = useState("");
  const [sku, setSku] = useState("");
  const [threshold, setThresholdValue] = useState("10");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!warehouseId && warehouses.length > 0) setWarehouseId(warehouses[0].id);
  }, [warehouses, warehouseId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setDone(false);
    try {
      await setThreshold(orgId, {
        warehouseId,
        sku,
        threshold: Number(threshold),
      });
      setDone(true);
    } catch (err: any) {
      setError(err?.message || "Không lưu được ngưỡng.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb title="Ngưỡng tồn kho" pageTitle="Tồn kho" />
      <MockNotice />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Ngưỡng cảnh báo tồn thấp</h5>
          {done && (
            <Alert color="success" className="py-2">
              Đã lưu ngưỡng.
            </Alert>
          )}
          <ErrorNotice error={error} />
          <Form onSubmit={submit}>
            <Row>
              <Col md={4}>
                <FormGroup>
                  <Label>Kho</Label>
                  <Input
                    type="select"
                    value={warehouseId}
                    onChange={e => setWarehouseId(e.target.value)}
                    required
                  >
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
              <Col md={4}>
                <FormGroup>
                  <Label>SKU</Label>
                  <Input
                    value={sku}
                    onChange={e => setSku(e.target.value)}
                    placeholder="IP15-128-BLK"
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>Ngưỡng</Label>
                  <Input
                    type="number"
                    min={0}
                    value={threshold}
                    onChange={e => setThresholdValue(e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={2} className="d-flex align-items-end">
                <FormGroup className="w-100">
                  <Button color="primary" type="submit" disabled={busy} block>
                    {busy ? <Spinner size="sm" /> : "Lưu"}
                  </Button>
                </FormGroup>
              </Col>
            </Row>
          </Form>
          <p className="text-muted mb-0 fs-13">
            PUT /orgs/:orgId/inventory/thresholds. Khi khả dụng ≤ ngưỡng, số
            dư được đánh dấu đỏ ở mục Số dư tồn kho và module Báo cáo &amp;
            Cảnh báo dùng ngưỡng này cho luật cảnh báo tồn thấp.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── Dispatcher ─────────────────────────────────────────────────────────────
export default function InventorySection({ section }: { section: string }) {
  switch (section) {
    case "warehouses":
      return <WarehousesSection />;
    case "balances":
      return <BalancesSection />;
    case "movements":
      return <MovementsSection />;
    case "receipts":
    case "issues":
    case "adjustments":
    case "transfers":
    case "reservations":
      return <StockActionSection kind={section} />;
    case "thresholds":
      return <ThresholdsSection />;
    default:
      return <BalancesSection />;
  }
}
